import { Controller, Post, Body, Patch, Param, Get, UseGuards, Request, Query, UseInterceptors, UploadedFile, Delete, ParseUUIDPipe } from '@nestjs/common';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { IsInstructorGuard } from '../auth/guards/is-instructor.guard';
import { CourseOwnershipGuard } from './guards/course-ownership.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '../users/entities/user.entity';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags, ApiConsumes } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { FileInterceptor } from '@nestjs/platform-express';
import { ELanguage } from '@/common/enums/language.enum';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleName } from '../users/entities/role.entity';
import { ECourseLevel, CourseStatus } from './entities/course.entity';
import { ImportYoutubePlaylistDto } from './dto/import-youtube-playlist.dto';

export interface CourseFilters {
  level?: ECourseLevel;
  language?: ELanguage;
  search?: string;
}

@ApiTags('Instructor Course Management')
@ApiBearerAuth('access-token')
@Controller('courses')
@UseGuards(JwtAuthGuard)
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) { }

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'Explore published courses' })
  @ApiQuery({
    name: "limit",
    required: false,
    type: "number",
    default: 10,
  })
  @ApiQuery({ name: "cursor", required: false, type: "string" })
  @ApiQuery({ name: "level", required: false, enum: ECourseLevel })
  @ApiQuery({ name: "language", required: false, enum: ELanguage })
  @ApiQuery({ name: "category", required: false, type: "string" })
  @ApiQuery({ name: "search", required: false, type: "string" })
  async findPublic(
    @Query('limit') limit?: number,
    @Query('cursor') cursor?: string,
    @Query('level') level?: ECourseLevel,
    @Query('language') language?: ELanguage,
    @Query('search') search?: string,
  ) {
    return this.coursesService.findPublic({
      limit: limit ? +limit : 10,
      cursor
    }, { level, language, search });
  }

  @Post()
  @UseGuards(IsInstructorGuard)
  @UseInterceptors(FileInterceptor('coverPhoto'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Create a new course' })
  async create(
    @Body() createCourseDto: CreateCourseDto,
    @GetUser() user: User,
    @UploadedFile() coverPhoto?: Express.Multer.File
  ) {
    return this.coursesService.create(createCourseDto, user, coverPhoto);
  }

  @Post('import-youtube')
  @UseGuards(IsInstructorGuard)
  @ApiOperation({ summary: 'Import a YouTube playlist as a course' })
  async importYoutube(
    @Body() importDto: ImportYoutubePlaylistDto,
    @GetUser() user: User
  ) {
    return this.coursesService.importFromYoutubePlaylist(
      importDto.playlistUrl, 
      user, 
      importDto.courseId
    );
  }

  @Get('my-courses')
  @Roles(RoleName.INSTRUCTOR)
  @ApiOperation({ summary: 'Get all courses belonging to the instructor' })
  @ApiQuery({ name: "limit", required: false, type: "number", default: 10 })
  @ApiQuery({ name: "cursor", required: false, type: "string" })
  @ApiQuery({ name: "level", required: false, enum: ECourseLevel })
  @ApiQuery({ name: "category", required: false, type: "string" })
  @ApiQuery({ name: "search", required: false, type: "string" })
  async findMyCourses(
    @GetUser('id') userId: string,
    @Query('limit') limit?: number,
    @Query('cursor') cursor?: string,
    @Query('level') level?: ECourseLevel,
    @Query('search') search?: string,
  ) {
    return this.coursesService.findByInstructor(userId, {
      limit: limit ? +limit : 10,
      cursor
    }, { level, search });
  }


  @Patch(':id')
  @Roles(RoleName.INSTRUCTOR)
  @UseGuards(CourseOwnershipGuard)
  @UseInterceptors(FileInterceptor('coverPhoto'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update course details' })
  async update(
    @Param('id') id: string,
    @Body() updateCourseDto: UpdateCourseDto,
    @UploadedFile() coverPhoto?: Express.Multer.File
  ) {
    return this.coursesService.update(id, updateCourseDto, coverPhoto);
  }

  @Post(':id/publish')
  @Roles(RoleName.INSTRUCTOR)
  @UseGuards(CourseOwnershipGuard)
  @ApiOperation({ summary: 'Request review or publish course' })
  async publish(@Param('id') id: string, @GetUser() user: User) {
    return this.coursesService.requestPublish(id, user);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get course details (drafts and lesson contents only for its instructors and admins)' })
  async findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user?: User) {
    return this.coursesService.findOne(id, user);
  }

  @Delete(':id')
  @Roles(RoleName.INSTRUCTOR)
  @UseGuards(CourseOwnershipGuard)
  @ApiOperation({ summary: 'Delete a course (Draft only recommended)' })
  async remove(@Param('id') id: string) {
    return this.coursesService.remove(id);
  }

  @Get(':id/students')
  @Roles(RoleName.INSTRUCTOR)
  @UseGuards(CourseOwnershipGuard)
  @ApiOperation({ summary: 'Get students enrolled in this course' })
  async getStudents(
    @Param('id') id: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: number,
    @Query('order') order?: 'ASC' | 'DESC',
    @Query('search') search?: string,
  ) {
    return this.coursesService.getEnrolledStudents(id, {
      cursor,
      limit: limit ? Number(limit) : 10,
      order,
    }, search);
  }

  @Get(':id/attempts')
  @Roles(RoleName.INSTRUCTOR)
  @UseGuards(CourseOwnershipGuard)
  @ApiOperation({ summary: 'Get all assessment attempts for this course' })
  async getAttempts(@Param('id') id: string) {
    return this.coursesService.getCourseAttempts(id);
  }

  @Get('instructor/:courseId/cohort')
  @Roles(RoleName.INSTRUCTOR)
  @UseGuards(CourseOwnershipGuard)
  @ApiOperation({ summary: 'Get live cohort student rosters, completion %, quiz attempt scores, and exam status for instructor' })
  async getCohort(@Param('courseId') courseId: string) {
    return this.coursesService.getCohortData(courseId);
  }

  // Admin Endpoints
  @Get('admin/pending')
  @Roles(RoleName.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'List courses pending review' })
  async findPending(@Query('limit') limit?: number, @Query('cursor') cursor?: string) {
    return this.coursesService.findAllPendingReview({ limit: limit ? +limit : 10, cursor });
  }

  @Get('admin/all')
  @Roles(RoleName.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'List all courses with status filtering' })
  async findAll(@Query('limit') limit?: number, @Query('cursor') cursor?: string, @Query('status') status?: CourseStatus) {
    return this.coursesService.findAll({ limit: limit ? +limit : 10, cursor }, status);
  }

  @Post('admin/:id/approve')
  @Roles(RoleName.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Approve a course for publication' })
  async approve(@Param('id') id: string) {
    return this.coursesService.approveCourse(id);
  }

  @Post('admin/:id/reject')
  @Roles(RoleName.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Reject a course publication request' })
  async reject(@Param('id') id: string, @Body('reason') reason: string) {
    return this.coursesService.rejectCourse(id, reason);
  }

  @Get('admin/:id/preview')
  @Roles(RoleName.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Preview full course content (Admin)' })
  async getPreview(@Param('id') id: string) {
    return this.coursesService.getCoursePreview(id);
  }
}
