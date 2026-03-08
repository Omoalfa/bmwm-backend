import { Injectable, CanActivate, ExecutionContext, ForbiddenException, NotFoundException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseInstructor } from '../entities/course-instructor.entity';
import { Course } from '../entities/course.entity';

@Injectable()
export class CourseOwnershipGuard implements CanActivate {
  constructor(
    @InjectRepository(CourseInstructor)
    private courseInstructorRepository: Repository<CourseInstructor>,
    @InjectRepository(Course)
    private courseRepository: Repository<Course>,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const courseId = request.params.courseId || request.params.id;

    if (!user || !courseId) {
      return false;
    }

    const course = await this.courseRepository.findOne({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const instructorAssignment = await this.courseInstructorRepository.findOne({
      where: {
        course: { id: courseId },
        instructor: { id: user.id },
      },
    });

    if (!instructorAssignment) {
      throw new ForbiddenException('You do not have permission to manage this course');
    }

    return true;
  }
}
