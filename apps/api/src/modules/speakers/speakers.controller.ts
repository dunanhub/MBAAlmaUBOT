import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateSpeakerDto } from './dto/create-speaker.dto';
import { UpdateSpeakerDto } from './dto/update-speaker.dto';
import { SpeakersService } from './speakers.service';
import { UploadedImageFile } from './uploaded-image-file.type';

@Controller('speakers')
export class SpeakersController {
  constructor(private readonly speakers: SpeakersService) {}

  @Get()
  list(@Query() query: EventQueryDto) {
    return this.speakers.list(query);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('image'))
  create(@Body() dto: CreateSpeakerDto & { name?: string }, @UploadedFile() file?: UploadedImageFile) {
    return this.speakers.create(dto, file);
  }

  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file'))
  upload(@UploadedFile() file: UploadedImageFile) {
    return this.speakers.upload(file);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('image'))
  update(@Param('id') id: string, @Body() dto: UpdateSpeakerDto & { name?: string }, @UploadedFile() file?: UploadedImageFile) {
    return this.speakers.update(id, dto, file);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string) {
    return this.speakers.remove(id);
  }
}
