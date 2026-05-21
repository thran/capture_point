import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const startsAt = new Date(now.getTime() - 15 * 60 * 1000);
  const endsAt = new Date(now.getTime() + 4 * 60 * 60 * 1000);

  const game = await prisma.game.upsert({
    where: { slug: 'demo' },
    update: { name: 'Demo hra o body', startsAt, endsAt, status: 'ACTIVE', testMode: false },
    create: {
      slug: 'demo',
      name: 'Demo hra o body',
      startsAt,
      endsAt,
      status: 'ACTIVE',
      testMode: false,
    },
  });

  await prisma.team.upsert({
    where: { joinToken: 'red-demo-token' },
    update: { name: 'Červený tým', color: '#ef4444' },
    create: { gameId: game.id, name: 'Červený tým', color: '#ef4444', joinToken: 'red-demo-token' },
  });

  await prisma.team.upsert({
    where: { joinToken: 'blue-demo-token' },
    update: { name: 'Modrý tým', color: '#3b82f6' },
    create: { gameId: game.id, name: 'Modrý tým', color: '#3b82f6', joinToken: 'blue-demo-token' },
  });

  const points = [
    { name: 'Severní brána', code: 'north-gate-demo', latitude: 50.0875, longitude: 14.4213, value: 1 },
    { name: 'Stará věž', code: 'old-tower-demo', latitude: 50.0869, longitude: 14.4232, value: 2 },
    { name: 'Fontána', code: 'fountain-demo', latitude: 50.0859, longitude: 14.4207, value: 1.5 },
  ];

  for (const point of points) {
    await prisma.capturePoint.upsert({
      where: { gameId_code: { gameId: game.id, code: point.code } },
      update: point,
      create: { gameId: game.id, radiusMeters: 30, ...point },
    });
  }

  console.log('Demo game has been created.');
  console.log('Map: http://localhost:3000/games/demo');
  console.log('Join the red team: http://localhost:3000/games/demo/join/red-demo-token');
  console.log('Join the blue team: http://localhost:3000/games/demo/join/blue-demo-token');
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    process.exit(1);
  });
