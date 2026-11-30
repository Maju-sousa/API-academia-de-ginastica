import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

// the pipeline is tested in isolation, no database or redis needed
vi.mock('../src/lib/prisma.js', () => ({ prisma: { $queryRaw: vi.fn().mockResolvedValue([1]) } }));

const { createApp } = await import('../src/app.js');
const { sanitizeValue } = await import('../src/middlewares/sanitize.js');

const app = createApp();

describe('pipeline', () => {
  it('returns a standard 404 carrying the request id', async () => {
    const res = await request(app).get('/api/v1/missing');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('rejects malformed json without leaking a stack trace', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js/);
  });

  it('lists every invalid field', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'invalid', password: '123' });

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toEqual(
      expect.arrayContaining(['name', 'email', 'password']),
    );
  });

  it('requires a token on protected routes', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects unsigned tokens', async () => {
    const token = jwt.sign({ role: 'ADMIN' }, null, { algorithm: 'none', subject: 'x' });
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });

  it('sets security headers', async () => {
    const res = await request(app).get('/api/v1/missing');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-instance']).toBeDefined();
  });
});

describe('sanitizeValue', () => {
  it('drops dangerous keys, control chars and whitespace', () => {
    const input = JSON.parse('{"__proto__": {"admin": true}, "$where": "1", "name": "  Ana\\u0000 "}');

    expect(sanitizeValue(input)).toEqual({ name: 'Ana' });
  });

  it('never trims or changes passwords (asvs 6.2.8)', () => {
    const input = { email: ' a@x.com ', password: '  com espaços  ', newPassword: ' x ' };

    expect(sanitizeValue(input)).toEqual({
      email: 'a@x.com',
      password: '  com espaços  ',
      newPassword: ' x ',
    });
  });
});

describe('api docs', () => {
  it('serves the openapi contract', async () => {
    const res = await request(app).get('/docs/openapi.json');

    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(Object.keys(res.body.paths)).toContain('/check-ins');
  });

  it('serves the swagger ui', async () => {
    const res = await request(app).get('/docs/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });
});

describe('health', () => {
  it('reports the instance, version and dependencies', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', services: { database: 'up' } });
    expect(res.body.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
