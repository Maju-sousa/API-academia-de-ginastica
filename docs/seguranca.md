# Segurança — OWASP ASVS 5.0.0

Os identificadores abaixo seguem a numeração oficial do **ASVS 5.0.0** (maio de 2025), conferida no CSV publicado pela OWASP. A coluna **N** é o nível do requisito (L1, L2 ou L3).

O enunciado pede no mínimo cinco requisitos. Escolhemos sete como **principais** (com justificativa) e listamos em seguida os demais que a API também atende.

## Requisitos principais

### 1. V8.2.2 — Autorização em nível de objeto (L1)

> O acesso a dados específicos é restrito a quem tem permissão sobre aquele item, evitando IDOR/BOLA.

**Por que escolhemos:** é a falha mais comum em APIs (OWASP API Top 10, API1). Numa academia, um membro não pode ler o perfil, os treinos ou a frequência de outro membro só trocando o UUID na URL.

**Como atendemos:** toda consulta passa por uma regra de dono no *service*, nunca no cliente.

- Membros: `assertCanAccessMember` compara o `memberId` pedido com o perfil do usuário do token (`backend/src/utils/ownership.ts`).
- Treinos: membro só vê os próprios; trainer só os que criou; admin vê todos (`workouts.service.ts`). A checagem acontece **depois** da leitura do cache, então o cache compartilhado nunca vaza dados.
- Check-ins: para um `MEMBER`, o `memberId` enviado no corpo é ignorado e substituído pelo do token.

**Evidência:** `tests/modules.test.ts` → *blocks a member from reading another member (BOLA)*, *checks ownership AFTER reading the cache*, *registers the check-in of the logged member, ignoring a body memberId*.

### 2. V8.2.1 e V8.3.1 — Autorização por função, no servidor (L1)

**Por que:** o enunciado exige três papéis com permissões diferentes.

**Como:** middleware `authorize(...roles)` em cada rota (`backend/src/middlewares/authorize.ts`). O cadastro público sempre cria `MEMBER`; `ADMIN` e `TRAINER` só são criados por um admin (`POST /users`). O frontend esconde botões, mas isso é só usabilidade: quem decide é a API.

**Evidência:** testes *forbids trainer from creating staff*, *forbids a member from creating workouts*.

### 3. V9.1.1, V9.1.2, V9.2.1 e V9.2.3 — Tokens autocontidos (L1/L2)

**Por que:** usamos JWT para não depender de sessão em memória, o que é essencial com três réplicas atrás do balanceador.

**Como** (`backend/src/middlewares/authenticate.ts`):

| Requisito | O que exige | Implementação |
| --- | --- | --- |
| V9.1.1 | validar assinatura/MAC antes de usar o conteúdo | `jwt.verify` com segredo de ≥ 32 caracteres (validado no boot) |
| V9.1.2 | allow-list de algoritmos | `algorithms: ['HS256']` — bloqueia `alg: none` e confusão de algoritmo |
| V9.2.1 | respeitar `exp`/`nbf` | expiração de 15 min verificada pela biblioteca |
| V9.2.3 | aceitar só tokens destinados ao serviço | `issuer` e `audience` conferidos |

**Evidência:** teste *rejects unsigned tokens*; teste de login confere `iss` e `aud`.

### 4. V6.3.1 e V2.4.1 — Proteção contra força bruta e automação (L1/L2)

**Por que:** login é o alvo óbvio de *credential stuffing*.

**Como:** dois limites com `express-rate-limit` (`backend/src/middlewares/rateLimit.ts`):

- `/auth/login` e `/auth/register`: 10 requisições a cada 15 min por IP;
- global: 300 requisições por minuto por IP.

Quando o limite estoura, a API responde **429** no formato padrão e registra o evento no log.

O IP vem do `X-Forwarded-For` que o **Nginx sobrescreve** com o IP real (atende também V4.1.3), então o cliente não consegue falsificá-lo para fugir do limite.

**Limitação assumida:** os contadores ficam na memória de cada réplica. Com 3 réplicas e round-robin, um atacante consegue até ~30 tentativas a cada 15 min, não 10. Ainda é uma barreira forte contra força bruta; a melhoria natural seria guardar os contadores no Redis, que já está na arquitetura.

### 5. V6.2.1, V6.2.5, V6.2.8 e V6.2.9 — Política de senhas (L1/L2)

| Requisito | Implementação |
| --- | --- |
| V6.2.1 — mínimo de 8 caracteres | Zod: `min(8)` em cadastro e na criação de membro/staff |
| V6.2.5 — sem regras de composição | nenhuma exigência de maiúscula, número ou símbolo |
| V6.2.9 — aceitar 64+ caracteres | máximo de 128 |
| V6.2.8 — verificar a senha exatamente como digitada | o middleware de sanitização faz `trim` em strings, **exceto** nos campos de senha |

O V6.2.8 foi um bug que encontramos na revisão: a sanitização removia espaços do começo e do fim de **todas** as strings, inclusive da senha. Teste: *never trims or changes passwords (asvs 6.2.8)* e *accepts a password with surrounding spaces exactly as typed*.

### 6. V11.4.2 — Armazenamento de senhas (L2)

Senhas guardadas com **bcrypt, custo 12** (configurável por `BCRYPT_ROUNDS`, mínimo 10). O bcrypt é lento de propósito e usa *salt* por senha, então um vazamento do banco não entrega as senhas. Nunca devolvemos `passwordHash` nas respostas (`toPublicUser` e `select` explícitos).

### 7. V16.5.1, V16.3.1–V16.3.3 e V16.2.5 — Erros e logs de segurança (L2)

**Por que:** o enunciado pede explicitamente para não expor detalhes internos.

- **V16.5.1** — o `errorHandler` só devolve mensagens de `AppError`. Qualquer erro inesperado vira `500 INTERNAL_ERROR` genérico com o `requestId`; o stack trace vai apenas para o log.
- **V16.3.1** — login com sucesso e com falha e cadastro são logados.
- **V16.3.2** — toda resposta 401/403 gera log `access denied` com usuário, rota e `requestId`.
- **V16.3.3** — limite de requisições estourado gera log `rate limit exceeded`.
- **V16.2.5** — o Pino mascara `authorization`, `cookie`, `password`, `passwordHash` e `accessToken`.
- **V16.4.1** — logs em JSON estruturado: um valor malicioso com quebra de linha não forja uma nova entrada de log.

## Outros requisitos atendidos

| ID | N | Requisito (resumo) | Onde |
| --- | --- | --- | --- |
| V1.2.4 | L1 | Consultas parametrizadas / ORM | Prisma em todo acesso ao banco; nenhum SQL concatenado (`$queryRaw` só no health, com template tag) |
| V2.2.1 | L1 | Validação positiva (allow-list) | Schemas Zod com tipos, tamanhos, enums e formatos (`*.schemas.ts`) |
| V2.2.2 | L1 | Validação na camada confiável | Middleware `validate`; validação do HTML é só conveniência |
| V15.3.3 | L2 | Proteção contra *mass assignment* | Schemas `.strict()`; `trainerId` e `role` nunca vêm do cliente; membro não altera o próprio `status` |
| V6.3.8 | L3 | Não revelar se o usuário existe | Mesma mensagem e mesmo custo de bcrypt (hash fictício) para e-mail inexistente e senha errada |
| V3.4.4 | L2 | `X-Content-Type-Options: nosniff` | Helmet (API) e Nginx (frontend) |
| V3.4.3 | L2 | Content-Security-Policy | Helmet na API; CSP própria no Nginx para o frontend (`script-src 'self'`) |
| V13.4.6 | L3 | Não expor versões de componentes | `x-powered-by` desligado; `server_tokens off` no Nginx |
| V13.4.5 | L2 | Documentação exposta só se intencional | Swagger em `/docs` controlado por `API_DOCS_ENABLED` |
| V14.2.1 | L1 | Dados sensíveis fora da URL | Token só no header `Authorization`; senha só no corpo |
| V4.1.3 | L2 | Headers do proxy não podem ser sobrescritos pelo cliente | Nginx sobrescreve `X-Forwarded-For`/`X-Real-IP`; Express com `trust proxy = 1` |

## Configuração segura

- Variáveis de ambiente validadas com Zod na inicialização: sem `JWT_SECRET` de 32+ caracteres a API não sobe.
- Container roda como usuário `node` (não root).
- Postgres e Redis expostos só em `127.0.0.1` no Compose; a API só é acessível pelo Nginx.
- Frontend guarda o token em `sessionStorage` (some ao fechar a aba) e escapa todo conteúdo dinâmico antes de inserir no HTML.

## O que não atendemos (e por quê)

| ID | Motivo |
| --- | --- |
| V6.2.4 — checar a senha contra as 3000 mais comuns | Exigiria manter uma lista de senhas vazadas; ficou como melhoria. |
| V3.4.1 / V12 — HSTS e TLS | O deploy local é HTTP. Em nuvem, o TLS terminaria no proxy de borda (ex.: Nginx com certificado, ou o balanceador da plataforma). |
| V6.3.2 — sem contas padrão | O seed cria contas de demonstração com senhas conhecidas. Elas podem ser trocadas por variáveis `SEED_*` e não devem existir em produção. |
| V13.3.1 — cofre de segredos | Segredos ficam em `.env` (fora do Git). Num ambiente real usaríamos o secret manager da plataforma. |
| V6.3.3 — MFA | Fora do escopo do trabalho. |
| V7.4.1 — logout invalida a sessão | JWT é *stateless*: o "logout" do frontend só apaga o token, que continua válido até expirar (15 min). Resolver exigiria uma lista de tokens revogados no Redis. |
| V6.2.2 / V6.2.3 — troca de senha | Não implementamos a rota de troca de senha. |
