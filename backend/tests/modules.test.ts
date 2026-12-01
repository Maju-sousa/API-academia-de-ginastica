import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const prisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  member: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), update: vi.fn() },
  workout: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  checkIn: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
}));
const cache = vi.hoisted(() => ({
  remember: vi.fn((_key: string, loader: () => unknown) => loader()),
  forgetPrefix: vi.fn(),
  forget: vi.fn(),
  ping: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('../src/lib/prisma.js', () => ({ prisma }));
vi.mock('../src/lib/cache.js', () => ({ cache }));

const { createApp } = await import('../src/app.js');
const app = createApp();

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
type Role = 'ADMIN' | 'TRAINER' | 'MEMBER';

const token = (role: Role, id = A) =>
  jwt.sign({ role }, process.env.JWT_SECRET!, {
    subject: id,
    algorithm: 'HS256',
    issuer: 'startlife-api',
    audience: 'startlife-clients',
  });
const as = (role: Role, id?: string) => ({ Authorization: `Bearer ${token(role, id)}` });

beforeEach(() => {
  vi.clearAllMocks();
  cache.remember.mockImplementation((_key: string, loader: () => unknown) => loader());
});

describe('authentication on new modules', () => {
  it.each(['/api/v1/members', '/api/v1/workouts', '/api/v1/check-ins', '/api/v1/users'])(
    '%s requires a token',
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    },
  );
});

describe('users (admin only)', () => {
  it('forbids trainer from creating staff', async () => {
    const res = await request(app)
      .post('/api/v1/users')
      .set(as('TRAINER'))
      .send({ name: 'Novo', email: 'n@x.com', password: '12345678', role: 'ADMIN' });
    expect(res.status).toBe(403);
  });

  it('does not allow creating a MEMBER through this endpoint', async () => {
    const res = await request(app)
      .post('/api/v1/users')
      .set(as('ADMIN'))
      .send({ name: 'Novo', email: 'n@x.com', password: '12345678', role: 'MEMBER' });
    expect(res.status).toBe(400);
  });

  it('creates a trainer and never returns the password hash', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: B, name: 'Novo', email: 'n@x.com', role: 'TRAINER' });

    const res = await request(app)
      .post('/api/v1/users')
      .set(as('ADMIN'))
      .send({ name: 'Novo', email: 'N@X.com', password: '12345678', role: 'TRAINER' });

    expect(res.status).toBe(201);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password_hash/);
    expect(prisma.user.create.mock.calls[0][0].data.email).toBe('n@x.com');
  });
});

describe('members', () => {
  it('forbids a member from listing all members', async () => {
    const res = await request(app).get('/api/v1/members').set(as('MEMBER'));
    expect(res.status).toBe(403);
  });

  it('lists with pagination for a trainer', async () => {
    prisma.member.findMany.mockResolvedValue([]);
    prisma.member.count.mockResolvedValue(0);

    const res = await request(app).get('/api/v1/members?page=2&limit=5').set(as('TRAINER'));

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 2, limit: 5, total: 0, totalPages: 1 });
    expect(prisma.member.findMany.mock.calls[0][0]).toMatchObject({ skip: 5, take: 5 });
  });

  it('rejects limit above 100', async () => {
    const res = await request(app).get('/api/v1/members?limit=1000').set(as('ADMIN'));
    expect(res.status).toBe(400);
  });

  it('blocks a member from reading another member (BOLA)', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: A }); // own member row
    const res = await request(app).get(`/api/v1/members/${B}`).set(as('MEMBER'));
    expect(res.status).toBe(403);
  });

  it('lets a member read his own profile', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: A, status: 'ACTIVE' });
    const res = await request(app).get(`/api/v1/members/${A}`).set(as('MEMBER'));
    expect(res.status).toBe(200);
  });

  it('rejects an invalid uuid', async () => {
    const res = await request(app).get('/api/v1/members/abc').set(as('ADMIN'));
    expect(res.status).toBe(400);
  });

  it('prevents a member from changing his own status (mass assignment)', async () => {
    const res = await request(app)
      .patch(`/api/v1/members/${A}`)
      .set(as('MEMBER'))
      .send({ status: 'ACTIVE' });
    expect(res.status).toBe(400);
    expect(prisma.member.update).not.toHaveBeenCalled();
  });

  it('lets admin change status', async () => {
    prisma.member.update.mockResolvedValue({ id: A, status: 'SUSPENDED' });
    const res = await request(app)
      .patch(`/api/v1/members/${A}`)
      .set(as('ADMIN'))
      .send({ status: 'SUSPENDED' });
    expect(res.status).toBe(200);
  });
});

describe('workouts', () => {
  const body = {
    title: 'Treino A',
    memberId: B,
    exercises: [{ name: 'Supino', sets: 3, reps: 10 }],
  };

  it('forbids a member from creating workouts', async () => {
    const res = await request(app).post('/api/v1/workouts').set(as('MEMBER')).send(body);
    expect(res.status).toBe(403);
  });

  it('validates exercises', async () => {
    const res = await request(app)
      .post('/api/v1/workouts')
      .set(as('TRAINER'))
      .send({ ...body, exercises: [{ name: 'x', sets: 0, reps: 10 }] });
    expect(res.status).toBe(400);
  });

  it('creates a workout owned by the logged trainer and invalidates the cache', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: B });
    prisma.workout.create.mockResolvedValue({ id: A, ...body });

    const res = await request(app).post('/api/v1/workouts').set(as('TRAINER')).send(body);

    expect(res.status).toBe(201);
    expect(prisma.workout.create.mock.calls[0][0].data.trainerId).toBe(A);
    expect(cache.forgetPrefix).toHaveBeenCalledWith('workouts:');
  });

  it('ignores a trainerId sent by the client', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: B });
    prisma.workout.create.mockResolvedValue({ id: A });

    await request(app)
      .post('/api/v1/workouts')
      .set(as('TRAINER', A))
      .send({ ...body, trainerId: B });

    expect(prisma.workout.create.mock.calls[0][0].data.trainerId).toBe(A);
  });

  it('scopes a member listing to his own workouts, with a scoped cache key', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: B });
    prisma.workout.findMany.mockResolvedValue([]);
    prisma.workout.count.mockResolvedValue(0);

    const res = await request(app).get('/api/v1/workouts').set(as('MEMBER'));

    expect(res.status).toBe(200);
    expect(prisma.workout.findMany.mock.calls[0][0].where).toEqual({ memberId: B });
    expect(cache.remember.mock.calls[0][0]).toContain(`member:${B}`);
  });

  it('searches by title or member name, skipping the cache', async () => {
    prisma.workout.findMany.mockResolvedValue([]);
    prisma.workout.count.mockResolvedValue(0);

    const res = await request(app).get('/api/v1/workouts?search=inferiores').set(as('ADMIN'));

    expect(res.status).toBe(200);
    expect(prisma.workout.findMany.mock.calls[0][0].where.OR).toHaveLength(2);
    expect(cache.remember).not.toHaveBeenCalled();
  });

  it('filters by focus and keeps it in the cache key', async () => {
    prisma.workout.findMany.mockResolvedValue([]);
    prisma.workout.count.mockResolvedValue(0);

    const res = await request(app).get('/api/v1/workouts?focus=LOWER').set(as('ADMIN'));

    expect(res.status).toBe(200);
    expect(prisma.workout.findMany.mock.calls[0][0].where.focus).toBe('LOWER');
    expect(cache.remember.mock.calls[0][0]).toContain(':LOWER:');
  });

  it('rejects an unknown focus', async () => {
    const res = await request(app).get('/api/v1/workouts?focus=PERNAS').set(as('ADMIN'));
    expect(res.status).toBe(400);
  });

  it('serves the listing from cache without touching the database', async () => {
    cache.remember.mockResolvedValue({ items: [{ id: 'cached' }], meta: { page: 1 } });

    const res = await request(app).get('/api/v1/workouts').set(as('ADMIN'));

    expect(res.body.data).toEqual([{ id: 'cached' }]);
    expect(prisma.workout.findMany).not.toHaveBeenCalled();
  });

  it('checks ownership AFTER reading the cache (member of another user)', async () => {
    cache.remember.mockResolvedValue({
      id: A,
      trainerId: B,
      member: { id: B, userId: B },
    });
    const res = await request(app).get(`/api/v1/workouts/${A}`).set(as('MEMBER', A));
    expect(res.status).toBe(403);
  });

  it('forbids a trainer from editing a workout created by someone else', async () => {
    prisma.workout.findUnique.mockResolvedValue({ id: A, trainerId: B });
    const res = await request(app)
      .patch(`/api/v1/workouts/${A}`)
      .set(as('TRAINER', A))
      .send({ title: 'Novo título' });
    expect(res.status).toBe(403);
  });

  it('returns 404 when deleting an unknown workout', async () => {
    prisma.workout.findUnique.mockResolvedValue(null);
    const res = await request(app).delete(`/api/v1/workouts/${A}`).set(as('ADMIN'));
    expect(res.status).toBe(404);
  });

  it('deletes with 204 and invalidates the cache', async () => {
    prisma.workout.findUnique.mockResolvedValue({ id: A, trainerId: A });
    prisma.workout.delete.mockResolvedValue({});
    const res = await request(app).delete(`/api/v1/workouts/${A}`).set(as('TRAINER', A));
    expect(res.status).toBe(204);
    expect(cache.forgetPrefix).toHaveBeenCalledWith('workouts:');
  });
});

describe('check-ins', () => {
  it('registers the check-in of the logged member, ignoring a body memberId', async () => {
    prisma.member.findUnique
      .mockResolvedValueOnce({ id: A }) // memberOfUser
      .mockResolvedValueOnce({ id: A, status: 'ACTIVE' });
    prisma.checkIn.findFirst.mockResolvedValue(null);
    prisma.checkIn.create.mockResolvedValue({ id: B, memberId: A });

    const res = await request(app).post('/api/v1/check-ins').set(as('MEMBER')).send({ memberId: B });

    expect(res.status).toBe(201);
    expect(prisma.checkIn.create.mock.calls[0][0].data).toMatchObject({ memberId: A, recordedById: A });
  });

  it('blocks a repeated check-in inside the cooldown', async () => {
    prisma.member.findUnique
      .mockResolvedValueOnce({ id: A })
      .mockResolvedValueOnce({ id: A, status: 'ACTIVE' });
    prisma.checkIn.findFirst.mockResolvedValue({ id: B });

    const res = await request(app).post('/api/v1/check-ins').set(as('MEMBER')).send({});
    expect(res.status).toBe(409);
  });

  it('blocks suspended members', async () => {
    prisma.member.findUnique
      .mockResolvedValueOnce({ id: A })
      .mockResolvedValueOnce({ id: A, status: 'SUSPENDED' });

    const res = await request(app).post('/api/v1/check-ins').set(as('MEMBER')).send({});
    expect(res.status).toBe(403);
  });

  it('requires memberId when staff registers a check-in', async () => {
    const res = await request(app).post('/api/v1/check-ins').set(as('TRAINER')).send({});
    expect(res.status).toBe(400);
  });

  it('forces a member listing to his own check-ins', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: A });
    prisma.checkIn.findMany.mockResolvedValue([]);
    prisma.checkIn.count.mockResolvedValue(0);

    const res = await request(app).get(`/api/v1/check-ins?memberId=${B}`).set(as('MEMBER'));

    expect(res.status).toBe(200);
    expect(prisma.checkIn.findMany.mock.calls[0][0].where.memberId).toBe(A);
  });

  it('filters by date range for staff', async () => {
    prisma.checkIn.findMany.mockResolvedValue([]);
    prisma.checkIn.count.mockResolvedValue(0);

    const res = await request(app)
      .get('/api/v1/check-ins?from=2026-11-01&to=2026-11-30')
      .set(as('ADMIN'));

    expect(res.status).toBe(200);
    expect(prisma.checkIn.findMany.mock.calls[0][0].where.createdAt).toBeDefined();
  });

  it('lets staff search check-ins by member name or e-mail', async () => {
    prisma.checkIn.findMany.mockResolvedValue([]);
    prisma.checkIn.count.mockResolvedValue(0);

    const res = await request(app).get('/api/v1/check-ins?search=wagner').set(as('TRAINER'));

    expect(res.status).toBe(200);
    expect(prisma.checkIn.findMany.mock.calls[0][0].where.member.user.OR).toHaveLength(2);
  });

  it('rejects an invalid date', async () => {
    const res = await request(app).get('/api/v1/check-ins?from=ontem').set(as('ADMIN'));
    expect(res.status).toBe(400);
  });
});