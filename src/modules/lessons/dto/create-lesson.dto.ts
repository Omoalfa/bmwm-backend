import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsInt, Min, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLessonDto {
  @ApiProperty({ description: 'The title of the lesson' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'The order index for the lesson' })
  @IsInt()
  @Min(0)
  @Type(() => Number)
  orderIndex: number;

  @ApiPropertyOptional({ type: 'string', format: 'binary', description: 'Video file upload' })
  @IsOptional()
  videoFile?: any;

  @ApiPropertyOptional({ type: 'string', format: 'binary', description: 'Audio file upload' })
  @IsOptional()
  audioFile?: any;

  @ApiPropertyOptional({ type: 'string', format: 'binary', description: 'Document file upload' })
  @IsOptional()
  documentFile?: any;
}
