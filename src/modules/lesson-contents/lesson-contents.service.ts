import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { LessonContent } from './entities/lesson-content.entity';
import { Lesson } from '../lessons/entities/lesson.entity';

@Injectable()
export class LessonContentsService {
  constructor(
    @InjectRepository(LessonContent)
    private lessonContentRepository: Repository<LessonContent>,
  ) { }

  async createContent(lesson: Lesson, type: 'VIDEO' | 'AUDIO' | 'DOCUMENT', sourceUrl: string, manager?: EntityManager) {
    // Pass the caller's manager when inside a transaction, so the uncommitted lesson is visible
    const repository = manager ? manager.getRepository(LessonContent) : this.lessonContentRepository;
    const content = repository.create({
      lesson,
      type,
      sourceUrl,
    });
    return await repository.save(content);
  }

  async findByLesson(lessonId: string) {
    return await this.lessonContentRepository.find({
      where: { lesson: { id: lessonId } },
    });
  }
}
