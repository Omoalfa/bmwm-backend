import { IsOptional, IsString, IsInt, IsEnum, Min, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { Gender } from '../entities/user.entity';
import { InstructorStatus, PublishingAccess } from '../entities/instructor-profile.entity';

export class BaseUserFilterDto {
  @ApiProperty({ required: false, description: 'Search by full name, email, or phone number' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiProperty({ required: false, enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isEmailVerified?: boolean;

  @ApiProperty({ required: false, default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit: number = 20;

  @ApiProperty({ required: false, description: 'Base64 encoded cursor for pagination' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiProperty({ required: false, default: 'createdAt' })
  @IsOptional()
  @IsString()
  sortBy: string = 'createdAt';

  @ApiProperty({ required: false, enum: ['ASC', 'DESC'], default: 'DESC' })
  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sortOrder: 'ASC' | 'DESC' = 'DESC';
}

export class FilterStudentDto extends BaseUserFilterDto { }

export class FilterInstructorDto extends BaseUserFilterDto {
  @ApiProperty({ required: false, enum: InstructorStatus })
  @IsOptional()
  @IsEnum(InstructorStatus)
  status?: InstructorStatus;

  @ApiProperty({ required: false, enum: PublishingAccess })
  @IsOptional()
  @IsEnum(PublishingAccess)
  publishingAccess?: PublishingAccess;
}
