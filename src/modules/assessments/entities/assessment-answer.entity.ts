import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
} from 'typeorm';
import { AssessmentQuestion } from './assessment-question.entity';

@Entity('assessment_answers')
export class AssessmentAnswer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => AssessmentQuestion)
  assessmentQuestion: AssessmentQuestion;

  @Column('text', { array: true })
  submittedAnswers: string[];

  @Column({ nullable: true })
  isCorrect: boolean;
}
