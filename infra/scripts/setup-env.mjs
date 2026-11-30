// creates .env from .env.example with a random JWT_SECRET (works on windows, linux and mac)
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

if (existsSync('.env')) {
  console.log('.env já existe, nada a fazer');
  process.exit(0);
}

copyFileSync('.env.example', '.env');
const secret = randomBytes(48).toString('hex');
writeFileSync('.env', readFileSync('.env', 'utf8').replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`));
console.log('.env criado com um JWT_SECRET aleatório');
