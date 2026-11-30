import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import type { Role } from '../utils/roles.js';

export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(AppError.forbidden('Você não tem permissão para esta ação'));
    }
    return next();
  };
}
