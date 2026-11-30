import bcrypt from 'bcryptjs';
import { PrismaClient, type Role } from '@prisma/client';

const prisma = new PrismaClient();
const ROUNDS = 12;

// demo accounts, credentials can be overridden through env
const users: Array<{ name: string; email: string; password: string; role: Role }> = [
  {
    name: 'Administrador Starlife',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@starlife.dev',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'starlife-admin-123',
    role: 'ADMIN',
  },
  {
    name: 'Trainer Starlife',
    email: process.env.SEED_TRAINER_EMAIL ?? 'trainer@starlife.dev',
    password: process.env.SEED_TRAINER_PASSWORD ?? 'starlife-trainer-123',
    role: 'TRAINER',
  },
  {
    name: 'Membro Starlife',
    email: process.env.SEED_MEMBER_EMAIL ?? 'member@starlife.dev',
    password: process.env.SEED_MEMBER_PASSWORD ?? 'starlife-member-123',
    role: 'MEMBER',
  },
  { name: 'Ana Beatriz Lima', email: 'ana@starlife.dev', password: 'starlife-member-123', role: 'MEMBER' },
  { name: 'Carlos Eduardo Rocha', email: 'carlos@starlife.dev', password: 'starlife-member-123', role: 'MEMBER' },
  { name: 'Fernanda Alves', email: 'fernanda@starlife.dev', password: 'starlife-member-123', role: 'MEMBER' },
];

const seeded: Record<string, Awaited<ReturnType<typeof upsertUser>>> = {};

function upsertUser({ password: _password, ...user }: (typeof users)[number], passwordHash: string) {
  return prisma.user.upsert({
    where: { email: user.email },
    update: {},
    create: {
      ...user,
      passwordHash,
      ...(user.role === 'MEMBER' && { member: { create: {} } }),
    },
    include: { member: true },
  });
}

for (const user of users) {
  seeded[user.email] = await upsertUser(user, await bcrypt.hash(user.password, ROUNDS));
  console.log(`seeded ${user.role.toLowerCase()} ${user.email}`);
}

// sample workouts and check-ins only on an empty database, so re-running is safe
if ((await prisma.workout.count()) === 0) {
  const trainer = seeded[users[1].email];
  const members = users.filter((u) => u.role === 'MEMBER').map((u) => seeded[u.email].member!);

  const plans = [
    {
      title: 'Treino A — Inferiores',
      description: 'Foco em quadríceps e glúteos. Descanso de 90 s entre séries.',
      exercises: [
        { name: 'Agachamento livre', sets: 4, reps: 10, load: 60 },
        { name: 'Leg press 45°', sets: 4, reps: 12, load: 180 },
        { name: 'Cadeira extensora', sets: 3, reps: 15, load: 40 },
        { name: 'Elevação pélvica', sets: 3, reps: 12, load: 80 },
      ],
    },
    {
      title: 'Treino B — Superiores',
      description: 'Peito, costas e ombros.',
      exercises: [
        { name: 'Supino reto', sets: 4, reps: 10, load: 50 },
        { name: 'Puxada frontal', sets: 4, reps: 12, load: 45 },
        { name: 'Desenvolvimento com halteres', sets: 3, reps: 12, load: 14 },
      ],
    },
  ];

  for (const member of members) {
    for (const plan of plans) {
      await prisma.workout.create({ data: { ...plan, memberId: member.id, trainerId: trainer.id } });
    }

    // a few past visits so the attendance screens have data
    for (let day = 1; day <= 4; day++) {
      await prisma.checkIn.create({
        data: {
          memberId: member.id,
          recordedById: trainer.id,
          createdAt: new Date(Date.now() - day * 24 * 60 * 60 * 1000),
        },
      });
    }
  }
  console.log(`seeded ${members.length * plans.length} workouts and ${members.length * 4} check-ins`);
}

await prisma.$disconnect();
