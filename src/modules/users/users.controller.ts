import { Controller, Get, Post, Body, Request, UseGuards, Query, Patch, Param, Delete } from '@nestjs/common';
import { UsersService } from './users.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { User } from './entities/user.entity';
import { CreateInstructorProfileDto } from './dto/create-instructor-profile.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { FilterStudentDto, FilterInstructorDto } from './dto/user-filter.dto';
import { VerifyInstructorDto } from './dto/verify-instructor.dto';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleName } from './entities/role.entity';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly userService: UsersService,
  ) { }

  @Get('students')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List students with filters and cursor pagination' })
  @ApiResponse({ status: 200, description: 'List of students' })
  findAllStudents(@Query() filters: FilterStudentDto) {
    return this.userService.findAllStudents(filters);
  }

  @Get('instructors')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List instructors with filters and cursor pagination' })
  @ApiResponse({ status: 200, description: 'List of instructors' })
  findAllInstructors(@Query() filters: FilterInstructorDto) {
    return this.userService.findAllInstructors(filters);
  }

  @Get('admins')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List admins with filters and cursor pagination' })
  @ApiResponse({ status: 200, description: 'List of admins' })
  findAllAdmins(@Query() filters: FilterStudentDto) {
    return this.userService.findAllAdmins(filters);
  }

  @Patch('instructors/:id/verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Verify (Approve or Reject) instructor' })
  @ApiResponse({ status: 200, description: 'Instructor verified successfully' })
  verifyInstructor(@Param('id') id: string, @Body() dto: VerifyInstructorDto) {
    return this.userService.verifyInstructor(id, dto);
  }

  @Post('create-instructor')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new instructor account' })
  @ApiResponse({ status: 201, description: 'Instructor created successfully' })
  createInstructor(@Body() dto: CreateUserDto) {
    return this.userService.createInstructor(dto);
  }

  @Post('create-admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new admin account' })
  @ApiResponse({ status: 201, description: 'Admin created successfully' })
  createAdmin(@Body() dto: CreateUserDto) {
    return this.userService.createAdmin(dto);
  }

  @Post('instructor-profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.INSTRUCTOR)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create instructor profile' })
  @ApiResponse({ status: 201, description: 'Profile created successfully' })
  createInstructorProfile(@Request() req, @Body() createInstructorProfileDto: CreateInstructorProfileDto) {
    return this.userService.createInstructorProfile(req.user.id, createInstructorProfileDto);
  }

  @ApiBearerAuth("access_token")
  @UseGuards(JwtAuthGuard)
  @Get("/me")
  async getMe(@Request() req) {
    const user = req.user as User;

    return await this.userService.getUserProfile(user.id);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update user profile (full name, phone, bio, preferred language, avatar)' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  async updateProfile(@Request() req, @Body() dto: UpdateProfileDto) {
    return this.userService.updateUserProfile(req.user.id, dto);
  }

  @Patch(':id/toggle-status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Suspend or activate user account' })
  toggleStatus(@Param('id') id: string) {
    return this.userService.toggleUserActiveStatus(id);
  }

  @Patch(':id/role')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update user role' })
  updateRole(@Param('id') id: string, @Body('role') role: RoleName) {
    return this.userService.updateUserRole(id, role);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete user account' })
  remove(@Param('id') id: string) {
    return this.userService.removeUser(id);
  }
}
