import { Controller, Post, Body, UseGuards, Request, BadRequestException, ConflictException, NotFoundException, Get, Query, Param } from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Course, CourseStatus } from '../courses/entities/course.entity';
import { Repository } from 'typeorm';
import { EnrollDto } from './dto/enroll.dto';

@ApiTags('enrollment')
@Controller('enrollment')
export class EnrollmentController {
  constructor(
    private readonly enrollmentService: EnrollmentService,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
  ) { }

  @Post('enroll')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Enroll in a course (Free courses only)' })
  async enroll(@Request() req, @Body() body: EnrollDto) {
    // 1. Check if already enrolled
    const isEnrolled = await this.enrollmentService.isStudentEnrolled(req.user.id, body.courseId);
    if (isEnrolled) {
      throw new ConflictException('You are already enrolled in this course');
    }

    // 2. Fetch course details
    const course = await this.courseRepository.findOne({ where: { id: body.courseId } });
    if (!course || course.status !== CourseStatus.PUBLISHED) {
      throw new NotFoundException('Course not found');
    }

    // 3. Check if course is free
    if (course.price > 0) {
      throw new BadRequestException('This course is not free. Please use the payment endpoint.');
    }

    // 4. Enroll student
    return await this.enrollmentService.enrollStudent(req.user.id, body.courseId);
  }

  @Get('my-courses')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get all enrolled courses for the current user' })
  async getMyCourses(
    @Request() req,
    @Query('limit') limit?: number,
    @Query('cursor') cursor?: string,
  ) {
    return await this.enrollmentService.getUserEnrollments(req.user.id, {
      limit: limit ? Number(limit) : 10,
      cursor,
    });
  }

  @Get('check/:courseId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Check if user is enrolled in a specific course' })
  async checkEnrollment(@Request() req, @Param('courseId') courseId: string) {
    const enrolled = await this.enrollmentService.isStudentEnrolled(req.user.id, courseId);
    return { enrolled };
  }

  @Get('last-accessed')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get the last accessed course for the current user' })
  async getLastAccessed(@Request() req) {
    return await this.enrollmentService.getLastAccessedEnrollment(req.user.id);
  }

  @Get('course/:courseId/latest')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get the latest enrollment for a specific course' })
  async getLatestEnrollment(@Request() req, @Param('courseId') courseId: string) {
    return await this.enrollmentService.getEnrollmentByCourse(req.user.id, courseId);
  }

  @Post('reset/:courseId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Reset a course (Re-enroll)' })
  async resetCourse(@Request() req, @Param('courseId') courseId: string) {
    return await this.enrollmentService.resetCourse(req.user.id, courseId);
  }

  @Get(':id/report-data')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get report data for an enrollment' })
  async getReportData(@Request() req, @Param('id') id: string) {
    return await this.enrollmentService.getReportData(id, req.user);
  }
}
