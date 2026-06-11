import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
import { GenerateReportDto } from './dto/generate-report.dto';

@Controller('analytics')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('overview')
  overview(@Query('eventId') eventId?: string) {
    return this.ai.overview(eventId);
  }

  @Get('report')
  getCached(@Query() query: GenerateReportDto) {
    return this.ai.getCached(query);
  }

  @Post('generate')
  generate(@Body() dto: GenerateReportDto) {
    return this.ai.generate(dto);
  }

  @Post('regenerate')
  regenerate(@Body() dto: GenerateReportDto) {
    return this.ai.generate({ ...dto, regenerate: true });
  }
}
