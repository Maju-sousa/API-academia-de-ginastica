# Arquitetura

## Visão geral

```mermaid
flowchart LR
    U([Navegador / cliente HTTP]) -->|:8080| N[Nginx<br/>reverse proxy + load balancer<br/>serve o frontend]

    subgraph replicas [API stateless — 3 réplicas]
        A1[api-1<br/>Node 22 + Express 5]
        A2[api-2]
        A3[api-3]
    end

    N -->|round-robin| A1 & A2 & A3
    A1 & A2 & A3 --> PG[(PostgreSQL 17<br/>dados persistentes)]
    A1 & A2 & A3 --> R[(Redis 7<br/>cache de treinos)]
    M[[migrate<br/>roda 1x: migrações + seed]] --> PG
```

Por que essa forma:

- **API sem estado.** Nenhuma réplica guarda sessão em memória: o usuário é identificado pelo JWT e o cache fica no Redis, compartilhado. Por isso qualquer réplica pode atender qualquer requisição e o Nginx pode usar round-robin simples.
- **Migração separada.** O serviço `migrate` aplica as migrações uma vez antes das réplicas subirem. Se cada réplica migrasse no boot, as três disputariam a mesma tabela de controle.
- **Mesma origem.** O Nginx serve o frontend e a API no mesmo endereço, então o navegador não precisa de CORS.

## Caminho de uma requisição

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente
    participant N as Nginx
    participant A as API (réplica)
    participant R as Redis
    participant P as PostgreSQL

    C->>N: GET /api/v1/workouts (Authorization: Bearer ...)
    N->>A: proxy (X-Request-Id, X-Forwarded-For sobrescrito)
    Note over A: requestId → logger → helmet/cors<br/>→ rate limit → json → sanitize
    Note over A: authenticate: verifica assinatura, exp, iss, aud
    Note over A: validate (Zod) → controller → service
    A->>R: GET cache workouts:list:<escopo>...
    alt cache hit
        R-->>A: lista em JSON
    else cache miss
        A->>P: SELECT ... (Prisma, parametrizado)
        P-->>A: linhas
        A->>R: SET ... EX 60
    end
    A-->>N: 200 { data, meta } + X-Instance
    N-->>C: resposta + X-Upstream
```

## Camadas do código

```mermaid
flowchart TB
    R[routes<br/>monta o pipeline da rota] --> C[controller<br/>HTTP: lê req.validated, define status]
    C --> S[service<br/>regras de negócio e de acesso]
    S --> L[lib<br/>prisma · cache · logger]
    S -. lança .-> E[AppError]
    E -. tratado por .-> H[errorHandler]
```

Cada recurso fica em `backend/src/modules/<recurso>/` com quatro arquivos:

| Arquivo | Responsabilidade |
| --- | --- |
| `*.routes.ts` | encadeia `authenticate → authorize → validate → controller` |
| `*.schemas.ts` | contratos de entrada (Zod) |
| `*.controller.ts` | só HTTP: lê a entrada já validada e escolhe o status |
| `*.service.ts` | regra de negócio, autorização por objeto, banco e cache |

Os controllers não conhecem Prisma, e os services não conhecem `req`/`res`. Isso deixa os services testáveis e permite trocar o framework HTTP sem reescrever a regra de negócio.

## Modelo de dados

```mermaid
erDiagram
    USER ||--o| MEMBER : "tem perfil (se MEMBER)"
    USER ||--o{ WORKOUT : "cria (trainer)"
    USER ||--o{ CHECK_IN : "registra"
    MEMBER ||--o{ WORKOUT : "recebe"
    MEMBER ||--o{ CHECK_IN : "faz"

    USER {
        uuid id PK
        varchar name
        varchar email UK
        text password_hash
        enum role "ADMIN | TRAINER | MEMBER"
    }
    MEMBER {
        uuid id PK
        uuid user_id FK,UK
        varchar phone
        date birth_date
        enum status "ACTIVE | INACTIVE | SUSPENDED"
    }
    WORKOUT {
        uuid id PK
        varchar title
        text description
        jsonb exercises
        uuid member_id FK
        uuid trainer_id FK
    }
    CHECK_IN {
        uuid id PK
        uuid member_id FK
        uuid recorded_by_id FK "nullable"
        timestamp created_at
    }
```

- `User` concentra autenticação e papel; `Member` guarda só o que é de aluno. Staff não tem perfil de membro.
- `exercises` é JSONB: um treino é lido e escrito inteiro, nunca consultamos exercícios isoladamente, e o formato é garantido pelo Zod na entrada.
- Índices em `workouts(member_id)`, `workouts(trainer_id)` e `check_ins(member_id, created_at)` atendem os filtros mais usados.

### Migrações

| Migração | O que faz |
| --- | --- |
| `20261119000000_init` | cria enums, as quatro tabelas, índices e chaves estrangeiras |
| `20261130000000_checkin_recorded_by` | adiciona `check_ins.recorded_by_id` (quem registrou a presença) |

O serviço `migrate` do Compose aplica as migrações pendentes (`prisma migrate deploy`) antes das réplicas subirem.

## Decisões técnicas

| Decisão | Alternativas consideradas | Por que escolhemos |
| --- | --- | --- |
| TypeScript | JavaScript puro | Os tipos das entradas saem dos schemas Zod (`z.infer`) e os do banco, do Prisma; erros de digitação e de formato aparecem no editor, antes de rodar. |
| Node.js 22 + Express 5 | NestJS, Fastify | Stack que a equipe já conhecia; o Express 5 repassa erros de handlers `async` ao `errorHandler` sem `try/catch`. NestJS traria estrutura pronta, mas esconderia justamente o pipeline de middlewares que o trabalho pede para mostrar. |
| PostgreSQL | MongoDB | Os dados são relacionais (usuário → membro → treinos/check-ins) e precisamos de chaves estrangeiras e unicidade de e-mail garantidas pelo banco. |
| Prisma | Knex, SQL puro | Queries parametrizadas por padrão e migrações versionadas no mesmo lugar. |
| JWT | Sessão em Redis | Qualquer réplica valida o token sozinha, sem consultar nada. A contrapartida é que não há logout no servidor: o token vale até expirar (15 min). |
| Redis para cache | Cache em memória | Memória local não é compartilhada entre réplicas: cada uma teria uma cópia diferente e a invalidação não chegaria às outras. |
| Nginx | Traefik, HAProxy | Configuração curta, bem documentada, e também serve os arquivos estáticos do frontend. |
| Zod | Joi, express-validator | Mesmo schema valida e transforma (ex.: e-mail em minúsculas) e gera mensagens por campo. |
