import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// read at runtime so it works the same from src (dev) and dist (build)
const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { version: string };

export const version = pkg.version;
