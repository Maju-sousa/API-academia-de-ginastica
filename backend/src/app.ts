import { hostname } from 'node:os';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import {
  errorHandler,
  globalLimiter,
  notFound,
  requestId,
  requestLogger,
  sanitize,
} from './middlewares/index.js';
import { openapi } from './docs/openapi.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { routes } from './routes.js';

const instance = hostname();

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // order matters, see docs/middlewares.md
  app.use(requestId);
  app.use(requestLogger);
  // the local deploy is plain http (tls would end at the edge in a cloud deploy),
  // so upgrading subresources to https would break /docs
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(cors({
    origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(','),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id', 'X-Instance'],
    maxAge: 86400,
    optionsSuccessStatus: 204,
  }));
  app.use((_req, res, next) => {
    res.setHeader('X-Instance', instance);
    next();
  });
  app.use(globalLimiter);
  app.use(express.json({ limit: '100kb' }));
  app.use(sanitize);

  app.use('/health', healthRoutes);
  if (env.API_DOCS_ENABLED) {
    app.get('/docs/openapi.json', (_req, res) => res.json(openapi));
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
      customSiteTitle: 'Start Life API — Docs',
      customCss: '.swagger-ui .topbar { display: none }',
      swaggerOptions: { persistAuthorization: true, validatorUrl: null },
    }));
  }
  app.use('/api/v1', routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
