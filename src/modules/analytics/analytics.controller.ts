import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleName } from '../users/entities/role.entity';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) { }

  @Get('instructor')
  @Roles(RoleName.INSTRUCTOR, RoleName.ADMIN)
  @ApiOperation({ summary: 'Get instructor specific analytics' })
  async getInstructorStats(@Request() req) {
    return await this.analyticsService.getInstructorStats(req.user.id);
  }

  @Get('student')
  @Roles(RoleName.STUDENT)
  @ApiOperation({ summary: 'Get student specific analytics' })
  async getStudentStats(@Request() req) {
    return await this.analyticsService.getStudentStats(req.user.id);
  }

  @Get('admin')
  @Roles(RoleName.ADMIN)
  @ApiOperation({ summary: 'Get system-wide analytics (Admin only)' })
  async getAdminStats() {
    return await this.analyticsService.getAdminStats();
  }
}
