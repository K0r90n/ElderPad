// Baut ../worker.js (für Cloudflare) und ../../docs/elderpad.html (Demo mit erfundenen Daten):  node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const dir = new URL('.', import.meta.url);
const html = readFileSync(new URL('index.html', dir), 'utf8');
const src = readFileSync(new URL('worker.src.js', dir), 'utf8');
const version = createHash('sha256').update(html + src).digest('hex').slice(0, 10);
const out = src
  .replace('__HTML__', () => JSON.stringify(html))
  .replace('__VERSION__', () => JSON.stringify(version));
writeFileSync(new URL('../worker.js', dir), out);

// Die Demo läuft ohne Dienst. Schrift und Bilder liegen im Ordner docs, damit sie nichts von anderen Servern lädt.
const tausche = (text, alt, neu) => {
  if (text.search(alt) < 0) throw new Error('Nicht gefunden: ' + alt);
  return text.replace(alt, () => neu);
};
let demo = html.replace(/<link rel="preconnect"[^>]*>\n/g, '');
demo = tausche(demo, /<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts/atkinson.css">');
demo = tausche(demo, /const DEMO=Q\.has\('demo'\);/, 'const DEMO=true;');
demo = tausche(demo, /\.\.\/\.\.\/docs\/demo-bilder\//, 'demo-bilder/');
writeFileSync(new URL('../../docs/elderpad.html', dir), demo);
console.log('worker.js und Demo gebaut, Version', version);
