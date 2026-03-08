import { Controller, Post, UseGuards } from '@nestjs/common';
import { SeedService } from './seed.service';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleName } from '../users/entities/role.entity';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('seed')
@Controller('seed')
export class SeedController {
  constructor(private readonly seedService: SeedService) { }

  @Post('admin')
  @ApiOperation({ summary: 'Seed the initial admin user' })
  async seedAdmin() {
    await this.seedService.seedAdmin();
    return { message: 'Admin seeding triggered' };
  }

  @Post('questions')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiOperation({ summary: 'Seed questions for all lessons (Admin only)' })
  async seedQuestions() {
    await this.seedService.seedQuestions();
    return { message: 'Question seeding triggered' };
  }
}
