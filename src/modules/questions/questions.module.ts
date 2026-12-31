import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuestionsService } from './questions.service';
import { QuestionsController } from './questions.controller';
import { Question } from './entities/question.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { CourseInstructor } from '../courses/entities/course-instructor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Question, Lesson, CourseInstructor])],
  providers: [QuestionsService],
  controllers: [QuestionsController],
  exports: [QuestionsService],
})
export class QuestionsModule { }
