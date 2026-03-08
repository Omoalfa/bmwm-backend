import { Controller, Post, Body, Patch, Param, Get, UseGuards, Request, Query, UseInterceptors, UploadedFile } from '@nestjs/common';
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
import { ECourseLevel } from './entities/course.entity';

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

  @Get('my-courses')
  @UseGuards(IsInstructorGuard)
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
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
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
  @UseGuards(IsInstructorGuard, CourseOwnershipGuard)
  @ApiOperation({ summary: 'Request review or publish course' })
  async publish(@Param('id') id: string, @GetUser() user: User) {
    return this.coursesService.requestPublish(id, user);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get course details' })
  async findOne(@Param('id') id: string) {
    return this.coursesService.findOne(id);
  }
}
