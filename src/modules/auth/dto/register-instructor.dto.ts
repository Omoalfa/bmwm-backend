import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { RegisterDto } from './register.dto';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterInstructorDto extends RegisterDto {
  @ApiProperty({ description: 'Short biography of the instructor' })
  @IsString()
  @IsNotEmpty()
  bio: string;

  @ApiProperty({ description: 'Qualifications of the instructor' })
  @IsString()
  @IsNotEmpty()
  qualifications: string;

  @ApiProperty({ description: 'Educational history of the instructor', required: false })
  @IsString()
  @IsOptional()
  educationalHistory?: string;
}
