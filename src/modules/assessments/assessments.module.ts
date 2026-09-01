import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssessmentsService } from './assessments.service';
import { AssessmentsController } from './assessments.controller';
import { AssessmentAttempt } from './entities/assessment-attempt.entity';
import { AssessmentQuestion } from './entities/assessment-question.entity';
import { AssessmentAnswer } from './entities/assessment-answer.entity';
import { Question } from '../questions/entities/question.entity';
import { Course } from '../courses/entities/course.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { LessonCompletion } from '../enrollment/entities/lesson-completion.entity';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { CertificatesModule } from '../certificates/certificates.module';

@Module({
  imports: [
    EnrollmentModule,
    CertificatesModule,
    TypeOrmModule.forFeature([
      AssessmentAttempt,
      AssessmentQuestion,
      AssessmentAnswer,
      Question,
      Course,
      Lesson,
      Enrollment,
      LessonCompletion,
    ]),
  ],
  providers: [AssessmentsService],
  controllers: [AssessmentsController],
  exports: [AssessmentsService],
})
export class AssessmentsModule { }
