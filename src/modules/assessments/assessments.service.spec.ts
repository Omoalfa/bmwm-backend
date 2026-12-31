import { Test, TestingModule } from '@nestjs/testing';
import { AssessmentsService } from './assessments.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AssessmentAttempt } from './entities/assessment-attempt.entity';
import { AssessmentQuestion } from './entities/assessment-question.entity';
import { AssessmentAnswer } from './entities/assessment-answer.entity';
import { Question } from '../questions/entities/question.entity';
import { Course } from '../courses/entities/course.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { LessonCompletion } from '../enrollment/entities/lesson-completion.entity';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { CertificatesService } from '../certificates/certificates.service';
import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { EAssessmentType } from './dto/start-assessment.dto';

describe('AssessmentsService', () => {
  let service: AssessmentsService;
  let attemptRepo: any;
  let enrollmentRepo: any;
  let courseRepo: any;
  let lessonRepo: any;
  let questionRepo: any;
  let assessmentQuestionRepo: any;
  let assessmentAnswerRepo: any;

  const mockUser = { id: 'user-1', email: 'test@example.com' } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssessmentsService,
        {
          provide: getRepositoryToken(AssessmentAttempt),
          useValue: {
            count: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(AssessmentQuestion),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(AssessmentAnswer),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Question),
          useValue: {
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Course),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Lesson),
          useValue: {
            findOne: jest.fn(),
            count: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Enrollment),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(LessonCompletion),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            count: jest.fn(),
          },
        },
        { provide: EnrollmentService, useValue: { recalculateProgress: jest.fn() } },
        { provide: CertificatesService, useValue: { issueCertificate: jest.fn() } },
      ],
    }).compile();

    service = module.get<AssessmentsService>(AssessmentsService);
    attemptRepo = module.get(getRepositoryToken(AssessmentAttempt));
    enrollmentRepo = module.get(getRepositoryToken(Enrollment));
    courseRepo = module.get(getRepositoryToken(Course));
    lessonRepo = module.get(getRepositoryToken(Lesson));
    questionRepo = module.get(getRepositoryToken(Question));
    assessmentQuestionRepo = module.get(getRepositoryToken(AssessmentQuestion));
    assessmentAnswerRepo = module.get(getRepositoryToken(AssessmentAnswer));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('startAttempt', () => {
    it('should throw ForbiddenException if user is not enrolled', async () => {
      enrollmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.startAttempt(mockUser, { courseId: 'course-1', type: EAssessmentType.FINAL }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if course does not exist', async () => {
      enrollmentRepo.findOne.mockResolvedValue({});
      courseRepo.findOne.mockResolvedValue(null);

      await expect(
        service.startAttempt(mockUser, { courseId: 'course-1', type: EAssessmentType.FINAL }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if max attempts reached', async () => {
      enrollmentRepo.findOne.mockResolvedValue({});
      courseRepo.findOne.mockResolvedValue({ id: 'course-1', finalMaxAttempts: 3 });
      attemptRepo.count.mockResolvedValue(3);

      await expect(
        service.startAttempt(mockUser, { courseId: 'course-1', type: EAssessmentType.FINAL }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('submitAttempt', () => {
    it('should throw NotFoundException if attempt not found', async () => {
      attemptRepo.findOne.mockResolvedValue(null);

      await expect(
        service.submitAttempt(mockUser, 'attempt-1', { answers: [] }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if already submitted', async () => {
      attemptRepo.findOne.mockResolvedValue({ submittedAt: new Date() });

      await expect(
        service.submitAttempt(mockUser, 'attempt-1', { answers: [] }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
