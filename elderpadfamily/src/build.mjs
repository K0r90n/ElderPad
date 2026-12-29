// Baut ../worker.js (für Cloudflare) und ../../docs/elderpadfamily.html (Vorschau mit erfundenen Daten):  node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const lies = (n) => readFileSync(new URL(n, import.meta.url), 'utf8');
const html = lies('index.html'), api = lies('api.js');
if (html.split('<script>').length !== 2) throw new Error('index.html braucht genau ein <script>');
writeFileSync(new URL('../worker.js', import.meta.url), lies('worker.src.js').replace('/*__API__*/', () => api).replace('/*__BRING__*/', () => lies('bring.js')).replace('__HTML__', () => JSON.stringify(html)));
writeFileSync(new URL('../../docs/elderpadfamily.html', import.meta.url), html.replace('<script>', () => '<script>\n' + api + '\n' + lies('demo.js') + '\n</script>\n<script>'));
console.log('worker.js und Demo gebaut');
