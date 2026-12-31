import { Course } from '@/modules/courses/entities/course.entity';
import { Lesson } from '@/modules/lessons/entities/lesson.entity';
import { User } from '@/modules/users/entities/user.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { Enrollment } from '@/modules/enrollment/entities/enrollment.entity';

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

  @ManyToOne(() => Enrollment, { nullable: true })
  @JoinColumn()
  enrollment: Enrollment;

  @Column({ type: 'enum', enum: ['LESSON','FINAL'] })
  type: 'LESSON' | 'FINAL';

  @Column()
  attemptNumber: number;

  @Column({ nullable: true })
  startedAt: Date;

  @Column({ nullable: true })
  submittedAt: Date;

  @Column({ type: 'float', nullable: true })
  score: number;

  @Column({ default: false })
  passed: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
