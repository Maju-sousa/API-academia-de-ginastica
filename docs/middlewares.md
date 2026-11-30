# Pipeline de middlewares

A ordem global é definida em [`backend/src/app.ts`](../backend/src/app.ts); a ordem por rota, em cada `*.routes.ts`.

```mermaid
flowchart LR
    A[requestId] --> B[requestLogger] --> C[helmet + cors] --> D[rate limit global] --> E[express.json] --> F[sanitize]
    F --> G{rota}
    G --> H[authenticate] --> I[authorize] --> J[validate] --> K[controller → service]
    G -. não existe .-> L[notFound]
    K -. erro .-> M[errorHandler]
    H & I & J & L -. erro .-> M
```

| # | Middleware | Arquivo | Escopo | Responsabilidade |
| --- | --- | --- | --- | --- |
| 1 | `requestId` | `middlewares/requestId.ts` | global | Reaproveita o `X-Request-Id` do Nginx (se tiver formato seguro) ou gera um UUID. Volta no header e em todo erro, ligando a resposta ao log. |
| 2 | `requestLogger` | `middlewares/requestLogger.ts` | global | Log estruturado (Pino) de método, URL, status e tempo. Nível `warn` para 4xx e `error` para 5xx. Mascara `Authorization`. |
| 3 | `helmet` + `cors` | `app.ts` | global | Cabeçalhos de segurança (`nosniff`, CSP, `frame-ancestors`...) e política de origem. |
| 4 | `globalLimiter` | `middlewares/rateLimit.ts` | global | 300 req/min por IP. |
| 5 | `express.json` | `app.ts` | global | Parse do corpo com limite de 100 kb. JSON malformado → 400; corpo grande → 413. |
| 6 | `sanitize` | `middlewares/sanitize.ts` | global | Remove chaves `__proto__`, `constructor`, `prototype` e iniciadas por `$` (prototype pollution / operadores NoSQL), caracteres de controle e espaços nas pontas. **Senhas não são alteradas** (ASVS V6.2.8). |
| 7 | `authenticate` | `middlewares/authenticate.ts` | por rota | Valida o JWT (HS256, `exp`, `iss`, `aud`) e define `req.user`. |
| 8 | `authLimiter` | `middlewares/rateLimit.ts` | por rota | 10 tentativas / 15 min em login e cadastro. |
| 9 | `authorize(...roles)` | `middlewares/authorize.ts` | por rota | 403 para papéis sem permissão. |
| 10 | `validate({ body, params, query })` | `middlewares/validate.ts` | por rota | Valida com Zod e grava o resultado em `req.validated`. Erros → 400 com a lista de campos. |
| – | controller → service | `modules/*` | — | Regra de negócio, autorização por objeto, banco e cache. |
| 11 | `notFound` | `middlewares/notFound.ts` | global | Rota inexistente → 404 no formato padrão. |
| 12 | `errorHandler` | `middlewares/errorHandler.ts` | global (último) | Converte qualquer erro na resposta padrão. Erros do Prisma conhecidos viram 404/409/400; desconhecidos viram 500 genérico, com detalhes só no log. |

## Por que essa ordem

- **Request ID e log primeiro.** Toda requisição fica registrada, inclusive as que serão barradas adiante (rate limit, token inválido).
- **Rate limit antes do parse.** Um cliente abusivo é cortado antes de gastar CPU com JSON e validação.
- **Sanitização antes da validação.** O Zod recebe dados já limpos: `"  ana@x.com "` chega como `"ana@x.com"`.
- **Autenticação antes da autorização, e as duas antes da validação.** Quem não tem token recebe 401 sem descobrir o formato que a rota espera; quem não tem papel recebe 403 antes de qualquer acesso ao banco.
- **`errorHandler` por último.** O Express só chama middlewares de 4 argumentos quando há erro; ele precisa estar depois de tudo para capturar erros de qualquer camada. O Express 5 encaminha automaticamente as rejeições de handlers `async`.

## Exemplo de rota

```js
workoutsRoutes.use(authenticate);                // 7, vale para todas as rotas do módulo

workoutsRoutes.post(
  '/',
  authorize('ADMIN', 'TRAINER'),                 // 9
  validate({ body: createWorkoutSchema }),       // 10
  controller.create,
);
```

## Formato padrão das respostas

Sucesso:

```json
{ "data": { }, "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
```

Erro (todas as camadas usam este formato):

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Dados de entrada inválidos",
    "details": [{ "location": "body", "field": "email", "message": "E-mail inválido" }],
    "requestId": "5b1f2a3c-..."
  }
}
```

| Status | `code` | Quando |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | validação ou JSON malformado |
| 401 | `UNAUTHORIZED` | token ausente, inválido ou expirado; credenciais inválidas |
| 403 | `FORBIDDEN` | papel sem permissão ou recurso de outro usuário |
| 404 | `NOT_FOUND` | rota ou recurso inexistente |
| 409 | `CONFLICT` | e-mail já cadastrado; check-in repetido em menos de 60 min |
| 413 | `PAYLOAD_TOO_LARGE` | corpo acima de 100 kb |
| 429 | `TOO_MANY_REQUESTS` | limite de requisições excedido |
| 500 | `INTERNAL_ERROR` | erro inesperado (mensagem genérica) |
