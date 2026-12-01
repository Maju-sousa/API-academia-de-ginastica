# Cache (Redis)

## Onde e por quê

O cache está na **listagem e no detalhe de treinos** (`backend/src/modules/workouts/workouts.service.ts`).

Escolhemos esse ponto porque é a leitura mais frequente do sistema (o aluno abre o treino várias vezes por sessão, na academia) e a escrita é rara (o treinador muda a ficha de tempos em tempos). Além disso, a consulta faz `JOIN` com membro e treinador e devolve o JSON de exercícios — é mais cara que as outras.

Membros e check-ins **não** têm cache de propósito: check-ins mudam a cada minuto no horário de pico e a lista de membros é usada principalmente com busca, o que geraria muitas chaves com pouco reaproveitamento.

## Estratégia

*Cache-aside* (read-through) com **TTL + invalidação explícita**:

1. A leitura tenta o Redis. Se encontrar, responde sem tocar no banco.
2. Se não encontrar, consulta o Postgres, grava no Redis com TTL de 60 s e responde.
3. Toda escrita em treinos (criar, editar, excluir) apaga **todas** as chaves `workouts:*` com `SCAN` + `DEL`.

O TTL é uma rede de segurança: mesmo que uma invalidação falhe, nenhum dado fica velho por mais de 60 s.

| Operação | Chave no Redis | TTL | Invalidada por |
| --- | --- | --- | --- |
| Detalhe | `startlife:workouts:item:<id>` | 60 s | create / update / delete |
| Listagem | `startlife:workouts:list:<escopo>:<memberId>:<page>:<limit>` | 60 s | create / update / delete |

### Escopo na chave (segurança)

A listagem depende de quem pergunta: membro vê só os seus treinos, trainer vê os que criou, admin vê todos. Por isso o **escopo entra na chave** (`member:<id>`, `trainer:<id>` ou `all`). Sem isso, um membro poderia receber do cache a lista montada para o admin.

No detalhe, o objeto em cache é o mesmo para todos, e a **checagem de dono acontece depois** de ler o cache. Há um teste específico para isso (*checks ownership AFTER reading the cache*).

### Por que invalidar o prefixo inteiro

Uma escrita afeta várias listas ao mesmo tempo (a do membro, a do trainer, a do admin, cada página). Calcular exatamente quais chaves mudar seria frágil; apagar `workouts:*` é simples e correto. O custo é aceitável porque escritas em treinos são raras.

## Quando o Redis cai

O cliente é criado com `enableOfflineQueue: false` e `maxRetriesPerRequest: 1`. Se o Redis estiver indisponível, `get`/`set` viram *no-op* e a requisição vai direto ao banco. O `/health` mostra `redis: "down"`, mas a API continua respondendo `200`: o cache melhora a performance, mas não é obrigatório para o funcionamento.

## Configuração

- `REDIS_URL` — conexão (opcional; sem ela o cache fica desligado).
- `CACHE_DEFAULT_TTL` — TTL padrão em segundos (60).
- No Compose, o Redis roda com `maxmemory 64mb` e política `allkeys-lru`: se encher, descarta as chaves menos usadas em vez de recusar escritas.

## Como demonstrar

```powershell
docker compose exec redis redis-cli --scan --pattern 'startlife:*'   # vazio
# abra a tela de Treinos no navegador
docker compose exec redis redis-cli --scan --pattern 'startlife:*'   # chaves criadas
docker compose exec redis redis-cli ttl 'startlife:workouts:list:all:-:1:100'
# edite um treino e rode o --scan de novo: as chaves somem
```
