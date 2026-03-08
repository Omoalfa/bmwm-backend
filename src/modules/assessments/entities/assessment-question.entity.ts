import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
} from 'typeorm';
import { AssessmentAttempt } from './assessment-attempt.entity';
import { Question } from '@/modules/questions/entities/question.entity';

@Entity('assessment_questions')
export class AssessmentQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => AssessmentAttempt)
  attempt: AssessmentAttempt;

  @ManyToOne(() => Question)
  question: Question;

  @Column({ type: 'jsonb', nullable: true })
  optionsSnapshot: string[];

  @Column()
  orderIndex: number;
}
