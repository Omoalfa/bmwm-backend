import { Controller, Post, Body, UseGuards, Request, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Course } from '../courses/entities/course.entity';
import { Repository } from 'typeorm';

class EnrollDto {
  @ApiProperty()
  courseId: string;
}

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
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // 3. Check if course is free
    if (course.price > 0) {
      throw new BadRequestException('This course is not free. Please use the payment endpoint.');
    }

    // 4. Enroll student
    return await this.enrollmentService.enrollStudent(req.user.id, body.courseId);
  }
}
