import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'password123', required: false })
  @IsString()
  @IsOptional()
  @MinLength(6)
  password?: string;

  @ApiProperty({ example: 'REVIEW_REQUIRED', required: false })
  @IsString()
  @IsOptional()
  publishingAccess?: string;

  @ApiProperty({ example: 'Experienced instructor...', required: false })
  @IsString()
  @IsOptional()
  bio?: string;

  @ApiProperty({ example: 'PhD in Islamic Studies', required: false })
  @IsOptional()
  qualifications?: any;

  @ApiProperty({ example: '10 years of teaching...', required: false })
  @IsOptional()
  experience?: any;
}
