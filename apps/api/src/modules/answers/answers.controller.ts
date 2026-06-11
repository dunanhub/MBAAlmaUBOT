import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnswersService } from './answers.service';
import { AnswersQueryDto } from './dto/answers-query.dto';
import { CreateAnswerDto } from './dto/create-answer.dto';

@Controller('answers')
@UseGuards(JwtAuthGuard)
export class AnswersController {
  constructor(private readonly answers: AnswersService) {}

  @Get()
  list(@Query() query: AnswersQueryDto) {
    return this.answers.list(query);
  }

  @Post()
  create(@Body() dto: CreateAnswerDto) {
    return this.answers.create(dto);
  }

  @Get('participants/:participantId/history')
  participantHistory(@Param('participantId') participantId: string) {
    return this.answers.participantHistory(participantId);
  }
}
