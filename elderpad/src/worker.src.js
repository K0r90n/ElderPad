// Cloudflare Worker für ElderPad, das Dashboard an der Wand.
// Diese Datei wird von build.mjs zu ../worker.js zusammengebaut (die Seite wird dabei eingebettet).
//
// Einstellungen (Cloudflare › Worker › Settings › Variables and Secrets):
//   SCHLUESSEL    Geheimes Wort; die Seite wird mit ?k=<SCHLUESSEL> aufgerufen
//   KALENDER_URL  Link des öffentlichen iCloud-Kalenders (webcal://…); mehrere mit Leerzeichen trennen
//   FOTOALBUM_URL Link der öffentlichen Website des geteilten Albums (https://www.icloud.com/sharedalbum/#…)
//   WETTER_ORT    Ort für das Wetter: Ortsname oder Postleitzahl (z. B. „Bonn“ oder „53113“) oder „50.73,7.10“

const HTML = __HTML__;
const VERSION = __VERSION__;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!env.SCHLUESSEL || url.searchParams.get('k') !== env.SCHLUESSEL) {
      return new Response('Kein Zugang.', { status: 403 });
    }
    try {
      switch (url.pathname) {
        case '/':
          return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
        case '/api/config':
          return json({ version: VERSION });
        case '/api/kalender':
          return new Response(await kalender(env.KALENDER_URL), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' } });
        case '/test':
          return new Response(await selbsttest(env), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
        case '/api/wetter':
          return json(await wetter(env.WETTER_ORT));
        case '/api/fotos':
          return json(await fotos(env.FOTOALBUM_URL));
      }
    } catch (e) {
      return json({ fehler: String((e && e.message) || e) }, 502);
    }
    return new Response('Nicht gefunden.', { status: 404 });
  },
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

// ---------- Kalender: öffentliche iCloud-Kalender abholen ----------
async function kalender(urls) {
  const liste = String(urls || '').split(/\s+/).filter(Boolean);
  if (!liste.length) return 'BEGIN:VCALENDAR\nEND:VCALENDAR\n';
  const texte = await Promise.all(
    liste.map(async (u) => {
      const r = await fetch(u.replace(/^webcals?:\/\//i, 'https://'), { headers: { 'user-agent': 'Mozilla/5.0 Kalender-Dashboard' } });
      if (!r.ok) throw new Error('Kalender ' + r.status);
      return r.text();
    })
  );
  return texte.join('\n');
}

// ---------- Fotos: geteiltes iCloud-Album (Fotos-App, „Öffentliche Website“) ----------
// Zwei Link-Arten:
//   alt (bis iOS 18):  https://www.icloud.com/sharedalbum/#B0aB…   oder https://share.icloud.com/photos/B0aB…
//   neu (ab iOS 26):   https://www.icloud.com/photos/shared/album/<token> bzw. photos.icloud.com/shared/album/<token>
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function albumLink(link) {
  const s = String(link || '').trim();
  if (!s) throw new Error('FOTOALBUM_URL ist leer');
  let url = null;
  try { url = new URL(s); } catch (e) { /* vielleicht nur der Token */ }
  if (url) {
    const seg = url.pathname.split('/').filter(Boolean);
    const i = seg.indexOf('album');
    if (i > 0 && seg[i - 1] === 'shared' && /^[0-9A-Za-z_-]{10,}$/.test(seg[i + 1] || '')) return { token: seg[i + 1], art: 'neu' };
    const h = url.hash.replace(/^#/, '').split(';')[0];
    if (/^[0-9A-Za-z]{10,}$/.test(h)) return { token: h, art: 'alt' };
    const last = seg[seg.length - 1] || '';
    if (/^[0-9A-Za-z]{10,}$/.test(last)) return { token: last, art: 'alt' };
    throw new Error('FOTOALBUM_URL: in diesem Link steckt kein Album (' + url.hostname + url.pathname + ')');
  }
  if (/^[0-9A-Za-z]{10,}$/.test(s)) return { token: s, art: 'alt' };
  if (/^[0-9A-Za-z_-]{10,}$/.test(s)) return { token: s, art: 'neu' };
  throw new Error('FOTOALBUM_URL ist kein Album-Link');
}

async function fotos(link) {
  if (!link) return [];
  const { token, art } = albumLink(link);
  if (art === 'neu') return fotosNeu(token);
  try {
    return await fotosAlt(token);
  } catch (e) {
    // Manche Alben liegen schon im neuen System, obwohl der Link alt aussieht
    try { return await fotosNeu(token); } catch (e2) { throw e; }
  }
}

// ---- altes System (sharedstreams) ----
function albumHost(token) {
  const c = (x) => B62.indexOf(x);
  const p = token[0] === 'A' ? c(token[1]) : c(token[1]) * 62 + c(token[2]);
  return `p${String(p).padStart(2, '0')}-sharedstreams.icloud.com`;
}

async function icloudPost(host, token, pfad, body) {
  return fetch(`https://${host}/${token}/sharedstreams/${pfad}`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain', origin: 'https://www.icloud.com' },
    body: JSON.stringify(body),
  });
}

async function fotosAlt(token) {
  let host = albumHost(token);
  let r = await icloudPost(host, token, 'webstream', { streamCtag: null });
  if (r.status === 330) {
    host = (await r.json())['X-Apple-MMe-Host'];
    if (!/^[a-z0-9-]+\.icloud\.com$/i.test(host || '')) throw new Error('Album: unerwartete Antwort von iCloud');
    r = await icloudPost(host, token, 'webstream', { streamCtag: null });
  }
  if (!r.ok) throw new Error(`Album (altes System): iCloud antwortet ${r.status}. Ist „Öffentliche Website“ beim Album an?`);
  const stream = await r.json();
  const bilder = (stream.photos || [])
    .filter((p) => p.mediaAssetType !== 'video')
    .map((p) => {
      const ds = Object.values(p.derivatives || {})
        .filter((d) => d && d.checksum && +d.width > 0)
        .sort((a, b) => +a.width - +b.width);
      const d = ds.find((x) => Math.max(+x.width, +x.height) >= 1600) || ds[ds.length - 1];
      return d && { guid: p.photoGuid, checksum: d.checksum };
    })
    .filter(Boolean);
  const orte = {};
  for (let i = 0; i < bilder.length; i += 25) {
    const teil = bilder.slice(i, i + 25);
    const a = await icloudPost(host, token, 'webasseturls', { photoGuids: teil.map((b) => b.guid) });
    if (!a.ok) throw new Error('Album-Bilder ' + a.status);
    Object.assign(orte, (await a.json()).items || {});
  }
  return bilder
    .map((b) => orte[b.checksum])
    .filter(Boolean)
    .map((o) => ({ url: `https://${o.url_location}${o.url_path}` }));
}

// ---- neues System (CloudKit, iOS 26 und neuer) ----
const CK = 'https://ckdatabasews.icloud.com';
const CK_DB = '/database/1/com.apple.photos.cloud/production';
const CK_Q = 'clientBuildNumber=2620Build&clientMasteringNumber=2620Build';

async function ckPost(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Album (neues System): iCloud antwortet ${r.status}`);
  return r.json();
}

async function fotosNeu(token) {
  const res = await ckPost(`${CK}${CK_DB}/public/records/resolve?${CK_Q}`, { shortGUIDs: [{ value: token }] });
  const first = (res.results || [])[0] || {};
  const zone = first.zoneID, zugang = first.anonymousPublicAccess;
  if (!zone || !zone.zoneName || !zugang || !zugang.token) {
    throw new Error('Album nicht gefunden. Ist „Öffentliche Website“ beim Album an?');
  }
  let basis = CK;
  try {
    const u = new URL(zugang.databasePartition || '');
    if (u.protocol === 'https:' && /(^|\.)icloud\.com$/i.test(u.hostname)) basis = 'https://' + u.hostname;
  } catch (e) { /* Standard-Server */ }
  const url = `${basis}${CK_DB}/shared/records/query?${CK_Q}&publicAccessAuthToken=${encodeURIComponent(zugang.token)}`;
  const zoneID = { zoneName: zone.zoneName, ownerRecordName: zone.ownerRecordName || '', zoneType: zone.zoneType || 'REGULAR_CUSTOM_ZONE' };

  const masters = [];
  let marker;
  for (let seite = 0; seite < 10 && masters.length < 300; seite++) {
    const d = await ckPost(url, {
      query: {
        recordType: 'CPLAssetAndMasterByAssetDateWithoutHiddenOrDeleted',
        filterBy: [{ fieldName: 'direction', comparator: 'EQUALS', fieldValue: { value: 'DESCENDING', type: 'STRING' } }],
      },
      zoneID,
      resultsLimit: 200,
      ...(marker ? { continuationMarker: marker } : {}),
    });
    for (const rec of d.records || []) if (rec.recordType === 'CPLMaster') masters.push(rec);
    marker = typeof d.continuationMarker === 'string' ? d.continuationMarker : undefined;
    if (!marker) break;
  }

  const out = [];
  for (const rec of masters) {
    const f = rec.fields || {};
    const typ = String((f.itemType && f.itemType.value) || '').toLowerCase();
    if (/movie|video|quicktime|mpeg-?4|m4v|avi/.test(typ)) continue;
    const kand = [];
    for (const [k, v] of Object.entries(f)) {
      if (!k.startsWith('res') || !k.endsWith('Res') || k.includes('Vid')) continue;
      const dl = v && v.value && v.value.downloadURL;
      if (!dl) continue;
      const b = k.slice(0, -3);
      kand.push({
        url: dl.replace('${f}', 'foto.jpg'),
        w: +((f[b + 'Width'] || {}).value) || 0,
        jpeg: k.includes('JPEG'),
      });
    }
    // JPEG bevorzugen, kleinste Fassung, die das iPad scharf füllt
    const pool = kand.some((c) => c.jpeg) ? kand.filter((c) => c.jpeg) : kand;
    const best = pool.filter((c) => c.w >= 1600).sort((a, b) => a.w - b.w)[0] || pool.sort((a, b) => b.w - a.w)[0];
    if (best) out.push({ url: best.url });
  }
  return out;
}

// ---------- Wetter: Open-Meteo (kostenlos, ohne Anmeldung) ----------
let ortCache = null;
async function ort(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const m = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(t);
  if (m) return { lat: +m[1], lon: +m[2], name: '' };
  if (ortCache && ortCache.text === t) return ortCache.ort;
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(t)}&count=1&language=de&countryCode=DE`);
  if (!r.ok) throw new Error('Ortssuche ' + r.status);
  const x = ((await r.json()).results || [])[0];
  if (!x) throw new Error(`WETTER_ORT „${t}“ wurde nicht gefunden`);
  const o = { lat: x.latitude, lon: x.longitude, name: x.name };
  ortCache = { text: t, ort: o };
  return o;
}

async function wetter(text) {
  const o = await ort(text);
  if (!o) return null;
  const r = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${o.lat}&longitude=${o.lon}` +
      '&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FBerlin&forecast_days=1'
  );
  if (!r.ok) throw new Error('Wetter ' + r.status);
  const w = await r.json();
  const c = w.current || {}, d = w.daily || {};
  return {
    ort: o.name,
    temp: Math.round(c.temperature_2m),
    code: c.weather_code,
    tag: c.is_day === 1,
    max: d.temperature_2m_max ? Math.round(d.temperature_2m_max[0]) : null,
    min: d.temperature_2m_min ? Math.round(d.temperature_2m_min[0]) : null,
  };
}

// ---------- Selbsttest: /test?k=<SCHLUESSEL> im Browser öffnen ----------
async function selbsttest(env) {
  const z = [`ElderPad, Version ${VERSION}`, ''];
  try {
    const t = await kalender(env.KALENDER_URL);
    const n = (t.match(/BEGIN:VEVENT/g) || []).length;
    z.push(env.KALENDER_URL ? `Kalender: OK, ${n} Termine im Kalender gefunden.` : 'Kalender: KALENDER_URL ist nicht eingetragen.');
  } catch (e) {
    z.push('Kalender: FEHLER – ' + e.message);
  }
  try {
    if (!env.FOTOALBUM_URL) z.push('Fotos: FOTOALBUM_URL ist nicht eingetragen.');
    else {
      const { art } = albumLink(env.FOTOALBUM_URL);
      const f = await fotos(env.FOTOALBUM_URL);
      z.push(`Fotos: ${f.length ? 'OK' : 'KEINE FOTOS'}, ${f.length} Fotos gefunden (Link-Art: ${art}).`);
      if (f.length) z.push('Erstes Foto zum Ausprobieren: ' + f[0].url);
    }
  } catch (e) {
    z.push('Fotos: FEHLER – ' + e.message);
  }
  try {
    if (!env.WETTER_ORT) z.push('Wetter: WETTER_ORT ist nicht eingetragen.');
    else {
      const w = await wetter(env.WETTER_ORT);
      z.push(`Wetter: OK, ${w.ort || env.WETTER_ORT}: ${w.temp} °C (heute ${w.min} bis ${w.max} °C).`);
    }
  } catch (e) {
    z.push('Wetter: FEHLER – ' + e.message);
  }
  return z.join('\n') + '\n';
}
