import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { AssessmentAttempt } from './entities/assessment-attempt.entity';
import { AssessmentQuestion } from './entities/assessment-question.entity';
import { AssessmentAnswer } from './entities/assessment-answer.entity';
import { Question } from '../questions/entities/question.entity';
import { Course } from '../courses/entities/course.entity';
import { Lesson } from '../lessons/entities/lesson.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { User } from '../users/entities/user.entity';
import { StartAssessmentDto, EAssessmentType } from './dto/start-assessment.dto';
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';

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
    private readonly dataSource: DataSource,
  ) { }

  async startAttempt(user: User, dto: StartAssessmentDto) {
    const { courseId, lessonId, type } = dto;

    // 1. Check Enrollment
    const enrollment = await this.enrollmentRepository.findOne({
      where: { student: { id: user.id }, course: { id: courseId } },
    });
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course.');
    }

    const course = await this.courseRepository.findOne({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    // 2. Prerequisite Checks
    if (type === EAssessmentType.LESSON) {
      if (!lessonId) throw new BadRequestException('Lesson ID is required for lesson quiz.');

      const lesson = await this.lessonRepository.findOne({
        where: { id: lessonId },
        order: { orderIndex: 'ASC' }
      });
      if (!lesson) throw new NotFoundException('Lesson not found');

      // Check if previous lesson quiz is passed
      const previousLesson = await this.lessonRepository.findOne({
        where: { course: { id: courseId }, orderIndex: lesson.orderIndex - 1 },
      });

      if (previousLesson) {
        const attemptedPrevious = await this.attemptRepository.findOne({
          where: { student: { id: user.id }, lesson: { id: previousLesson.id } },
        });
        if (!attemptedPrevious) {
          throw new ForbiddenException('You must attempt the previous lesson quiz first.');
        }
      }
    } else {
      // Final Exam: Check if all lessons are completed
      const totalLessons = await this.lessonRepository.count({ where: { course: { id: courseId } } });
      const completedLessons = await this.dataSource.query(
        `SELECT COUNT(*) FROM lesson_completions WHERE "usersId" = $1 AND "lessonsId" IN (SELECT id FROM lessons WHERE "courseId" = $2)`,
        [user.id, courseId]
      );

      if (parseInt(completedLessons[0].count) < totalLessons) {
        throw new ForbiddenException('You must complete all lessons before taking the final exam.');
      }
    }

    // 3. Check Max Attempts
    const maxAttempts = type === EAssessmentType.LESSON ? course.lessonMaxAttempts : course.finalMaxAttempts;
    const currentAttempts = await this.attemptRepository.count({
      where: {
        student: { id: user.id },
        course: { id: courseId },
        lesson: lessonId ? { id: lessonId } : undefined,
        type
      },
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
      relations: ['course', 'lesson'],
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

    const score = (correctCount / assessmentQuestions.length) * 100;
    attempt.score = score;
    attempt.submittedAt = new Date();
    attempt.passed = score >= attempt.course.passMark;

    await this.attemptRepository.save(attempt);

    // If passed and it was a lesson, mark lesson as completed
    if (attempt.passed && attempt.lesson) {
      await this.markLessonAsCompleted(user.id, attempt.lesson.id);
    }

    return {
      score,
      passed: attempt.passed,
      correctCount,
      totalQuestions: assessmentQuestions.length,
    };
  }

  private async markLessonAsCompleted(userId: string, lessonId: string) {
    await this.dataSource.query(
      `INSERT INTO lesson_completions ("usersId", "lessonsId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [userId, lessonId]
    );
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
