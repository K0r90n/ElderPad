// Cloudflare Worker für ElderPadFamily, das Dashboard für Angehörige und Pflege. Läuft getrennt von ElderPad, dem Dashboard an der Wand.
// build.mjs baut daraus ../worker.js (Seite und api.js werden eingebettet).
//
// Einstellungen (Cloudflare › Worker › Settings):
//   DB            Bindung an die D1-Datenbank elder_pad_family (die Tabelle legt der Worker selbst an);
//                 die Bindung darf auch selbst elder_pad_family heißen
//   KALENDER_URL  derselbe iCloud-Link wie bei ElderPad; mehrere mit Leerzeichen trennen
//   ADMIN_CODE    geheimer Code für die Verwaltung, mindestens 16 Zeichen
// Freiwillig, für die Einkaufsliste aus Bring!:
//   BRING_MAIL, BRING_PASSWORT  eigenes Bring!-Konto für das Dashboard
//   BRING_LISTE   Name der Liste, nur nötig, wenn das Konto mehrere geteilte Listen hat

const HTML = __HTML__;
/*__API__*/
/*__BRING__*/

const datenbank = (env) => env.DB || env.elder_pad_family;

const COOKIE = '__Host-sitzung';
const SITZUNG_TAGE = 180, EINLADUNG_TAGE = 7, EINLADUNG_GERAETE = 3;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (req.method === 'GET' && url.pathname === '/') return seite();
      if (!url.pathname.startsWith('/api/')) return new Response('Nicht gefunden.', { status: 404 });
      if (!datenbank(env)) throw new Fehler(500, 'Die Datenbank ist noch nicht verbunden (Bindung DB fehlt).');
      return await api(req, env, url);
    } catch (e) {
      if (e instanceof Fehler) return json({ fehler: e.message }, e.status);
      console.error(e);
      return json({ fehler: 'Das hat gerade nicht geklappt. Bitte später noch einmal versuchen.' }, 500);
    }
  },
};

const KOPF = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow' };
const json = (d, status = 200, mehr = {}) => new Response(JSON.stringify(d), { status, headers: { ...KOPF, 'content-type': 'application/json; charset=utf-8', ...mehr } });

function seite() {
  const nonce = neueId();
  return new Response(HTML.replace('<script>', () => `<script nonce="${nonce}">`), {
    headers: {
      ...KOPF,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}

async function api(req, env, url) {
  const speicher = await d1Speicher(datenbank(env));
  const weg = url.pathname.slice(5);
  if (req.method === 'POST') {
    // Nur die eigene Seite darf schreiben (Schutz vor fremden Webseiten)
    if (req.headers.get('origin') !== url.origin || !/^application\/json/.test(req.headers.get('content-type') || '')) throw new Fehler(403, 'Nicht erlaubt.');
    const roh = await req.text();
    if (roh.length > 40000) throw new Fehler(413, 'Der Text ist zu lang.');
    let b;
    try { b = JSON.parse(roh); } catch (e) { b = null; }
    if (!b || typeof b !== 'object') throw new Fehler(400, 'Ungültige Anfrage.');
    if (weg === 'anmelden') return anmelden(speicher, env, b.code);
    const { p, token } = await sitzung(speicher, req);
    if (weg === 'abmelden') {
      await speicher.weg('sitzung', await hash(token));
      return json({}, 200, { 'set-cookie': keks('', 0) });
    }
    if (weg === 'einladen') return json(await einladen(speicher, p, b.id));
    const bring = bringListe(env, speicher);
    return json((bring && (await bringAktion(bring, weg, b))) || (await aktion(speicher, p, weg, b)));
  }
  if (req.method !== 'GET') throw new Fehler(405, 'Nicht erlaubt.');
  const { p } = await sitzung(speicher, req);
  if (weg === 'stand') return json({ stand: await speicher.stand() });
  const bring = bringListe(env, speicher);
  // Mit Bring! lädt die Seite die Einkaufsliste getrennt, damit ein Ausfall dort nichts anderes aufhält
  if (weg === 'daten') { const d = await daten(speicher, p); return json(bring ? { ...d, einkauf: [], bring: true } : d); }
  if (weg === 'einkauf' && bring) return json(await bring.liste());
  if (weg === 'termine') {
    const von = tagFeld(url.searchParams.get('von'), true), bis = tagFeld(url.searchParams.get('bis'), true);
    if (Date.parse(bis) - Date.parse(von) > 200 * TAG) throw new Fehler(400, 'Zeitraum zu lang.');
    return json(termineAus(await kalender(env.KALENDER_URL), von, bis));
  }
  throw new Fehler(404, 'Nicht gefunden.');
}

// ---------- Anmeldung ----------
async function hash(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((x) => zwei(x.toString(16))).join('');
}
const keks = (wert, sek) => `${COOKIE}=${wert}; Path=/; Max-Age=${sek}; HttpOnly; Secure; SameSite=Lax`;
const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codeForm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function neuerCode() {
  let c = '';
  while (c.length < 12) for (const x of crypto.getRandomValues(new Uint8Array(24))) if (x < 248 && c.length < 12) c += ZEICHEN[x % 31];
  return c;
}

async function sitzung(speicher, req) {
  const token = (new RegExp(`(?:^|;\\s*)${COOKIE}=([a-z0-9]+)`).exec(req.headers.get('cookie') || '') || [])[1];
  const s = token && (await speicher.lies('sitzung', await hash(token)));
  const p = s && s.bis > Date.now() && (await speicher.lies('person', s.person));
  if (!p || (p.runde || 1) !== s.runde) throw new Fehler(401, 'Bitte anmelden.');
  return { p, token };
}

async function anmelden(speicher, env, eingabe) {
  const roh = String(eingabe || '').trim();
  if (!roh) throw new Fehler(400, 'Bitte den Code eintragen.');
  const h = await hash(roh);
  let p = null;
  if (env.ADMIN_CODE && String(env.ADMIN_CODE).trim().length >= 16 && h === (await hash(String(env.ADMIN_CODE).trim()))) {
    p = (await speicher.lies('person', 'admin')) || { id: 'admin', name: 'Verwaltung', runde: Date.now(), geraete: 0 };
    p.rolle = 'verwaltung';
  } else {
    const c = await hash(codeForm(roh));
    p = (await speicher.liste('person')).find((x) => x.code === c && x.codeBis > Date.now() && x.codeFrei > 0);
    if (!p) throw new Fehler(401, 'Dieser Code gilt nicht oder nicht mehr. Bitte eine neue Einladung geben lassen.');
    p.codeFrei--;
  }
  p.geraete = (p.geraete || 0) + 1;
  await speicher.schreib('person', p);
  const token = neueId() + neueId();
  const bis = Date.now() + SITZUNG_TAGE * TAG;
  await speicher.schreib('sitzung', { id: await hash(token), person: p.id, runde: p.runde || 1, bis }, alsTag(bis));
  await speicher.aufraeumen('sitzung', alsTag(Date.now()));
  return json({ ok: true }, 200, { 'set-cookie': keks(token, SITZUNG_TAGE * 86400) });
}

async function einladen(speicher, p, id) {
  nurVerwaltung(p);
  const x = await speicher.lies('person', String(id || ''));
  if (!x) throw new Fehler(404, 'Diese Person gibt es nicht mehr.');
  const code = neuerCode(), bis = Date.now() + EINLADUNG_TAGE * TAG;
  await speicher.schreib('person', { ...x, code: await hash(code), codeBis: bis, codeFrei: EINLADUNG_GERAETE });
  return { code: code.match(/.{4}/g).join('-'), bis, geraete: EINLADUNG_GERAETE };
}

// ---------- Kalender aus iCloud, eine Minute zwischengespeichert ----------
let kalenderSpeicher = null;
async function kalender(urls) {
  const liste = String(urls || '').split(/\s+/).filter(Boolean);
  if (!liste.length) throw new Fehler(500, 'KALENDER_URL ist noch nicht eingetragen.');
  if (kalenderSpeicher && kalenderSpeicher.urls === urls && Date.now() - kalenderSpeicher.am < 6e4) return kalenderSpeicher.text;
  try {
    const teile = await Promise.all(liste.map(async (u) => {
      const r = await fetch(u.replace(/^webcals?:\/\//i, 'https://'), { headers: { 'user-agent': 'Mozilla/5.0 Kalender-Dashboard' } });
      if (!r.ok) throw new Error('Status ' + r.status);
      return r.text();
    }));
    kalenderSpeicher = { urls, am: Date.now(), text: teile.join('\n') };
    return kalenderSpeicher.text;
  } catch (e) {
    throw new Fehler(502, 'Der Kalender ist gerade nicht erreichbar.');
  }
}

// ---------- Speicher in D1: eine Tabelle, ein Eintrag je Zeile ----------
let tabelleDa = false;
async function d1Speicher(db) {
  if (!tabelleDa) {
    await db.prepare('CREATE TABLE IF NOT EXISTS eintraege (art TEXT NOT NULL, id TEXT NOT NULL, tag TEXT, daten TEXT NOT NULL, PRIMARY KEY (art, id)) WITHOUT ROWID').run();
    tabelleDa = true;
  }
  const hoch = () => db.prepare("INSERT INTO eintraege (art, id, daten) VALUES ('stand', 'stand', '1') ON CONFLICT (art, id) DO UPDATE SET daten = CAST(CAST(daten AS INTEGER) + 1 AS TEXT)");
  return {
    async liste(art) { return (await db.prepare('SELECT daten FROM eintraege WHERE art = ?').bind(art).all()).results.map((r) => JSON.parse(r.daten)); },
    async lies(art, id) { const r = await db.prepare('SELECT daten FROM eintraege WHERE art = ? AND id = ?').bind(art, id).first(); return r ? JSON.parse(r.daten) : null; },
    async schreib(art, x, tag = null) {
      await db.batch([db.prepare('INSERT INTO eintraege (art, id, tag, daten) VALUES (?, ?, ?, ?) ON CONFLICT (art, id) DO UPDATE SET tag = excluded.tag, daten = excluded.daten').bind(art, x.id, tag, JSON.stringify(x)), hoch()]);
    },
    async weg(art, id) { await db.batch([db.prepare('DELETE FROM eintraege WHERE art = ? AND id = ?').bind(art, id), hoch()]); },
    async aufraeumen(art, vor) { await db.prepare('DELETE FROM eintraege WHERE art = ? AND tag < ?').bind(art, vor).run(); },
    async stand() { const r = await db.prepare("SELECT daten FROM eintraege WHERE art = 'stand' AND id = 'stand'").first(); return r ? +r.daten : 0; },
  };
}
