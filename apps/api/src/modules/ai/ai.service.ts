import { BadRequestException, Injectable } from '@nestjs/common';
import { AiReportScope, Prisma } from '@prisma/client';
import { DEFAULT_EVENT_ID } from '../../common/default-event';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateReportDto } from './dto/generate-report.dto';
import { GeminiClient, GeminiReport } from './gemini.client';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiClient,
  ) {}

  async getCached(dto: GenerateReportDto) {
    return this.prisma.aiReport.findUnique({
      where: { scope_cacheKey: { scope: dto.scope, cacheKey: this.cacheKey(dto) } },
    });
  }

  async overview(eventId = DEFAULT_EVENT_ID) {
    const [totalParticipants, totalAnswers, totalSessions, report] = await Promise.all([
      this.prisma.participant.count({ where: { eventId } }),
      this.prisma.participantAnswer.count({ where: { participant: { eventId } } }),
      this.prisma.session.count({ where: { eventId } }),
      this.prisma.aiReport.findUnique({
        where: { scope_cacheKey: { scope: 'EVENT', cacheKey: this.cacheKey({ eventId, scope: 'EVENT' }) } },
      }),
    ]);

    return {
      totalParticipants,
      totalAnswers,
      totalSessions,
      lastGeneratedAt: report?.generatedAt ?? null,
      report,
    };
  }

  async generate(dto: GenerateReportDto) {
    const cacheKey = this.cacheKey(dto);
    const cached = dto.regenerate ? null : await this.getCached(dto);
    if (cached) return cached;

    if (dto.scope === 'EVENT') {
      return this.generateEventReport(dto, cacheKey);
    }

    const sources = await this.collectSources(dto);
    if (sources.length === 0) {
      throw new BadRequestException('Недостаточно данных для генерации аналитики.');
    }

    const report = await this.gemini.generateReport(this.buildPrompt(dto, sources));

    return this.prisma.aiReport.upsert({
      where: { scope_cacheKey: { scope: dto.scope, cacheKey } },
      update: this.toReportData(dto, cacheKey, sources.length, report),
      create: this.toReportData(dto, cacheKey, sources.length, report),
    });
  }

  private async generateEventReport(dto: GenerateReportDto, cacheKey: string) {
    const eventId = dto.eventId ?? DEFAULT_EVENT_ID;
    const grouped = await this.collectEventGroupedSources(eventId);

    if (grouped.answers.length === 0) {
      throw new BadRequestException('Недостаточно данных для генерации аналитики.');
    }

    const report = await this.gemini.generateReport(this.buildEventPrompt(grouped));

    return this.prisma.aiReport.upsert({
      where: { scope_cacheKey: { scope: 'EVENT', cacheKey } },
      update: this.toReportData({ ...dto, eventId, scope: 'EVENT' }, cacheKey, grouped.answers.length, report),
      create: this.toReportData({ ...dto, eventId, scope: 'EVENT' }, cacheKey, grouped.answers.length, report),
    });
  }

  private async collectEventGroupedSources(eventId: string) {
    const [participantCount, sessionsCount, answers] = await Promise.all([
      this.prisma.participant.count({ where: { eventId } }),
      this.prisma.session.count({ where: { eventId } }),
      this.prisma.participantAnswer.findMany({
        where: { participant: { eventId } },
        orderBy: { createdAt: 'asc' },
        include: {
          participant: { select: { id: true } },
          question: {
            include: {
              session: { include: { eventDay: true } },
              sessionOption: { include: { session: { include: { eventDay: true } } } },
            },
          },
          session: { include: { eventDay: true } },
          sessionOption: { include: { session: { include: { eventDay: true } } } },
        },
      }),
    ]);

    const records = answers.map((answer) => {
      const session =
        answer.session ??
        answer.sessionOption?.session ??
        answer.question.session ??
        answer.question.sessionOption?.session;
      const sessionOption = answer.sessionOption ?? answer.question.sessionOption;
      const day = session?.eventDay;

      return {
        participantId: answer.participantId,
        day: day?.title ?? null,
        dayNumber: day?.dayNumber ?? null,
        sessionId: session?.id ?? null,
        sessionTitle: session?.title ?? null,
        sessionType: session?.type ?? null,
        sessionOptionId: sessionOption?.id ?? null,
        sessionOptionTitle: sessionOption?.title ?? null,
        questionId: answer.questionId,
        questionText: answer.question.text,
        answerText: answer.answerText,
        createdAt: answer.createdAt.toISOString(),
      };
    });

    return {
      participantCount,
      sessionsCount,
      answersCount: records.length,
      answers: records,
      byDay: this.groupRecords(records, (record) => record.day ?? 'Без дня'),
      bySession: this.groupRecords(records, (record) => record.sessionTitle ?? 'Без сессии'),
      bySessionOption: this.groupRecords(
        records.filter((record) => record.sessionOptionTitle),
        (record) => `${record.sessionTitle ?? 'Без сессии'} / ${record.sessionOptionTitle}`,
      ),
      byQuestion: this.groupRecords(records, (record) => record.questionText),
    };
  }

  private groupRecords<T extends { answerText: string }>(records: T[], getKey: (record: T) => string) {
    const groups = new Map<string, T[]>();
    for (const record of records) {
      const key = getKey(record);
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }

    return Array.from(groups.entries()).map(([key, groupRecords]) => ({
      key,
      answersCount: groupRecords.length,
      answers: groupRecords,
    }));
  }

  private async collectSources(dto: GenerateReportDto) {
    if (dto.scope === 'EVENT') {
      const intermediateReports = await this.prisma.aiReport.findMany({
        where: {
          eventId: dto.eventId,
          scope: { in: ['DAY', 'SESSION', 'SESSION_OPTION', 'QUESTION'] },
        },
        orderBy: { generatedAt: 'asc' },
      });

      if (intermediateReports.length > 0) {
        return intermediateReports.map((report) => ({
          label: `${report.scope}:${report.cacheKey}`,
          text: report.summary,
        }));
      }
    }

    const answers = await this.prisma.participantAnswer.findMany({
      where: this.answerWhere(dto),
      orderBy: { createdAt: 'asc' },
      include: { question: true, session: true, sessionOption: true },
    });

    return answers.map((answer) => ({
      label: answer.question.text,
      text: answer.answerText,
      session: answer.session?.title,
      sessionOption: answer.sessionOption?.title,
    }));
  }

  private answerWhere(dto: GenerateReportDto): Prisma.ParticipantAnswerWhereInput {
    if (dto.scope === 'QUESTION') return { questionId: this.required(dto.questionId, 'questionId') };
    if (dto.scope === 'SESSION') {
      const sessionId = this.required(dto.sessionId, 'sessionId');
      return { OR: [{ sessionId }, { sessionOption: { sessionId } }] };
    }
    if (dto.scope === 'SESSION_OPTION') return { sessionOptionId: this.required(dto.sessionOptionId, 'sessionOptionId') };
    if (dto.scope === 'DAY') {
      const eventDayId = this.required(dto.eventDayId, 'eventDayId');
      return {
        OR: [
          { session: { eventDayId } },
          { sessionOption: { session: { eventDayId } } },
          { question: { session: { eventDayId } } },
          { question: { sessionOption: { session: { eventDayId } } } },
        ],
      };
    }
    return { participant: { eventId: dto.eventId } };
  }

  private buildPrompt(dto: GenerateReportDto, sources: Array<Record<string, unknown>>) {
    return [
      'Analyze participant feedback for a 2-day event.',
      'Return strict JSON with keys: summary, themes, frequentIdeas, sentiment, problems, insights, recommendations.',
      'All array values must be concise Russian-language strings. Summary and sentiment must be Russian-language strings.',
      `Scope: ${dto.scope}`,
      `Sources: ${JSON.stringify(sources)}`,
    ].join('\n');
  }

  private buildEventPrompt(grouped: Record<string, unknown>) {
    return [
      'Ты анализируешь обратную связь участников мероприятия для организаторов.',
      'Используй только переданные сгруппированные ответы. Не придумывай факты.',
      'Ответь строго валидным JSON без markdown.',
      'JSON schema:',
      JSON.stringify({
        summary: 'string',
        days: [{ day: 'string', answersCount: 0, summary: 'string', themes: ['string'], insights: ['string'] }],
        sessions: [{ sessionTitle: 'string', answersCount: 0, summary: 'string', themes: ['string'], insights: ['string'] }],
        multiSessions: [
          {
            sessionTitle: 'string',
            options: [{ optionTitle: 'string', answersCount: 0, mainThemes: ['string'], insights: ['string'] }],
            overall: 'string',
            comparison: 'string',
          },
        ],
        mainThemes: ['string'],
        problems: ['string'],
        recommendations: ['string'],
      }),
      'Все текстовые значения должны быть на русском языке, кратко и понятно.',
      `Grouped feedback: ${JSON.stringify(grouped)}`,
    ].join('\n');
  }

  private toReportData(dto: GenerateReportDto, cacheKey: string, sourceCount: number, report: GeminiReport) {
    const rawResponse = JSON.parse(JSON.stringify(report)) as Prisma.InputJsonValue;

    return {
      eventId: dto.eventId,
      eventDayId: dto.eventDayId,
      sessionId: dto.sessionId,
      sessionOptionId: dto.sessionOptionId,
      questionId: dto.questionId,
      scope: dto.scope as AiReportScope,
      cacheKey,
      sourceCount,
      summary: report.summary,
      themes: report.mainThemes ?? report.themes,
      frequentIdeas: report.frequentIdeas,
      sentiment: report.sentiment,
      problems: report.problems,
      insights: report.insights,
      recommendations: report.recommendations,
      rawResponse,
      generatedAt: new Date(),
    };
  }

  private cacheKey(dto: GenerateReportDto) {
    const id =
      dto.questionId ??
      dto.sessionOptionId ??
      dto.sessionId ??
      dto.eventDayId ??
      dto.eventId;
    return `${dto.eventId}:${dto.scope}:${id}`;
  }

  private required(value: string | undefined, name: string) {
    if (!value) throw new BadRequestException(`${name} is required for this report scope`);
    return value;
  }
}
