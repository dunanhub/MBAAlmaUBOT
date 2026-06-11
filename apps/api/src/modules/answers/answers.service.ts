import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AnswersQueryDto } from './dto/answers-query.dto';
import { CreateAnswerDto } from './dto/create-answer.dto';

@Injectable()
export class AnswersService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateAnswerDto) {
    return this.prisma.participantAnswer.create({ data: dto });
  }

  list(query: AnswersQueryDto) {
    const where: Prisma.ParticipantAnswerWhereInput = {
      participant: { eventId: query.eventId },
      questionId: query.questionId,
      sessionId: query.sessionId,
      sessionOptionId: query.sessionOptionId,
    };

    return this.prisma.participantAnswer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        participant: true,
        question: true,
        session: true,
        sessionOption: true,
      },
    });
  }

  participantHistory(participantId: string) {
    return this.prisma.participantAnswer.findMany({
      where: { participantId },
      orderBy: { createdAt: 'asc' },
      include: {
        question: {
          include: {
            session: { include: { eventDay: true } },
            sessionOption: { include: { session: { include: { eventDay: true } } } },
          },
        },
        session: true,
        sessionOption: true,
      },
    });
  }
}
