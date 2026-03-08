import { Course } from '@/modules/courses/entities/course.entity';
import { Lesson } from '@/modules/lessons/entities/lesson.entity';
import { User } from '@/modules/users/entities/user.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';

@Entity('assessment_attempts')
export class AssessmentAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  student: User;

  @ManyToOne(() => Course)
  course: Course;

  @ManyToOne(() => Lesson, { nullable: true })
  lesson: Lesson | null; // null means final exam

  @Column({ type: 'enum', enum: ['LESSON','FINAL'] })
  type: 'LESSON' | 'FINAL';

  @Column()
  attemptNumber: number;

  @Column({ nullable: true })
  startedAt: Date;

  @Column({ nullable: true })
  submittedAt: Date;

  @Column({ nullable: true })
  score: number;

  @Column({ default: false })
  passed: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
