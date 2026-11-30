import { rateLimit } from 'express-rate-limit';
import { isTest } from '../config/env.js';
import { logger } from '../lib/logger.js';

function limiter(name: string, windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => isTest,
    handler: (req, res) => {
      // asvs 16.3.3: attempts to bypass anti-automation are security events
      logger.warn({ requestId: req.id, ip: req.ip, path: req.originalUrl, limiter: name }, 'rate limit exceeded');
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Muitas requisições. Tente novamente mais tarde.',
          requestId: req.id,
        },
      });
    },
  });
}

export const globalLimiter = limiter('global', 60 * 1000, 300);
export const authLimiter = limiter('auth', 15 * 60 * 1000, 10);
