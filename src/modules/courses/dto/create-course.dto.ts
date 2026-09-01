import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsString, IsEnum, IsInt, IsOptional, IsArray, Min, Max, IsNumber, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { ELanguage } from '@/common/enums/language.enum';
import { ECourseLevel } from '../entities/course.entity';

export class CreateCourseDto {
  @ApiProperty({ description: 'The title of the course' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ description: 'The description of the course' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Languages for the course', enum: ELanguage, isArray: true })
  @IsArray()
  @IsEnum(ELanguage, { each: true })
  languages: ELanguage[];

  @ApiPropertyOptional({ description: 'The level of the course', enum: ECourseLevel })
  @IsOptional()
  @IsEnum(ECourseLevel)
  level?: ECourseLevel;

  @ApiProperty({ description: 'The price of the course in kobo (e.g. 5000 = 50.00)' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ description: 'Number of questions for lesson quizzes' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  lessonQuestionCount: number;

  @ApiProperty({ description: 'Maximum attempts for lesson quizzes' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  lessonMaxAttempts: number;

  @ApiPropertyOptional({ description: 'Time limit for lesson quizzes in minutes' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lessonTimeLimitMin?: number;

  @ApiProperty({ description: 'Number of questions for the final exam' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  finalQuestionCount: number;

  @ApiProperty({ description: 'Maximum attempts for the final exam' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  finalMaxAttempts: number;

  @ApiProperty({ description: 'Time limit for the final exam in minutes' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  finalTimeLimitMin: number;

  @ApiProperty({ description: 'Pass mark percentage (0-100)' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  passMark: number;

  @ApiPropertyOptional({ description: 'Whether the course is ongoing' })
  @IsOptional()
  @IsBoolean()
  isOngoing?: boolean;

  @ApiPropertyOptional({ description: 'Whether the course is published' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}
