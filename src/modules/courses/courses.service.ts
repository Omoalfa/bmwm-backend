import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Course, CourseStatus } from './entities/course.entity';
import { CourseInstructor } from './entities/course-instructor.entity';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { User } from '../users/entities/user.entity';
import { PublishingAccess } from '../users/entities/instructor-profile.entity';
import { paginate, PaginationOptions } from '../../common/utils/pagination.util';
import { GcsUploadService } from '../lesson-contents/services/gcs-upload.service';
import { CourseFilters } from './courses.controller';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private courseRepository: Repository<Course>,
    @InjectRepository(CourseInstructor)
    private courseInstructorRepository: Repository<CourseInstructor>,
    private gcsUploadService: GcsUploadService,
  ) { }

  async create(createCourseDto: CreateCourseDto, user: User, coverPhoto?: Express.Multer.File) {
    let coverPhotoUrl: string | undefined;
    if (coverPhoto) {
      coverPhotoUrl = await this.gcsUploadService.uploadFile(coverPhoto, 'courses/covers');
    }

    const course = this.courseRepository.create({
      ...createCourseDto,
      coverPhotoUrl,
    });
    const savedCourse = await this.courseRepository.save(course);

    const courseInstructor = this.courseInstructorRepository.create({
      course: savedCourse,
      instructor: user,
      isOwner: true,
    });
    await this.courseInstructorRepository.save(courseInstructor);

    return savedCourse;
  }

  async update(id: string, updateCourseDto: UpdateCourseDto, coverPhoto?: Express.Multer.File) {
    const course = await this.courseRepository.findOne({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (coverPhoto) {
      course.coverPhotoUrl = await this.gcsUploadService.uploadFile(coverPhoto, 'courses/covers');
    }

    Object.assign(course, updateCourseDto);
    return await this.courseRepository.save(course);
  }

  async findPublic(options: PaginationOptions, filters: CourseFilters) {
    const queryBuilder = this.courseRepository.createQueryBuilder('course')
      .leftJoinAndSelect('course.courseInstructors', 'ci')
      .leftJoinAndSelect('ci.instructor', 'instructor')
      .where('course.status = :status', { status: CourseStatus.PUBLISHED });

    this.applyFilters(queryBuilder, filters);

    return await paginate(queryBuilder, options);
  }

  async findByInstructor(userId: string, options: PaginationOptions, filters: CourseFilters) {
    const queryBuilder = this.courseRepository.createQueryBuilder('course')
      .innerJoin('course.courseInstructors', 'ci')
      .where('ci.instructorId = :userId', { userId });

    this.applyFilters(queryBuilder, filters);

    return await paginate(queryBuilder, options);
  }

  private applyFilters(queryBuilder: any, filters: CourseFilters) {
    const { level, language, search } = filters;

    if (level) {
      queryBuilder.andWhere('course.level = :level', { level });
    }

    if (language) {
      queryBuilder.andWhere('course.languages @> :language', { language: JSON.stringify([language]) });
    }

    if (search) {
      queryBuilder.andWhere('(course.title ILIKE :search OR course.description ILIKE :search)', { search: `%${search}%` });
    }
  }

  async requestPublish(id: string, user: User) {
    const course = await this.courseRepository.findOne({
      where: { id },
      relations: ['courseInstructors', 'courseInstructors.instructor']
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const instructorProfile = user.instructorProfile;

    if (instructorProfile.publishingAccess === PublishingAccess.DIRECT_PUBLISH) {
      course.status = CourseStatus.PUBLISHED;
      course.publishedAt = new Date();
      course.isPublished = true;
    } else {
      course.status = CourseStatus.PENDING_REVIEW;
      course.submittedForReviewAt = new Date();
    }

    return await this.courseRepository.save(course);
  }

  async findOne(id: string) {
    const course = await this.courseRepository.findOne({
      where: { id },
      relations: ['courseInstructors', 'courseInstructors.instructor']
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }
}
