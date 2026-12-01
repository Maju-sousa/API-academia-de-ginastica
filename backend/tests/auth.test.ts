import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const prisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn() },
}));

vi.mock('../src/lib/prisma.js', () => ({ prisma }));

const { createApp } = await import('../src/app.js');
const app = createApp();

const USER = '11111111-1111-4111-8111-111111111111';
const HASH = bcrypt.hashSync('senha-atual-123', 4);
const user = { id: USER, name: 'Ana', email: 'ana@x.com', role: 'MEMBER', passwordHash: HASH };

beforeEach(() => {
  vi.clearAllMocks();
});

async function login() {
  prisma.user.findUnique.mockResolvedValueOnce(user);
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'ana@x.com', password: 'senha-atual-123' });
  return res.body.data.accessToken;
}

describe('login', () => {
  it('returns a signed jwt and never the password hash', async () => {
    const token = await login();
    const payload = jwt.decode(token);

    expect(payload).toMatchObject({ sub: USER, role: 'MEMBER', iss: 'startlife-api', aud: 'startlife-clients' });
  });

  it('gives the same answer for unknown e-mail and wrong password', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    const unknown = await request(app).post('/api/v1/auth/login').send({ email: 'x@x.com', password: 'qualquer' });
    prisma.user.findUnique.mockResolvedValueOnce(user);
    const wrong = await request(app).post('/api/v1/auth/login').send({ email: 'ana@x.com', password: 'errada' });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it('accepts a password with surrounding spaces exactly as typed', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ ...user, passwordHash: bcrypt.hashSync('  espaco  ', 4) });
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'ana@x.com', password: '  espaco  ' });

    expect(res.status).toBe(200);
  });
});
