import { Test, TestingModule } from '@nestjs/testing';
import { LessonContentsService } from './lesson-contents.service';

describe('LessonContentsService', () => {
  let service: LessonContentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LessonContentsService],
    }).compile();

    service = module.get<LessonContentsService>(LessonContentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
