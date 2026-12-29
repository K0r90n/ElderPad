import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../worker.js', import.meta.url), 'utf8');
const worker = (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).default;
const env = { SCHLUESSEL: 'geheim', KALENDER_URL: 'webcal://kalender.example/a' };
const ruf = (weg, e = env) => worker.fetch(new Request('https://pad.example' + weg), e);

test('Ohne passenden Schlüssel kein Zugang', async () => {
  assert.equal((await ruf('/')).status, 403);
  assert.equal((await ruf('/api/kalender?k=falsch')).status, 403);
  assert.equal((await ruf('/?k=undefined', {})).status, 403);
});

test('Mit Schlüssel kommt die Seite', async () => {
  const r = await ruf('/?k=geheim');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<title>ElderPad<\/title>/);
});

test('Kalender wird über https abgeholt, Fehler werden gemeldet', async () => {
  let adresse;
  globalThis.fetch = async (u) => { adresse = u; return new Response('BEGIN:VCALENDAR'); };
  assert.equal(await (await ruf('/api/kalender?k=geheim')).text(), 'BEGIN:VCALENDAR');
  assert.equal(adresse, 'https://kalender.example/a');
  globalThis.fetch = async () => new Response('', { status: 500 });
  assert.equal((await ruf('/api/kalender?k=geheim')).status, 502);
});

test('Ohne WETTER_ORT gibt es kein Wetter', async () => {
  assert.equal(await (await ruf('/api/wetter?k=geheim')).json(), null);
});
