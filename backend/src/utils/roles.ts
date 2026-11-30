export const Roles = Object.freeze({
  ADMIN: 'ADMIN',
  TRAINER: 'TRAINER',
  MEMBER: 'MEMBER',
} as const);

export type Role = (typeof Roles)[keyof typeof Roles];
