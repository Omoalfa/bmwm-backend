import { IsEmail, IsNotEmpty, IsString, MinLength, IsOptional, IsDateString, IsEnum, IsIn } from 'class-validator';
import { Gender } from '../../users/entities/user.entity';
import { RoleName } from '../../users/entities/role.entity';

export class RegisterDto {
  @IsNotEmpty()
  @IsString()
  fullName: string;

  @IsEmail()
  email: string;

  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @IsDateString()
  dateOfBirth: string;

  @IsEnum(Gender)
  gender: Gender;

  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsIn([RoleName.STUDENT, RoleName.INSTRUCTOR]) // admins are only created by other admins
  roleName?: RoleName;
}
