# Cache (Redis)

## Estratégia

A aplicação usa **Redis** como camada de cache compartilhada entre as réplicas da API, implementada em [`src/lib/cache.js`](src/lib/cache.js).

O cliente Redis é criado com `lazyConnect` e, se estiver indisponível, todas as operações são no-op — a requisição cai direto no banco (degraça graceful).

## Onde é usado

Somente na listagem e no detalhe de **treinos** (`src/modules/workouts/workouts.service.js`):

| Operação | Chave | TTL | Invalidação |
| --- | --- | --- | --- |
| Detalhe do treino | `workouts:item:<id>` | 60 s | `forgetPrefix('workouts:')` em create/update/delete |
| Listagem de treinos | `workouts:list:<escopo>:<memberId>:<page>:<limit>` | 60 s | `forgetPrefix('workouts:')` em create/update/delete |

A listagem escopia a chave por papel/usuário (`member:<id>`, `trainer:<id>` ou `all`) para que um usuário nunca receba a lista em cache de outro.

## Invalidação

A cada escrita (criação, atualização ou remoção de treino) é executado `cache.forgetPrefix('workouts:')`, varrendo e removendo todas as chaves com esse prefixo. Assim, dados atualizados nunca ficam presos no cache além do TTL.

## Configuração

Variável de ambiente:

- `REDIS_URL` — conexão com o Redis (opcional; se ausente, o cache é desativado).
- `CACHE_DEFAULT_TTL` — TTL padrão em segundos (padrão: `60`).

No Docker Compose, o Redis sobe na porta 6379 com política `allkeys-lru` e limite de 64 MB.
