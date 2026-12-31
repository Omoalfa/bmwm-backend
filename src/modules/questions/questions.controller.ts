import { Controller, Post, Body, UseInterceptors, UploadedFile, Query, Get, Param, ParseUUIDPipe, Patch, Delete, UseGuards } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { QuestionsService } from './questions.service';
import type { RequestUser } from './questions.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { RoleName } from '../users/entities/role.entity';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiQuery } from '@nestjs/swagger';

// Questions include the correct answers, so only a course's instructors and admins may see them
@ApiTags('questions')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleName.INSTRUCTOR, RoleName.ADMIN)
@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) { }

  @Post()
  @ApiOperation({ summary: 'Create a single question' })
  async create(@GetUser() user: RequestUser, @Body() createQuestionDto: CreateQuestionDto) {
    return await this.questionsService.create(user, createQuestionDto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a question' })
  async update(@GetUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string, @Body() updateQuestionDto: UpdateQuestionDto) {
    return await this.questionsService.update(user, id, updateQuestionDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a question' })
  async remove(@GetUser() user: RequestUser, @Param('id', ParseUUIDPipe) id: string) {
    return await this.questionsService.remove(user, id);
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
    @GetUser() user: RequestUser,
    @UploadedFile() file: Express.Multer.File,
    @Query('courseId', ParseUUIDPipe) courseId: string,
    @Query('lessonId', new ParseUUIDPipe({ optional: true })) lessonId?: string,
  ) {
    return await this.questionsService.bulkUpload(user, file, courseId, lessonId);
  }

  @Get('lesson/:lessonId')
  @ApiOperation({ summary: 'Get questions for a lesson' })
  async findByLesson(@GetUser() user: RequestUser, @Param('lessonId', ParseUUIDPipe) lessonId: string) {
    return await this.questionsService.findByLesson(user, lessonId);
  }

  @Get('course/:courseId')
  @ApiOperation({ summary: 'Get all questions for a course (for final exams)' })
  async findByCourse(
    @GetUser() user: RequestUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('cursor') cursor?: string,
    @Query('order') order?: 'ASC' | 'DESC',
    @Query('lessonId') lessonId?: string,
    @Query('type') type?: string,
  ) {
    return await this.questionsService.findByCourse(user, courseId, {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      cursor,
      order,
    }, { lessonId, type });
  }
}
