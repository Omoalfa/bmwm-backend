import { Module } from '@nestjs/common';
import { PaystackService } from './paystack.service';
import { PaymentsController } from './payments.controller';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from '../courses/entities/course.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course]),
    EnrollmentModule
  ],
  providers: [PaystackService],
  controllers: [PaymentsController],
  exports: [PaystackService],
})
export class PaymentsModule { }
