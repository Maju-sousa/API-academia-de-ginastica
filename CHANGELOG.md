# Changelog

Todas as mudanças relevantes do projeto **Start Life** são registradas aqui.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [1.0.0] — 2026-12-01 · Entrega final

### Adicionado
- **Documentação interativa**: contrato OpenAPI 3.1 e Swagger UI em `/docs`
  (desligável com `API_DOCS_ENABLED=false`).
- **Check-ins** registram quem fez o registro (`recorded_by_id`, nova migração
  `20261130000000_checkin_recorded_by`) e devolvem o nome do membro e de quem registrou.
- **Busca no backend** em treinos (título ou aluno) e check-ins (nome ou e-mail do aluno), além da
  que já existia em membros.
- **Filtros na URL** do cliente (`/membros?status=ativos&busca=ana`, `/presenca?periodo=7dias`):
  links diretos, recarregar e voltar/avançar mantêm a busca; contagem de resultados e paginação.
- **Foco do treino** (`focus`: corpo inteiro, inferiores, superiores, braços e core), com a migração
  `20261201000000_workout_focus` e filtro `?focus=` na listagem.
- Cliente: indicadores com contagem em Membros e Treinos, treinos em cards com ilustração do grupo
  muscular, mapa de horários e linha do tempo na Presença, check-ins por dia deslizáveis no painel.
- **Seed de demonstração** com as contas Allyson (gestor), Maria Júlia (treinadora) e Alison (aluno),
  12 alunos, dois treinadores, fichas variadas e 45 dias de frequência gerados de forma repetível.
- **Frontend servido pelo Nginx** na mesma origem da API: indicador da réplica que respondeu,
  painel de últimos check-ins, treinos com vários exercícios, detalhe e edição de treino.
- **CI/CD**: jobs separados para backend e frontend e publicação da imagem no GHCR em push na `main`.
- `Makefile` com atalhos (`make up`, `make test`, `make lb`...) e `infra/scripts/setup-env.mjs`,
  que cria o `.env` com um `JWT_SECRET` aleatório.
- Documentação: arquitetura com diagramas, mapeamento ASVS com IDs oficiais, roteiro da apresentação
  e `docs/demo.http`.

### Alterado
- **Backend em TypeScript**: tipos de entrada inferidos dos schemas Zod, tipos do banco gerados pelo Prisma,
  `tsx` no desenvolvimento e build para `dist/` no Docker (imagem em dois estágios).
- **Estrutura de pastas**: `backend/` (API, Prisma, testes, Dockerfile), `frontend/` (`src/` e `public/`)
  e `infra/` (Nginx e scripts). Um único `.env` na raiz.
- Log de segurança quando o rate limit é excedido.
- Postgres e Redis no Compose escutam só em `127.0.0.1`.

### Corrigido
- A sanitização fazia `trim` em todas as strings, **inclusive senhas**: uma senha com espaço no
  começo ou no fim era alterada antes do hash (ASVS V6.2.8).
- O Nginx repassava o `X-Forwarded-For` enviado pelo cliente; agora sobrescreve, impedindo
  falsificar o IP para escapar do rate limit (ASVS V4.1.3).
- A CSP do Helmet com `upgrade-insecure-requests` quebrava páginas servidas em HTTP local.
- Frontend: a lista de check-ins não mostrava nomes; o membro não conseguia registrar presença
  (campo obrigatório escondido); o card de check-ins mostrava o total geral em vez do dia.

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