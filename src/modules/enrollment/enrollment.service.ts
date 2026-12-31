import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Enrollment } from './entities/enrollment.entity';
import { LessonCompletion } from './entities/lesson-completion.entity';
import { paginate, PaginationOptions } from '../../common/utils/pagination.util';
import { Lesson, LessonStatus } from '../lessons/entities/lesson.entity';
import { CourseInstructor } from '../courses/entities/course-instructor.entity';
import { RoleName } from '../users/entities/role.entity';
import { AssessmentAttempt } from '../assessments/entities/assessment-attempt.entity';

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(LessonCompletion)
    private readonly lessonCompletionRepository: Repository<LessonCompletion>,
    @InjectRepository(AssessmentAttempt)
    private readonly attemptRepository: Repository<AssessmentAttempt>,
  ) { }

  async enrollStudent(userId: string, courseId: string) {
    const existing = await this.enrollmentRepository.findOne({
      where: { student: { id: userId }, course: { id: courseId } },
    });

    if (existing) {
      return existing;
    }

    const enrollment = this.enrollmentRepository.create({
      student: { id: userId } as any,
      course: { id: courseId } as any,
    });

    return await this.enrollmentRepository.save(enrollment);
  }

  async isStudentEnrolled(userId: string, courseId: string, status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED' = 'ACTIVE'): Promise<boolean> {
    const count = await this.enrollmentRepository.count({
      where: { student: { id: userId }, course: { id: courseId }, status },
    });
    return count > 0;
  }

  async getUserEnrollments(userId: string, options: PaginationOptions) {
    const queryBuilder = this.enrollmentRepository.createQueryBuilder('enrollment')
      .leftJoinAndSelect('enrollment.course', 'course')
      .where('enrollment.studentId = :userId', { userId });

    return await paginate(queryBuilder, options);
  }

  async getLastAccessedEnrollment(userId: string) {
    return await this.enrollmentRepository.findOne({
      where: { student: { id: userId } },
      relations: ['course', 'currentLesson'],
      order: { updatedAt: 'DESC' },
    });
  }

  async getEnrollmentByCourse(userId: string, courseId: string) {
    return await this.enrollmentRepository.findOne({
      where: { student: { id: userId }, course: { id: courseId } },
      relations: ['course', 'currentLesson', 'student'],
      order: { attemptNumber: 'DESC' },
    });
  }

  async recalculateProgress(userId: string, courseId: string): Promise<number> {
    const enrollment = await this.enrollmentRepository.findOne({
      where: { student: { id: userId }, course: { id: courseId }, status: 'ACTIVE' },
    });

    if (!enrollment) return 0;

    const totalLessons = await this.lessonRepository.count({
      where: { course: { id: courseId }, status: LessonStatus.PUBLISHED },
    });

    if (totalLessons === 0) return 0;

    const completedCount = await this.lessonCompletionRepository.count({
      where: { enrollment: { id: enrollment.id }, lesson: { status: LessonStatus.PUBLISHED } },
    });

    const progress = Math.round((completedCount / totalLessons) * 100);

    await this.enrollmentRepository.update(
      { id: enrollment.id },
      { progress }
    );

    return progress;
  }

  async resetCourse(userId: string, courseId: string) {
    const current = await this.enrollmentRepository.findOne({
      where: { student: { id: userId }, course: { id: courseId }, status: 'COMPLETED' },
      order: { attemptNumber: 'DESC' },
    });

    if (!current) {
      // Try to find ACTIVE one if they want to reset halfway
      const active = await this.enrollmentRepository.findOne({
        where: { student: { id: userId }, course: { id: courseId }, status: 'ACTIVE' },
      });
      if (!active) throw new NotFoundException('No enrollment found to reset.');
      
      // If it's active, we can still archive it and start over
      active.status = 'ARCHIVED';
      await this.enrollmentRepository.save(active);

      const newEnrollment = this.enrollmentRepository.create({
        student: { id: userId } as any,
        course: { id: courseId } as any,
        attemptNumber: active.attemptNumber + 1,
        status: 'ACTIVE',
      });
      return await this.enrollmentRepository.save(newEnrollment);
    }

    // Archive completed one
    current.status = 'ARCHIVED';
    await this.enrollmentRepository.save(current);

    const newEnrollment = this.enrollmentRepository.create({
      student: { id: userId } as any,
      course: { id: courseId } as any,
      attemptNumber: current.attemptNumber + 1,
      status: 'ACTIVE',
    });

    return await this.enrollmentRepository.save(newEnrollment);
  }

  async getReportData(enrollmentId: string, user: { id: string; roles: string[] }) {
    const enrollment = await this.enrollmentRepository.findOne({
      where: { id: enrollmentId },
      relations: ['student', 'course'],
    });

    if (!enrollment) throw new NotFoundException('Enrollment not found');

    if (enrollment.student.id !== user.id && !user.roles.includes(RoleName.ADMIN)) {
      const teachesCourse = await this.enrollmentRepository.manager.exists(CourseInstructor, {
        where: { course: { id: enrollment.course.id }, instructor: { id: user.id } },
      });
      if (!teachesCourse) throw new ForbiddenException('You cannot view this report');
    }

    const lessons = await this.lessonRepository.find({
      where: { course: { id: enrollment.course.id } },
      order: { orderIndex: 'ASC' },
    });

    const lessonsData: { title: string; score: number | null; passed: boolean }[] = [];
    for (const lesson of lessons) {
      const bestAttempt = await this.attemptRepository.findOne({
        where: { enrollment: { id: enrollmentId }, lesson: { id: lesson.id }, type: 'LESSON' },
        order: { score: 'DESC' },
      });

      lessonsData.push({
        title: lesson.title,
        score: bestAttempt ? bestAttempt.score : null,
        passed: bestAttempt ? bestAttempt.passed : false,
      });
    }

    const finalExam = await this.attemptRepository.findOne({
      where: { enrollment: { id: enrollmentId }, type: 'FINAL' },
      order: { score: 'DESC' },
    });

    return {
      studentName: enrollment.student.fullName,
      courseTitle: enrollment.course.title,
      isPassed: enrollment.isPassed,
      completedAt: enrollment.completedAt,
      progress: enrollment.progress,
      lessons: lessonsData,
      finalExamScore: finalExam ? finalExam.score : null,
    };
  }
}
