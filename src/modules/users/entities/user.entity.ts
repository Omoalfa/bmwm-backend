import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToMany, JoinTable, OneToOne } from 'typeorm';
import { Role } from './role.entity';
import { InstructorProfile } from './instructor-profile.entity';

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  fullName: string;

  @Column({ nullable: true, type: 'timestamp' })
  dateOfBirth: Date;

  @Column({ type: 'enum', enum: Gender, nullable: true })
  gender: Gender;

  @Column({ nullable: true })
  phoneNumber: string;

  @Column({ type: 'text', nullable: true })
  bio: string;

  @Column({ nullable: true })
  preferredLanguage: string;

  @Column({ type: 'text', nullable: true })
  avatar: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  password: string;

  @Column({ default: false })
  isEmailVerified: boolean;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true, type: "text", select: true })
  emailVerificationToken: string | null;

  @Column({ type: 'timestamp', nullable: true, select: true })
  emailVerificationTokenExpiresAt: Date | null;

  @Column({ nullable: true, type: "text", select: true })
  resetPasswordToken: string | null;

  @Column({ nullable: true, type: "varchar", length: 6, select: true })
  resetPasswordOtp: string | null;

  @Column({ type: 'timestamp', nullable: true, select: true })
  resetPasswordExpiresAt: Date | null;

  @ManyToMany(() => Role)
  @JoinTable({ name: 'user_roles' })
  roles: Role[];

  @OneToOne(() => InstructorProfile, (profile) => profile.user, { cascade: true })
  instructorProfile: InstructorProfile;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
