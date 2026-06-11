import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { join } from 'path';
import { Context, Markup, Telegraf } from 'telegraf';
import { DEFAULT_EVENT_ID } from '../../common/default-event';
import { PrismaService } from '../prisma/prisma.service';

type PendingAnswer = {
  questionId: string;
  sessionId?: string;
  sessionOptionId?: string;
};

const FORUM_PHOTOS_URL = 'https://nurkenomirbay.kz/disk/05-06-2026-almau-forum-p5vvt7';
const PRESENTATIONS_URL = 'https://drive.google.com/drive/folders/1VF2U6QyJcl2YftcWv4jJsfJ5r8isbkh3?usp=sharing';

@Injectable()
export class TelegramService implements OnModuleInit {
  private readonly logger = new Logger(TelegramService.name);
  private readonly pendingAnswers = new Map<string, PendingAnswer>();
  private bot?: Telegraf;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    const token = this.config.get<string>('TELEGRAM_BOT_TOKEN');

    if (!token) {
      this.logger.warn('Telegram bot token is not configured. Bot is disabled.');
      return;
    }

    this.bot = new Telegraf(token);
    this.registerHandlers();
    void this.bot.launch().then(() => this.logger.log('Telegram bot started'));
  }

  isConfigured() {
    return Boolean(this.bot);
  }

  async notifyProgramChanged(eventId = DEFAULT_EVENT_ID) {
    const participants = await this.prisma.participant.findMany({ where: { eventId } });
    await this.broadcast(
      participants.map((participant) => participant.telegramId),
      'В программе произошли изменения. Проверьте актуальную программу в боте.',
    );
    return { notified: participants.length };
  }

  async refreshMainMenu(eventId = DEFAULT_EVENT_ID) {
    const participants = await this.prisma.participant.findMany({ where: { eventId } });
    let notified = 0;
    let failed = 0;

    for (const participant of participants) {
      try {
        await this.bot?.telegram.sendMessage(
          participant.telegramId,
          'Меню обновлено. Теперь вы можете ответить на пропущенные вопросы через кнопку «Ответить на вопросы».',
          this.mainMenuKeyboard(),
        );
        notified += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(`Failed to refresh menu for Telegram user ${participant.telegramId}: ${error}`);
      }
    }

    return { notified, failed, total: participants.length };
  }

  async broadcastQuestion(questionId: string) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      include: {
        session: { include: { options: true } },
        sessionOption: { include: { session: true } },
      },
    });

    if (!question) {
      throw new Error('Question not found');
    }

    const eventId = question.session?.eventId ?? question.sessionOption?.session.eventId ?? DEFAULT_EVENT_ID;
    const participants = await this.prisma.participant.findMany({ where: { eventId } });
    let notified = 0;
    let failed = 0;

    for (const participant of participants) {
      try {
        if (question.session?.type === 'MULTI_GROUP' && question.session.options.length > 0) {
          await this.sendMultiSessionChoice(participant.telegramId, question.session.title, question.session.options);
        } else {
          await this.sendMessage(participant.telegramId, this.formatQuestionBroadcast(question));
          this.pendingAnswers.set(participant.telegramId, {
            questionId,
            sessionId: question.sessionId ?? question.sessionOption?.sessionId,
            sessionOptionId: question.sessionOptionId ?? undefined,
          });
        }
        notified += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(`Failed to broadcast question ${questionId} to Telegram user ${participant.telegramId}: ${error}`);
      }
    }

    await this.prisma.question.update({ where: { id: questionId }, data: { broadcastedAt: new Date() } });
    return { notified, failed, total: participants.length };
  }

  async broadcastSessionChoice(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        options: {
          include: { questions: { where: { isActive: true }, orderBy: { createdAt: 'asc' }, take: 1 } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!session) {
      throw new Error('Session not found');
    }

    const participants = await this.prisma.participant.findMany({ where: { eventId: session.eventId } });
    let notified = 0;
    let failed = 0;

    for (const participant of participants) {
      try {
        await this.sendMultiSessionChoice(participant.telegramId, session.title, session.options);
        notified += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(`Failed to broadcast session choice ${sessionId} to Telegram user ${participant.telegramId}: ${error}`);
      }
    }

    await this.prisma.question.updateMany({
      where: { sessionOption: { sessionId }, isActive: true },
      data: { broadcastedAt: new Date() },
    });

    return { notified, failed, total: participants.length };
  }

  private registerHandlers() {
    this.bot?.start(async (ctx) => {
      await this.upsertParticipant(ctx);
      // Временно отключено: верните кнопку "Спикеры" в меню, когда раздел снова понадобится.
      // await ctx.reply('Выберите раздел:', Markup.keyboard([['Программа', 'Спикеры'], ['Мои ответы']]).resize());
      await ctx.reply('Выберите раздел:', this.mainMenuKeyboard());
    });

    this.bot?.hears('Программа', async (ctx) => {
      await ctx.reply(
        'Выберите день:',
        Markup.inlineKeyboard([Markup.button.callback('День 1', 'program:1'), Markup.button.callback('День 2', 'program:2')]),
      );
    });

    // Временно отключено вместе с кнопкой "Спикеры" в главном меню.
    // this.bot?.hears('Спикеры', async (ctx) => this.showSpeakers(ctx));
    this.bot?.hears('Ответить на вопросы', async (ctx) => this.showPendingQuestions(ctx));
    this.bot?.hears('Фотографии с форума', async (ctx) => {
      await ctx.reply(`Фотографии с форума доступны по ссылке:\n${FORUM_PHOTOS_URL}`);
    });
    this.bot?.hears('Презентации', async (ctx) => {
      await ctx.reply(`Все презентации доступны по ссылке:\n${PRESENTATIONS_URL}`);
    });
    this.bot?.hears('Мои ответы', async (ctx) => this.showHistory(ctx));

    this.bot?.action(/^program:(\d+)$/, async (ctx) => {
      const dayNumber = Number(ctx.match[1]);
      await this.showProgram(ctx, dayNumber);
      await ctx.answerCbQuery();
    });

    this.bot?.action(/^speaker:(.+)$/, async (ctx) => {
      await this.showSpeaker(ctx, ctx.match[1]);
      await ctx.answerCbQuery();
    });

    this.bot?.action(/^pending-session:(.+)$/, async (ctx) => {
      await this.showPendingSessionQuestion(ctx, ctx.match[1]);
      await ctx.answerCbQuery();
    });

    this.bot?.action(/^option:(.+)$/, async (ctx) => {
      const option = await this.prisma.sessionOption.findUnique({
        where: { id: ctx.match[1] },
        include: {
          session: true,
          questions: { where: { isActive: true }, orderBy: { createdAt: 'asc' }, take: 1 },
        },
      });

      const question = option?.questions[0];
      if (!option || !question || !question.broadcastedAt || !ctx.from) {
        await ctx.answerCbQuery('Вопрос не найден');
        return;
      }

      const participant = await this.upsertParticipant(ctx);
      if (await this.hasParticipantAnsweredSession(participant.id, option.sessionId)) {
        await ctx.reply('Вы уже ответили на этот вопрос.');
        await ctx.answerCbQuery();
        return;
      }

      this.pendingAnswers.set(String(ctx.from.id), {
        questionId: question.id,
        sessionId: option.sessionId,
        sessionOptionId: option.id,
      });
      await ctx.reply(this.formatOptionQuestion(option.title, question.text));
      await ctx.answerCbQuery();
    });

    this.bot?.on('text', async (ctx) => {
      if (!ctx.from) return;
      const telegramId = String(ctx.from.id);
      const pending = this.pendingAnswers.get(telegramId);

      if (!pending) return;

      const participant = await this.upsertParticipant(ctx);
      if (await this.hasParticipantAnsweredPending(participant.id, pending)) {
        this.pendingAnswers.delete(telegramId);
        await ctx.reply('Вы уже ответили на этот вопрос.');
        return;
      }

      await this.prisma.participantAnswer.create({
        data: {
          participantId: participant.id,
          questionId: pending.questionId,
          sessionId: pending.sessionId,
          sessionOptionId: pending.sessionOptionId,
          answerText: ctx.message.text,
        },
      });
      this.pendingAnswers.delete(telegramId);
      await ctx.reply('Спасибо! Ваш ответ сохранён.');
    });
  }

  private async upsertParticipant(ctx: Context) {
    if (!ctx.from) {
      throw new Error('Telegram user is missing');
    }

    return this.prisma.participant.upsert({
      where: { telegramId: String(ctx.from.id) },
      update: {
        firstName: ctx.from.first_name,
        lastName: ctx.from.last_name,
        username: ctx.from.username,
      },
      create: {
        eventId: DEFAULT_EVENT_ID,
        telegramId: String(ctx.from.id),
        firstName: ctx.from.first_name,
        lastName: ctx.from.last_name,
        username: ctx.from.username,
      },
    });
  }

  private async showProgram(ctx: Context, dayNumber: number) {
    const day = await this.prisma.eventDay.findUnique({
      where: { eventId_dayNumber: { eventId: DEFAULT_EVENT_ID, dayNumber } },
      include: { programItems: { orderBy: { startsAt: 'asc' } } },
    });

    if (!day || day.programItems.length === 0) {
      await ctx.reply('Программа пока не заполнена.');
      return;
    }

    const text = [this.formatProgramHeader(day), day.programItems.map((item) => this.formatProgramItem(item)).join('\n\n')].join('\n\n');
    await this.replyLongText(ctx, text);
  }

  private async showPendingQuestions(ctx: Context) {
    const participant = await this.upsertParticipant(ctx);
    const sessions = await this.prisma.session.findMany({
      where: {
        eventId: DEFAULT_EVENT_ID,
        OR: [
          { type: 'REGULAR', questions: { some: { isActive: true, broadcastedAt: { not: null } } } },
          { type: 'MULTI_GROUP', options: { some: { questions: { some: { isActive: true, broadcastedAt: { not: null } } } } } },
        ],
      },
      orderBy: [{ eventDay: { dayNumber: 'asc' } }, { createdAt: 'asc' }],
      include: {
        questions: {
          where: { isActive: true, broadcastedAt: { not: null } },
          orderBy: { createdAt: 'asc' },
          take: 1,
        },
        options: {
          include: {
            questions: {
              where: { isActive: true, broadcastedAt: { not: null } },
              orderBy: { createdAt: 'asc' },
              take: 1,
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const availableSessions = [];
    for (const session of sessions) {
      if (session.type === 'MULTI_GROUP') {
        if (!(await this.hasParticipantAnsweredSession(participant.id, session.id)) && session.options.some((option) => option.questions.length > 0)) {
          availableSessions.push(session);
        }
        continue;
      }

      const question = session.questions[0];
      if (question && !(await this.hasParticipantAnsweredQuestion(participant.id, question.id, session.id))) {
        availableSessions.push(session);
      }
    }

    if (availableSessions.length === 0) {
      await ctx.reply('У вас нет новых вопросов для ответа.');
      return;
    }

    await ctx.reply(
      'Выберите сессию, на вопрос которой хотите ответить:',
      Markup.inlineKeyboard(availableSessions.map((session) => [Markup.button.callback(session.title, `pending-session:${session.id}`)])),
    );
  }

  private async showPendingSessionQuestion(ctx: Context, sessionId: string) {
    if (!ctx.from) return;

    const participant = await this.upsertParticipant(ctx);
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        questions: {
          where: { isActive: true, broadcastedAt: { not: null } },
          orderBy: { createdAt: 'asc' },
          take: 1,
        },
        options: {
          include: {
            questions: {
              where: { isActive: true, broadcastedAt: { not: null } },
              orderBy: { createdAt: 'asc' },
              take: 1,
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!session) {
      await ctx.reply('Вопрос не найден');
      return;
    }

    if (session.type === 'MULTI_GROUP') {
      if (await this.hasParticipantAnsweredSession(participant.id, session.id)) {
        await ctx.reply('Вы уже ответили на этот вопрос.');
        return;
      }

      const availableOptions = [];
      for (const option of session.options) {
        if (option.questions.length > 0 && !(await this.hasParticipantAnsweredOption(participant.id, option.id))) {
          availableOptions.push(option);
        }
      }

      if (availableOptions.length === 0) {
        await ctx.reply('Вы уже ответили на этот вопрос.');
        return;
      }

      await ctx.reply(
        'Выберите, в какой сессии вы были:',
        Markup.inlineKeyboard(availableOptions.map((option) => [Markup.button.callback(option.title, `option:${option.id}`)])),
      );
      return;
    }

    const question = session.questions[0];
    if (!question) {
      await ctx.reply('Вопрос не найден');
      return;
    }

    if (await this.hasParticipantAnsweredQuestion(participant.id, question.id, session.id)) {
      await ctx.reply('Вы уже ответили на этот вопрос.');
      return;
    }

    this.pendingAnswers.set(String(ctx.from.id), {
      questionId: question.id,
      sessionId: session.id,
    });
    await ctx.reply(this.formatQuestionBroadcast({ text: question.text, session }));
  }

  private async showSpeakers(ctx: Context) {
    const speakers = await this.prisma.speaker.findMany({
      where: { eventId: DEFAULT_EVENT_ID },
      orderBy: { fullName: 'asc' },
    });

    if (speakers.length === 0) {
      await ctx.reply('Список спикеров пока пуст.');
      return;
    }

    await ctx.reply(
      'Выберите спикера:',
      Markup.inlineKeyboard(speakers.map((speaker) => [Markup.button.callback(speaker.fullName, `speaker:${speaker.id}`)])),
    );
  }

  private async showSpeaker(ctx: Context, speakerId: string) {
    const speaker = await this.prisma.speaker.findUnique({ where: { id: speakerId } });
    if (!speaker) {
      await ctx.reply('Спикер не найден.');
      return;
    }

    const speakerDescription = speaker.description || speaker.bio || '';
    const caption = [`👤 ${speaker.fullName}`, speakerDescription].filter(Boolean).join('\n\n');

    if (speaker.photoUrl) {
      try {
        await ctx.replyWithPhoto(this.getSpeakerPhotoSource(speaker.photoUrl), { caption });
        return;
      } catch (error) {
        this.logger.warn(`Failed to send speaker photo ${speaker.id}: ${error}`);
      }
    }

    await ctx.reply(caption);
  }

  private async showHistory(ctx: Context) {
    if (!ctx.from) return;
    const participant = await this.prisma.participant.findUnique({
      where: { telegramId: String(ctx.from.id) },
      include: {
        answers: {
          orderBy: { createdAt: 'asc' },
          include: {
            question: { include: { session: { include: { eventDay: true } }, sessionOption: { include: { session: { include: { eventDay: true } } } } } },
          },
        },
      },
    });

    if (!participant || participant.answers.length === 0) {
      await ctx.reply('У вас пока нет сохраненных ответов.');
      return;
    }

    const text = participant.answers
      .map((answer) => {
        const session = answer.question.session ?? answer.question.sessionOption?.session;
        return `${session?.eventDay.title ?? 'День'}\n${session?.title ?? 'Сессия'}\nВопрос: ${answer.question.text}\nОтвет: ${answer.answerText}`;
      })
      .join('\n\n');
    await ctx.reply(text);
  }

  private async hasParticipantAnsweredPending(participantId: string, pending: PendingAnswer) {
    if (pending.sessionOptionId) {
      return this.hasParticipantAnsweredOption(participantId, pending.sessionOptionId);
    }

    if (pending.sessionId) {
      return this.hasParticipantAnsweredQuestion(participantId, pending.questionId, pending.sessionId);
    }

    return this.hasParticipantAnsweredQuestion(participantId, pending.questionId);
  }

  private async hasParticipantAnsweredQuestion(participantId: string, questionId: string, sessionId?: string) {
    const answer = await this.prisma.participantAnswer.findFirst({
      where: {
        participantId,
        OR: [{ questionId }, ...(sessionId ? [{ sessionId }] : [])],
      },
      select: { id: true },
    });

    return Boolean(answer);
  }

  private async hasParticipantAnsweredOption(participantId: string, sessionOptionId: string) {
    const answer = await this.prisma.participantAnswer.findFirst({
      where: {
        participantId,
        OR: [{ sessionOptionId }, { question: { sessionOptionId } }],
      },
      select: { id: true },
    });

    return Boolean(answer);
  }

  private async hasParticipantAnsweredSession(participantId: string, sessionId: string) {
    const answer = await this.prisma.participantAnswer.findFirst({
      where: {
        participantId,
        OR: [{ sessionId }, { sessionOption: { sessionId } }, { question: { sessionId } }, { question: { sessionOption: { sessionId } } }],
      },
      select: { id: true },
    });

    return Boolean(answer);
  }

  private async sendMultiSessionChoice(telegramId: string, sessionTitle: string, options: Array<{ id: string; title: string }>) {
    if (!this.bot) {
      throw new Error('Telegram bot is not configured');
    }

    await this.bot.telegram.sendMessage(
      telegramId,
      [sessionTitle, 'Выберите, в какой сессии вы были:'].filter(Boolean).join('\n\n'),
      Markup.inlineKeyboard(options.map((option) => [Markup.button.callback(option.title, `option:${option.id}`)])),
    );
  }

  private mainMenuKeyboard() {
    return Markup.keyboard([
      ['Программа', 'Ответить на вопросы'],
      ['Фотографии с форума', 'Презентации'],
      ['Мои ответы'],
    ]).resize();
  }

  private async sendMessage(telegramId: string, text: string) {
    if (!this.bot) {
      throw new Error('Telegram bot is not configured');
    }

    await this.bot.telegram.sendMessage(telegramId, text);
  }

  private async broadcast(telegramIds: string[], text: string) {
    for (const telegramId of telegramIds) {
      await this.bot?.telegram.sendMessage(telegramId, text).catch((error) => {
        this.logger.warn(`Failed to notify Telegram user ${telegramId}: ${error}`);
      });
    }
  }

  private formatTime(value: Date) {
    return value.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  private formatProgramHeader(day: { title: string; date?: Date | null }) {
    const date = day.date ? ` (${day.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })})` : '';
    return `<b>${this.escapeHtml(`${day.title}${date}`)}</b>`;
  }

  private formatProgramItem(item: { startsAt: Date; endsAt?: Date | null; title: string; description?: string | null; location?: string | null }) {
    const time = item.endsAt ? `${this.formatTime(item.startsAt)} – ${this.formatTime(item.endsAt)}` : this.formatTime(item.startsAt);
    const text = item.description?.trim() || item.title;
    const location = item.location?.trim();

    return [`• <b>${this.escapeHtml(time)}</b> | ${this.escapeHtml(text)}`, location ? `  ${this.escapeHtml(location)}` : ''].filter(Boolean).join('\n');
  }

  private async replyLongText(ctx: Context, text: string) {
    const maxTelegramMessageLength = 3900;
    const chunks: string[] = [];
    let current = '';

    for (const block of text.split('\n\n')) {
      const next = current ? `${current}\n\n${block}` : block;
      if (next.length <= maxTelegramMessageLength) {
        current = next;
        continue;
      }

      if (current) chunks.push(current);

      if (block.length <= maxTelegramMessageLength) {
        current = block;
      } else {
        for (let index = 0; index < block.length; index += maxTelegramMessageLength) {
          chunks.push(block.slice(index, index + maxTelegramMessageLength));
        }
        current = '';
      }
    }

    if (current) chunks.push(current);

    for (const chunk of chunks) {
      await ctx.reply(chunk, { parse_mode: 'HTML' });
    }
  }

  private escapeHtml(value: string) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private formatQuestionBroadcast(question: { text: string; session?: { title: string } | null; sessionOption?: { session: { title: string } } | null }) {
    const sessionTitle = question.session?.title ?? question.sessionOption?.session.title;
    return [sessionTitle, 'Вопрос:', question.text, 'Пожалуйста, отправьте свой ответ сообщением.'].filter(Boolean).join('\n\n');
  }

  private formatOptionQuestion(optionTitle: string, questionText: string) {
    return [`Вы выбрали: ${optionTitle}`, 'Вопрос:', questionText, 'Пожалуйста, отправьте свой ответ сообщением.'].join('\n\n');
  }

  private getSpeakerPhotoSource(photoPath: string) {
    if (photoPath.startsWith('/uploads/')) {
      return { source: join(process.cwd(), photoPath) };
    }

    if (/^https?:\/\//i.test(photoPath)) {
      return photoPath;
    }

    const publicApiUrl = this.config.get<string>('PUBLIC_API_URL')?.replace(/\/$/, '') ?? 'http://localhost:3001';
    return `${publicApiUrl}${photoPath.startsWith('/') ? photoPath : `/${photoPath}`}`;
  }
}
