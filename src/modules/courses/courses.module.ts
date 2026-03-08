import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from './entities/course.entity';
import { CoursesService } from './courses.service';
import { CoursesController } from './courses.controller';
import { CourseInstructor } from './entities/course-instructor.entity';
import { LessonContentsModule } from '../lesson-contents/lesson-contents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, CourseInstructor]),
    LessonContentsModule,
  ],
  providers: [CoursesService],
  controllers: [CoursesController],
  exports: [CoursesService],
})
export class CoursesModule { }
