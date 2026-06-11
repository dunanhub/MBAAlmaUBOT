import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_EVENT_ID } from '../../common/default-event';
import { EventQueryDto } from '../../common/dto/event-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateSessionOptionDto } from './dto/create-session-option.dto';
import { CreateSessionDto } from './dto/create-session.dto';
import { ManageSessionDto } from './dto/manage-session.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { UpdateSessionDto } from './dto/update-session.dto';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  list(query: EventQueryDto) {
    return this.prisma.session.findMany({
      where: { eventId: query.eventId },
      orderBy: [{ eventDay: { dayNumber: 'asc' } }, { startsAt: 'asc' }],
      include: {
        eventDay: true,
        speaker: true,
        options: { include: { questions: true } },
        questions: true,
      },
    });
  }

  create(dto: CreateSessionDto) {
    return this.prisma.session.create({
      data: {
        ...dto,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      },
    });
  }

  async saveSessionWithQuestions(dto: ManageSessionDto, sessionId?: string) {
    this.validateManagedSession(dto);

    return this.prisma.$transaction(async (tx) => {
      const session = sessionId
        ? await tx.session.update({
            where: { id: sessionId },
            data: { eventId: dto.eventId ?? DEFAULT_EVENT_ID, eventDayId: dto.eventDayId, title: dto.title, type: dto.type },
          })
        : await tx.session.create({
            data: { eventId: dto.eventId ?? DEFAULT_EVENT_ID, eventDayId: dto.eventDayId, title: dto.title, type: dto.type },
          });

      if (dto.type === 'REGULAR') {
        await tx.question.updateMany({
          where: { sessionOption: { sessionId: session.id } },
          data: { isActive: false },
        });

        const existingQuestion = dto.questionId
          ? await tx.question.findUnique({ where: { id: dto.questionId } })
          : await tx.question.findFirst({ where: { sessionId: session.id }, orderBy: { createdAt: 'asc' } });

        if (existingQuestion) {
          await tx.question.update({
            where: { id: existingQuestion.id },
            data: { text: dto.question!, sessionId: session.id, sessionOptionId: null, isActive: true },
          });
        } else {
          await tx.question.create({ data: { sessionId: session.id, text: dto.question! } });
        }
      } else {
        await tx.question.updateMany({
          where: { sessionId: session.id },
          data: { isActive: false },
        });

        const incomingOptions = dto.options ?? [];
        const existingOptions = await tx.sessionOption.findMany({
          where: { sessionId: session.id },
          include: { answers: { select: { id: true }, take: 1 }, questions: true },
        });
        const incomingIds = new Set(incomingOptions.map((option) => option.id).filter(Boolean));

        for (const option of existingOptions) {
          if (!incomingIds.has(option.id)) {
            if (option.answers.length > 0) {
              throw new BadRequestException('Cannot delete a session option that already has answers');
            }
            await tx.sessionOption.delete({ where: { id: option.id } });
          }
        }

        for (const option of incomingOptions) {
          const savedOption = option.id
            ? await tx.sessionOption.update({
                where: { id: option.id },
                data: { title: option.title },
              })
            : await tx.sessionOption.create({
                data: { sessionId: session.id, title: option.title },
              });

          const existingQuestion = option.questionId
            ? await tx.question.findUnique({ where: { id: option.questionId } })
            : await tx.question.findFirst({ where: { sessionOptionId: savedOption.id }, orderBy: { createdAt: 'asc' } });

          if (existingQuestion) {
            await tx.question.update({
              where: { id: existingQuestion.id },
              data: { text: option.question, sessionId: null, sessionOptionId: savedOption.id, isActive: true },
            });
          } else {
            await tx.question.create({ data: { sessionOptionId: savedOption.id, text: option.question } });
          }
        }
      }

      return tx.session.findUnique({
        where: { id: session.id },
        include: {
          eventDay: true,
          speaker: true,
          options: { include: { questions: { orderBy: { createdAt: 'asc' } } }, orderBy: { createdAt: 'asc' } },
          questions: { orderBy: { createdAt: 'asc' } },
        },
      });
    });
  }

  update(id: string, dto: UpdateSessionDto) {
    return this.prisma.session.update({
      where: { id },
      data: {
        ...dto,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
      },
    });
  }

  remove(id: string) {
    return this.prisma.session.delete({ where: { id } });
  }

  async addOption(sessionId: string, dto: CreateSessionOptionDto) {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException('Session not found');
    if (session.type !== 'MULTI_GROUP') {
      throw new BadRequestException('Options can only be added to MULTI_GROUP sessions');
    }

    return this.prisma.sessionOption.create({ data: { ...dto, sessionId } });
  }

  async addQuestion(dto: CreateQuestionDto) {
    if (!dto.sessionId && !dto.sessionOptionId) {
      throw new BadRequestException('Question must be attached to sessionId or sessionOptionId');
    }

    if (dto.sessionId && dto.sessionOptionId) {
      throw new BadRequestException('Question cannot target both session and session option');
    }

    return this.prisma.question.create({ data: dto });
  }

  updateQuestion(questionId: string, dto: UpdateQuestionDto) {
    return this.prisma.question.update({
      where: { id: questionId },
      data: { text: dto.text },
    });
  }

  complete(id: string) {
    return this.prisma.session.update({ where: { id }, data: { status: 'COMPLETED', endsAt: new Date() } });
  }

  async broadcastQuestion(questionId: string) {
    return this.telegram.broadcastQuestion(questionId);
  }

  async broadcastSession(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        questions: { where: { isActive: true }, orderBy: { createdAt: 'asc' } },
        options: { include: { questions: { where: { isActive: true }, orderBy: { createdAt: 'asc' } } } },
      },
    });

    if (!session) throw new NotFoundException('Session not found');

    if (session.type === 'MULTI_GROUP') {
      if (session.options.length < 2) {
        throw new BadRequestException('Multi-session must have at least two options');
      }
      if (session.options.some((option) => option.questions.length === 0)) {
        throw new BadRequestException('Every multi-session option must have a question');
      }

      return this.telegram.broadcastSessionChoice(sessionId);
    }

    const question = session.questions[0];
    if (!question) throw new BadRequestException('Session has no question');
    return this.telegram.broadcastQuestion(question.id);
  }

  answers(sessionId: string) {
    return this.prisma.participantAnswer.findMany({
      where: { OR: [{ sessionId }, { sessionOption: { sessionId } }] },
      orderBy: { createdAt: 'desc' },
      include: { participant: true, question: true, sessionOption: true },
    });
  }

  private validateManagedSession(dto: ManageSessionDto) {
    if (!dto.eventDayId || !dto.title?.trim()) {
      throw new BadRequestException('Session day and title are required');
    }

    if (dto.type === 'REGULAR') {
      if (!dto.question?.trim()) {
        throw new BadRequestException('Regular session question is required');
      }
      return;
    }

    if (!dto.options || dto.options.length < 2) {
      throw new BadRequestException('Multi-session must have at least two options');
    }

    for (const option of dto.options) {
      if (!option.title?.trim() || !option.question?.trim()) {
        throw new BadRequestException('Every multi-session option must have title and question');
      }
    }
  }
}
