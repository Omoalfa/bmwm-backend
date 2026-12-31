import { Controller, Post, Body, Patch, Param, Delete, UseGuards, UseInterceptors, UploadedFiles, Get, Request, Query } from '@nestjs/common';
import { LessonsService } from './lessons.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { IsInstructorGuard } from '../auth/guards/is-instructor.guard';
import { CourseOwnershipGuard } from '../courses/guards/course-ownership.guard';
import { ApiBearerAuth, ApiOperation, ApiConsumes, ApiTags, ApiResponse } from '@nestjs/swagger';
import { LessonContentValidationPipe } from './pipes/lesson-content-validation.pipe';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleName } from '../users/entities/role.entity';
import { RolesGuard } from '../auth/guards/roles.guard';
import { LessonStatusResponseDto, LessonAttemptResponseDto } from './dto/lesson-status-response.dto';

@ApiTags('Instructor Lesson Management')
@ApiBearerAuth('access-token')
@Controller('courses/:courseId/lessons')
@UseGuards(JwtAuthGuard)
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) { }

  @Post()
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @UseInterceptors(FileFieldsInterceptor([
    { name: 'videoFile', maxCount: 1 },
    { name: 'audioFile', maxCount: 1 },
    { name: 'documentFile', maxCount: 1 },
  ]))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Add a new lesson with content uploads' })
  async create(
    @Param('courseId') courseId: string,
    @Body() createLessonDto: CreateLessonDto,
    @UploadedFiles(new LessonContentValidationPipe()) files: {
      videoFile?: Express.Multer.File[],
      audioFile?: Express.Multer.File[],
      documentFile?: Express.Multer.File[]
    },
  ) {
    return this.lessonsService.create(courseId, createLessonDto, files);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get all lessons for a course' })
  async findByCourse(
    @Param('courseId') courseId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: number,
    @Query('order') order?: 'ASC' | 'DESC',
  ) {
    return this.lessonsService.findByCourse(courseId, { 
      cursor, 
      limit: limit ? Number(limit) : 10, 
      order 
    });
  }

  @Get("/drafts")
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @ApiOperation({ summary: 'Get all lessons for a course' })
  async findLessonsByCourse(
    @Param('courseId') courseId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: number,
    @Query('order') order?: 'ASC' | 'DESC',
  ) {
    return this.lessonsService.findByCourse(courseId, { 
      cursor, 
      limit: limit ? Number(limit) : 10, 
      order 
    }, true);
  }

  @Patch(':id')
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @UseInterceptors(FileFieldsInterceptor([
    { name: 'videoFile', maxCount: 1 },
    { name: 'audioFile', maxCount: 1 },
    { name: 'documentFile', maxCount: 1 },
  ]))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update lesson details or replace content' })
  async update(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @Body() updateLessonDto: UpdateLessonDto,
    @UploadedFiles() files: {
      videoFile?: Express.Multer.File[],
      audioFile?: Express.Multer.File[],
      documentFile?: Express.Multer.File[]
    },
  ) {
    return this.lessonsService.update(courseId, id, updateLessonDto, files);
  }

  @Patch(':id/reorder')
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @ApiOperation({ summary: 'Rearrange lesson order' })
  async reorder(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @Body('newOrder') newOrder: number,
  ) {
    return this.lessonsService.reorder(courseId, id, newOrder);
  }

  @Get('/with-status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get lessons for a course with completion and locked status' })
  @ApiResponse({ status: 200, type: [LessonStatusResponseDto] })
  async findByCourseWithStatus(@Request() req, @Param('courseId') courseId: string) {
    return await this.lessonsService.findByCourseWithStatus(req.user.id, courseId);
  }

  @Post(':id/access')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.STUDENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update student progress when accessing a lesson' })
  async updateProgress(@Request() req, @Param('id') lessonId: string, @Param('courseId') courseId: string) {
    return await this.lessonsService.updateProgress(req.user.id, courseId, lessonId);
  }

  @Get(':id')
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @ApiOperation({ summary: 'Get lesson details (Instructor)' })
  @ApiResponse({ status: 200, type: LessonStatusResponseDto })
  findOne(@Param('courseId') courseId: string, @Param('id') id: string) {
    return this.lessonsService.findOne(id, courseId);
  }

  @Get(':id/attempts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.STUDENT)
  @ApiOperation({ summary: 'Get assessment attempts for a lesson' })
  @ApiResponse({ status: 200, type: [LessonAttemptResponseDto] })
  getLessonAttempts(@Request() req, @Param('id') id: string) {
    return this.lessonsService.getLessonAttempts(req.user.id, id);
  }

  @Post(':id/publish')
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @ApiOperation({ summary: 'Publish a draft lesson' })
  async publish(@Param('courseId') courseId: string, @Param('id') id: string) {
    return this.lessonsService.publishLesson(courseId, id);
  }

  @Delete(':id')
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @ApiOperation({ summary: 'Remove a lesson' })
  async remove(@Param('courseId') courseId: string, @Param('id') id: string) {
    return this.lessonsService.remove(courseId, id);
  }
}
