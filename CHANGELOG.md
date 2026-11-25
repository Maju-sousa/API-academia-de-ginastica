# Changelog

Todas as mudanças relevantes do projeto **Starlife** são registradas aqui.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.2.0] — 2026-11-25 · Parcial 2

### Adicionado
- **Usuários (equipe)**: `POST /users` e `GET /users` (somente ADMIN) para criar e listar
  usuários ADMIN e TRAINER.
- **Membros**: cadastro (ADMIN), listagem paginada com busca e filtro por status,
  consulta, `GET /members/me` e atualização (o membro edita apenas telefone e data de
  nascimento; o ADMIN altera também o status).
- **Treinos**: CRUD com exercícios, com visibilidade por papel (membro vê os seus,
  trainer os que criou, admin todos).
- **Check-ins**: registro (o membro o próprio, a equipe por `memberId`) com bloqueio de
  membro inativo e intervalo mínimo de 60 minutos; consulta com filtros de membro e período.
- **Cache**: listagem e detalhe de treinos em Redis (TTL de 60 s e invalidação explícita
  por prefixo a cada escrita).
- **Autorização por objeto** (`src/utils/ownership.js`) e paginação padronizada
  (`src/utils/pagination.js`).
- Testes automatizados dos novos módulos (`tests/modules.test.js`).

### Próximos passos
- Rate limit compartilhado entre as réplicas (Redis como store).
- Documentação complementar (`docs/`) e mapeamento final dos requisitos ASVS.
- Relatório final.

## [0.1.0] — 2026-11-20 · Parcial 1

### Adicionado
- Estrutura inicial do projeto em Node.js 22 + Express 5 (ESM).
- Validação das variáveis de ambiente na inicialização (`src/config/env.js`).
- **Pipeline de middlewares**: request ID, logging (Pino), Helmet, CORS, rate limit,
  sanitização, autenticação (JWT), autorização por papel, validação (Zod),
  404 e tratamento de erros padronizado.
- **Persistência**: PostgreSQL + Prisma com migração inicial
  (`users`, `members`, `workouts`, `check_ins`) e seed com um usuário de cada papel.
- **Autenticação**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
  com papéis `ADMIN`, `TRAINER` e `MEMBER`.
- **Cache**: camada Redis (`src/lib/cache.js`) com TTL e invalidação explícita
  por chave ou prefixo, com fallback quando o Redis está indisponível.
- **Load balancing**: Docker Compose com 3 réplicas da API atrás do Nginx (round-robin);
  header `X-Instance` e `/health` mostram qual réplica respondeu.
- **Deploy/CI**: Dockerfile (usuário não-root, healthcheck) e GitHub Actions
  (lint, testes e build da imagem).
- Testes automatizados do pipeline (Vitest + Supertest).
- Documentação: README, pipeline de middlewares e requisitos ASVS.