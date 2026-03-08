import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LessonContent } from './entities/lesson-content.entity';
import { Lesson } from '../lessons/entities/lesson.entity';

@Injectable()
export class LessonContentsService {
  constructor(
    @InjectRepository(LessonContent)
    private lessonContentRepository: Repository<LessonContent>,
  ) { }

  async createContent(lesson: Lesson, type: 'VIDEO' | 'AUDIO' | 'DOCUMENT', sourceUrl: string) {
    const content = this.lessonContentRepository.create({
      lesson,
      type,
      sourceUrl,
    });
    return await this.lessonContentRepository.save(content);
  }

  async findByLesson(lessonId: string) {
    return await this.lessonContentRepository.find({
      where: { lesson: { id: lessonId } },
    });
  }
}
