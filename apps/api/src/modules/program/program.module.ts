import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TelegramModule } from '../telegram/telegram.module';
import { ProgramController } from './program.controller';
import { ProgramService } from './program.service';

@Module({
  imports: [AuthModule, TelegramModule],
  controllers: [ProgramController],
  providers: [ProgramService],
})
export class ProgramModule {}
