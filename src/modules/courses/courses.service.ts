import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Course, CourseStatus, ECourseLevel } from './entities/course.entity';
import { CourseInstructor } from './entities/course-instructor.entity';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { User } from '../users/entities/user.entity';
import { RoleName } from '../users/entities/role.entity';
import { Lesson, LessonStatus } from '../lessons/entities/lesson.entity';
import { PublishingAccess } from '../users/entities/instructor-profile.entity';
import { paginate, PaginationOptions } from '../../common/utils/pagination.util';
import { UploadService } from '../lesson-contents/services/upload.service';
import { YoutubeUploadService } from '../lesson-contents/services/youtube-upload.service';
import { LessonsService } from '../lessons/lessons.service';
import { CourseFilters } from './courses.controller';
import { Enrollment } from '../enrollment/entities/enrollment.entity';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private courseRepository: Repository<Course>,
    @InjectRepository(CourseInstructor)
    private courseInstructorRepository: Repository<CourseInstructor>,
        private dataSource: DataSource,
    private uploadService: UploadService,
    private youtubeUploadService: YoutubeUploadService,
    private lessonsService: LessonsService,
  ) { }

  async importFromYoutubePlaylist(playlistUrl: string, user: User, courseId?: string) {
    const playlistId = this.youtubeUploadService.extractPlaylistId(playlistUrl);
    const metadata = await this.youtubeUploadService.getPlaylistMetadata(playlistId);
    const items = await this.youtubeUploadService.getPlaylistItems(playlistId);

    let course: Course;
    let startOrderIndex = 1;

    if (courseId) {
      const existingCourse = await this.courseRepository.findOne({ 
        where: { id: courseId },
        relations: ['lessons']
      });
      if (!existingCourse) throw new NotFoundException('Course not found');
      if (!(await this.teachesCourse(user.id, courseId))) {
        throw new ForbiddenException('You do not have permission to manage this course');
      }
      course = existingCourse;
      
      // Calculate next order index
      const maxOrderIndex = course.lessons.reduce((max, l) => Math.max(max, l.orderIndex), 0);
      startOrderIndex = maxOrderIndex + 1;

      // Update description if it was empty
      if (!course.description && metadata.description) {
        course.description = metadata.description;
        await this.courseRepository.save(course);
      }
    } else {
      // Create Course
      course = this.courseRepository.create({
        title: metadata.title,
        description: metadata.description,
        status: CourseStatus.DRAFT,
        level: ECourseLevel.BEGINNER,
        lessonQuestionCount: 0,
        lessonMaxAttempts: 3,
        lessonTimeLimitMin: 0,
        finalQuestionCount: 0,
        finalMaxAttempts: 3,
        finalTimeLimitMin: 0,
        passMark: 70,
      });

      course = await this.courseRepository.save(course);

      // Set instructor
      const courseInstructor = this.courseInstructorRepository.create({
        course,
        instructor: user,
        isOwner: true,
      });
      await this.courseInstructorRepository.save(courseInstructor);
    }

    // Create Lessons
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      await this.lessonsService.createFromYoutube(
        course.id,
        item.title,
        item.videoUrl,
        startOrderIndex + i,
        item.description
      );
    }

    return course;
  }

  async create(createCourseDto: CreateCourseDto, user: User, coverPhoto?: Express.Multer.File) {
    let coverPhotoUrl: string | undefined;
    if (coverPhoto) {
      coverPhotoUrl = await this.uploadService.uploadFile(coverPhoto, 'courses/covers');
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
      course.coverPhotoUrl = await this.uploadService.uploadFile(coverPhoto, 'courses/covers');
    }

    Object.assign(course, updateCourseDto);
    return await this.courseRepository.save(course);
  }

  async findPublic(options: PaginationOptions, filters: CourseFilters) {
    const queryBuilder = this.courseRepository.createQueryBuilder('course')
      .leftJoinAndSelect('course.courseInstructors', 'ci')
      .leftJoin('ci.instructor', 'instructor')
      .addSelect(['instructor.id', 'instructor.fullName', 'instructor.avatar', 'instructor.bio'])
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
      relations: {
        lessons: true,
      }
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const courseQuestions = await this.countCourseQuestions(course.id);

    // 1. Validate Total Course Questions for Final Exam
    if (courseQuestions < course.finalQuestionCount) {
      throw new BadRequestException(
        `Course needs at least ${course.finalQuestionCount} total questions for the final exam. Current: ${courseQuestions}`
      );
    }

    // 2. Validate and Auto-publish Lessons
    const draftLessons = course.lessons.filter(l => l.status === 'DRAFT');
    const failedLessons: string[] = [];

    const requiredQuestions = course.lessonQuestionCount * 2;

    for (const lesson of draftLessons) {
      const questionCount = await this.lessonsService.countQuestionsForLesson(lesson.id);

      console.log(`Lesson ${lesson.orderIndex}: `, questionCount, `questions found, ${requiredQuestions} required.`);

      if (questionCount < requiredQuestions) {
        failedLessons.push(`${lesson.title} (${questionCount}/${requiredQuestions} questions)`);
      }
    }

    if (failedLessons.length > 0) {
      throw new BadRequestException(
        `Some lessons do not have enough questions to go live: ${failedLessons.join(', ')}`
      );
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

    await this.lessonsService.bulkPublish(course.id, draftLessons.map(l => l.id));

    return await this.courseRepository.save(course);
  }

  async countCourseQuestions(courseId: string): Promise<number> {
    const count = await this.dataSource.getRepository('Question').count({ where: { course: { id: courseId }} });

    return count;
  }

  private async teachesCourse(userId: string, courseId: string) {
    return await this.courseInstructorRepository.exists({
      where: { course: { id: courseId }, instructor: { id: userId } },
    });
  }

  async findOne(id: string, user?: User) {
    const course = await this.courseRepository.findOne({
      where: { id },
      relations: ['courseInstructors', 'courseInstructors.instructor', 'lessons', 'lessons.contents'],
      order: { lessons: { orderIndex: 'ASC' } },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // req.user carries role names rather than Role entities
    const isAdmin = (user?.roles as unknown as string[] | undefined)?.includes(RoleName.ADMIN);
    if (user && (isAdmin || (await this.teachesCourse(user.id, id)))) {
      return course;
    }

    if (course.status !== CourseStatus.PUBLISHED) {
      const isEnrolled = user && (await this.dataSource.getRepository(Enrollment).exists({
        where: { student: { id: user.id }, course: { id } },
      }));
      if (!isEnrolled) throw new NotFoundException('Course not found');
    }

    // Lesson contents are only served through the enrolled-student lesson endpoint
    return {
      ...course,
      lessons: course.lessons
        .filter((lesson) => lesson.status === LessonStatus.PUBLISHED)
        .map(({ contents, ...lesson }) => lesson),
      courseInstructors: course.courseInstructors.map(({ id, isOwner, instructor }) => ({
        id,
        isOwner,
        instructor: {
          id: instructor.id,
          fullName: instructor.fullName,
          avatar: instructor.avatar,
          bio: instructor.bio,
        },
      })),
    };
  }

  async findAllPendingReview(options: PaginationOptions) {
    const queryBuilder = this.courseRepository.createQueryBuilder('course')
      .leftJoinAndSelect('course.courseInstructors', 'ci')
      .leftJoinAndSelect('ci.instructor', 'instructor')
      .where('course.status = :status', { status: CourseStatus.PENDING_REVIEW });

    return await paginate(queryBuilder, options);
  }

  async findAll(options: PaginationOptions, status?: CourseStatus) {
    const queryBuilder = this.courseRepository.createQueryBuilder('course')
      .leftJoinAndSelect('course.courseInstructors', 'ci')
      .leftJoinAndSelect('ci.instructor', 'instructor');

    if (status) {
      queryBuilder.andWhere('course.status = :status', { status });
    }

    return await paginate(queryBuilder, options);
  }

  async approveCourse(id: string) {
    const course = await this.courseRepository.findOne({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Lessons are published when the instructor submits the course, so without any
    // the course would open empty for students
    const hasPublishedLessons = await this.dataSource.getRepository(Lesson).exists({
      where: { course: { id }, status: LessonStatus.PUBLISHED },
    });
    if (!hasPublishedLessons) {
      throw new BadRequestException(
        'This course has no published lessons yet. Ask the instructor to submit it for review first.',
      );
    }

    course.status = CourseStatus.PUBLISHED;
    course.isPublished = true;
    course.publishedAt = new Date();

    return await this.courseRepository.save(course);
  }

  async rejectCourse(id: string, reason: string) {
    const course = await this.courseRepository.findOne({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    course.status = CourseStatus.REJECTED;
    course.isPublished = false;
    course.rejectionReason = reason;

    return await this.courseRepository.save(course);
  }

  async remove(id: string) {
    const course = await this.courseRepository.findOne({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    // Note: This might need to handle cascading deletes for lessons, enrollments, etc.
    // Assuming TypeORM cascade is set or we do it manually.
    await this.courseRepository.remove(course);
    return { success: true };
  }

  async getEnrolledStudents(courseId: string, options: PaginationOptions, search?: string) {
    const queryBuilder = this.courseRepository.manager.getRepository(Enrollment).createQueryBuilder('enrollment')
      .leftJoinAndSelect('enrollment.student', 'student')
      .where('enrollment.courseId = :courseId', { courseId });

    if (search) {
      queryBuilder.andWhere('(student.fullName ILIKE :search OR student.email ILIKE :search)', { search: `%${search}%` });
    }

    return await paginate(queryBuilder, options);
  }

  async getCourseAttempts(courseId: string) {
    return await this.courseInstructorRepository.manager.getRepository('AssessmentAttempt').find({
      where: { course: { id: courseId } },
      relations: ['student', 'lesson'],
      order: { createdAt: 'DESC' },
    });
  }

  async getCoursePreview(id: string) {
    const course = await this.courseRepository.findOne({
      where: { id },
      relations: ['lessons', 'lessons.contents', 'courseInstructors', 'courseInstructors.instructor'],
      order: { lessons: { orderIndex: 'ASC' } }
    });
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  async getCohortData(courseId: string) {
    const course = await this.courseRepository.findOne({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const enrollments = await this.dataSource.getRepository(Enrollment).find({
      where: { course: { id: courseId } },
      relations: ['student'],
      order: { enrolledAt: 'DESC' },
    });

    const attempts = (await this.dataSource.getRepository('AssessmentAttempt').find({
      where: { course: { id: courseId } },
      relations: ['student', 'lesson'],
      order: { createdAt: 'ASC' },
    })) as any[];

    const attemptsByStudent = new Map<string, any[]>();
    for (const att of attempts) {
      const studentId = att.student?.id;
      if (!studentId) continue;
      if (!attemptsByStudent.has(studentId)) {
        attemptsByStudent.set(studentId, []);
      }
      attemptsByStudent.get(studentId)!.push(att);
    }

    const roster = enrollments.map((e) => {
      const studentAttempts = attemptsByStudent.get(e.student.id) || [];
      const quizAttempts = studentAttempts
        .filter((a) => a.type === 'LESSON')
        .map((a) => ({
          id: a.id,
          lessonId: a.lesson?.id || null,
          lessonTitle: a.lesson?.title || null,
          score: a.score,
          passed: a.passed,
          attemptNumber: a.attemptNumber,
          submittedAt: a.submittedAt || a.createdAt,
        }));

      const finalAttempts = studentAttempts.filter((a) => a.type === 'FINAL');
      const lastFinalAttempt = finalAttempts.length > 0 ? finalAttempts[finalAttempts.length - 1] : null;

      const examStatus = {
        attempted: finalAttempts.length > 0,
        passed: finalAttempts.some((a) => a.passed),
        score: lastFinalAttempt ? lastFinalAttempt.score : null,
        attemptCount: finalAttempts.length,
        lastAttemptAt: lastFinalAttempt ? (lastFinalAttempt.submittedAt || lastFinalAttempt.createdAt) : null,
      };

      return {
        student: {
          id: e.student.id,
          fullName: e.student.fullName,
          email: e.student.email,
          avatar: (e.student as any).avatar || null,
          phoneNumber: e.student.phoneNumber || null,
        },
        enrolledAt: e.enrolledAt,
        progress: e.progress || 0,
        status: e.status,
        isPassed: e.isPassed,
        completedAt: e.completedAt || null,
        quizAttempts,
        examStatus,
      };
    });

    return {
      courseId,
      totalStudents: roster.length,
      roster,
    };
  }
}
