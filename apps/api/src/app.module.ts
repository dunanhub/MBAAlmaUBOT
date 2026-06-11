import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from './modules/ai/ai.module';
import { AnswersModule } from './modules/answers/answers.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { ProgramModule } from './modules/program/program.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { SpeakersModule } from './modules/speakers/speakers.module';
import { TelegramModule } from './modules/telegram/telegram.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    HealthModule,
    ProgramModule,
    SpeakersModule,
    SessionsModule,
    AnswersModule,
    AiModule,
    TelegramModule,
  ],
})
export class AppModule {}
