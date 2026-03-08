import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export enum EAssessmentType {
  LESSON = 'LESSON',
  FINAL = 'FINAL',
}

export class StartAssessmentDto {
  @IsUUID()
  courseId: string;

  @IsOptional()
  @IsUUID()
  lessonId?: string;

  @IsEnum(EAssessmentType)
  type: EAssessmentType;
}
