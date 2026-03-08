import { Controller, Post, Body, UseInterceptors, UploadedFile, Query, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { QuestionsService } from './questions.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiQuery } from '@nestjs/swagger';

@ApiTags('questions')
@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) { }

  @Post()
  @ApiOperation({ summary: 'Create a single question' })
  async create(@Body() createQuestionDto: CreateQuestionDto) {
    return await this.questionsService.create(createQuestionDto);
  }

  @Post('bulk-upload')
  @ApiOperation({ summary: 'Bulk upload questions from Excel/CSV' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiQuery({ name: 'courseId', required: true })
  @ApiQuery({ name: 'lessonId', required: false })
  @UseInterceptors(FileInterceptor('file'))
  async bulkUpload(
    @UploadedFile() file: Express.Multer.File,
    @Query('courseId', ParseUUIDPipe) courseId: string,
    @Query('lessonId', new ParseUUIDPipe({ optional: true })) lessonId?: string,
  ) {
    return await this.questionsService.bulkUpload(file, courseId, lessonId);
  }

  @Get('lesson/:lessonId')
  @ApiOperation({ summary: 'Get questions for a lesson' })
  async findByLesson(@Param('lessonId', ParseUUIDPipe) lessonId: string) {
    return await this.questionsService.findByLesson(lessonId);
  }

  @Get('course/:courseId')
  @ApiOperation({ summary: 'Get all questions for a course (for final exams)' })
  async findByCourse(@Param('courseId', ParseUUIDPipe) courseId: string) {
    return await this.questionsService.findByCourse(courseId);
  }
}
