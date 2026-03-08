import { Controller, Post, Body, UseGuards, Request, Param, ParseUUIDPipe } from '@nestjs/common';
import { AssessmentsService } from './assessments.service';
import { StartAssessmentDto } from './dto/start-assessment.dto';
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';
import { JwtAuthGuard } from '../auth/jwt/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('assessments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('assessments')
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) { }

  @Post('start')
  @ApiOperation({ summary: 'Start a lesson quiz or final exam' })
  async startAttempt(@Request() req, @Body() dto: StartAssessmentDto) {
    return await this.assessmentsService.startAttempt(req.user, dto);
  }

  @Post(':attemptId/submit')
  @ApiOperation({ summary: 'Submit answers for an assessment attempt' })
  async submitAttempt(
    @Request() req,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: SubmitAssessmentDto,
  ) {
    return await this.assessmentsService.submitAttempt(req.user, attemptId, dto);
  }
}
