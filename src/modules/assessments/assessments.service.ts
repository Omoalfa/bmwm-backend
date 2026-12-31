import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { AssessmentAttempt } from './entities/assessment-attempt.entity';
import { AssessmentQuestion } from './entities/assessment-question.entity';
import { AssessmentAnswer } from './entities/assessment-answer.entity';
import { Question } from '../questions/entities/question.entity';
import { Course } from '../courses/entities/course.entity';
import { Lesson, LessonStatus } from '../lessons/entities/lesson.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { LessonCompletion } from '../enrollment/entities/lesson-completion.entity';
import { User } from '../users/entities/user.entity';
import { StartAssessmentDto, EAssessmentType } from './dto/start-assessment.dto';
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { CertificatesService } from '../certificates/certificates.service';

@Injectable()
export class AssessmentsService {
  constructor(
    @InjectRepository(AssessmentAttempt)
    private readonly attemptRepository: Repository<AssessmentAttempt>,
    @InjectRepository(AssessmentQuestion)
    private readonly assessmentQuestionRepository: Repository<AssessmentQuestion>,
    @InjectRepository(AssessmentAnswer)
    private readonly assessmentAnswerRepository: Repository<AssessmentAnswer>,
    @InjectRepository(Question)
    private readonly questionRepository: Repository<Question>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(LessonCompletion)
    private readonly lessonCompletionRepository: Repository<LessonCompletion>,
    private readonly enrollmentService: EnrollmentService,
    private readonly certificatesService: CertificatesService,
  ) { }

  async startAttempt(user: User, dto: StartAssessmentDto) {
    const { courseId, lessonId, type } = dto;

    // 1. Check Enrollment
    const enrollment = await this.enrollmentRepository.findOne({
      where: { student: { id: user.id }, course: { id: courseId }, status: 'ACTIVE' },
    });
    if (!enrollment) {
      throw new ForbiddenException('You do not have an active enrollment in this course.');
    }

    const course = await this.courseRepository.findOne({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    // 2. Prerequisite Checks
    if (type === EAssessmentType.LESSON) {
      if (!lessonId) throw new BadRequestException('Lesson ID is required for lesson quiz.');

      const lesson = await this.lessonRepository.findOne({
        where: { id: lessonId, course: { id: courseId }, status: LessonStatus.PUBLISHED },
      });
      if (!lesson) throw new NotFoundException('Lesson not found');

      // The previous lesson's quiz must have been attempted in this enrollment
      const previousLesson = await this.lessonRepository.findOne({
        where: { course: { id: courseId }, orderIndex: LessThan(lesson.orderIndex), status: LessonStatus.PUBLISHED },
        order: { orderIndex: 'DESC' },
      });

      if (previousLesson) {
        const attemptedPrevious = await this.attemptRepository.findOne({
          where: { enrollment: { id: enrollment.id }, lesson: { id: previousLesson.id } },
        });
        if (!attemptedPrevious) {
          throw new ForbiddenException('You must attempt the previous lesson quiz first.');
        }
      }
    } else {
      // Final Exam: Check if course is ongoing
      if (course.isOngoing) {
        throw new ForbiddenException('The final exam is not yet available for this ongoing course. More lessons are being added!');
      }

      // Check if all lessons are completed in THIS enrollment attempt
      const totalLessons = await this.lessonRepository.count({
        where: { course: { id: courseId }, status: LessonStatus.PUBLISHED },
      });
      const completedLessons = await this.lessonCompletionRepository.count({
        where: { enrollment: { id: enrollment.id }, lesson: { status: LessonStatus.PUBLISHED } },
      });

      if (completedLessons < totalLessons) {
        throw new ForbiddenException('You must complete all lessons in this attempt before taking the final exam.');
      }
    }

    // 3. Check Max Attempts
    const maxAttempts = type === EAssessmentType.LESSON ? course.lessonMaxAttempts : course.finalMaxAttempts;
    const currentAttempts = await this.attemptRepository.count({
      where: type === EAssessmentType.LESSON
        // Lesson attempts start afresh when a course is reset; final exam attempts do not
        ? { enrollment: { id: enrollment.id }, lesson: { id: lessonId }, type }
        : { student: { id: user.id }, course: { id: courseId }, type },
    });

    if (currentAttempts >= maxAttempts) {
      throw new BadRequestException('Maximum attempts reached.');
    }

    // 4. Select and Shuffle Questions
    const questionPool = await this.questionRepository.find({
      where: { course: { id: courseId }, ...(lessonId ? { lesson: { id: lessonId } } : {}) },
    });

    const requiredCount = type === EAssessmentType.LESSON ? course.lessonQuestionCount : course.finalQuestionCount;
    const selectedQuestions = this.shuffleArray(questionPool).slice(0, requiredCount);

    if (selectedQuestions.length === 0) {
      throw new BadRequestException('No questions available for this assessment.');
    }

    // 5. Create Attempt
    const attempt = this.attemptRepository.create({
      student: user,
      course: course,
      enrollment: enrollment,
      lesson: lessonId ? { id: lessonId } : undefined,
      type,
      attemptNumber: currentAttempts + 1,
      startedAt: new Date(),
    });

    const savedAttempt = await this.attemptRepository.save(attempt);

    // 6. Create AssessmentQuestions (Shuffled Options Snapshot)
    const assessmentQuestions = selectedQuestions.map((q, idx) => {
      const shuffledOptions = q.options ? this.shuffleArray([...q.options]) : [];
      return this.assessmentQuestionRepository.create({
        attempt: savedAttempt,
        question: q,
        optionsSnapshot: shuffledOptions,
        orderIndex: idx,
      });
    });

    await this.assessmentQuestionRepository.save(assessmentQuestions);

    return {
      attemptId: savedAttempt.id,
      questions: assessmentQuestions.map(aq => ({
        id: aq.id,
        text: aq.question.text,
        type: aq.question.type,
        options: aq.optionsSnapshot,
        allowMultiple: aq.question.allowMultiple,
      })),
      timeLimit: type === EAssessmentType.LESSON ? course.lessonTimeLimitMin : course.finalTimeLimitMin,
    };
  }

  async submitAttempt(user: User, attemptId: string, dto: SubmitAssessmentDto) {
    const attempt = await this.attemptRepository.findOne({
      where: { id: attemptId, student: { id: user.id } },
      relations: ['course', 'lesson', 'enrollment'],
    });

    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.submittedAt) throw new BadRequestException('Attempt already submitted');

    const assessmentQuestions = await this.assessmentQuestionRepository.find({
      where: { attempt: { id: attemptId } },
      relations: ['question'],
    });

    let correctCount = 0;
    const answersToSave: AssessmentAnswer[] = [];

    for (const aq of assessmentQuestions) {
      const userAnswer = dto.answers.find(a => a.questionId === aq.id);
      const submitted = userAnswer ? userAnswer.submittedAnswers : [];

      const isCorrect = this.isAnswerCorrect(aq.question.correctAnswers, submitted);
      if (isCorrect) correctCount++;

      answersToSave.push(this.assessmentAnswerRepository.create({
        assessmentQuestion: aq,
        submittedAnswers: submitted,
        isCorrect,
      }));
    }

    await this.assessmentAnswerRepository.save(answersToSave);

    const score = Math.round((correctCount / assessmentQuestions.length) * 1000) / 10;
    attempt.score = score;
    attempt.submittedAt = new Date();
    attempt.passed = score >= attempt.course.passMark;

    await this.attemptRepository.save(attempt);

    const enrollment = attempt.enrollment;

    // If passed and it was a lesson, mark lesson as completed
    if (attempt.passed && attempt.lesson && enrollment) {
      await this.markLessonAsCompleted(enrollment, attempt.lesson.id);
      await this.enrollmentService.recalculateProgress(user.id, attempt.course.id);
    }

    // Handle Final Exam completion
    if (attempt.type === 'FINAL' && enrollment) {
      enrollment.isCompleted = true;
      enrollment.completedAt = new Date();
      enrollment.isPassed = attempt.passed;
      enrollment.status = 'COMPLETED';
      await this.enrollmentRepository.save(enrollment);

      if (attempt.passed) {
        await this.certificatesService.issueCertificate(
          user,
          attempt.course,
          `${score.toFixed(1)}%`,
        );
      }
    }

    return {
      score,
      passed: attempt.passed,
      correctCount,
      totalQuestions: assessmentQuestions.length,
    };
  }

  private async markLessonAsCompleted(enrollment: Enrollment, lessonId: string) {
    const existing = await this.lessonCompletionRepository.findOne({
      where: { enrollment: { id: enrollment.id }, lesson: { id: lessonId } },
    });

    if (!existing) {
      const completion = this.lessonCompletionRepository.create({
        enrollment,
        lesson: { id: lessonId } as any,
      });
      await this.lessonCompletionRepository.save(completion);
    }
  }

  private isAnswerCorrect(correct: string[], submitted: string[]): boolean {
    if (correct.length !== submitted.length) return false;
    const sortedCorrect = [...correct].sort();
    const sortedSubmitted = [...submitted].sort();
    return sortedCorrect.every((val, index) => val === sortedSubmitted[index]);
  }

  private shuffleArray<T>(array: T[]): T[] {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
}
