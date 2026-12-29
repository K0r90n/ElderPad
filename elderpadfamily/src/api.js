// Gemeinsame Logik: Kalender lesen, Rechte, Speichern. Läuft im Worker und in der Demo im Browser.
// Uhrzeiten werden als "Wanduhr" in Deutschland gerechnet und in UTC-Feldern von Date abgelegt.
const ZONE = 'Europe/Berlin';
const TAG = 864e5;
const zwei = (n) => String(n).padStart(2, '0');
const alsTag = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`; };
const alsZeit = (ms) => { const d = new Date(ms); return `${alsTag(ms)}T${zwei(d.getUTCHours())}:${zwei(d.getUTCMinutes())}`; };

const zonenFormat = {};
function wanduhr(ms, zone = ZONE) {
  const f = zonenFormat[zone] || (zonenFormat[zone] = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }));
  const p = {};
  for (const x of f.formatToParts(new Date(ms))) p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
const heuteTag = () => alsTag(wanduhr(Date.now()));

// ---------- iCalendar (ICS) ----------
function icsDatum(wert, zone) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(wert || '');
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  if (!m[4]) return { t, ganztags: true };
  if (m[7]) return { t: wanduhr(t), ganztags: false };
  if (zone && zone !== ZONE) {
    try {
      let utc = t;
      for (let i = 0; i < 2; i++) utc = t - (wanduhr(utc, zone) - utc);
      return { t: wanduhr(utc), ganztags: false };
    } catch (e) { /* unbekannte Zone: als deutsche Zeit lesen */ }
  }
  return { t, ganztags: false };
}

function dauerMs(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/.exec(v || '');
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * ((+m[2] || 0) * 7 * TAG + (+m[3] || 0) * TAG + (+m[4] || 0) * 36e5 + (+m[5] || 0) * 6e4 + (+m[6] || 0) * 1e3);
}

const icsText = (s) => s.replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c)).trim();

function icsLesen(text) {
  const zeilen = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const alle = [];
  let e = null, tiefe = 0;
  for (const z of zeilen) {
    if (z === 'BEGIN:VEVENT') { e = { ausnahmen: [] }; tiefe = 0; continue; }
    if (z === 'END:VEVENT') { if (e) alle.push(e); e = null; continue; }
    if (!e) continue;
    if (z.startsWith('BEGIN:')) { tiefe++; continue; }
    if (z.startsWith('END:')) { tiefe--; continue; }
    if (tiefe > 0) continue;
    // Name;PARAM="a:b":Wert – Doppelpunkte in Anführungszeichen gehören zum Parameter
    const m = /^([^:;]+)((?:;[^=:;]+=(?:"[^"]*"|[^:;"]*))*):(.*)$/.exec(z);
    if (!m) continue;
    const name = m[1].toUpperCase(), wert = m[3];
    const zone = (/;TZID="?([^";:]+)"?/i.exec(m[2]) || [])[1];
    if (name === 'SUMMARY') e.titel = icsText(wert);
    else if (name === 'LOCATION') e.ort = icsText(wert);
    else if (name === 'DESCRIPTION') e.notiz = icsText(wert);
    else if (name === 'UID') e.uid = wert;
    else if (name === 'DTSTART') e.start = icsDatum(wert, zone);
    else if (name === 'DTEND') e.ende = icsDatum(wert, zone);
    else if (name === 'DURATION') e.dauer = wert;
    else if (name === 'RRULE') e.regel = wert;
    else if (name === 'EXDATE') wert.split(',').forEach((v) => { const d = icsDatum(v, zone); if (d) e.ausnahmen.push(d.t); });
    else if (name === 'RECURRENCE-ID') { const d = icsDatum(wert, zone); if (d) e.original = d.t; }
    else if (name === 'STATUS') e.status = wert.trim().toUpperCase();
  }
  return alle;
}

function wiederholungen(start, regel, bis) {
  const r = {};
  regel.split(';').forEach((p) => { const k = p.split('='); r[k[0].toUpperCase()] = k[1]; });
  const schritt = Math.max(1, +(r.INTERVAL || 1)), max = r.COUNT ? +r.COUNT : Infinity;
  let ende = Infinity;
  if (r.UNTIL) { const u = icsDatum(r.UNTIL); if (u) ende = u.ganztags ? u.t + TAG - 1 : u.t; }
  const WT = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const tage = (r.BYDAY ? r.BYDAY.split(',') : []).map((x) => { const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(x.trim()); return m ? { n: +(m[1] || 0), wt: WT.indexOf(m[2]) } : null; }).filter(Boolean);
  const mtage = (r.BYMONTHDAY ? r.BYMONTHDAY.split(',') : []).map(Number);
  const pos = r.BYSETPOS ? r.BYSETPOS.split(',').map(Number) : null;
  const s = new Date(start), zeit = start % TAG;
  const j = s.getUTCFullYear(), mo = s.getUTCMonth(), t = s.getUTCDate();
  const am = (y, m, d) => Date.UTC(y, m, d) + zeit;
  const out = [];
  let n = 0;
  for (let i = 0; i < 40000; i++) {
    let liste = [];
    if (r.FREQ === 'DAILY') {
      const c = am(j, mo, t + i * schritt);
      if (!tage.length || tage.some((b) => b.wt === new Date(c).getUTCDay())) liste = [c];
    } else if (r.FREQ === 'WEEKLY') {
      const montag = t - ((s.getUTCDay() + 6) % 7) + i * 7 * schritt;
      liste = (tage.length ? tage.map((b) => b.wt) : [s.getUTCDay()]).map((wt) => am(j, mo, montag + ((wt + 6) % 7)));
    } else if (r.FREQ === 'MONTHLY') {
      const e = new Date(Date.UTC(j, mo + i * schritt, 1)), y = e.getUTCFullYear(), m = e.getUTCMonth();
      const letzter = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      if (tage.length) {
        for (const b of tage) {
          const treffer = [];
          for (let d = 1; d <= letzter; d++) if (new Date(Date.UTC(y, m, d)).getUTCDay() === b.wt) treffer.push(am(y, m, d));
          liste.push(...(b.n ? [b.n > 0 ? treffer[b.n - 1] : treffer[treffer.length + b.n]] : treffer).filter((x) => x !== undefined));
        }
      } else {
        liste = (mtage.length ? mtage : [t]).map((d) => (d < 0 ? letzter + d + 1 : d)).filter((d) => d >= 1 && d <= letzter).map((d) => am(y, m, d));
      }
      if (pos) { liste.sort((a, b) => a - b); liste = pos.map((p) => liste[p > 0 ? p - 1 : liste.length + p]).filter((x) => x !== undefined); }
    } else if (r.FREQ === 'YEARLY') {
      const c = am(j + i * schritt, mo, t);
      if (new Date(c).getUTCMonth() === mo) liste = [c];
    } else break;
    for (const c of liste.sort((a, b) => a - b)) {
      if (c < start) continue;
      if (c > ende || n >= max || c >= bis) return out;
      n++;
      out.push(c);
    }
  }
  return out;
}

function termineAus(ics, vonTag, bisTag) {
  const von = Date.parse(vonTag + 'T00:00Z'), bis = Date.parse(bisTag + 'T00:00Z');
  const alle = icsLesen(ics), out = [];
  const verschoben = new Set(alle.filter((e) => e.original != null).map((e) => e.uid + '|' + e.original));
  for (const e of alle) {
    if (!e.start || e.status === 'CANCELLED') continue;
    const ganz = e.start.ganztags, einzeln = e.original != null;
    const lang = e.ende ? e.ende.t - e.start.t : e.dauer ? dauerMs(e.dauer) : 0;
    const dauer = ganz ? Math.max(1, Math.round(lang / TAG)) * TAG : Math.max(0, lang);
    const dazu = (t, original) => {
      const en = t + dauer;
      if (!(t < bis && (en > von || (en === t && t >= von)))) return;
      const serie = !!e.regel || einzeln;
      out.push({ uid: e.uid || e.titel || '', k: serie ? alsZeit(original) : '', serie, titel: e.titel || 'Termin', ort: e.ort || '', notiz: e.notiz || '', ganztags: ganz, start: alsZeit(t), ende: alsZeit(en) });
    };
    if (!e.regel || einzeln) { dazu(e.start.t, einzeln ? e.original : e.start.t); continue; }
    for (const t of wiederholungen(e.start.t, e.regel, bis)) {
      if (e.ausnahmen.includes(t) || verschoben.has(e.uid + '|' + t)) continue;
      dazu(t, t);
    }
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : b.ganztags - a.ganztags || a.titel.localeCompare(b.titel)));
}

// ---------- Rollen und Rechte ----------
// verwaltung:  alles, dazu Personen einladen/sperren und Änderungswünsche beantworten
// angehoerige: alles sehen und pflegen, außer Personen und Antworten
// pflege:      sieht nichts mit „nur Familie“, hakt Aufgaben ab, nutzt die Einkaufsliste, stellt Änderungswünsche
const ROLLEN = ['verwaltung', 'angehoerige', 'pflege'];
const FAMILIE = ['verwaltung', 'angehoerige'];

class Fehler extends Error { constructor(status, text) { super(text); this.status = status; } }
const txt = (v, max, pflicht) => {
  const s = String(v == null ? '' : v).trim().slice(0, max);
  if (pflicht && !s) throw new Fehler(400, `Bitte ${pflicht} eintragen.`);
  return s;
};
const tagFeld = (v, pflicht) => {
  if (!v && !pflicht) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '') || isNaN(Date.parse(v)) || alsTag(Date.parse(v)) !== v) throw new Fehler(400, 'Bitte ein gültiges Datum eintragen.');
  return v;
};
const zeitFeld = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
const eins = (v, liste) => { if (!liste.includes(v)) throw new Fehler(400, 'Ungültige Auswahl.'); return v; };

const ARTEN = {
  aufgabe: {
    darf: FAMILIE,
    form: (d) => {
      const rhythmus = eins(d.rhythmus, ['einmal', 'tag', 'woche', 'monat']);
      const tage = rhythmus === 'woche' ? [...new Set((d.tage || []).map(Number))].filter((x) => x >= 0 && x <= 6).sort() : [];
      if (rhythmus === 'woche' && !tage.length) throw new Fehler(400, 'Bitte mindestens einen Wochentag wählen.');
      return { titel: txt(d.titel, 120, 'eine Aufgabe'), info: txt(d.info, 1000), fuer: eins(d.fuer, ['alle', 'angehoerige', 'pflege']), rhythmus, tage, alle: Math.min(12, Math.max(1, Math.floor(+d.alle) || 1)), start: tagFeld(d.start, true), zeit: zeitFeld(d.zeit) };
    },
  },
  einkauf: { darf: ROLLEN, form: (d, alt) => ({ text: txt(d.text, 120, 'einen Artikel'), fertig: !!(alt && alt.fertig) }) },
  kontakt: {
    darf: FAMILIE,
    form: (d) => ({ name: txt(d.name, 120, 'einen Namen'), rolle: txt(d.rolle, 120), tel: txt(d.tel, 60), tel2: txt(d.tel2, 60), mail: txt(d.mail, 120), adresse: txt(d.adresse, 300), info: txt(d.info, 3000), wichtig: !!d.wichtig, familie: !!d.familie }),
  },
  notiz: { darf: FAMILIE, form: (d) => ({ titel: txt(d.titel, 120, 'einen Titel'), text: txt(d.text, 6000), familie: !!d.familie }) },
  info: { darf: FAMILIE, form: (d, alt) => ({ uid: alt ? alt.uid : txt(d.uid, 400, 'einen Termin'), k: alt ? alt.k : txt(d.k, 20), text: txt(d.text, 3000, 'eine Information'), familie: !!d.familie }) },
  wunsch: {
    darf: ROLLEN,
    form: (d) => ({ uid: txt(d.uid, 400), k: txt(d.k, 20), titel: txt(d.titel, 200, 'einen Termin'), alt: txt(d.alt, 40), was: eins(d.was, ['verschieben', 'absagen', 'neu', 'sonstiges']), datum: tagFeld(d.datum), zeit: zeitFeld(d.zeit), text: txt(d.text, 1000), status: 'offen', antwort: '' }),
  },
};

const sichtbar = (p, x) => {
  if (p.rolle !== 'pflege') return true;
  if (x.art === 'aufgabe') return x.fuer !== 'angehoerige';
  if (x.art === 'wunsch') return x.vonId === p.id;
  return !x.familie;
};

async function daten(speicher, p) {
  const holen = async (art) => (await speicher.liste(art)).filter((x) => sichtbar(p, { ...x, art }));
  const [aufgaben, erledigt, einkauf, kontakte, notizen, infos, wuensche] = await Promise.all(['aufgabe', 'erledigt', 'einkauf', 'kontakt', 'notiz', 'info', 'wunsch'].map(holen));
  const ids = new Set(aufgaben.map((a) => a.id));
  const antwort = { ich: { id: p.id, name: p.name, rolle: p.rolle }, stand: await speicher.stand(), aufgaben, erledigt: erledigt.filter((e) => ids.has(e.aufgabe)), einkauf, kontakte, notizen, infos, wuensche };
  if (p.rolle === 'verwaltung') {
    antwort.personen = (await speicher.liste('person')).map(({ id, name, rolle, codeBis, codeFrei, geraete }) => ({ id, name, rolle, geraete: geraete || 0, einladungBis: codeFrei > 0 && codeBis > Date.now() ? codeBis : 0 }));
  }
  return antwort;
}

const neueId = () => crypto.getRandomValues(new Uint32Array(3)).reduce((s, x) => s + x.toString(36).padStart(7, '0'), '');
const nurVerwaltung = (p) => { if (p.rolle !== 'verwaltung') throw new Fehler(403, 'Das darf nur die Verwaltung.'); };

// Alle schreibenden Vorgänge. p = angemeldete Person {id,name,rolle}, b = Daten aus dem Formular
async function aktion(speicher, p, name, b) {
  const finde = async (art, id) => {
    const x = await speicher.lies(art, String(id || ''));
    if (!x || !sichtbar(p, { ...x, art })) throw new Fehler(404, 'Der Eintrag ist nicht mehr vorhanden.');
    return x;
  };
  switch (name) {
    case 'speichern': {
      const art = eins(b.art, Object.keys(ARTEN));
      if (!ARTEN[art].darf.includes(p.rolle)) throw new Fehler(403, 'Dafür fehlt die Berechtigung.');
      if (b.id && art === 'wunsch') throw new Fehler(400, 'Ein Änderungswunsch kann nicht bearbeitet werden.');
      const alt = b.id ? await finde(art, b.id) : null;
      const neu = { ...ARTEN[art].form(b.daten || {}, alt), id: alt ? alt.id : neueId(), von: alt ? alt.von : p.name, vonId: alt ? alt.vonId : p.id, am: alt ? alt.am : Date.now() };
      await speicher.schreib(art, neu);
      return { id: neu.id };
    }
    case 'loeschen': {
      const art = eins(b.art, Object.keys(ARTEN));
      const x = await finde(art, b.id);
      // Eigene Wünsche darf jeder zurückziehen, fremde nur die Verwaltung
      if (art === 'wunsch' ? p.rolle !== 'verwaltung' && x.vonId !== p.id : !ARTEN[art].darf.includes(p.rolle)) throw new Fehler(403, 'Dafür fehlt die Berechtigung.');
      await speicher.weg(art, x.id);
      return {};
    }
    case 'erledigt': {
      const a = await finde('aufgabe', b.aufgabe), datum = tagFeld(b.datum, true), id = a.id + '_' + datum;
      if (b.an) {
        if (await speicher.lies('erledigt', id)) return {};
        // Alte Häkchen verfallen nach 90 Tagen, die von einmaligen Aufgaben bleiben
        await speicher.schreib('erledigt', { id, aufgabe: a.id, datum, von: p.name, am: Date.now() }, a.rhythmus === 'einmal' ? '9999' : datum);
        await speicher.aufraeumen('erledigt', alsTag(Date.now() - 90 * TAG));
      } else await speicher.weg('erledigt', id);
      return {};
    }
    case 'einkauf-haken': {
      const x = await finde('einkauf', b.id);
      await speicher.schreib('einkauf', { ...x, fertig: !!b.an, fertigVon: b.an ? p.name : '' });
      return {};
    }
    case 'einkauf-leeren':
      for (const x of await speicher.liste('einkauf')) if (x.fertig) await speicher.weg('einkauf', x.id);
      return {};
    case 'wunsch-antwort': {
      nurVerwaltung(p);
      const x = await finde('wunsch', b.id);
      await speicher.schreib('wunsch', { ...x, status: eins(b.status, ['offen', 'uebernommen', 'abgelehnt']), antwort: txt(b.antwort, 500), antwortVon: p.name });
      return {};
    }
    case 'person': {
      nurVerwaltung(p);
      const alt = b.id ? await speicher.lies('person', String(b.id)) : null;
      if (b.id && !alt) throw new Fehler(404, 'Diese Person gibt es nicht mehr.');
      const rolle = eins(b.rolle, ROLLEN);
      if (alt && alt.id === p.id && rolle !== 'verwaltung') throw new Fehler(400, 'Die eigene Rolle kann nicht geändert werden.');
      const neu = { ...(alt || { id: neueId(), runde: 1, geraete: 0 }), name: txt(b.name, 60, 'einen Namen'), rolle };
      await speicher.schreib('person', neu);
      return { id: neu.id };
    }
    case 'person-weg':
      nurVerwaltung(p);
      if (b.id === p.id) throw new Fehler(400, 'Du kannst dich nicht selbst entfernen.');
      await speicher.weg('person', String(b.id));
      return {};
    case 'abmelden-alle': {
      nurVerwaltung(p);
      const x = await speicher.lies('person', String(b.id));
      if (!x) throw new Fehler(404, 'Diese Person gibt es nicht mehr.');
      await speicher.schreib('person', { ...x, runde: (x.runde || 1) + 1, geraete: 0, codeFrei: 0 });
      return {};
    }
  }
  throw new Fehler(404, 'Unbekannter Vorgang.');
}
