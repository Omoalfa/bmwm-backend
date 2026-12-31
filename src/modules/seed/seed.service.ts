import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { RoleName, Role } from '../users/entities/role.entity';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
  ) { }

  async onModuleInit() {
    await this.seedRoles();
    await this.seedAdmin();
  }

  async seedRoles() {
    this.logger.log('Seeding roles...');
    const roles = Object.values(RoleName);

    for (const roleName of roles) {
      const existingRole = await this.roleRepository.findOne({ where: { name: roleName } });
      if (!existingRole) {
        this.logger.log(`Creating role: ${roleName}`);
        await this.roleRepository.save(this.roleRepository.create({ name: roleName }));
      }
    }
    this.logger.log('Roles seeding completed.');
  }

  async seedAdmin() {
    const adminEmail = this.configService.get<string>('ADMIN_EMAIL');
    const adminPassword = this.configService.get<string>('ADMIN_PASSWORD');
    if (!adminEmail || !adminPassword) {
      this.logger.warn('ADMIN_EMAIL and ADMIN_PASSWORD are not set. Skipping admin seeding.');
      return;
    }

    const existingAdmin = await this.usersService.findByEmail(adminEmail, {
      id: true,
      email: true,
      password: true,
    });

    if (existingAdmin) {
      const isPasswordMatch = await bcrypt.compare(adminPassword, existingAdmin.password);
      if (!isPasswordMatch) {
        this.logger.log('Admin password changed in environment. Updating database...');
        const newHashedPassword = await bcrypt.hash(adminPassword, 10);
        existingAdmin.password = newHashedPassword;
        await this.usersService.update(existingAdmin);
        this.logger.log('Admin password updated successfully.');
      } else {
        this.logger.log('Admin user already exists and password is up to date.');
      }
      return;
    }

    this.logger.log('Seeding admin user...');

    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    await this.usersService.create(
      {
        fullName: 'System Admin',
        email: adminEmail,
        password: hashedPassword,
        isEmailVerified: true,
      },
      RoleName.ADMIN,
    );

    this.logger.log(`Admin user created with email: ${adminEmail}`);
  }
}
