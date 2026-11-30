import type { NextFunction, Request, Response } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// asvs 6.2.8: passwords must be verified exactly as typed, so they are never trimmed
const RAW_KEYS = new Set(['password', 'currentPassword', 'newPassword']);
const MAX_DEPTH = 10;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return undefined;

  if (typeof value === 'string') return value.replace(CONTROL_CHARS, '').trim();
  if (Array.isArray(value)) return value.map((v) => sanitizeValue(v, depth + 1));

  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key) || key.startsWith('$')) continue;
      out[key] = RAW_KEYS.has(key) && typeof v === 'string' ? v : sanitizeValue(v, depth + 1);
    }
    return out;
  }

  return value;
}

export function sanitize(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body);

  // route params only exist inside the routers, they are checked by validate() there
  // req.query is a read-only getter in express 5
  req.cleanQuery = sanitizeValue({ ...req.query }) as Record<string, unknown>;
  next();
}
