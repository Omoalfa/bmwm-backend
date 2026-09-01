import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from './user.entity';

export enum InstructorStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum PublishingAccess {
  REVIEW_REQUIRED = 'REVIEW_REQUIRED',
  DIRECT_PUBLISH = 'DIRECT_PUBLISH',
}

@Entity('instructor_profiles')
export class InstructorProfile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', nullable: true })
  title: string;

  @Column({ type: 'text', nullable: true })
  avatar: string;

  @Column({ type: 'text', nullable: true })
  bio: string;

  @Column({ type: 'text', nullable: true })
  rejectionReason: string | null;

  @Column({ type: 'jsonb', nullable: true })
  qualifications: any;

  @Column({ type: 'jsonb', nullable: true })
  experience: any;

  @Column({ type: 'enum', enum: InstructorStatus, default: InstructorStatus.PENDING })
  status: InstructorStatus;

  @Column({ type: 'enum', enum: PublishingAccess, default: PublishingAccess.REVIEW_REQUIRED })
  publishingAccess: PublishingAccess;

  @OneToOne(() => User, (user) => user.instructorProfile)
  @JoinColumn()
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
