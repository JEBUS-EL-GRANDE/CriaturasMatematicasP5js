import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'node_modules/p5/lib/p5.min.js');
const dest = resolve(root, 'public/vendor/p5.min.js');

mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log('Sincronizado public/vendor/p5.min.js desde node_modules/p5/lib/p5.min.js');

