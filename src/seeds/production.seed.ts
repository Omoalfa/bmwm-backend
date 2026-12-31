import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { AppDataSource } from '../../ormconfig';
import { Role, RoleName } from '../modules/users/entities/role.entity';
import { User } from '../modules/users/entities/user.entity';

export async function runProductionSeed() {
  console.log('--- Starting Production Database Seeding ---');

  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }

  try {
    const roleRepo = AppDataSource.getRepository(Role);
    const userRepo = AppDataSource.getRepository(User);

    // 1. Provision Initial Roles (STUDENT, INSTRUCTOR, ADMIN)
    const requiredRoles = [RoleName.STUDENT, RoleName.INSTRUCTOR, RoleName.ADMIN];
    const createdRoles: Record<string, Role> = {};

    for (const roleName of requiredRoles) {
      let role = await roleRepo.findOne({ where: { name: roleName } });
      if (!role) {
        role = roleRepo.create({ name: roleName });
        role = await roleRepo.save(role);
        console.log(`[Seed] Created role: ${roleName}`);
      } else {
        console.log(`[Seed] Role already exists: ${roleName}`);
      }
      createdRoles[roleName] = role;
    }

    // 2. Provision Default Super Admin Account Safely
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminFullName = process.env.ADMIN_FULL_NAME || 'Super Admin';
    if (!adminEmail || !adminPassword) {
      throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set');
    }

    let adminUser = await userRepo.findOne({
      where: { email: adminEmail },
      relations: ['roles'],
    });

    if (!adminUser) {
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      adminUser = userRepo.create({
        fullName: adminFullName,
        email: adminEmail,
        password: hashedPassword,
        isEmailVerified: true,
        isActive: true,
        roles: [createdRoles[RoleName.ADMIN]],
      });

      await userRepo.save(adminUser);
      console.log(`[Seed] Created default Super Admin user (${adminEmail})`);
    } else {
      console.log(`[Seed] Super Admin user already exists (${adminEmail})`);
      // Ensure admin has ADMIN role
      const hasAdminRole = adminUser.roles?.some((r) => r.name === RoleName.ADMIN);
      if (!hasAdminRole) {
        adminUser.roles = [...(adminUser.roles || []), createdRoles[RoleName.ADMIN]];
        await userRepo.save(adminUser);
        console.log(`[Seed] Assigned ADMIN role to existing super admin account`);
      }
    }

    console.log('--- Production Database Seeding Completed Successfully ---');
  } catch (error) {
    console.error('[Seed Error] Failed to run production seed:', error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

// Execute if run directly
if (require.main === module) {
  runProductionSeed();
}
