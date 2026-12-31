import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, FindOptionsRelationByString, FindOptionsSelect, Repository, SelectQueryBuilder } from 'typeorm';
import { User } from './entities/user.entity';
import { JwtService } from '@nestjs/jwt';
import { Role, RoleName } from './entities/role.entity';
import { InstructorProfile, InstructorStatus, PublishingAccess } from './entities/instructor-profile.entity';
import { CreateInstructorProfileDto } from './dto/create-instructor-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { FilterStudentDto, FilterInstructorDto, BaseUserFilterDto } from './dto/user-filter.dto';
import { VerifyInstructorDto } from './dto/verify-instructor.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { MAIL_QUEUE } from '../mail/mail.queue';
import { generateOtp } from '@/common/utils';
import { Queue } from 'bullmq';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Role)
    private rolesRepository: Repository<Role>,
    @InjectRepository(InstructorProfile)
    private instructorProfileRepository: Repository<InstructorProfile>,
    private jwtService: JwtService,
    @InjectQueue(MAIL_QUEUE) private mailQueue: Queue,
  ) { }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['roles', 'instructorProfile'],
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private decodeCursor(cursor: string): { v: any, id: string } {
    const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
    const [v, id] = decoded.split('_');
    return { v: isNaN(Number(v)) ? v : Number(v), id };
  }

  private encodeCursor(v: any, id: string): string {
    const val = v instanceof Date ? v.toISOString() : v;
    return Buffer.from(`${val}_${id}`).toString('base64');
  }

  private applyBaseFilters(query: SelectQueryBuilder<User>, filters: BaseUserFilterDto) {
    if (filters.search) {
      query.andWhere(new Brackets(qb => {
        qb.where('user.fullName ILIKE :search', { search: `%${filters.search}%` })
          .orWhere('user.email ILIKE :search', { search: `%${filters.search}%` })
          .orWhere('user.phoneNumber ILIKE :search', { search: `%${filters.search}%` });
      }));
    }

    if (filters.gender) {
      query.andWhere('user.gender = :gender', { gender: filters.gender });
    }

    if (filters.isEmailVerified !== undefined) {
      query.andWhere('user.isEmailVerified = :isEmailVerified', { isEmailVerified: filters.isEmailVerified });
    }
  }

  private applyCursor(query: SelectQueryBuilder<User>, cursor: string, sortBy: string, sortOrder: 'ASC' | 'DESC') {
    if (!cursor || cursor === 'undefined' || cursor === 'null') return;
    const { v, id } = this.decodeCursor(cursor);

    let parsedV = v;
    if (['createdAt', 'updatedAt', 'dateOfBirth'].includes(sortBy)) {
      parsedV = new Date(v);
    }

    const op = sortOrder === 'ASC' ? '>' : '<';

    query.andWhere(new Brackets(qb => {
      qb.where(`user.${sortBy} ${op} :v`, { v: parsedV })
        .orWhere(new Brackets(sub => {
          sub.where(`user.${sortBy} = :v`, { v: parsedV })
            .andWhere(`user.id > :id`, { id });
        }));
    }));
  }

  async getRoleByName(name: RoleName): Promise<Role> {
    let role = await this.rolesRepository.findOne({ where: { name } });
    if (!role) {
      role = this.rolesRepository.create({ name });
      await this.rolesRepository.save(role);
    }
    return role;
  }

  async create(userData: Partial<User>, roleName: RoleName = RoleName.STUDENT): Promise<User> {
    const user = this.usersRepository.create(userData);

    // Assign role
    const role = await this.getRoleByName(roleName);
    user.roles = [role];

    const { password, emailVerificationToken, ...saved } = await this.usersRepository.save(user);
    // Never hand the hash back to controllers; the token is still needed to send the email
    return { ...saved, emailVerificationToken } as User;
  }

  async createAdmin(dto: CreateUserDto): Promise<User> {
    const existingUser = await this.findByEmail(dto.email);
    if (existingUser) {
      throw new BadRequestException('User with this email already exists');
    }

    if (!dto.password) {
      throw new BadRequestException('Password is required for admin accounts');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.create(
      {
        fullName: dto.fullName,
        email: dto.email,
        password: hashedPassword,
        isEmailVerified: true,
      },
      RoleName.ADMIN,
    );
  }

  async createInstructor(dto: CreateUserDto): Promise<User> {
    const existingUser = await this.findByEmail(dto.email);
    if (existingUser) {
      throw new BadRequestException('User with this email already exists');
    }

    const rawPassword = dto.password || crypto.randomBytes(8).toString('hex');
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const user = await this.create(
      {
        fullName: dto.fullName,
        email: dto.email,
        password: hashedPassword,
        isEmailVerified: true,
      },
      RoleName.INSTRUCTOR,
    );

    // Automatically create approved instructor profile
    const profile = this.instructorProfileRepository.create({
      status: InstructorStatus.APPROVED,
      publishingAccess: (dto.publishingAccess as PublishingAccess) || PublishingAccess.REVIEW_REQUIRED,
      bio: dto.bio,
      qualifications: dto.qualifications,
      experience: dto.experience,
    });
    user.instructorProfile = profile;
    await this.usersRepository.save(user);

    // Send welcome email
    await this.mailQueue.add('send-instructor-welcome-email', {
      type: 'INSTRUCTOR_WELCOME',
      payload: {
        email: user.email,
        name: user.fullName,
        password: rawPassword,
      },
    });

    return user;
  }

  async createInstructorProfile(userId: string, dto: CreateInstructorProfileDto): Promise<InstructorProfile> {
    const user = await this.findById(userId);

    // Verify user is an instructor
    const isInstructor = user.roles.some(r => r.name === RoleName.INSTRUCTOR);
    if (!isInstructor) {
      throw new BadRequestException('User does not have INSTRUCTOR role');
    }

    if (user.instructorProfile) {
      throw new BadRequestException('Instructor profile already exists');
    }

    const profile = this.instructorProfileRepository.create({
      bio: dto.bio,
      qualifications: dto.qualifications,
      experience: dto.experience,
      status: InstructorStatus.PENDING,
    });

    user.instructorProfile = profile;
    await this.usersRepository.save(user); // Cascade save

    return profile;
  }

  async update(user: User): Promise<User> {
    return this.usersRepository.save(user);
  }

  async findByEmail(email: string, select?: any): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email },
      relations: ['roles'],
      ...(select && { select }),
    });
  }

  async findAllStudents(filters: FilterStudentDto) {
    const query = this.usersRepository.createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'role')
      .where('role.name = :role', { role: RoleName.STUDENT });

    this.applyBaseFilters(query, filters);

    const sortBy = filters.sortBy || 'createdAt';
    const sortOrder = filters.sortOrder || 'DESC';

    if (filters.cursor) {
      this.applyCursor(query, filters.cursor, sortBy, sortOrder);
    }

    query.orderBy(`user.${sortBy}`, sortOrder)
      .addOrderBy('user.id', 'ASC')
      .take(filters.limit + 1);

    const users = await query.getMany();
    const hasNextPage = users.length > filters.limit;
    const data = hasNextPage ? users.slice(0, filters.limit) : users;

    let nextCursor = '';
    if (hasNextPage) {
      const lastUser = data[data.length - 1];
      nextCursor = this.encodeCursor(lastUser[sortBy], lastUser.id);
    }

    return { data, nextCursor };
  }

  async findAllInstructors(filters: FilterInstructorDto) {
    const query = this.usersRepository.createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'role')
      .leftJoinAndSelect('user.instructorProfile', 'profile')
      .where('role.name = :role', { role: RoleName.INSTRUCTOR });

    this.applyBaseFilters(query, filters);

    if (filters.status) {
      query.andWhere('profile.status = :status', { status: filters.status });
    }

    if (filters.publishingAccess) {
      query.andWhere('profile.publishingAccess = :access', { access: filters.publishingAccess });
    }

    const sortBy = filters.sortBy || 'createdAt';
    const sortOrder = filters.sortOrder || 'DESC';

    if (filters.cursor) {
      this.applyCursor(query, filters.cursor, sortBy, sortOrder);
    }

    query.orderBy(`user.${sortBy}`, sortOrder)
      .addOrderBy('user.id', 'ASC')
      .take(filters.limit + 1);

    const users = await query.getMany();
    const hasNextPage = users.length > filters.limit;
    const data = hasNextPage ? users.slice(0, filters.limit) : users;

    let nextCursor = '';
    if (hasNextPage) {
      const lastUser = data[data.length - 1];
      nextCursor = this.encodeCursor(lastUser[sortBy], lastUser.id);
    }

    return { data, nextCursor };
  }

  async findAllAdmins(filters: BaseUserFilterDto) {
    const query = this.usersRepository.createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'role')
      .where('role.name = :role', { role: RoleName.ADMIN });

    this.applyBaseFilters(query, filters);

    const sortBy = filters.sortBy || 'createdAt';
    const sortOrder = filters.sortOrder || 'DESC';

    if (filters.cursor) {
      this.applyCursor(query, filters.cursor, sortBy, sortOrder);
    }

    query.orderBy(`user.${sortBy}`, sortOrder)
      .addOrderBy('user.id', 'ASC')
      .take(filters.limit + 1);

    const users = await query.getMany();
    const hasNextPage = users.length > filters.limit;
    const data = hasNextPage ? users.slice(0, filters.limit) : users;

    let nextCursor = '';
    if (hasNextPage) {
      const lastUser = data[data.length - 1];
      nextCursor = this.encodeCursor(lastUser[sortBy], lastUser.id);
    }

    return { data, nextCursor };
  }

  async verifyInstructor(userId: string, dto: VerifyInstructorDto) {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      relations: ['instructorProfile']
    });

    if (!user || !user.instructorProfile) {
      throw new NotFoundException('Instructor not found');
    }

    if (dto.status === InstructorStatus.APPROVED) {
      user.instructorProfile.status = InstructorStatus.APPROVED;
      user.instructorProfile.publishingAccess = dto.publishingAccess || PublishingAccess.REVIEW_REQUIRED;
      user.instructorProfile.rejectionReason = null;

      await this.mailQueue.add('send-instructor-verified-email', {
        type: 'INSTRUCTOR_VERIFIED',
        status: 'APPROVED',
        payload: {
          email: user.email,
          name: user.fullName,
        }
      });
    } else if (dto.status === InstructorStatus.REJECTED) {
      if (!dto.rejectionReason) throw new BadRequestException('Rejection reason is required');
      user.instructorProfile.status = InstructorStatus.REJECTED;
      user.instructorProfile.rejectionReason = dto.rejectionReason;

      await this.mailQueue.add('send-instructor-verified-email', {
        type: 'INSTRUCTOR_VERIFIED',
        status: 'REJECTED',
        payload: {
          email: user.email,
          name: user.fullName,
          reason: dto.rejectionReason,
        }
      });
    }

    return this.instructorProfileRepository.save(user.instructorProfile);
  }

  /** Counts a guess against the user's current code. Atomic, so parallel guesses cannot exceed the limit. */
  private async consumeOtpAttempt(email: string) {
    const result = await this.usersRepository
      .createQueryBuilder()
      .update(User)
      .set({ otpAttempts: () => '"otpAttempts" + 1' })
      .where('email = :email AND "otpAttempts" < :max', { email, max: MAX_OTP_ATTEMPTS })
      .execute();
    if (!result.affected) {
      throw new BadRequestException('Invalid code or too many attempts. Please request a new code.');
    }
  }

  private readVerificationToken(token: string | null): { sub: string; otp: string } {
    try {
      return this.jwtService.verify(token ?? '');
    } catch {
      throw new BadRequestException('Invalid or expired verification code');
    }
  }

  async verifyEmail(token?: string, email?: string, otp?: string): Promise<{ message: string }> {
    let userId: string;

    if (token) {
      const payload = this.readVerificationToken(token);
      const user = await this.usersRepository.findOne({
        where: { emailVerificationToken: token, email: payload.sub },
        select: ['id'],
      });
      if (!user) throw new BadRequestException('Invalid verification token');
      userId = user.id;
    } else if (email && otp) {
      await this.consumeOtpAttempt(email);
      const user = await this.usersRepository.findOne({
        where: { email },
        select: ['id', 'emailVerificationToken'],
      });
      if (!user || this.readVerificationToken(user.emailVerificationToken).otp !== otp) {
        throw new BadRequestException('Invalid OTP');
      }
      userId = user.id;
    } else {
      throw new BadRequestException('Either token or both email and otp must be provided');
    }

    await this.usersRepository.update(userId, {
      isEmailVerified: true,
      emailVerificationToken: null,
      emailVerificationTokenExpiresAt: null,
    });

    return { message: 'Email verified successfully' };
  }

  async resendVerificationEmail(email: string): Promise<{ message: string }> {
    const user = await this.usersRepository.findOne({ where: { email } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('Email already verified');
    }

    const otp = generateOtp();
    const emailVerificationToken = this.jwtService.sign(
      { sub: user.email, otp },
      { expiresIn: '1d' },
    );

    user.emailVerificationToken = emailVerificationToken;
    user.emailVerificationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    user.otpAttempts = 0;

    await this.usersRepository.save(user);

    await this.mailQueue.add('send-verification-email', {
      type: 'VERIFY_EMAIL',
      payload: {
        email: user.email,
        name: user.fullName,
        token: user.emailVerificationToken,
        title: 'Verify your email',
        otp,
      },
    });

    return { message: 'Verification email sent successfully' };
  }

  async getUserProfile(id: string): Promise<any> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { roles: true, instructorProfile: true }
    });
    if (!user) return null;

    return {
      ...user,
      roles: user.roles.map(r => r.name),
    };
  }

  async updateUserProfile(userId: string, dto: UpdateProfileDto): Promise<any> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      relations: ['roles', 'instructorProfile'],
    });

    if (!user) throw new NotFoundException('User not found');

    if (dto.fullName) user.fullName = dto.fullName;
    if (dto.phoneNumber !== undefined) user.phoneNumber = dto.phoneNumber;
    if (dto.gender) user.gender = dto.gender;
    if (dto.bio !== undefined) user.bio = dto.bio;
    if (user.instructorProfile) {
      const { title, avatar, bio, qualifications } = dto;
      for (const [key, value] of Object.entries({ title, avatar, bio, qualifications })) {
        if (value !== undefined) user.instructorProfile[key] = value;
      }
      await this.instructorProfileRepository.save(user.instructorProfile);
    }
    if (dto.preferredLanguage !== undefined) user.preferredLanguage = dto.preferredLanguage;
    if (dto.avatar !== undefined) user.avatar = dto.avatar;

    if (dto.newPassword) {
      if (!dto.currentPassword) throw new BadRequestException('Current password is required');
      const userWithPass = await this.usersRepository.findOne({
        where: { id: userId },
        select: ['id', 'password'],
      });
      if (userWithPass && userWithPass.password) {
        const isMatch = await bcrypt.compare(dto.currentPassword, userWithPass.password);
        if (!isMatch) {
          throw new BadRequestException('Current password does not match');
        }
      }
      user.password = await bcrypt.hash(dto.newPassword, 10);
    }

    await this.usersRepository.save(user);

    return await this.getUserProfile(userId);
  }

  /** Returns the id of the user allowed to reset their password. */
  async verifyResetPasswordCredentials(token?: string, email?: string, otp?: string): Promise<string> {
    let user: User | null;

    if (token) {
      user = await this.usersRepository.findOne({
        where: { resetPasswordToken: token },
        select: ['id', 'resetPasswordExpiresAt'],
      });
    } else if (email && otp) {
      await this.consumeOtpAttempt(email);
      user = await this.usersRepository.findOne({
        where: { email, resetPasswordOtp: otp },
        select: ['id', 'resetPasswordExpiresAt'],
      });
    } else {
      throw new BadRequestException('Either token or email and otp must be provided');
    }

    if (!user?.resetPasswordExpiresAt || user.resetPasswordExpiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset code');
    }
    return user.id;
  }

  async setNewPassword(userId: string, hashedPassword: string) {
    await this.usersRepository.update(userId, {
      password: hashedPassword,
      resetPasswordToken: null,
      resetPasswordOtp: null,
      resetPasswordExpiresAt: null,
    });
  }

  async toggleUserActiveStatus(id: string) {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    user.isActive = !user.isActive;
    return await this.usersRepository.save(user);
  }

  async updateUserRole(id: string, roleName: RoleName) {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['roles', 'instructorProfile'],
    });
    if (!user) throw new NotFoundException('User not found');

    const role = await this.getRoleByName(roleName);
    user.roles = [role];

    if (roleName === RoleName.INSTRUCTOR && !user.instructorProfile) {
      user.instructorProfile = this.instructorProfileRepository.create({
        status: InstructorStatus.APPROVED,
        publishingAccess: PublishingAccess.REVIEW_REQUIRED,
      });
    }

    return await this.usersRepository.save(user);
  }

  async removeUser(id: string) {
    const result = await this.usersRepository.delete(id);
    if (result.affected === 0) throw new NotFoundException('User not found');
    return { success: true };
  }

  // async updateUserProfile(userId: string, dto: UpdateProfileDto): Promise<any> {
  //   const user = await this.usersRepository.findOne({
  //     where: { id: userId },
  //     relations: ['roles', 'instructorProfile'],
  //   });

  //   if (!user) throw new NotFoundException('User not found');

  //   const nameToUpdate = dto.displayName || dto.fullName;
  //   if (nameToUpdate) {
  //     user.fullName = nameToUpdate;
  //   }

  //   if (!user.instructorProfile) {
  //     user.instructorProfile = this.instructorProfileRepository.create({
  //       status: InstructorStatus.APPROVED,
  //       publishingAccess: PublishingAccess.REVIEW_REQUIRED,
  //     });
  //   }

  //   // if (dto.title !== undefined) user.instructorProfile.title = dto.title;
  //   if (dto.bio !== undefined) user.instructorProfile.bio = dto.bio;
  //   if (dto.avatar !== undefined) user.instructorProfile.avatar = dto.avatar;
  //   // if (dto.qualifications !== undefined) user.instructorProfile.qualifications = dto.qualifications;

  //   await this.instructorProfileRepository.save(user.instructorProfile);
  //   await this.usersRepository.save(user);

  //   return this.getUserProfile(userId);
  // }
}
