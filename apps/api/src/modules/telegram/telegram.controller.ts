import { Controller, Post, Query, UseGuards } from '@nestjs/common';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TelegramService } from './telegram.service';

@Controller('telegram')
@UseGuards(JwtAuthGuard)
export class TelegramController {
  constructor(private readonly telegram: TelegramService) {}

  @Post('refresh-menu')
  refreshMenu(@Query() query: EventQueryDto) {
    return this.telegram.refreshMainMenu(query.eventId);
  }
}
