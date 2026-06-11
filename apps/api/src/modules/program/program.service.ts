import { Injectable } from '@nestjs/common';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import { CreateProgramItemDto } from './dto/create-program-item.dto';
import { UpdateProgramItemDto } from './dto/update-program-item.dto';

@Injectable()
export class ProgramService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  list(query: EventQueryDto) {
    return this.prisma.eventDay.findMany({
      where: { eventId: query.eventId },
      orderBy: { dayNumber: 'asc' },
      include: {
        programItems: {
          orderBy: { startsAt: 'asc' },
          include: { speaker: true, session: true },
        },
      },
    });
  }

  create(dto: CreateProgramItemDto) {
    return this.prisma.programItem.create({
      data: {
        ...dto,
        startsAt: new Date(dto.startsAt),
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      },
    });
  }

  update(id: string, dto: UpdateProgramItemDto) {
    return this.prisma.programItem.update({
      where: { id },
      data: {
        ...dto,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      },
    });
  }

  remove(id: string) {
    return this.prisma.programItem.delete({ where: { id } });
  }

  notify(eventId: string) {
    return this.telegram.notifyProgramChanged(eventId);
  }
}
