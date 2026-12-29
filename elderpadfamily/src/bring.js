// ---------- Einkaufsliste aus Bring! (freiwillig) ----------
// Bring! hat keine offizielle Schnittstelle. Adressen und Felder folgen dem offenen Paket bring-api
// (https://github.com/miaucl/bring-api). Ändert Bring! etwas, fällt nur die Einkaufsliste aus.
const BRING = 'https://api.getbring.com/rest/';
const BRING_KOPF = { 'X-BRING-API-KEY': 'cof4Nc6D8saplXjE3h3HXqHH8m7VU2i1Gs0g85Sp', 'X-BRING-CLIENT': 'android', 'X-BRING-APPLICATION': 'bring', 'X-BRING-COUNTRY': 'DE' };
const BRING_AUS = 'Bring! ist gerade nicht erreichbar.';
const klein = (s) => s.toLocaleLowerCase('de');

// "2 Liter Milch" wird zu Artikel "Milch" mit Angabe "2 Liter", damit Bring! den Artikel erkennt
function mengeTrennen(text) {
  const m = /^(\d+(?:[.,]\d+)?\s*(?:x|kg|g|ml|cl|l|liter|gramm|kilo|stück|stk\.?|packung(?:en)?|pck\.?|pkg\.?|flaschen?|dosen?|gläser|glas|becher|beutel|tüten?|kisten?|kasten|kästen|bund|rollen?|tafeln?)?)\s+(\S.*)$/i.exec(text);
  return m ? { name: m[2], detail: m[1] } : { name: text, detail: '' };
}

function bringListe(env, speicher) {
  if (!env.BRING_MAIL || !env.BRING_PASSWORT) return null;
  let z = null; // Zugang: {token, erneuern, bis, nutzer, liste, sprache, fuer}

  const hole = async (weg, opt = {}) => {
    try {
      return await fetch(weg.startsWith('https:') ? weg : BRING + weg, { ...opt, signal: AbortSignal.timeout(8000) });
    } catch (e) {
      throw new Fehler(502, BRING_AUS);
    }
  };
  const formular = (weg, felder, headers) => hole(weg, { method: 'POST', headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(felder).toString() });
  const kopf = () => ({ ...BRING_KOPF, Authorization: 'Bearer ' + z.token, 'X-BRING-USER-UUID': z.nutzer });
  const alsJson = async (r) => {
    if (!r.ok) throw new Fehler(502, BRING_AUS);
    try { return await r.json(); } catch (e) { throw new Fehler(502, BRING_AUS); }
  };

  async function anmeldenBring(fuer) {
    const r = await formular('v2/bringauth', { email: env.BRING_MAIL, password: env.BRING_PASSWORT }, {});
    if (r.status === 400 || r.status === 401) {
      // Nicht bei jedem Abgleich erneut mit falschem Passwort anklopfen
      await speicher.schreib('bring', { id: 'zugang', fuer, pauseBis: Date.now() + 15 * 6e4 });
      throw new Fehler(502, 'Bring! lehnt die Anmeldung ab. Bitte BRING_MAIL und BRING_PASSWORT prüfen.');
    }
    const a = await alsJson(r);
    z = { id: 'zugang', fuer, token: a.access_token, erneuern: a.refresh_token, bis: Date.now() + a.expires_in * 1000, nutzer: a.uuid };
    const listen = (await alsJson(await hole(`bringusers/${z.nutzer}/lists`, { headers: kopf() }))).lists || [];
    // Das eigene Konto des Dashboards hat immer eine Startliste; gemeint ist die geteilte
    const geteilt = listen.filter((l) => l.listUuid !== a.bringListUUID);
    const name = klein(String(env.BRING_LISTE || '').trim());
    const wahl = name ? [...geteilt, ...listen].find((l) => klein(l.name.trim()) === name) : geteilt.length === 1 ? geteilt[0] : listen.length === 1 ? listen[0] : null;
    if (!wahl) throw new Fehler(502, `Bitte in BRING_LISTE den Namen der Bring!-Liste eintragen. Gefunden: ${listen.map((l) => l.name).join(', ') || 'keine Liste'}.`);
    z.liste = wahl.listUuid;
    const e = await alsJson(await hole('bringusersettings/' + z.nutzer, { headers: kopf() }));
    const s = ((e.userlistsettings || []).find((x) => x.listUuid === z.liste) || {}).usersettings || [];
    z.sprache = (s.find((x) => x.key === 'listArticleLanguage') || {}).value || 'de-DE';
    await speicher.schreib('bring', z);
  }

  async function zugang(neu) {
    const fuer = await hash([env.BRING_MAIL, env.BRING_PASSWORT, env.BRING_LISTE || ''].join('\n'));
    if (!neu) {
      z = z || (await speicher.lies('bring', 'zugang'));
      if (z && z.fuer !== fuer) z = null;
      if (z && z.pauseBis > Date.now()) throw new Fehler(502, 'Bring! lehnt die Anmeldung ab. Bitte BRING_MAIL und BRING_PASSWORT prüfen.');
      if (z && z.token && z.bis > Date.now() + 6e4) return;
      if (z && z.erneuern) {
        const r = await formular('v2/bringauth/token', { grant_type: 'refresh_token', refresh_token: z.erneuern }, kopf());
        if (r.ok) {
          const a = await alsJson(r);
          z = { ...z, token: a.access_token, erneuern: a.refresh_token || z.erneuern, bis: Date.now() + a.expires_in * 1000 };
          await speicher.schreib('bring', z);
          return;
        }
      }
    }
    await anmeldenBring(fuer);
  }

  async function ruf(weg, opt = {}) {
    await zugang();
    const los = () => hole(weg(), { ...opt, headers: { ...kopf(), ...opt.headers } });
    let r = await los();
    if (r.status === 401) { await zugang(true); r = await los(); }
    if (!r.ok) throw new Fehler(502, BRING_AUS);
    return r;
  }

  const roh = async () => {
    const d = await alsJson(await ruf(() => 'v2/bringlists/' + z.liste));
    if (!d.items || !Array.isArray(d.items.purchase)) throw new Fehler(502, BRING_AUS);
    const zeile = (fertig) => (x) => ({ id: x.uuid || x.itemId, uuid: x.uuid || null, itemId: x.itemId, detail: x.specification || '', fertig });
    return [...d.items.purchase.map(zeile(false)), ...(d.items.recently || []).slice(0, 12).map(zeile(true))];
  };
  const sende = (...aenderungen) => ruf(() => `v2/bringlists/${z.liste}/items`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sender: '', changes: aenderungen.map((a) => ({ accuracy: '0.0', altitude: '0.0', latitude: '0.0', longitude: '0.0', ...a })) }),
  });
  const finde = async (id) => {
    const x = (await roh()).find((y) => y.id === id);
    if (!x) throw new Fehler(404, 'Der Artikel ist nicht mehr auf der Liste.');
    return x;
  };
  // Bring! speichert Katalog-Artikel unter Schweizer Namen; hier der Weg vom eingegebenen Namen dorthin
  const katalog = async (name) => {
    const [ersatz] = Object.entries(await woerter(z.sprache, hole)).find(([, wort]) => klein(String(wort)) === klein(name)) || [name];
    return ersatz;
  };

  return {
    async liste() {
      const l = await roh(), w = await woerter(z.sprache, hole);
      return l.map((x) => ({ id: x.id, text: Object.hasOwn(w, x.itemId) ? w[x.itemId] : x.itemId, detail: x.detail, fertig: x.fertig }));
    },
    async neu(text) {
      const t = mengeTrennen(text), da = (await roh()).filter((x) => !x.fertig), itemId = await katalog(t.name);
      // Schon auf der Liste und keine neue Menge genannt: vorhandene Menge nicht überschreiben
      if (!t.detail && da.some((x) => klein(x.itemId) === klein(itemId))) return;
      await sende({ itemId, spec: t.detail, uuid: null, operation: 'TO_PURCHASE' });
    },
    async aendern(id, text, detail) {
      const x = await finde(id), itemId = await katalog(text);
      const w = await woerter(z.sprache, hole), bisher = Object.hasOwn(w, x.itemId) ? w[x.itemId] : x.itemId;
      const operation = x.fertig ? 'TO_RECENTLY' : 'TO_PURCHASE';
      if (text === bisher) return sende({ itemId: x.itemId, spec: detail, uuid: x.uuid, operation });
      // Umbenennen kennt Bring! nicht: neuen Artikel anlegen, dann den alten entfernen
      await sende({ itemId, spec: detail, uuid: null, operation });
      if (klein(itemId) !== klein(x.itemId)) await sende({ itemId: x.itemId, spec: '', uuid: x.uuid, operation: 'REMOVE' });
    },
    async haken(id, an) { const x = await finde(id); await sende({ itemId: x.itemId, spec: x.detail, uuid: x.uuid, operation: an ? 'TO_RECENTLY' : 'TO_PURCHASE' }); },
    async weg(id) { const x = await finde(id); await sende({ itemId: x.itemId, spec: '', uuid: x.uuid, operation: 'REMOVE' }); },
  };
}

const woerterbuch = {};
async function woerter(sprache, hole) {
  if (sprache === 'de-CH' || !/^[a-z]{2}-[A-Z]{2}$/.test(sprache)) return {};
  if (!woerterbuch[sprache]) {
    try {
      const r = await hole(`https://web.getbring.com/locale/articles.${sprache}.json`);
      if (r.ok) woerterbuch[sprache] = await r.json();
    } catch (e) { /* ohne Wörterbuch bleiben die Namen, wie Bring! sie speichert */ }
  }
  return woerterbuch[sprache] || {};
}

// Vorgänge der Einkaufsliste an Bring! weiterreichen; null = gehört nicht zur Einkaufsliste
async function bringAktion(bring, name, b) {
  const einkauf = b.art === 'einkauf', d = b.daten || {};
  if (name === 'speichern' && einkauf) {
    const text = txt(d.text, 120, 'einen Artikel');
    if (b.id) await bring.aendern(String(b.id), text, txt(d.detail, 120));
    else await bring.neu(text);
    return {};
  }
  if (name === 'loeschen' && einkauf) { await bring.weg(String(b.id)); return {}; }
  if (name === 'einkauf-haken') { await bring.haken(String(b.id), !!b.an); return {}; }
  if (name === 'einkauf-leeren') throw new Fehler(400, 'Bei Bring! bleiben zuletzt gekaufte Artikel als Vorschläge stehen.');
  return null;
}
