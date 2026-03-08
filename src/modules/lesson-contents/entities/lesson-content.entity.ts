import { Lesson } from '@/modules/lessons/entities/lesson.entity';
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';

@Entity('lesson_contents')
export class LessonContent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Lesson, lesson => lesson.contents)
  lesson: Lesson;

  @Column({ type: 'enum', enum: ['VIDEO','AUDIO','DOCUMENT'] })
  type: 'VIDEO' | 'AUDIO' | 'DOCUMENT';

  @Column()
  sourceUrl: string;

  @CreateDateColumn()
  createdAt: Date;
}
