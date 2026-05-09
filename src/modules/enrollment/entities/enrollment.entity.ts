import { Course } from '@/modules/courses/entities/course.entity';
import { Lesson } from '@/modules/lessons/entities/lesson.entity';
import { User } from '@/modules/users/entities/user.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  ManyToOne,
  CreateDateColumn,
  Unique,
  OneToOne,
  JoinColumn,
  UpdateDateColumn,
  Column,
} from 'typeorm';

@Entity('enrollments')
@Unique(['student', 'course', 'attemptNumber'])
export class Enrollment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  student: User;

  @ManyToOne(() => Course)
  course: Course;

  @CreateDateColumn()
  createdAt: Date;

  @OneToOne(() => Lesson, { nullable: true })
  @JoinColumn()
  currentLesson: Lesson | null;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'float', default: 0 })
  progress: number;

  @Column({ type: 'enum', enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'], default: 'ACTIVE' })
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

  @Column({ default: false })
  isPassed: boolean;

  @Column({ default: false })
  isCompleted: boolean;

  @Column({ nullable: true })
  completedAt: Date;

  @Column({ default: 1 })
  attemptNumber: number;

  @CreateDateColumn()
  enrolledAt: Date;
}
