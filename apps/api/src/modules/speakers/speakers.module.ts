import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { SpeakersController } from './speakers.controller';
import { SpeakersService } from './speakers.service';

@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [SpeakersController],
  providers: [SpeakersService],
})
export class SpeakersModule {}
