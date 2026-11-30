import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(AppError.notFound(`Rota ${req.method} ${req.path} não encontrada`));
}
