import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

export enum RoleName {
  STUDENT = 'STUDENT',
  INSTRUCTOR = 'INSTRUCTOR',
  ADMIN = 'ADMIN',
}

@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: RoleName })
  name: RoleName;
}
