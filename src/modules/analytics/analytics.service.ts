import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Course, CourseStatus } from '../courses/entities/course.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { AssessmentAttempt } from '../assessments/entities/assessment-attempt.entity';
import { CourseInstructor } from '../courses/entities/course-instructor.entity';
import { Lesson } from '../lessons/entities/lesson.entity';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(AssessmentAttempt)
    private readonly attemptRepository: Repository<AssessmentAttempt>,
    @InjectRepository(CourseInstructor)
    private readonly instructorRepository: Repository<CourseInstructor>,
    private readonly dataSource: DataSource,
  ) { }

  async getInstructorStats(instructorId: string) {
    // 1. Get all courses owned by this instructor
    const ownedCourseIds = (await this.instructorRepository.find({
      where: { instructor: { id: instructorId }, isOwner: true },
      relations: ['course'],
    })).map(ci => ci.course.id);

    if (ownedCourseIds.length === 0) {
      return {
        totalStudents: 0,
        totalRevenue: 0,
        coursesCount: 0,
        coursePerformance: [],
      };
    }

    // 2. Aggregate stats
    const stats = await this.enrollmentRepository
      .createQueryBuilder('enrollment')
      .innerJoin('enrollment.course', 'course')
      .where('course.id IN (:...ids)', { ids: ownedCourseIds })
      .select('COUNT(DISTINCT enrollment.studentId)', 'totalStudents')
      .addSelect('SUM(course.price)', 'totalRevenue')
      .getRawOne();

    // 3. Performance per course
    const coursePerformance = await this.courseRepository
      .createQueryBuilder('course')
      .leftJoin('enrollments', 'enrollment', 'enrollment.courseId = course.id')
      .where('course.id IN (:...ids)', { ids: ownedCourseIds })
      .select('course.id', 'id')
      .addSelect('course.title', 'title')
      .addSelect('COUNT(enrollment.id)', 'studentsCount')
      .addSelect('SUM(course.price)', 'revenue')
      .groupBy('course.id')
      .getRawMany();

    return {
      totalStudents: parseInt(stats.totalStudents) || 0,
      totalRevenue: parseInt(stats.totalRevenue) || 0,
      coursesCount: ownedCourseIds.length,
      coursePerformance,
    };
  }

  async getStudentStats(studentId: string) {
    // 1. Total Enrollments
    const enrolledCourses = await this.enrollmentRepository.count({
      where: { student: { id: studentId } },
    });

    // 2. Courses Completed (Passed Final Exam)
    const coursesCompleted = await this.attemptRepository.count({
      where: {
        student: { id: studentId },
        type: 'FINAL',
        passed: true,
      },
    });

    // 3. Completed Lessons Count
    let lessonsCompleted = 0;
    try {
      const completedLessons = await this.dataSource.query(
        `SELECT COUNT(*) FROM lesson_completions WHERE "usersId" = $1`,
        [studentId]
      );
      lessonsCompleted = parseInt(completedLessons[0].count) || 0;
    } catch (e) {
      // If table doesn't exist yet, it's 0
    }

    return {
      enrolledCourses,
      coursesCompleted,
      lessonsCompleted,
      certificatesEarned: coursesCompleted, // Placeholder as requested
    };
  }

  async getAdminStats() {
    const totalStudents = await this.enrollmentRepository
      .createQueryBuilder('enrollment')
      .select('COUNT(DISTINCT enrollment.studentId)', 'count')
      .getRawOne();

    const totalInstructors = await this.instructorRepository.count({
      where: { isOwner: true }
    });

    const activeCourses = await this.courseRepository.count({
      where: { isPublished: true }
    });

    const totalRevenue = await this.enrollmentRepository
      .createQueryBuilder('enrollment')
      .innerJoin('enrollment.course', 'course')
      .select('SUM(course.price)', 'total')
      .getRawOne();

    const pendingApprovals = await this.dataSource.getRepository('InstructorProfile').count({
      where: { status: 'PENDING' }
    });

    const pendingCourses = await this.courseRepository.count({
      where: { status: CourseStatus.PENDING_REVIEW }
    });

    return {
      totalStudents: parseInt(totalStudents.count) || 0,
      totalInstructors,
      activeCourses,
      totalRevenue: parseInt(totalRevenue.total) || 0,
      pendingApprovals,
      pendingCourses,
    };
  }
}
