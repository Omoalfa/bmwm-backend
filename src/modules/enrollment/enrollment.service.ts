import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Enrollment } from './entities/enrollment.entity';
import { paginate, PaginationOptions } from '../../common/utils/pagination.util';

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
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

  async isStudentEnrolled(userId: string, courseId: string): Promise<boolean> {
    const count = await this.enrollmentRepository.count({
      where: { student: { id: userId }, course: { id: courseId } },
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
}
