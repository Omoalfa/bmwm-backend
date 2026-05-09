import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Lesson } from '../../lessons/entities/lesson.entity';
import { Question } from '../../questions/entities/question.entity';
import { CourseInstructor } from './course-instructor.entity';

import { ELanguage } from '@/common/enums/language.enum';

export enum EStatus {
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  PUBLISHED = 'PUBLISHED',
}

export enum CourseStatus {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
}

export enum ECourseLevel {
  BEGINNER = 'BEGINNER',
  INTERMEDIATE = 'INTERMEDIATE',
  ADVANCED = 'ADVANCED',
}

@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ nullable: true })
  coverPhotoUrl: string;

  @Column({ type: 'enum', enum: ECourseLevel, default: ECourseLevel.BEGINNER })
  level: ECourseLevel;

  @Column({ type: 'int', default: 0 })
  price: number;

  @Column({ type: 'jsonb', default: [ELanguage.EN] })
  languages: ELanguage[];

  @OneToMany(() => CourseInstructor, courseInstructor => courseInstructor.course)
  courseInstructors: CourseInstructor[];

  @Column({ type: 'enum', enum: CourseStatus, default: CourseStatus.DRAFT })
  status: CourseStatus;

  @Column({ nullable: true })
  submittedForReviewAt: Date;

  @Column({ nullable: true })
  publishedAt: Date;

  @Column()
  lessonQuestionCount: number;

  @Column()
  lessonMaxAttempts: number;

  @Column({ nullable: true })
  lessonTimeLimitMin: number;

  @Column()
  finalQuestionCount: number;

  @Column()
  finalMaxAttempts: number;

  @Column()
  finalTimeLimitMin: number;

  @Column()
  passMark: number;
  
  @Column({ nullable: true })
  rejectionReason: string;

  @Column({ default: false })
  isPublished: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => Lesson, lesson => lesson.course)
  lessons: Lesson[];

  @OneToMany(() => Question, question => question.course)
  questions: Question[];
}
