import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError, type ErrorDetail } from '../errors/AppError.js';

type Location = 'body' | 'params' | 'query';

export function validate(schemas: Partial<Record<Location, ZodType>>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const sources: Record<Location, unknown> = {
      body: req.body,
      params: req.params,
      query: req.cleanQuery ?? req.query,
    };
    const validated: Request['validated'] = {};
    const details: ErrorDetail[] = [];

    for (const [location, schema] of Object.entries(schemas) as [Location, ZodType][]) {
      const result = schema.safeParse(sources[location] ?? {});

      if (result.success) {
        validated[location] = result.data;
        continue;
      }

      for (const issue of result.error.issues) {
        details.push({ location, field: issue.path.join('.'), message: issue.message });
      }
    }

    if (details.length) {
      return next(AppError.badRequest('Dados de entrada inválidos', details));
    }

    req.validated = validated;
    return next();
  };
}
