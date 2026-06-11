import { BadRequestException } from '@nestjs/common';
import { SessionsService } from './sessions.service';

describe('SessionsService', () => {
  it('rejects adding options to regular sessions', async () => {
    const prisma = {
      session: {
        findUnique: jest.fn().mockResolvedValue({ id: 's1', type: 'REGULAR' }),
      },
    };
    const service = new SessionsService(prisma as never, {} as never);

    await expect(service.addOption('s1', { title: 'A' })).rejects.toBeInstanceOf(BadRequestException);
  });
});
