// Deja dist-html/wrestrack.html como un único archivo (favicon incluido) que se abre con doble clic.
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
const dir = new URL('../dist-html/', import.meta.url);
let html = readFileSync(new URL('index.html', dir), 'utf8');
const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
html = html.replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(svg)}">`);
writeFileSync(new URL('wrestrack.html', dir), html);
for (const f of readdirSync(dir)) if (f !== 'wrestrack.html') rmSync(new URL(f, dir), { recursive: true });
console.log(`wrestrack.html: ${(html.length / 1024).toFixed(0)} KB`);
