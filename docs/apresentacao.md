# Roteiro da apresentação (20 min)

A nota da apresentação é **individual**, então todo mundo precisa falar de uma parte técnica. Preencham os nomes e ensaiem pelo menos uma vez cronometrando.

## Antes de entrar na sala

- [ ] `make reset` (ou `docker compose down -v` e `docker compose up -d --build`): banco limpo, seed recriado
- [ ] `docker compose ps`: `postgres`, `redis`, `nginx` e 3× `api` como *healthy*; `migrate` como *exited (0)*
- [ ] Abas abertas: http://localhost:8080 (painel), http://localhost:8080/docs (Swagger), o README no GitHub e a aba **Actions** com o último pipeline verde
- [ ] Terminal aberto na pasta do projeto, com fonte grande
- [ ] Plano B: prints das telas e do terminal numa pasta, caso o Docker ou a rede falhem

## Divisão do tempo

| Tempo | Bloco | Quem | O que mostrar |
| --- | --- | --- | --- |
| 0:00–2:00 | Abertura | ______ | O problema (gestão de academia), os 3 papéis e a stack em uma frase cada. |
| 2:00–6:00 | Arquitetura | ______ | Diagrama do [arquitetura.md](arquitetura.md): Nginx → 3 réplicas → Postgres/Redis. Pastas `backend/`, `frontend/`, `infra/`. Camadas `routes → controller → service`. |
| 6:00–10:00 | Pipeline e erros | ______ | Ordem dos middlewares e por quê. Ao vivo: sem token (401), JSON quebrado (400 sem stack trace), validação com vários campos. |
| 10:00–15:00 | Segurança (ASVS) | ______ | 3 ou 4 requisitos com demonstração: membro tentando ver outro membro, *mass assignment*, senha com bcrypt e o bug do `trim` que encontramos. |
| 15:00–18:30 | Cache, load balancing e deploy | ______ | `make lb`, derrubar uma réplica, chaves no Redis, pipeline do GitHub Actions. |
| 18:30–20:00 | Fechamento | ______ | O que ficou de fora, dificuldades, aprendizados. Perguntas. |

## Demonstração passo a passo

### 1. Painel e papéis

Entrar como `admin@startlife.dev` e mostrar o painel. O chip no canto superior direito mostra qual réplica respondeu cada requisição (é o ID do container); ele muda enquanto vocês navegam. Sair e entrar como `member@startlife.dev`: o menu vira "Meu perfil", o botão de novo treino some e o membro só vê os próprios dados.

### 2. Erros padronizados (Swagger)

Em http://localhost:8080/docs:

1. `GET /members` sem autorizar → **401** com `code`, `message` e `requestId`.
2. `POST /auth/register` com `{"name":"A","email":"x","password":"1"}` → **400** listando os três campos.
3. `POST /auth/login` com o admin → copiar o `accessToken` → botão **Authorize**.

### 3. Segurança

**Membro vendo dados de outro (BOLA):** logado como membro, chamar `GET /members/{id}` com o `id` de outro membro (pegue na listagem do admin) → **403**.

**Mass assignment:** como membro, `PATCH /members/{seu id}` com `{"status":"ACTIVE"}` → **400**: o membro não pode mudar o próprio status.

**Senha:** mostrar no `seguranca.md` que a senha é salva com bcrypt e contar o bug que encontramos: a sanitização tirava os espaços da senha antes de salvar.

### 4. Load balancing

```powershell
make lb        # ou: node infra/scripts/demo-load-balancing.mjs
```

As requisições se alternam entre as 3 réplicas. Agora derrubem uma:

```powershell
docker ps --filter "name=startlife-api" --format "table {{.ID}}\t{{.Names}}"
docker stop startlife-api-2
make lb                              # só 2 respondem, nenhuma requisição falha
docker start startlife-api-2
```

### 5. Cache

```powershell
docker compose exec redis redis-cli --scan --pattern "startlife:*"
```

Abram a tela de Treinos e rodem de novo: aparecem as chaves do cache. `docker compose exec redis redis-cli ttl <chave>` mostra quantos segundos faltam. Editem um treino e rodem o `--scan` de novo: as chaves somem (invalidação).

### 6. Deploy

Aba **Actions** do GitHub: *Backend — lint e testes*, *Frontend — typecheck* e *Build e publicação da imagem*. Em push na `main`, a imagem vai para o GitHub Container Registry.

## Perguntas que o professor pode fazer

**Por que JWT e não sessão?**
Com 3 réplicas, sessão em memória quebraria: cada réplica teria a sua. Com JWT qualquer réplica valida o token sozinha. O ponto fraco é que não dá para "deslogar" no servidor; o token expira em 15 min.

**Por que TypeScript?**
Os tipos pegam erros antes de rodar. E não duplicamos nada: o tipo de cada entrada vem do próprio schema Zod (`z.infer`) e o tipo das tabelas é gerado pelo Prisma a partir do `schema.prisma`.

**E se o Redis cair?**
A API continua funcionando, só fica sem cache: as consultas vão direto ao banco. O `/health` mostra `redis: down`.

**E se o Postgres cair?**
O `/health` responde 503 e o Docker marca as réplicas como *unhealthy*. As rotas respondem 500 com mensagem genérica, sem mostrar o erro interno.

**Por que cache só em treinos?**
É o que mais se lê e menos se altera. Check-ins mudam o tempo todo; o cache seria apagado toda hora.

**Como garantem que um usuário não recebe o cache de outro?**
Na listagem, o tipo de usuário entra na chave (`member:<id>`, `trainer:<id>` ou `all`). No detalhe, a checagem de dono roda depois de ler o cache. Tem teste para os dois.

**Por que essa ordem de middlewares?**
Ver [middlewares.md](middlewares.md#por-que-essa-ordem). Resumo: registrar tudo primeiro, barrar abuso antes de gastar processamento, limpar antes de validar, autenticar antes de validar e tratar erro por último.

**Como evitam SQL injection?**
Todo acesso ao banco é pelo Prisma, que usa queries parametrizadas.

**Como as migrações funcionam com 3 réplicas?**
Um serviço `migrate` roda as migrações uma vez; as réplicas só sobem depois que ele termina.

**O rate limit funciona com 3 réplicas?**
Funciona, mas cada réplica conta separado, então na prática o limite fica até 3× maior. Está documentado como limitação; a correção seria guardar os contadores no Redis.

## Se algo der errado ao vivo

| Problema | Saída rápida |
| --- | --- |
| Porta 8080 ocupada | Trocar `"8080:80"` no `docker-compose.yml` |
| `api` não fica *healthy* | `docker compose logs migrate api`; quase sempre é o `.env` sem `JWT_SECRET` (rode `make setup`) |
| Login retorna 429 | Muitas tentativas erradas: `docker compose restart api` zera os contadores |
| Docker não sobe | Mostrar os prints do plano B, rodar os testes e mostrar o pipeline verde no GitHub |
