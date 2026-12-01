import { z } from 'zod';
import { paginationQuery } from '../../utils/pagination.js';

// member checks in by himself (body empty); staff may check in a member at the front desk
export const createCheckInSchema = z.object({ memberId: z.uuid('memberId inválido').optional() });

// a plain date covers the whole utc day; a datetime with offset lets the client use its own timezone
const dateOrDateTime = z.union(
  [z.iso.date(), z.iso.datetime({ offset: true })],
  { error: 'Data inválida (use AAAA-MM-DD ou ISO 8601)' },
);

export const listCheckInsQuery = paginationQuery.extend({
  memberId: z.uuid().optional(),
  from: dateOrDateTime.optional(),
  to: dateOrDateTime.optional(),
  // nome ou e-mail do aluno (só faz diferença para a equipe)
  search: z.string().trim().max(100).optional(),
});

export type CreateCheckInInput = z.infer<typeof createCheckInSchema>;
export type ListCheckInsQuery = z.infer<typeof listCheckInsQuery>;
