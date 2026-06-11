import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateProgramItemDto } from './dto/create-program-item.dto';
import { UpdateProgramItemDto } from './dto/update-program-item.dto';
import { ProgramService } from './program.service';

@Controller('program')
export class ProgramController {
  constructor(private readonly program: ProgramService) {}

  @Get()
  list(@Query() query: EventQueryDto) {
    return this.program.list(query);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateProgramItemDto) {
    return this.program.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() dto: UpdateProgramItemDto) {
    return this.program.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string) {
    return this.program.remove(id);
  }

  @Post('notify')
  @UseGuards(JwtAuthGuard)
  notify(@Query() query: EventQueryDto) {
    return this.program.notify(query.eventId);
  }
}
