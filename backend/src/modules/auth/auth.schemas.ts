import { z } from 'zod';

// asvs 6.2.1 / 6.2.5 / 6.2.9: at least 8 chars, 64+ allowed, no composition rules
const password = z
  .string()
  .min(8, 'A senha deve ter no mínimo 8 caracteres')
  .max(128, 'A senha deve ter no máximo 128 caracteres');

export const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.email('E-mail inválido').max(254).toLowerCase(),
  password,
});

export const loginSchema = z.object({
  email: z.email('E-mail inválido').toLowerCase(),
  password: z.string().min(1).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
