import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

const PREFIX = 'startlife:';

const client = env.REDIS_URL
  ? new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false })
  : null;

if (client) {
  client.on('error', (err) => logger.warn({ err: err.message }, 'redis unavailable'));
  client.connect().catch(() => {});
}

// if redis is down every call is a no-op and requests fall through to the db
function ready(): Redis | null {
  return client?.status === 'ready' ? client : null;
}

async function get<T>(key: string): Promise<T | null> {
  const redis = ready();
  if (!redis) return null;
  const raw = await redis.get(PREFIX + key).catch(() => null);
  return raw ? (JSON.parse(raw) as T) : null;
}

async function set(key: string, value: unknown, ttl = env.CACHE_DEFAULT_TTL) {
  await ready()?.set(PREFIX + key, JSON.stringify(value), 'EX', ttl).catch(() => {});
}

async function remember<T>(key: string, loader: () => Promise<T>, ttl = env.CACHE_DEFAULT_TTL): Promise<T> {
  const hit = await get<T>(key);
  if (hit !== null) return hit;

  const value = await loader();
  await set(key, value, ttl);
  return value;
}

async function forget(key: string) {
  await ready()?.del(PREFIX + key).catch(() => {});
}

async function forgetPrefix(prefix: string) {
  const redis = ready();
  if (!redis) return;
  const stream = redis.scanStream({ match: `${PREFIX}${prefix}*`, count: 100 });
  for await (const keys of stream as AsyncIterable<string[]>) {
    if (keys.length) await redis.del(...keys);
  }
}

async function ping() {
  const redis = ready();
  if (!redis) return false;
  return (await redis.ping().catch(() => null)) === 'PONG';
}

async function disconnect() {
  await client?.quit().catch(() => {});
}

export const cache = { get, set, remember, forget, forgetPrefix, ping, disconnect };
