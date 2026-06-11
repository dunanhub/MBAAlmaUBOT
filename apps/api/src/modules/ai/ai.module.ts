import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { GeminiClient } from './gemini.client';

@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [AiService, GeminiClient],
})
export class AiModule {}
