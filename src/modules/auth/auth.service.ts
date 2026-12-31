import { Injectable, UnauthorizedException, BadRequestException, NotFoundException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { User } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/reset-password.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { MAIL_QUEUE } from '../mail/mail.queue';
import { Queue } from 'bullmq';
import * as crypto from 'crypto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { generateOtp } from '@/common/utils';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    @InjectQueue(MAIL_QUEUE) private mailQueue: Queue,
  ) { }

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.usersService.findByEmail(email, ["password", "id", "email", "isEmailVerified", "isActive"]);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw new UnauthorizedException('Invalid credentials');

    if (!user.isActive) throw new UnauthorizedException('This account has been suspended');

    return user;
  }

  async login(user: User) {
    const payload = { sub: user.id.toString(), roles: user.roles.map(r => r.name) };
    return {
      accessToken: this.jwtService.sign(payload),
    };
  }

  async register(userData: RegisterDto) {
    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const otp = generateOtp();
    const emailVerificationToken = this.jwtService.sign(
      { sub: userData.email, otp },
      { expiresIn: '1d' },
    );


    const user = await this.usersService.create({
      fullName: userData.fullName,
      phoneNumber: userData.phoneNumber,
      gender: userData.gender,
      dateOfBirth: new Date(userData.dateOfBirth),
      email: userData.email,
      password: hashedPassword,
      emailVerificationToken,
      emailVerificationTokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }, userData.roleName);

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

    const { accessToken } = await this.login(user);
    return { message: 'User registered successfully', accessToken };
  }

  async verifyEmail(token?: string, email?: string, otp?: string) {
    return await this.usersService.verifyEmail(token, email, otp);
  }

  getUserProfile = async (id: string) => {
    const user = await this.usersService.findById(id);

    return {
      ...user,
      roles: user.roles.map(r => r.name),
    }
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const user = await this.usersService.findByEmail(forgotPasswordDto.email);

    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const otp = generateOtp();
      user.resetPasswordToken = token;
      user.resetPasswordOtp = otp;
      user.resetPasswordExpiresAt = new Date(Date.now() + 3600000); // 1 hour
      user.otpAttempts = 0;

      await this.usersService.update(user);

      await this.mailQueue.add('send-reset-password-email', {
        type: 'RESET_PASSWORD',
        payload: {
          email: user.email,
          name: user.fullName,
          token: token,
          otp: otp,
        },
      });
    }

    return { message: 'If this email is registered, you will receive a reset link.' };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const userId = await this.usersService.verifyResetPasswordCredentials(
      resetPasswordDto.token,
      resetPasswordDto.email,
      resetPasswordDto.otp
    );

    const hashedPassword = await bcrypt.hash(resetPasswordDto.password, 10);
    await this.usersService.setNewPassword(userId, hashedPassword);

    return { message: 'Password reset successfully' };
  }

  async resendVerificationEmail(dto: ResendVerificationDto) {
    return this.usersService.resendVerificationEmail(dto.email);
  }
}
