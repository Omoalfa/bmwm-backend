import { ApiProperty } from '@nestjs/swagger';

export class LessonStatusResponseDto {
  @ApiProperty({ description: 'The unique identifier of the lesson' })
  id: string;

  @ApiProperty({ description: 'The title of the lesson' })
  title: string;

  @ApiProperty({ description: 'The order index of the lesson within the course' })
  orderIndex: number;

  @ApiProperty({ description: 'Types of content available (VIDEO, AUDIO, DOCUMENT)' })
  availableContentTypes: string[];

  @ApiProperty({ description: 'Whether the user has completed the lesson' })
  isCompleted: boolean;

  @ApiProperty({ description: 'Whether the lesson is locked for the user' })
  isLocked: boolean;

  @ApiProperty({ description: 'Number of assessment attempts made by the user' })
  attemptCount: number;

  @ApiProperty({ description: 'Maximum number of assessment attempts allowed' })
  maxAttempts: number;

  @ApiProperty({ description: 'Whether the user can currently attempt the assessment' })
  canAttempt: boolean;

  @ApiProperty({ description: 'The highest score achieved among all attempts' })
  score: number;
}

export class LessonAttemptResponseDto {
  @ApiProperty({ description: 'The unique identifier of the attempt' })
  attemptId: string;

  @ApiProperty({ description: 'The date and time the assessment was started' })
  dateTaken: Date;

  @ApiProperty({ description: 'The score achieved in the attempt' })
  score: number;
}
