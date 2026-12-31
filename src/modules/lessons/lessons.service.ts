import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, IsNull } from 'typeorm';
import { Lesson, LessonStatus } from './entities/lesson.entity';
import { LessonContent } from '../lesson-contents/entities/lesson-content.entity';
import { Course, CourseStatus } from '../courses/entities/course.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { LessonCompletion } from '../enrollment/entities/lesson-completion.entity';
import { AssessmentAttempt } from '../assessments/entities/assessment-attempt.entity';
import { Question } from '../questions/entities/question.entity';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { LessonContentsService } from '../lesson-contents/lesson-contents.service';
import { UploadService } from '../lesson-contents/services/upload.service';
import { YoutubeUploadService } from '../lesson-contents/services/youtube-upload.service';
import { paginate, PaginationOptions } from '../../common/utils/pagination.util';

@Injectable()
export class LessonsService {
  constructor(
    @InjectRepository(Lesson)
    private lessonRepository: Repository<Lesson>,
    private dataSource: DataSource,
    private lessonContentsService: LessonContentsService,
    private uploadService: UploadService,
    private youtubeUploadService: YoutubeUploadService,
  ) { }

  async createFromYoutube(courseId: string, title: string, youtubeUrl: string, orderIndex: number, description?: string) {
    const lesson = this.lessonRepository.create({
      title,
      description,
      orderIndex,
      availableContentTypes: ['VIDEO'],
      course: { id: courseId } as Course,
    });

    const savedLesson = await this.lessonRepository.save(lesson);

    await this.lessonContentsService.createContent(savedLesson, 'VIDEO', youtubeUrl);

    return savedLesson;
  }

  async publishLesson(courseId: string, id: string) {
    const lesson = await this.lessonRepository.findOne({
      where: { id, course: { id: courseId } },
      relations: ['course', 'questions'],
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    const requiredQuestions = lesson.course.lessonQuestionCount * 2;
    if (lesson.questions.length < requiredQuestions) {
      throw new BadRequestException(
        `This lesson requires at least ${requiredQuestions} questions to be published. Current: ${lesson.questions.length}`,
      );
    }

    lesson.status = LessonStatus.PUBLISHED;
    return await this.lessonRepository.save(lesson);
  }

  async create(courseId: string, createLessonDto: CreateLessonDto, files: {
    videoFile?: Express.Multer.File[],
    audioFile?: Express.Multer.File[],
    documentFile?: Express.Multer.File[]
  }) {
    if (!createLessonDto.videoUrl && !files.videoFile?.[0] && !files.audioFile?.[0] && !files.documentFile?.[0]) {
      throw new BadRequestException('At least one content (Video URL, Video file, Audio, or Document) is required');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Auto-generate orderIndex
      const lastLesson = await queryRunner.manager.getRepository(Lesson).findOne({
        where: { course: { id: courseId } },
        order: { orderIndex: 'DESC' },
      });
      const orderIndex = lastLesson ? lastLesson.orderIndex + 1 : 1;

      const availableTypes: string[] = [];
      if (files.videoFile?.[0] || createLessonDto.videoUrl) availableTypes.push('VIDEO');
      if (files.audioFile?.[0]) availableTypes.push('AUDIO');
      if (files.documentFile?.[0]) availableTypes.push('DOCUMENT');

      const lesson = this.lessonRepository.create({
        title: createLessonDto.title,
        description: createLessonDto.description,
        orderIndex,
        availableContentTypes: availableTypes,
        course: { id: courseId } as Course,
      });

      const savedLesson = await queryRunner.manager.save(lesson);

      if (files.videoFile?.[0]) {
        const videoUrl = await this.youtubeUploadService.uploadVideo(
          files.videoFile[0],
          savedLesson.title,
          `Video for lesson: ${savedLesson.title}`
        );
        await this.lessonContentsService.createContent(savedLesson, 'VIDEO', videoUrl, queryRunner.manager);
      } else if (createLessonDto.videoUrl) {
        await this.lessonContentsService.createContent(savedLesson, 'VIDEO', createLessonDto.videoUrl, queryRunner.manager);
      }

      if (files.audioFile?.[0]) {
        const audioUrl = await this.uploadService.uploadFile(files.audioFile[0], `lessons/${savedLesson.id}/audio`);
        await this.lessonContentsService.createContent(savedLesson, 'AUDIO', audioUrl, queryRunner.manager);
      }

      if (files.documentFile?.[0]) {
        const docUrl = await this.uploadService.uploadFile(files.documentFile[0], `lessons/${savedLesson.id}/docs`);
        await this.lessonContentsService.createContent(savedLesson, 'DOCUMENT', docUrl, queryRunner.manager);
      }

      await queryRunner.commitTransaction();
      return savedLesson;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async update(courseId: string, id: string, updateLessonDto: UpdateLessonDto, files: {
    videoFile?: Express.Multer.File[],
    audioFile?: Express.Multer.File[],
    documentFile?: Express.Multer.File[]
  }) {
    const lesson = await this.findOne(id, courseId);
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      if (updateLessonDto.title) lesson.title = updateLessonDto.title;
      if (updateLessonDto.description !== undefined) lesson.description = updateLessonDto.description;
      if (updateLessonDto.orderIndex !== undefined) lesson.orderIndex = updateLessonDto.orderIndex;

      const availableTypes = new Set(lesson.availableContentTypes || []);
      if (files.videoFile?.[0] || updateLessonDto.videoUrl) availableTypes.add('VIDEO');
      if (files.audioFile?.[0]) availableTypes.add('AUDIO');
      if (files.documentFile?.[0]) availableTypes.add('DOCUMENT');

      lesson.availableContentTypes = Array.from(availableTypes);
      const savedLesson = await queryRunner.manager.save(lesson);

      if (files.videoFile?.[0]) {
        const videoUrl = await this.youtubeUploadService.uploadVideo(
          files.videoFile[0],
          savedLesson.title,
          `Updated video for lesson: ${savedLesson.title}`
        );
        // Find and update or create
        await this.updateOrCreateContent(savedLesson, 'VIDEO', videoUrl, queryRunner.manager);
      } else if (updateLessonDto.videoUrl) {
        await this.updateOrCreateContent(savedLesson, 'VIDEO', updateLessonDto.videoUrl, queryRunner.manager);
      }

      if (files.audioFile?.[0]) {
        const audioUrl = await this.uploadService.uploadFile(files.audioFile[0], `lessons/${savedLesson.id}/audio`);
        await this.updateOrCreateContent(savedLesson, 'AUDIO', audioUrl, queryRunner.manager);
      }

      if (files.documentFile?.[0]) {
        const docUrl = await this.uploadService.uploadFile(files.documentFile[0], `lessons/${savedLesson.id}/docs`);
        await this.updateOrCreateContent(savedLesson, 'DOCUMENT', docUrl, queryRunner.manager);
      }

      await queryRunner.commitTransaction();
      return savedLesson;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  private async updateOrCreateContent(lesson: Lesson, type: 'VIDEO' | 'AUDIO' | 'DOCUMENT', url: string, manager: any) {
    let content = await manager.getRepository(LessonContent).findOne({
      where: { lesson: { id: lesson.id }, type }
    });

    if (content) {
      content.sourceUrl = url;
    } else {
      content = manager.getRepository('LessonContent').create({
        lesson,
        type,
        sourceUrl: url,
      });
    }
    await manager.save(content);
  }

  async reorder(courseId: string, id: string, newOrder: number) {
    const lesson = await this.findOne(id, courseId);
    lesson.orderIndex = newOrder;
    return await this.lessonRepository.save(lesson);
  }

  async countQuestionsForLesson(lessonId: string): Promise<number> {
    const countResult = await this.dataSource.query(
      `SELECT COUNT(*) as count FROM questions WHERE "lessonId" = $1`,
      [lessonId]
    );

    return parseInt(countResult[0].count);
  }

  async findByCourse(courseId: string, options: PaginationOptions, includeDrafts = false) {
    const queryBuilder = this.lessonRepository.createQueryBuilder('lesson')
      .where('lesson.courseId = :courseId', { courseId });

    if (!includeDrafts) {
      queryBuilder.andWhere('lesson.status = :status', { status: LessonStatus.PUBLISHED });
    }

    return await paginate(queryBuilder, { ...options, sortBy: 'orderIndex', order: 'ASC' });
  }

  async bulkPublish(courseId: string, lessonIds: string[]) {
    const lessons = await this.lessonRepository.find({
      where: { id: In(lessonIds), course: { id: courseId } },
      relations: ['course', 'questions'],
    });

    const results = {
      published: [] as string[],
      failed: [] as string[],
    };

    for (const lesson of lessons) {
      const requiredQuestions = lesson.course.lessonQuestionCount * 2;
      if (lesson.questions.length >= requiredQuestions) {
        lesson.status = LessonStatus.PUBLISHED;
        await this.lessonRepository.save(lesson);
        results.published.push(lesson.title);
      } else {
        results.failed.push(`${lesson.title} (needs ${requiredQuestions - lesson.questions.length} more questions)`);
      }
    }

    return results;
  }

  async bulkRemove(courseId: string, lessonIds: string[]) {
    const lessons = await this.lessonRepository.find({
      where: { id: In(lessonIds), course: { id: courseId } },
    });

    const course = await this.dataSource.manager.findOne(Course, { where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    await this.dataSource.transaction(async manager => {
      const lessonRepo = manager.getRepository(Lesson);
      const lessonContentRepo = manager.getRepository(LessonContent);

      if (course.status === CourseStatus.DRAFT) {
        await manager.getRepository(Question).delete({ lesson: { id: In(lessonIds) } });
        await lessonContentRepo.delete({ lesson: { id: In(lessonIds) } });
        await lessonRepo.delete({ id: In(lessonIds) });
      } else {
        await lessonRepo.softDelete({ id: In(lessonIds) });
      }
    });

    // const isPublishedCourse = lessons.some(l => l.course.status !== CourseStatus.DRAFT);

    // if (isPublishedCourse) {
    //   return await this.lessonRepository.softRemove(lessons);
    // } else {
    //   return await this.lessonRepository.remove(lessons);
    // }
  }

  /** The student's live enrollment in a course, ignoring attempts archived by a reset. */
  private async findCurrentEnrollment(userId: string, courseId: string) {
    return await this.dataSource.getRepository(Enrollment).findOne({
      where: { student: { id: userId }, course: { id: courseId }, status: In(['ACTIVE', 'COMPLETED']) },
      order: { attemptNumber: 'DESC' },
    });
  }

  async updateProgress(userId: string, courseId: string, lessonId: string) {
    const enrollment = await this.findCurrentEnrollment(userId, courseId);
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course.');
    }

    const lesson = await this.findOne(lessonId, courseId);
    if (lesson.status !== LessonStatus.PUBLISHED) {
      throw new NotFoundException('Lesson not found');
    }

    await this.dataSource.manager.update(Enrollment,
      { id: enrollment.id },
      { currentLesson: { id: lessonId } }
    );

    const attempts = await this.dataSource.getRepository(AssessmentAttempt).find({
      where: { enrollment: { id: enrollment.id }, lesson: { id: lessonId }, type: 'LESSON' },
    });
    const completed = await this.dataSource.getRepository(LessonCompletion).exists({
      where: { enrollment: { id: enrollment.id }, lesson: { id: lessonId } },
    });

    const maxAttempts = lesson.course.lessonMaxAttempts;

    return {
      ...lesson,
      attemptCount: attempts.length,
      maxAttempts,
      isCompleted: completed,
      score: Math.max(0, ...attempts.map((a) => a.score ?? 0)),
      canAttempt: !completed && attempts.length < maxAttempts,
    };
  }

  async findByCourseWithStatus(userId: string, courseId: string) {
    const enrollment = await this.findCurrentEnrollment(userId, courseId);

    const completions = enrollment
      ? await this.dataSource.getRepository(LessonCompletion).find({
          where: { enrollment: { id: enrollment.id } },
          relations: ['lesson'],
          withDeleted: true,
        })
      : [];
    const completedLessonIds = new Set(completions.map((c) => c.lesson.id));

    const attempts = enrollment
      ? await this.dataSource.getRepository(AssessmentAttempt).find({
          where: { enrollment: { id: enrollment.id }, type: 'LESSON' },
          relations: ['lesson'],
          withDeleted: true,
        })
      : [];
    const attemptCounts = new Map<string, number>();
    for (const { lesson } of attempts) {
      if (lesson) attemptCounts.set(lesson.id, (attemptCounts.get(lesson.id) ?? 0) + 1);
    }

    // Removed lessons stay visible only to students who already completed them
    const lessons = await this.lessonRepository.find({
      where: [
        { course: { id: courseId }, status: LessonStatus.PUBLISHED, deletedAt: IsNull() },
        { course: { id: courseId }, id: In([...completedLessonIds]) },
      ],
      order: { orderIndex: 'ASC' },
      relations: ['course'],
      withDeleted: true,
    });

    return lessons.map((lesson, index) => {
      const isCompleted = completedLessonIds.has(lesson.id);
      const attemptCount = attemptCounts.get(lesson.id) ?? 0;
      const maxAttempts = lesson.course.lessonMaxAttempts;

      return {
        ...lesson,
        isCompleted,
        isLocked: index > 0 && !attemptCounts.has(lessons[index - 1].id),
        attemptCount,
        maxAttempts,
        canAttempt: !isCompleted && attemptCount < maxAttempts,
      };
    });
  }

  async findOne(id: string, courseId: string) {
    const lesson = await this.lessonRepository.findOne({
      where: { id, course: { id: courseId } },
      relations: ['contents', 'course'],
    });
    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }
    return lesson;
  }

  async remove(courseId: string, id: string) {
    const lesson = await this.lessonRepository.findOne({
      where: { id, course: { id: courseId } },
      relations: ['course'],
    });
    if (!lesson) throw new NotFoundException('Lesson not found');

    await this.dataSource.transaction(async manager => {
      const lessonContentRepo = manager.getRepository(LessonContent);
      const lessonRepo = manager.getRepository(Lesson);

      if (lesson.course.status === CourseStatus.DRAFT) {
        await manager.getRepository(Question).delete({ lesson: { id } });
        await lessonContentRepo.delete({ lesson: { id } });
        await lessonRepo.delete({ id });
      } else {
        // Soft delete for published courses; contents stay attached to the hidden lesson
        await lessonRepo.softDelete({ id });
      }
    });

    return { message: 'Lesson removed successfully' };
  }

  async getLessonAttempts(userId: string, lessonId: string) {
    const attempts = await this.dataSource.query(
      `SELECT id as "attemptId", "createdAt" as "dateTaken", score 
       FROM assessment_attempts 
       WHERE "studentId" = $1 AND "lessonId" = $2 AND type = 'LESSON'
       ORDER BY "createdAt" DESC`,
      [userId, lessonId]
    );
    return attempts.map(a => ({
      ...a,
      score: Number(a.score)
    }));
  }
}
