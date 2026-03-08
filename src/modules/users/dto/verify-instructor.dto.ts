import { IsNotEmpty, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { InstructorStatus, PublishingAccess } from '../entities/instructor-profile.entity';

export class VerifyInstructorDto {
  @ApiProperty({ enum: InstructorStatus, description: 'New status for the instructor (APPROVED or REJECTED)' })
  @IsEnum(InstructorStatus)
  status: InstructorStatus;

  @ApiProperty({ required: false, enum: PublishingAccess, description: 'Required if status is APPROVED' })
  @IsOptional()
  @IsEnum(PublishingAccess)
  publishingAccess?: PublishingAccess;

  @ApiProperty({ required: false, description: 'Required if status is REJECTED' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
