import { Entity, PrimaryGeneratedColumn, ManyToOne, CreateDateColumn, Unique } from 'typeorm';
import { Enrollment } from './enrollment.entity';
import { Lesson } from '@/modules/lessons/entities/lesson.entity';

@Entity('lesson_completions_new')
@Unique(['enrollment', 'lesson'])
export class LessonCompletion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Enrollment)
  enrollment: Enrollment;

  @ManyToOne(() => Lesson)
  lesson: Lesson;

  @CreateDateColumn()
  completedAt: Date;
}
