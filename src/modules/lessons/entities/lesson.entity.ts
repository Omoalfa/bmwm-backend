import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, OneToMany, ManyToMany, JoinTable } from 'typeorm';
import { LessonContent } from '@/modules/lesson-contents/entities/lesson-content.entity';
import { Question } from '@/modules/questions/entities/question.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import { User } from '@/modules/users/entities/user.entity';
import { DeleteDateColumn } from 'typeorm';

export enum LessonStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
}

@Entity('lessons')
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Course, course => course.lessons)
  course: Course;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column()
  orderIndex: number;

  @Column({ type: 'jsonb', default: [] })
  availableContentTypes: string[];

  @Column({ type: 'enum', enum: LessonStatus, default: LessonStatus.DRAFT })
  status: LessonStatus;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => LessonContent, content => content.lesson, { onDelete: 'CASCADE' })
  contents: LessonContent[];

  @OneToMany(() => Question, question => question.lesson)
  questions: Question[];

  @ManyToMany(() => User)
  @JoinTable({ name: 'lesson_completions' })
  completedBy: User[];
}
