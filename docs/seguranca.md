# Segurança — requisitos OWASP ASVS 5.0.0 atendidos

A seguir, os requisitos do **OWASP ASVS 5.0.0** selecionados para a API Starlife e como cada um foi implementado.

| Capítulo ASVS 5.0 | Requisito (resumo) | Como foi atendido | Onde |
| --- | --- | --- | --- |
| V1 — Validação de entrada | Entrada validada por schema (allow-list) no servidor | Zod em todas as rotas; campos desconhecidos são descartados; sanitização remove chaves perigosas (`__proto__`, `$`) e caracteres de controle | `middlewares/validate.js`, `middlewares/sanitize.js` |
| V1 — Injeção | Uso de queries parametrizadas | Todo acesso ao banco via Prisma (parametrizado); nenhum SQL concatenado | `lib/prisma.js`, serviços dos módulos |
| V2 — Validação de senha | Senha mínima de 8 caracteres, aceitando ≥ 64, sem regras rígidas de composição | Política em `auth.schemas.js` (8–128 caracteres) | `modules/auth/auth.schemas.js` |
| V6 / V11 — Armazenamento de senhas | Hash lento com salt | bcrypt com custo 12 (configurável via `BCRYPT_ROUNDS`) | `modules/auth/auth.service.js` |
| V6 — Anti-automação | Proteção contra força bruta | Rate limit dedicado em login/cadastro (10 req / 15 min por IP); limite global de 300 req/min | `middlewares/rateLimit.js` |
| V6 — Enumeração de usuários | Mesma resposta para e-mail inexistente e senha errada | Mensagem genérica "Credenciais inválidas" + comparação com hash fictício quando o e-mail não existe | `modules/auth/auth.service.js` |
| V6 — Controle de autenticação | Sessão stateless via JWT | JWT assinado, expiração curta (15 min), sem sessão no servidor — funciona com réplicas | `modules/auth/auth.service.js`, `middlewares/authenticate.js` |
| V8 — Autorização | Controle de acesso por função no servidor | Middleware `authorize(...roles)`; cadastro público só cria `MEMBER`; staff só por admin | `middlewares/authorize.js` |
| V8 — Autorização em nível de objeto | Membro acessa apenas os próprios dados | `assertCanAccessMember` e `memberOfUser` nos serviços de membros, treinos e check-ins | `utils/ownership.js`, `modules/*` |
| V9 — Tokens autocontidos | Algoritmo fixo, validação de `exp`, `iss`, `aud` | `jwt.verify` com `algorithms: ['HS256']`, issuer e audience; segredo ≥ 32 chars validado na inicialização | `middlewares/authenticate.js`, `config/env.js` |
| V13 — Configuração segura | Segredos fora do código; sem cabeçalhos que revelem tecnologia | Variáveis de ambiente validadas com Zod no boot; `x-powered-by` desabilitado; `server_tokens off` no Nginx; container executa como usuário não-root | `app.js`, `nginx.conf`, `Dockerfile`, `config/env.js` |
| V16 — Tratamento de erros e logs | Sem stack trace para o cliente; logs de segurança sem dados sensíveis | `errorHandler` devolve 500 genérico para erros inesperados; falhas de login e 401/403 logadas; redatos de senha/token/authorization nos logs | `middlewares/errorHandler.js`, `lib/logger.js` |
| V3 / V4 — Cabeçalhos HTTP | `X-Content-Type-Options`, HSTS, CSP etc. | Helmet configurado globalmente | `app.js` |

## Melhorias futuras (não obrigatórias)

- Rate limit compartilhado entre réplicas usando Redis como store (atualmente é memória local de cada réplica).
- Refresh token e revogação de token (logout).
