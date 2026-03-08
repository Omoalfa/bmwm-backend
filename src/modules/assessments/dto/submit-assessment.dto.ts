import { IsArray, IsString, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class AssessmentAnswerDto {
  @IsUUID()
  questionId: string;

  @IsArray()
  @IsString({ each: true })
  submittedAnswers: string[];
}

export class SubmitAssessmentDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssessmentAnswerDto)
  answers: AssessmentAnswerDto[];
}
