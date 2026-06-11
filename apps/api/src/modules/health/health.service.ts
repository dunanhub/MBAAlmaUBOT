import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async status() {
    const database = await this.databaseStatus();

    return {
      telegramBot: {
        status: this.config.get<string>('TELEGRAM_BOT_TOKEN') ? 'configured' : 'missing_token',
      },
      database,
      aiService: {
        status: this.config.get<string>('GEMINI_API_KEY') ? 'configured' : 'missing_api_key',
        provider: 'gemini',
        model: this.config.get<string>('GEMINI_MODEL') ?? 'gemini-1.5-flash',
      },
    };
  }

  private async databaseStatus() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok' };
    } catch (error) {
      return { status: 'error', message: error instanceof Error ? error.message : 'Unknown error' };
    }
  }
}
