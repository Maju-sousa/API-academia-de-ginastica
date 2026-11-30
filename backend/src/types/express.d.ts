import type { Role } from '../utils/roles.js';

export interface AuthUser {
  id: string;
  role: Role;
}

// fields the middleware pipeline adds to every request
declare global {
  namespace Express {
    interface Request {
      id: string;
      user?: AuthUser;
      cleanQuery?: Record<string, unknown>;
      // already checked by zod in validate(); each service declares the exact input type
      /* eslint-disable @typescript-eslint/no-explicit-any */
      validated: {
        body?: any;
        params?: any;
        query?: any;
      };
      /* eslint-enable @typescript-eslint/no-explicit-any */
    }
  }
}
