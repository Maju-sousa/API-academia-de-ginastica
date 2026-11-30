// usage: node scripts/demo-load-balancing.mjs [requests] [baseUrl]
const total = Number(process.argv[2] ?? 12);
const base = process.argv[3] ?? 'http://localhost:8080';
const hits = new Map();

for (let i = 1; i <= total; i++) {
  const res = await fetch(`${base}/health`);
  const body = await res.json();
  hits.set(body.instance, (hits.get(body.instance) ?? 0) + 1);
  console.log(`#${String(i).padStart(2)}  ${res.status}  instance=${body.instance}  upstream=${res.headers.get('x-upstream')}`);
}

console.log('\ndistribuição entre as réplicas:');
for (const [instance, count] of hits) console.log(`  ${instance}  ${'█'.repeat(count)} ${count}`);
