import { ELanguage } from '@/common/enums/language.enum';
import { Course } from '../../courses/entities/course.entity';
import { Lesson } from '@/modules/lessons/entities/lesson.entity';
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('questions')
export class Question {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Course, course => course.questions)
  course: Course;

  @ManyToOne(() => Lesson, lesson => lesson.questions, { nullable: true })
  lesson: Lesson;

  @Column()
  text: string;

  @Column({ type: 'enum', enum: ['MCQ', 'TRUE_FALSE', 'SHORT_ANSWER'] })
  type: 'MCQ' | 'TRUE_FALSE' | 'SHORT_ANSWER';

  @Column({ type: 'jsonb', nullable: true })
  options: string[];

  @Column('text', { array: true })
  correctAnswers: string[];

  @Column({ default: false })
  allowMultiple: boolean;

  @Column({ type: 'enum', enum: ELanguage, default: ELanguage.EN })
  language: ELanguage;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
