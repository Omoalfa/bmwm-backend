import { Controller, Post, Body, Get, Query, UseGuards, Request, Headers, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PaystackService } from './paystack.service';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Course } from '../courses/entities/course.entity';
import * as crypto from 'crypto';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paystackService: PaystackService,
    private readonly enrollmentService: EnrollmentService,
    private readonly configService: ConfigService,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
  ) { }

  @Post('init')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Initialize course purchase payment' })
  async initPayment(@Request() req, @Body() body: { courseId: string }) {
    // 1. Check if already enrolled
    const isEnrolled = await this.enrollmentService.isStudentEnrolled(req.user.id, body.courseId);
    if (isEnrolled) {
      throw new ConflictException('You are already enrolled in this course');
    }

    // 2. Fetch course details for price
    const course = await this.courseRepository.findOne({ where: { id: body.courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.price <= 0) {
      throw new BadRequestException('This is a free course. Please use the enrollment endpoint.');
    }

    return await this.paystackService.initializeTransaction(
      req.user.email,
      course.price,
      { courseId: body.courseId, userId: req.user.id }
    );
  }

  @Post('paystack/webhook')
  @ApiOperation({ summary: 'Paystack webhook handler' })
  async handleWebhook(@Headers('x-paystack-signature') signature: string, @Body() body: any) {
    const secret = this.configService.get<string>('PAYSTACK_SECRET_KEY') || '';
    const hash = crypto.createHmac('sha512', secret).update(JSON.stringify(body)).digest('hex');

    if (hash !== signature) {
      throw new BadRequestException('Invalid signature');
    }

    if (body.event === 'charge.success') {
      const { userId, courseId } = body.data.metadata;
      await this.enrollmentService.enrollStudent(userId, courseId);
    }

    return { status: 'success' };
  }
}
