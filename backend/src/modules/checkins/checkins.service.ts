import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';
import { AppError } from '../../errors/AppError.js';
import { paginate, pageMeta } from '../../utils/pagination.js';
import { isStaff, memberOfUser } from '../../utils/ownership.js';
import type { AuthUser } from '../../types/express.js';
import type { CreateCheckInInput, ListCheckInsQuery } from './checkins.schemas.js';

// avoids double taps / duplicated registrations
export const COOLDOWN_MINUTES = 60;

const include = {
  member: { select: { id: true, user: { select: { name: true, email: true } } } },
  recordedBy: { select: { id: true, name: true, role: true } },
};

export async function create(user: AuthUser, { memberId }: CreateCheckInInput) {
  let targetId: string;

  if (isStaff(user)) {
    if (!memberId) throw AppError.badRequest('Informe o memberId do membro');
    targetId = memberId;
  } else {
    // a member can only register his own presence, any memberId in the body is ignored
    targetId = (await memberOfUser(user.id)).id;
  }

  const member = await prisma.member.findUnique({
    where: { id: targetId },
    select: { id: true, status: true },
  });
  if (!member) throw AppError.notFound('Membro não encontrado');
  if (member.status !== 'ACTIVE') throw AppError.forbidden('Membro inativo ou suspenso');

  const since = new Date(Date.now() - COOLDOWN_MINUTES * 60 * 1000);
  const recent = await prisma.checkIn.findFirst({
    where: { memberId: targetId, createdAt: { gte: since } },
    select: { id: true },
  });
  if (recent) throw AppError.conflict(`Check-in já registrado nos últimos ${COOLDOWN_MINUTES} minutos`);

  const checkIn = await prisma.checkIn.create({
    data: { memberId: targetId, recordedById: user.id },
    include,
  });
  logger.info({ checkInId: checkIn.id, memberId: targetId, actorId: user.id }, 'check-in registered');
  return checkIn;
}

const boundary = (value: string, time: string) => new Date(value.length === 10 ? `${value}${time}` : value);

export async function list(user: AuthUser, { memberId, from, to, search, ...paging }: ListCheckInsQuery) {
  const where: Prisma.CheckInWhereInput = {};

  if (isStaff(user)) {
    if (memberId) where.memberId = memberId;
    if (search) {
      where.member = {
        user: {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        },
      };
    }
  } else {
    where.memberId = (await memberOfUser(user.id)).id;
  }

  if (from || to) {
    where.createdAt = {
      ...(from && { gte: boundary(from, 'T00:00:00.000Z') }),
      ...(to && { lte: boundary(to, 'T23:59:59.999Z') }),
    };
  }

  const [items, total] = await Promise.all([
    prisma.checkIn.findMany({ where, include, orderBy: { createdAt: 'desc' }, ...paginate(paging) }),
    prisma.checkIn.count({ where }),
  ]);
  return { items, meta: pageMeta(paging, total) };
}
