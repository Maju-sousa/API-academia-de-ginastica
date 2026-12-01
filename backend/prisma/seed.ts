import bcrypt from 'bcryptjs';
import { PrismaClient, type MemberStatus, type Role } from '@prisma/client';

const prisma = new PrismaClient();
const ROUNDS = 12;
const MEMBER_PASSWORD = 'startlife-member-123';

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
  phone?: string;
  birthDate?: string;
  status?: MemberStatus;
}

// contas principais (credenciais podem vir do .env) + equipe e alunos de demonstração
const users: SeedUser[] = [
  {
    name: 'Allyson',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@startlife.dev',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'startlife-admin-123',
    role: 'ADMIN',
  },
  {
    name: 'Maria Júlia',
    email: process.env.SEED_TRAINER_EMAIL ?? 'trainer@startlife.dev',
    password: process.env.SEED_TRAINER_PASSWORD ?? 'startlife-trainer-123',
    role: 'TRAINER',
  },
  {
    name: 'Alison',
    email: process.env.SEED_MEMBER_EMAIL ?? 'member@startlife.dev',
    password: process.env.SEED_MEMBER_PASSWORD ?? MEMBER_PASSWORD,
    role: 'MEMBER',
    phone: '(89) 99412-3087',
    birthDate: '2003-04-18',
  },
  { name: 'Diego Araújo', email: 'diego@startlife.dev', password: 'startlife-trainer-123', role: 'TRAINER' },
  { name: 'Wagner Kauã', email: 'wagner@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 99877-1045', birthDate: '2002-09-03' },
  { name: 'Vinícius', email: 'vinicius@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 99930-2214', birthDate: '2001-12-11' },
  { name: 'Matheus', email: 'matheus@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 98105-6672', birthDate: '2004-02-27' },
  { name: 'Maria Kauanny', email: 'kauanny@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 99456-0391', birthDate: '2003-07-22' },
  { name: 'Kleberty', email: 'kleberty@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 99218-7740', birthDate: '2002-05-30' },
  { name: 'Ana Beatriz Lima', email: 'ana@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 99301-5528', birthDate: '1998-10-14' },
  { name: 'Carlos Eduardo Rocha', email: 'carlos@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 98822-4190', birthDate: '1995-03-08' },
  { name: 'Fernanda Alves', email: 'fernanda@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', birthDate: '2000-01-19' },
  { name: 'Luana Ribeiro', email: 'luana@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 99740-8813', birthDate: '1999-08-05' },
  { name: 'Pedro Henrique Costa', email: 'pedro@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', phone: '(89) 98166-2307', status: 'INACTIVE' },
  { name: 'Camila Duarte', email: 'camila@startlife.dev', password: MEMBER_PASSWORD, role: 'MEMBER', birthDate: '1997-11-26', status: 'SUSPENDED' },
];

// números "aleatórios" repetíveis: o seed gera sempre o mesmo histórico
function random(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = random(2026);
const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)]!;

const hashes = new Map<string, string>();
async function hashOf(password: string) {
  if (!hashes.has(password)) hashes.set(password, await bcrypt.hash(password, ROUNDS));
  return hashes.get(password)!;
}

const seeded = new Map<string, { id: string; member: { id: string } | null }>();
for (const { password, phone, birthDate, status, ...user } of users) {
  const memberData = { phone: phone ?? null, birthDate: birthDate ? new Date(birthDate) : null, status: status ?? 'ACTIVE' };
  const saved = await prisma.user.upsert({
    where: { email: user.email },
    // o nome acompanha o seed, para trocar as contas de demonstração sem apagar o banco
    update: { name: user.name },
    create: {
      ...user,
      passwordHash: await hashOf(password),
      ...(user.role === 'MEMBER' && { member: { create: memberData } }),
    },
    include: { member: true },
  });
  seeded.set(user.email, saved);
  console.log(`seeded ${user.role.toLowerCase()} ${user.email}`);
}

const byEmail = (email: string) => seeded.get(email)!;
const admin = byEmail(users[0]!.email);
const trainers = users.filter((u) => u.role === 'TRAINER').map((u) => byEmail(u.email));
const members = users
  .filter((u) => u.role === 'MEMBER')
  .map((u) => ({ ...byEmail(u.email), status: u.status ?? 'ACTIVE' }))
  .filter((m) => m.member);

// treinos e histórico só num banco vazio, para o seed poder rodar de novo sem duplicar
if ((await prisma.workout.count()) === 0 && (await prisma.checkIn.count()) === 0) {
  const plans = [
    {
      title: 'Treino A — Inferiores',
      focus: 'LOWER' as const,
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
      focus: 'UPPER' as const,
      description: 'Peito, costas e ombros.',
      exercises: [
        { name: 'Supino reto', sets: 4, reps: 10, load: 50 },
        { name: 'Puxada frontal', sets: 4, reps: 12, load: 45 },
        { name: 'Desenvolvimento com halteres', sets: 3, reps: 12, load: 14 },
        { name: 'Remada baixa', sets: 3, reps: 12, load: 40 },
      ],
    },
    {
      title: 'Treino C — Braços e core',
      focus: 'ARMS_CORE' as const,
      description: 'Bíceps, tríceps e abdômen em circuito.',
      exercises: [
        { name: 'Rosca direta', sets: 3, reps: 12, load: 20 },
        { name: 'Tríceps na polia', sets: 3, reps: 12, load: 25 },
        { name: 'Rosca martelo', sets: 3, reps: 10, load: 12 },
        { name: 'Prancha (segundos)', sets: 3, reps: 45 },
      ],
    },
    {
      title: 'Adaptação — Corpo inteiro',
      focus: 'FULL_BODY' as const,
      description: 'Primeiras semanas: carga leve e foco na execução.',
      exercises: [
        { name: 'Agachamento no smith', sets: 3, reps: 12, load: 20 },
        { name: 'Supino máquina', sets: 3, reps: 12, load: 25 },
        { name: 'Puxada aberta', sets: 3, reps: 12, load: 30 },
        { name: 'Esteira (minutos)', sets: 1, reps: 15 },
      ],
    },
    {
      title: 'Hipertrofia — Posterior e glúteos',
      focus: 'LOWER' as const,
      description: 'Ênfase em posterior de coxa. Cadência controlada na descida.',
      exercises: [
        { name: 'Stiff com barra', sets: 4, reps: 10, load: 50 },
        { name: 'Mesa flexora', sets: 4, reps: 12, load: 35 },
        { name: 'Afundo com halteres', sets: 3, reps: 10, load: 16 },
        { name: 'Abdução na máquina', sets: 3, reps: 15, load: 45 },
      ],
    },
  ];

  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  let workoutCount = 0;

  for (const [i, m] of members.entries()) {
    // cada aluno recebe de 1 a 3 fichas, montadas por um dos treinadores
    const trainer = trainers[i % trainers.length]!;
    const howMany = m.status === 'ACTIVE' ? 1 + Math.floor(rand() * 3) : 1;
    const chosen = [...plans].sort(() => rand() - 0.5).slice(0, howMany);
    for (const plan of chosen) {
      await prisma.workout.create({
        data: {
          ...plan,
          memberId: m.member!.id,
          trainerId: trainer.id,
          createdAt: new Date(now - Math.floor(10 + rand() * 50) * DAY),
        },
      });
      workoutCount++;
    }
  }

  // 45 dias de frequência: cada aluno tem seu ritmo, domingo é mais vazio
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkIns: Array<{ memberId: string; recordedById: string; createdAt: Date }> = [];
  for (const m of members) {
    const rhythm = m.status === 'ACTIVE' ? 0.35 + rand() * 0.4 : 0.12;
    const lastDay = m.status === 'ACTIVE' ? 0 : 20; // inativos pararam de vir há algumas semanas
    for (let back = 44; back >= lastDay; back--) {
      const day = new Date(today.getTime() - back * DAY);
      const chance = day.getDay() === 0 ? rhythm * 0.3 : day.getDay() === 6 ? rhythm * 0.7 : rhythm;
      if (rand() > chance) continue;
      const morning = rand() < 0.45;
      const hour = morning ? 6 + Math.floor(rand() * 4) : 16 + Math.floor(rand() * 5);
      const createdAt = new Date(day.getTime() + hour * 60 * 60 * 1000 + Math.floor(rand() * 60) * 60 * 1000);
      if (createdAt.getTime() > now) continue;
      // a maioria passa na recepção; alguns registram pelo próprio celular
      const who = rand();
      const recordedById = who < 0.4 ? m.id : who < 0.85 ? pick(trainers).id : admin.id;
      checkIns.push({ memberId: m.member!.id, recordedById, createdAt });
    }
  }
  await prisma.checkIn.createMany({ data: checkIns });
  console.log(`seeded ${workoutCount} workouts and ${checkIns.length} check-ins`);
}

await prisma.$disconnect();
