import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateSessionOptionDto } from './dto/create-session-option.dto';
import { CreateSessionDto } from './dto/create-session.dto';
import { ManageSessionDto } from './dto/manage-session.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { SessionsService } from './sessions.service';

@Controller('sessions')
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get()
  list(@Query() query: EventQueryDto) {
    return this.sessions.list(query);
  }

  @Post()
  create(@Body() dto: CreateSessionDto) {
    return this.sessions.create(dto);
  }

  @Post('manage')
  manageCreate(@Body() dto: ManageSessionDto) {
    return this.sessions.saveSessionWithQuestions(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSessionDto) {
    return this.sessions.update(id, dto);
  }

  @Patch(':id/manage')
  manageUpdate(@Param('id') id: string, @Body() dto: ManageSessionDto) {
    return this.sessions.saveSessionWithQuestions(dto, id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.sessions.remove(id);
  }

  @Post(':id/options')
  addOption(@Param('id') id: string, @Body() dto: CreateSessionOptionDto) {
    return this.sessions.addOption(id, dto);
  }

  @Post('questions')
  addQuestion(@Body() dto: CreateQuestionDto) {
    return this.sessions.addQuestion(dto);
  }

  @Patch('questions/:questionId')
  updateQuestion(@Param('questionId') questionId: string, @Body() dto: UpdateQuestionDto) {
    return this.sessions.updateQuestion(questionId, dto);
  }

  @Post(':id/complete')
  complete(@Param('id') id: string) {
    return this.sessions.complete(id);
  }

  @Post('questions/:questionId/broadcast')
  broadcastQuestion(@Param('questionId') questionId: string) {
    return this.sessions.broadcastQuestion(questionId);
  }

  @Post(':id/broadcast')
  broadcastSession(@Param('id') id: string) {
    return this.sessions.broadcastSession(id);
  }

  @Get(':id/answers')
  answers(@Param('id') id: string) {
    return this.sessions.answers(id);
  }
}
