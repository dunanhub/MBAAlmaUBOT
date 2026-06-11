import { AiService } from './ai.service';

describe('AiService', () => {
  it('returns cached reports unless regeneration is requested', async () => {
    const cached = { id: 'report-1' };
    const prisma = {
      aiReport: {
        findUnique: jest.fn().mockResolvedValue(cached),
      },
    };
    const gemini = { generateReport: jest.fn() };
    const service = new AiService(prisma as never, gemini as never);

    await expect(service.generate({ eventId: 'e1', scope: 'EVENT' })).resolves.toEqual(cached);
    expect(gemini.generateReport).not.toHaveBeenCalled();
  });
});
