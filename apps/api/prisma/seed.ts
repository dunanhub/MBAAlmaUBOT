import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required for seed.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.admin.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });

  const event = await prisma.event.upsert({
    where: { id: 'default-event' },
    update: {},
    create: {
      id: 'default-event',
      title: 'Event Assistant Platform',
      description: 'Default 2-day event',
    },
  });

  await prisma.eventDay.upsert({
    where: { eventId_dayNumber: { eventId: event.id, dayNumber: 1 } },
    update: {},
    create: { eventId: event.id, dayNumber: 1, title: 'День 1' },
  });

  await prisma.eventDay.upsert({
    where: { eventId_dayNumber: { eventId: event.id, dayNumber: 2 } },
    update: {},
    create: { eventId: event.id, dayNumber: 2, title: 'День 2' },
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
