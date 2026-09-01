import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { Certificate } from './entities/certificate.entity';
import { User } from '../users/entities/user.entity';
import { Course } from '../courses/entities/course.entity';
import { randomBytes, randomUUID } from 'crypto';

@Injectable()
export class CertificatesService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Certificate)
    private readonly certificateRepository: Repository<Certificate>,
  ) {}

  async issueCertificate(user: User, course: Course, grade?: string): Promise<Certificate> {
    let cert = await this.certificateRepository.findOne({
      where: { student: { id: user.id }, course: { id: course.id } },
      relations: ['student', 'course'],
    });

    if (!cert) {
      const certificateNumber = `CERT-${randomUUID().split('-')[0].toUpperCase()}`;
      const verificationToken = randomBytes(16).toString('hex');
      cert = this.certificateRepository.create({
        student: user,
        course: course,
        certificateNumber,
        verificationToken,
        grade,
        issueDate: new Date(),
      });
      await this.certificateRepository.save(cert);
    } else if (grade && cert.grade !== grade) {
      cert.grade = grade;
      await this.certificateRepository.save(cert);
    }

    return cert;
  }

  async getMyCertificates(userId: string) {
    const enrollments = await this.enrollmentRepository.find({
      where: {
        student: { id: userId },
        status: 'COMPLETED',
      },
      relations: ['course', 'student', 'course.courseInstructors', 'course.courseInstructors.instructor'],
      order: { completedAt: 'DESC' },
    });

    return enrollments.map((e) => {
      const certCode = `CERT-${e.id.split('-')[0].toUpperCase()}`;
      const primaryInstructor =
        e.course.courseInstructors?.find((ci) => ci.isOwner)?.instructor?.fullName ||
        'Baytul Mutūn Academic Board';

      return {
        id: e.id,
        certificateId: certCode,
        enrollmentId: e.id,
        courseId: e.course.id,
        courseTitle: e.course.title,
        courseDescription: e.course.description,
        level: e.course.level,
        studentName: e.student?.fullName || 'Student of Knowledge',
        studentEmail: e.student?.email,
        completedAt: e.completedAt || e.updatedAt,
        isPassed: e.isPassed,
        progress: e.progress,
        passMark: e.course.passMark,
        instructorName: primaryInstructor,
        verificationUrl: `/verify-certificate?id=${e.id}`,
      };
    });
  }

  async verifyCertificate(certIdOrEnrollmentId: string) {
    const cleanId = certIdOrEnrollmentId.replace(/^CERT-/i, '');

    const enrollments = await this.enrollmentRepository.find({
      where: { status: 'COMPLETED' },
      relations: ['course', 'student', 'course.courseInstructors', 'course.courseInstructors.instructor'],
    });

    const found = enrollments.find(
      (e) =>
        e.id.toLowerCase() === cleanId.toLowerCase() ||
        e.id.split('-')[0].toLowerCase() === cleanId.toLowerCase()
    );

    if (found) {
      const certCode = `CERT-${found.id.split('-')[0].toUpperCase()}`;
      const primaryInstructor =
        found.course.courseInstructors?.find((ci) => ci.isOwner)?.instructor?.fullName ||
        'Baytul Mutūn Academic Board';

      return {
        valid: true,
        certificateId: certCode,
        enrollmentId: found.id,
        studentName: found.student?.fullName || 'Student of Knowledge',
        courseTitle: found.course.title,
        courseDescription: found.course.description,
        level: found.course.level,
        completedAt: found.completedAt || found.updatedAt,
        isPassed: found.isPassed,
        passMark: found.course.passMark,
        instructorName: primaryInstructor,
        issuer: 'Baytul Mutūn Islamic Academy',
      };
    }

    const cert = await this.certificateRepository.findOne({
      where: [
        { certificateNumber: certIdOrEnrollmentId.toUpperCase() },
        { certificateNumber: `CERT-${cleanId.toUpperCase()}` },
        { verificationToken: certIdOrEnrollmentId },
      ],
      relations: ['course', 'student', 'course.courseInstructors', 'course.courseInstructors.instructor'],
    });

    if (!cert) {
      throw new NotFoundException('Certificate not found or invalid verification code.');
    }

    const primaryInstructor =
      cert.course?.courseInstructors?.find((ci) => ci.isOwner)?.instructor?.fullName ||
      'Baytul Mutūn Academic Board';

    return {
      valid: true,
      certificateId: cert.certificateNumber,
      enrollmentId: cert.id,
      studentName: cert.student?.fullName || 'Student of Knowledge',
      courseTitle: cert.course?.title,
      courseDescription: cert.course?.description,
      level: cert.course?.level,
      completedAt: cert.issueDate || cert.createdAt,
      isPassed: true,
      passMark: cert.course?.passMark,
      instructorName: primaryInstructor,
      issuer: 'Baytul Mutūn Islamic Academy',
    };
  }
}

