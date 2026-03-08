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
} from 'typeorm';

@Entity('enrollments')
@Unique(['student', 'course'])
export class Enrollment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  student: User;

  @ManyToOne(() => Course)
  course: Course;

  @OneToOne(() => Lesson, { nullable: true })
  @JoinColumn()
  currentLesson: Lesson | null;

  @CreateDateColumn()
  enrolledAt: Date;
}
