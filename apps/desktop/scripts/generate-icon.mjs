import fs from 'node:fs';
import path from 'node:path';

const iconPng = path.resolve(process.cwd(), 'build', 'icon.png');
const iconIco = path.resolve(process.cwd(), 'build', 'icon.ico');

if (fs.existsSync(iconPng) && fs.existsSync(iconIco)) {
  console.log('Usando ícones oficiais da marca (build/icon.png e build/icon.ico).');
  process.exit(0);
}

console.error(
  'Ícones oficiais ausentes em apps/desktop/build/. Execute: python scripts/apply-brand-artwork.py',
);
process.exit(1);
