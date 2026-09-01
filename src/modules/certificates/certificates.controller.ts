import { Controller, Get, Param, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { CertificatesService } from './certificates.service';

@ApiTags('certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Get('my-certificates')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get all certificates for logged in student' })
  async getMyCertificates(@Request() req) {
    return await this.certificatesService.getMyCertificates(req.user.id);
  }

  @Get('verify/:id')
  @ApiOperation({ summary: 'Public read-only certificate verification' })
  async verifyCertificate(@Param('id') id: string) {
    return await this.certificatesService.verifyCertificate(id);
  }
}
