import { IsEnum, IsString, IsArray, IsOptional, IsBoolean, IsUUID } from 'class-validator';
import { ELanguage } from '@/modules/courses/entities/course.entity';

export enum EQuestionType {
  MCQ = 'MCQ',
  TRUE_FALSE = 'TRUE_FALSE',
  SHORT_ANSWER = 'SHORT_ANSWER',
}

export class CreateQuestionDto {
  @IsUUID()
  courseId: string;

  @IsOptional()
  @IsUUID()
  lessonId?: string;

  @IsString()
  text: string;

  @IsEnum(EQuestionType)
  type: EQuestionType;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @IsArray()
  @IsString({ each: true })
  correctAnswers: string[];

  @IsBoolean()
  @IsOptional()
  allowMultiple?: boolean;

  @IsEnum(ELanguage)
  @IsOptional()
  language?: ELanguage;
}
