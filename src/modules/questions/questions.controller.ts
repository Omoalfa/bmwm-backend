import { Controller, Post, Body, UseInterceptors, UploadedFile, Query, Get, Param, ParseUUIDPipe, Patch, Delete } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { QuestionsService } from './questions.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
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

  @Patch(':id')
  @ApiOperation({ summary: 'Update a question' })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() updateQuestionDto: UpdateQuestionDto) {
    return await this.questionsService.update(id, updateQuestionDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a question' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return await this.questionsService.remove(id);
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
  async findByCourse(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('cursor') cursor?: string,
    @Query('order') order?: 'ASC' | 'DESC',
    @Query('lessonId') lessonId?: string,
    @Query('type') type?: string,
  ) {
    return await this.questionsService.findByCourse(courseId, {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      cursor,
      order,
    }, { lessonId, type });
  }
}
