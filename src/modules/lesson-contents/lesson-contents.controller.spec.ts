import { Test, TestingModule } from '@nestjs/testing';
import { LessonContentsController } from './lesson-contents.controller';

describe('LessonContentsController', () => {
  let controller: LessonContentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LessonContentsController],
    }).compile();

    controller = module.get<LessonContentsController>(LessonContentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
