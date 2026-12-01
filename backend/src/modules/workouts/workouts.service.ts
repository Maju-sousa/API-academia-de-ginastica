import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { cache } from '../../lib/cache.js';
import { logger } from '../../lib/logger.js';
import { AppError } from '../../errors/AppError.js';
import { paginate, pageMeta } from '../../utils/pagination.js';
import { memberOfUser } from '../../utils/ownership.js';
import { Roles } from '../../utils/roles.js';
import type { AuthUser } from '../../types/express.js';
import type { CreateWorkoutInput, ListWorkoutsQuery, UpdateWorkoutInput } from './workouts.schemas.js';

// cache strategy (docs/cache.md): read-through with 60s ttl + explicit invalidation
// of the whole "workouts:" prefix on every write
const TTL = 60;
const PREFIX = 'workouts:';
const invalidate = () => cache.forgetPrefix(PREFIX);

const include = {
  trainer: { select: { id: true, name: true } },
  member: { select: { id: true, userId: true, user: { select: { name: true } } } },
} satisfies Prisma.WorkoutInclude;

type WorkoutWithRelations = Prisma.WorkoutGetPayload<{ include: typeof include }>;

// the cached object is never filtered by user, authorization runs after the cache read
async function loadWorkout(id: string) {
  return cache.remember<WorkoutWithRelations | null>(
    `${PREFIX}item:${id}`,
    () => prisma.workout.findUnique({ where: { id }, include }),
    TTL,
  );
}

function canManage(user: AuthUser, workout: { trainerId: string }) {
  return user.role === Roles.ADMIN || workout.trainerId === user.id;
}

export async function create(user: AuthUser, { memberId, ...data }: CreateWorkoutInput) {
  const member = await prisma.member.findUnique({ where: { id: memberId }, select: { id: true } });
  if (!member) throw AppError.notFound('Membro não encontrado');

  const workout = await prisma.workout.create({
    data: { ...data, memberId, trainerId: user.id },
    include,
  });

  await invalidate();
  logger.info({ workoutId: workout.id, trainerId: user.id }, 'workout created');
  return workout;
}

export async function list(user: AuthUser, { memberId, search, focus, ...paging }: ListWorkoutsQuery) {
  // who can see what: member -> own, trainer -> the ones he created, admin -> all
  const where: Prisma.WorkoutWhereInput = {};
  let scope = 'all';

  if (user.role === Roles.MEMBER) {
    const own = await memberOfUser(user.id);
    where.memberId = own.id;
    scope = `member:${own.id}`;
  } else {
    if (user.role === Roles.TRAINER) {
      where.trainerId = user.id;
      scope = `trainer:${user.id}`;
    }
    if (memberId) where.memberId = memberId;
  }

  if (focus) where.focus = focus;

  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { member: { user: { name: { contains: search, mode: 'insensitive' } } } },
    ];
  }

  const load = async () => {
    const [items, total] = await Promise.all([
      prisma.workout.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
        ...paginate(paging),
      }),
      prisma.workout.count({ where }),
    ]);
    return { items, meta: pageMeta(paging, total) };
  };

  // buscas digitadas mudam a cada tecla: vão direto ao banco para não encher o redis de chaves
  if (search) return load();

  // scope is part of the key, so one user never receives another user's cached list
  const key = `${PREFIX}list:${scope}:${memberId ?? '-'}:${focus ?? '-'}:${paging.page}:${paging.limit}`;
  return cache.remember(key, load, TTL);
}

export async function getById(user: AuthUser, id: string) {
  const workout = await loadWorkout(id);
  if (!workout) throw AppError.notFound('Treino não encontrado');

  if (user.role === Roles.MEMBER && workout.member.userId !== user.id) {
    throw AppError.forbidden('Você só pode acessar os seus próprios treinos');
  }
  if (user.role === Roles.TRAINER && workout.trainerId !== user.id) {
    throw AppError.forbidden('Você só pode acessar os treinos que criou');
  }
  return workout;
}

export async function update(user: AuthUser, id: string, data: UpdateWorkoutInput) {
  const current = await prisma.workout.findUnique({ where: { id } });
  if (!current) throw AppError.notFound('Treino não encontrado');
  if (!canManage(user, current)) throw AppError.forbidden('Apenas quem criou o treino pode alterá-lo');

  const workout = await prisma.workout.update({ where: { id }, data, include });
  await invalidate();
  return workout;
}

export async function remove(user: AuthUser, id: string) {
  const current = await prisma.workout.findUnique({ where: { id } });
  if (!current) throw AppError.notFound('Treino não encontrado');
  if (!canManage(user, current)) throw AppError.forbidden('Apenas quem criou o treino pode removê-lo');

  await prisma.workout.delete({ where: { id } });
  await invalidate();
}
