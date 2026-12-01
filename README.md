# Start Life API

[![CI/CD](https://github.com/Maju-sousa/API-academia-de-ginastica/actions/workflows/ci.yml/badge.svg)](https://github.com/Maju-sousa/API-academia-de-ginastica/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/typescript-6-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/postgres-17-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/redis-7-DC382D?logo=redis&logoColor=white)

API RESTful para gestão de uma academia de ginástica: membros, treinos e check-ins, com três papéis de acesso. Trabalho Final de **Programação para a Web II** — UFPI / CSHNB, Prof. Evandro J. R. Silva.

Sobe com um comando: Nginx balanceando **3 réplicas** da API, PostgreSQL, Redis e um painel web, tudo em `http://localhost:8080`.

## Sumário

- [Como executar](#como-executar)
- [Requisitos do enunciado](#requisitos-do-enunciado)
- [Arquitetura](#arquitetura)
- [Endpoints](#endpoints)
- [Testes e qualidade](#testes-e-qualidade)
- [Documentação técnica](#documentação-técnica)
- [Equipe](#equipe)

## Como executar

Pré-requisitos: **Docker Desktop** e **Node.js 22**.

```powershell
node infra/scripts/setup-env.mjs     # cria o .env com um JWT_SECRET aleatório
docker compose up -d --build
```

Ou, com `make` instalado: `make up` (rode `make` para ver todos os atalhos).

| Endereço | O que é |
| --- | --- |
| http://localhost:8080 | Painel web (frontend) |
| http://localhost:8080/docs | Documentação interativa (Swagger / OpenAPI 3.1) |
| http://localhost:8080/health | Status da API, banco, Redis e qual réplica respondeu |
| http://localhost:8080/api/v1 | API |

O serviço `migrate` aplica as migrações e o seed antes das réplicas subirem. Para ver o balanceamento:

```powershell
node infra/scripts/demo-load-balancing.mjs    # ou: make lb
```

Para verificar a stack inteira: `node infra/scripts/smoke-test.mjs` (ou `make smoke`).

Escalar: `docker compose up -d --scale api=5` (o Nginx detecta as réplicas novas sozinho).

### Desenvolvimento (API local, banco no Docker)

```powershell
docker compose up -d postgres redis
cd backend
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

API em http://localhost:3000 com *hot reload*. O backend lê o mesmo `.env` da raiz.

Frontend: `cd frontend`, `npm install` e `npm run watch` (recompila `src/app.ts` para `public/app.js` a cada alteração).

### Imagem publicada

Cada push na `main` publica a imagem da API no GitHub Container Registry:

```powershell
docker pull ghcr.io/maju-sousa/api-academia-de-ginastica:latest
```

### Usuários do seed (somente demonstração)

| Papel | E-mail | Senha |
| --- | --- | --- |
| ADMIN | admin@startlife.dev | startlife-admin-123 |
| TRAINER | trainer@startlife.dev | startlife-trainer-123 |
| MEMBER | member@startlife.dev | startlife-member-123 |

Também são criados três membros com treinos e check-ins de exemplo (`ana@`, `carlos@` e `fernanda@startlife.dev`, senha `startlife-member-123`).

## Requisitos do enunciado

| Requisito | Como foi atendido | Onde |
| --- | --- | --- |
| Autenticação com 3 papéis | JWT HS256 (15 min) com `ADMIN`, `TRAINER` e `MEMBER` | `backend/src/modules/auth` |
| Cadastro e consulta de membros | CRUD com busca, filtro por status e paginação | `backend/src/modules/members` |
| Cadastro e consulta de treinos | CRUD com lista de exercícios; visibilidade por papel | `backend/src/modules/workouts` |
| Registro e consulta de check-ins | Intervalo mínimo de 60 min, bloqueio de inativos, filtro por período, registro de quem fez | `backend/src/modules/checkins` |
| Proteção de endpoints | Autorização por papel e por dono do recurso | `backend/src/middlewares/authorize.ts`, `backend/src/utils/ownership.ts` |
| **2.1** Pipeline de middlewares | requestId → log → helmet/cors → rate limit → json → sanitização → auth → autorização → validação → 404 → erros | [docs/middlewares.md](docs/middlewares.md) |
| **2.2** Erros padronizados | Formato único `{ error: { code, message, details?, requestId } }`, códigos HTTP corretos, sem stack trace | `backend/src/middlewares/errorHandler.ts` |
| **2.3** Persistência e migrações | PostgreSQL + Prisma, 2 migrações versionadas | `backend/prisma/` |
| **2.4** OWASP ASVS 5.0.0 | 7 grupos principais justificados + outros atendidos, com testes | [docs/seguranca.md](docs/seguranca.md) |
| **2.5** Caching | Redis *cache-aside* em treinos, TTL de 60 s + invalidação explícita | [docs/cache.md](docs/cache.md) |
| **2.6** Load balancing | Nginx *round-robin* entre 3 réplicas stateless, com *failover* | `infra/nginx/nginx.conf`, `docker-compose.yml` |
| **2.7** Deploy | Docker Compose reproduzível + GitHub Actions (lint, testes e publicação da imagem no GHCR) | `.github/workflows/ci.yml` |

## Arquitetura

```mermaid
flowchart LR
    U([Cliente]) -->|:8080| N[Nginx<br/>load balancer + frontend]
    N --> A1[api-1] & A2[api-2] & A3[api-3]
    A1 & A2 & A3 --> PG[(PostgreSQL)]
    A1 & A2 & A3 --> R[(Redis<br/>cache)]
```

A API não guarda sessão em memória: a identidade vem do JWT e o cache fica no Redis, então qualquer réplica atende qualquer requisição. Detalhes, diagrama de sequência, modelo de dados e decisões técnicas em [docs/arquitetura.md](docs/arquitetura.md).

| Camada | Tecnologia | Por quê |
| --- | --- | --- |
| Linguagem | TypeScript (backend e frontend) | Erros de tipo aparecem antes de rodar; os tipos das entradas vêm direto dos schemas Zod e os do banco, do Prisma |
| Runtime | Node.js 22 + Express 5 | Stack conhecida pela equipe; Express 5 trata erros de handlers `async` |
| Banco | PostgreSQL 17 | Dados relacionais com chaves estrangeiras e unicidade garantidas pelo banco |
| ORM | Prisma 6 | Queries parametrizadas e migrações versionadas |
| Cache | Redis 7 | Compartilhado entre as réplicas |
| Validação | Zod 4 | Schema único para validar, transformar e gerar mensagens por campo |
| Logs | Pino | JSON estruturado com mascaramento de dados sensíveis |
| Load balancer | Nginx | Round-robin, descoberta de réplicas por DNS, serve o frontend |
| CI/CD | GitHub Actions + GHCR | Lint, testes e publicação da imagem |

```
backend/                  API (Node.js + Express + TypeScript)
  src/
    app.ts                pipeline global de middlewares
    server.ts             sobe o servidor + encerramento gracioso
    routes.ts             agrega as rotas /api/v1
    config/               variáveis de ambiente validadas (fail fast)
    docs/openapi.ts       contrato OpenAPI servido em /docs
    errors/               erro padronizado da aplicação
    lib/                  prisma, cache (redis), logger
    middlewares/          requestId, logger, sanitize, auth, authorize, validate, erros
    modules/              auth · users · members · workouts · checkins · health
    utils/                paginação, papéis, regras de dono do recurso
    types/                tipos do Express (req.user, req.validated...)
  prisma/                 schema, migrações e seed
  tests/                  Vitest + Supertest
  Dockerfile              compila o TypeScript e gera a imagem só com o JS
frontend/                 painel web
  src/app.ts              código-fonte (TypeScript)
  public/                 o que o Nginx serve: index.html, style.css e app.js compilado
infra/
  nginx/nginx.conf        load balancer + frontend estático
  scripts/                setup do .env e demo de load balancing
docs/                     documentação técnica e roteiro da apresentação
docker-compose.yml        sobe tudo
Makefile                  atalhos (make up, make test, make lb...)
```

## Endpoints

Base: `/api/v1`. O contrato completo, com exemplos e respostas de erro, está no Swagger (`/docs`).

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| GET | `/health` | público | Status da API, banco e Redis + réplica que respondeu |
| POST | `/auth/register` | público | Cadastro (sempre cria um `MEMBER`) |
| POST | `/auth/login` | público | Retorna o `accessToken` |
| GET | `/auth/me` | autenticado | Usuário logado |
| GET | `/users` | ADMIN | Lista usuários (filtro por papel) |
| POST | `/users` | ADMIN | Cria ADMIN ou TRAINER |
| GET | `/members` | ADMIN, TRAINER | Lista membros (busca, status, paginação) |
| POST | `/members` | ADMIN | Cadastra membro |
| GET | `/members/me` | MEMBER | Próprio perfil |
| GET | `/members/:id` | autenticado | Detalhe (MEMBER só o próprio) |
| PATCH | `/members/:id` | ADMIN, MEMBER | Atualiza (status só pelo ADMIN) |
| GET | `/workouts` | autenticado | Lista treinos conforme o papel (cache) |
| POST | `/workouts` | ADMIN, TRAINER | Cria treino para um membro |
| GET | `/workouts/:id` | autenticado | Detalhe (cache) |
| PATCH | `/workouts/:id` | ADMIN, trainer autor | Atualiza treino |
| DELETE | `/workouts/:id` | ADMIN, trainer autor | Remove treino |
| POST | `/check-ins` | autenticado | Registra presença (MEMBER: a própria) |
| GET | `/check-ins` | autenticado | Lista presenças (filtros: membro, período) |

Respostas de sucesso: `{ "data": ..., "meta"?: { page, limit, total, totalPages } }`.
Respostas de erro: `{ "error": { "code", "message", "details"?, "requestId" } }` — veja a tabela de códigos em [docs/middlewares.md](docs/middlewares.md#formato-padrão-das-respostas).

Para testar pelo VS Code, abra [docs/demo.http](docs/demo.http) com a extensão *REST Client*.

## Testes e qualidade

```powershell
cd backend
npm run typecheck   # TypeScript
npm test            # Vitest + Supertest
npm run lint        # ESLint (typescript-eslint)
```

Os testes rodam sem banco nem Redis (dependências substituídas por *mocks*) e cobrem o pipeline, login, autorização por papel e por dono, cache e check-ins. O frontend é verificado com `npm run typecheck` dentro de `frontend/`. O GitHub Actions roda tudo isso a cada push.

## Comandos

| Comando | Onde | O que faz |
| --- | --- | --- |
| `make` | raiz | Lista os atalhos do Makefile |
| `make up` / `make down` / `make reset` | raiz | Sobe, derruba ou recria tudo do zero |
| `make lb` | raiz | Mostra a distribuição das requisições entre as réplicas |
| `make smoke` | raiz | Testa a stack rodando de ponta a ponta (login, papéis, cache, balanceamento) |
| `make test` | raiz | Lint e testes do backend + typecheck do frontend |
| `npm run dev` | `backend/` | API com hot reload (roda o TypeScript direto com `tsx`) |
| `npm run build` | `backend/` | Compila para `dist/` |
| `npm run typecheck` | `backend/` | Verifica os tipos sem gerar arquivos |
| `npm run db:migrate -- --name <nome>` | `backend/` | Cria uma migração a partir do `schema.prisma` |
| `npm run db:deploy` | `backend/` | Aplica migrações pendentes |
| `npm run db:seed` | `backend/` | Cria usuários e dados de demonstração |
| `npm run db:studio` | `backend/` | Interface visual do banco |
| `npm run build` / `npm run watch` | `frontend/` | Compila `src/app.ts` → `public/app.js` |

> **Make no Windows:** `winget install ezwinports.make`. Sem ele, use os comandos equivalentes mostrados acima.

## Documentação técnica

- [Arquitetura e decisões técnicas](docs/arquitetura.md)
- [Pipeline de middlewares e formato das respostas](docs/middlewares.md)
- [Segurança — OWASP ASVS 5.0.0](docs/seguranca.md)
- [Cache](docs/cache.md)
- [Roteiro da apresentação](docs/apresentacao.md)
- [Changelog](CHANGELOG.md)

## Equipe

| Integrante | GitHub |
| --- | --- |
| Alysson Michel | — |
| Maria Júlia de Sousa | [@Maju-sousa](https://github.com/Maju-sousa) |
