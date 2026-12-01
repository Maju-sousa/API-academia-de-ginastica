// checks the running stack end to end: node infra/scripts/smoke-test.mjs [baseUrl]
const base = process.argv[2] ?? 'http://localhost:8080';
const api = `${base}/api/v1`;
let failed = 0;

function check(name, ok, detail = '') {
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function call(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(path.startsWith('http') ? path : `${api}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html or empty */ }
  return { status: res.status, headers: res.headers, json, text };
}

const login = async (email, password) =>
  (await call('/auth/login', { method: 'POST', body: { email, password } })).json?.data?.accessToken;

console.log(`\nsmoke test em ${base}\n`);

// infraestrutura
const instances = new Set();
for (let i = 0; i < 6; i++) instances.add((await call(`${base}/health`)).json?.instance);
const health = await call(`${base}/health`);
check('health ok com banco e redis', health.json?.status === 'ok' && health.json?.services?.redis === 'up', JSON.stringify(health.json?.services));
check('load balancing entre réplicas', instances.size >= 2, `${instances.size} réplicas responderam`);

const front = await call(base);
check('frontend servido pelo nginx', front.status === 200 && front.text.includes('Start Life'));
check('frontend com CSP', !!front.headers.get('content-security-policy'));
check('swagger em /docs', (await call(`${base}/docs/`)).status === 200);

// autenticação e papéis
const admin = await login('admin@startlife.dev', 'startlife-admin-123');
const trainer = await login('trainer@startlife.dev', 'startlife-trainer-123');
const member = await login('member@startlife.dev', 'startlife-member-123');
check('login dos 3 papéis (seed)', !!admin && !!trainer && !!member);

const wrong = await call('/auth/login', { method: 'POST', body: { email: 'admin@startlife.dev', password: 'errada' } });
check('senha errada → 401 padronizado', wrong.status === 401 && !!wrong.json?.error?.requestId);
check('sem token → 401', (await call('/members')).status === 401);
check('membro listando membros → 403', (await call('/members', { token: member })).status === 403);

const invalid = await call('/auth/register', { method: 'POST', body: { name: 'A', email: 'x', password: '1' } });
check('validação lista os campos → 400', invalid.status === 400 && invalid.json?.error?.details?.length === 3);

const broken = await fetch(`${api}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email":' });
const brokenText = await broken.text();
check('json quebrado → 400 sem stack trace', broken.status === 400 && !/at .*\.js/.test(brokenText));

// membros e autorização por objeto
const members = (await call('/members?limit=50', { token: admin })).json?.data ?? [];
const mine = (await call('/members/me', { token: member })).json?.data;
const other = members.find((m) => m.id !== mine?.id);
check('admin lista membros do seed', members.length >= 4, `${members.length} membros`);
check('membro lendo outro membro → 403 (BOLA)', (await call(`/members/${other?.id}`, { token: member })).status === 403);
const massAssign = await call(`/members/${mine?.id}`, { token: member, method: 'PATCH', body: { status: 'ACTIVE' } });
check('membro mudando o próprio status → 400', massAssign.status === 400);

// treinos e cache
const created = await call('/workouts', {
  token: trainer,
  method: 'POST',
  body: { title: 'Smoke test', memberId: mine?.id, exercises: [{ name: 'Supino', sets: 3, reps: 10, load: 40 }] },
});
check('trainer cria treino → 201', created.status === 201);
const list1 = await call('/workouts', { token: member });
const list2 = await call('/workouts', { token: member });
check('membro vê os próprios treinos (com cache)', list1.status === 200 && list2.json?.meta?.total === list1.json?.meta?.total);
check('membro não cria treino → 403', (await call('/workouts', { token: member, method: 'POST', body: {} })).status === 403);
if (created.json?.data?.id) {
  check('trainer remove o treino → 204', (await call(`/workouts/${created.json.data.id}`, { token: trainer, method: 'DELETE' })).status === 204);
}

// check-ins (migração recorded_by_id)
const checkins = await call('/check-ins?limit=5', { token: admin });
const first = checkins.json?.data?.[0];
check('check-ins com membro e quem registrou', !!first?.member?.user?.name && first?.recordedBy !== undefined);

console.log(failed ? `\n${failed} verificação(ões) falharam\n` : '\ntudo certo ✔\n');
process.exit(failed ? 1 : 0);
