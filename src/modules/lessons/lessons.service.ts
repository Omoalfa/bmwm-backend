import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { Lesson, LessonStatus } from './entities/lesson.entity';
import { LessonContent } from '../lesson-contents/entities/lesson-content.entity';
import { Course, CourseStatus } from '../courses/entities/course.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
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

  async publishLesson(id: string) {
    const lesson = await this.lessonRepository.findOne({
      where: { id },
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
        await this.lessonContentsService.createContent(savedLesson, 'VIDEO', videoUrl);
      } else if (createLessonDto.videoUrl) {
        await this.lessonContentsService.createContent(savedLesson, 'VIDEO', createLessonDto.videoUrl);
      }

      if (files.audioFile?.[0]) {
        const audioUrl = await this.uploadService.uploadFile(files.audioFile[0], `lessons/${savedLesson.id}/audio`);
        await this.lessonContentsService.createContent(savedLesson, 'AUDIO', audioUrl);
      }

      if (files.documentFile?.[0]) {
        const docUrl = await this.uploadService.uploadFile(files.documentFile[0], `lessons/${savedLesson.id}/docs`);
        await this.lessonContentsService.createContent(savedLesson, 'DOCUMENT', docUrl);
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

  async update(id: string, updateLessonDto: UpdateLessonDto, files: {
    videoFile?: Express.Multer.File[],
    audioFile?: Express.Multer.File[],
    documentFile?: Express.Multer.File[]
  }) {
    const lesson = await this.findOne(id);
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

  async reorder(id: string, newOrder: number) {
    const lesson = await this.findOne(id);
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
    console.log("::: Course Id: ", courseId, " ::: Options: ", options, " ::: Include Drafts: ", includeDrafts);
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
        await lessonContentRepo.delete({ lesson: { id: In(lessonIds) } });
        await lessonRepo.delete({ id: In(lessonIds) });

      } else {
        await lessonContentRepo.softDelete({ lesson: { id: In(lessonIds) } });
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

  async updateProgress(userId: string, courseId: string, lessonId: string) {
    // 1. Check if user is enrolled
    const enrollment = await this.dataSource.manager.findOne(Enrollment, {
      where: { student: { id: userId }, course: { id: courseId } },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course.');
    }

    // 2. Update current lesson progress
    await this.dataSource.manager.update(Enrollment,
      { student: { id: userId }, course: { id: courseId } },
      { currentLesson: { id: lessonId } }
    );

    // 3. Return full lesson details with student status
    const lesson = await this.findOne(lessonId);

    const attempts = await this.dataSource.query(
      `SELECT score FROM assessment_attempts 
       WHERE "studentId" = $1 AND "lessonId" = $2 AND type = 'LESSON'`,
      [userId, lessonId]
    );

    const isCompletedResult = await this.dataSource.query(
      `SELECT COUNT(*) as count FROM lesson_completions 
       WHERE "usersId" = $1 AND "lessonsId" = $2`,
      [userId, lessonId]
    );

    const count = attempts.length;
    const scores = attempts.map(a => Number(a.score));
    const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
    const maxAttempts = (lesson.course as Course).lessonMaxAttempts;
    const completed = parseInt(isCompletedResult[0].count) > 0;

    return {
      ...lesson,
      attemptCount: count,
      maxAttempts,
      isCompleted: completed,
      score: highestScore,
      canAttempt: !completed && count < maxAttempts,
    };
  }

  async findByCourseWithStatus(userId: string, courseId: string) {
    const lessons = await this.lessonRepository.find({
      where: [
        { course: { id: courseId }, status: LessonStatus.PUBLISHED },
        { course: { id: courseId }, completedBy: { id: userId } }
      ],
      order: { orderIndex: 'ASC' },
      relations: ['course'],
      withDeleted: true,
    });

    const completedLessonIds = (await this.dataSource.query(
      `SELECT "lessonsId" FROM lesson_completions WHERE "usersId" = $1 AND "lessonsId" IN (SELECT id FROM lessons WHERE "courseId" = $2)`,
      [userId, courseId]
    )).map(r => r.lessonsId);

    const attemptCounts = await this.dataSource.query(
      `SELECT "lessonId", COUNT(*) as count FROM assessment_attempts 
       WHERE "studentId" = $1 AND "courseId" = $2 AND type = 'LESSON'
       GROUP BY "lessonId"`,
      [userId, courseId]
    );

    const attemptMap = new Map(attemptCounts.map(r => [r.lessonId, parseInt(r.count)]));

    return lessons.map((lesson, index) => {
      const isCompleted = completedLessonIds.includes(lesson.id);
      const attemptCount = Number(attemptMap.get(lesson.id)) || 0;
      const maxAttempts = lesson.course.lessonMaxAttempts;

      let isLocked = false;
      if (index > 0) {
        const previousLesson = lessons[index - 1];
        const hasAttemptedPrevious = attemptMap.has(previousLesson.id);
        if (!hasAttemptedPrevious) {
          isLocked = true;
        }
      }

      return {
        ...lesson,
        isCompleted,
        isLocked,
        attemptCount,
        maxAttempts,
        canAttempt: !isCompleted && attemptCount < maxAttempts,
      };
    });
  }

  async findOne(id: string) {
    const lesson = await this.lessonRepository.findOne({
      where: { id },
      relations: ['contents', 'course'],
    });
    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }
    return lesson;
  }

  async remove(id: string) {
    const lesson = await this.lessonRepository.findOne({
      where: { id },
      relations: ['course'],
    });
    if (!lesson) throw new NotFoundException('Lesson not found');

    await this.dataSource.transaction(async manager => {
      const lessonContentRepo = manager.getRepository(LessonContent);
      const lessonRepo = manager.getRepository(Lesson);

      if (lesson.course.status === CourseStatus.DRAFT) {
        await lessonContentRepo.delete({ lesson: { id } });
        await lessonRepo.delete({ id });
      } else {
        // Soft delete for published courses
        await lessonContentRepo.softDelete({ lesson: { id } });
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
