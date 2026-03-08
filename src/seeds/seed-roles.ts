import { AppDataSource } from '../../ormconfig';
import { Role } from '../modules/users/entities/role.entity';

async function seedRoles() {
  await AppDataSource.initialize();

  const roleRepo = AppDataSource.getRepository(Role);
  const roles = ['STUDENT', 'INSTRUCTOR', 'ADMIN'];

  for (const r of roles) {
    const exists = await roleRepo.findOneBy({ name: r as any });
    if (!exists) {
      await roleRepo.save(roleRepo.create({ name: r as any }));
      console.log(`Inserted role: ${r}`);
    }
  }

  await AppDataSource.destroy();
}

seedRoles();
