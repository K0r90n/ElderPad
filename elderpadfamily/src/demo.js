// Vorschau mit erfundenen Daten: gleiche Logik wie im Worker, Speicher nur im Browser bis zum Neuladen
const DEMO = (() => {
  const h = heuteTag(), plus = (n) => alsTag(Date.parse(h) + n * TAG), ics = (t) => t.replace(/-/g, '');
  const wt = (n) => new Date(Date.parse(plus(n))).getUTCDay();
  const seit = ics(plus(-28));
  const ev = (uid, zeilen) => `BEGIN:VEVENT\nUID:${uid}\n${zeilen}\nEND:VEVENT`;
  const kalender = ['BEGIN:VCALENDAR',
    ev('tab', `DTSTART;TZID=Europe/Berlin:${seit}T080000\nDURATION:PT15M\nRRULE:FREQ=DAILY\nSUMMARY:Tabletten nehmen`),
    ev('pflege', `DTSTART;TZID=Europe/Berlin:${seit}T093000\nDURATION:PT45M\nRRULE:FREQ=DAILY\nSUMMARY:Pflegedienst kommt`),
    ev('kaffee', `DTSTART;TZID=Europe/Berlin:${ics(h)}T150000\nDURATION:PT2H\nSUMMARY:Anna kommt zum Kaffee`),
    ev('geb', `DTSTART;VALUE=DATE:${ics(h)}\nSUMMARY:Lenas Geburtstag`),
    ev('muell', `DTSTART;VALUE=DATE:${ics(plus(1))}\nSUMMARY:Müllabfuhr`),
    ev('arzt', `DTSTART;TZID=Europe/Berlin:${ics(plus(1))}T100000\nDURATION:PT1H\nSUMMARY:Arzttermin bei Dr. Berger\nLOCATION:Praxis Dr. Berger\\, Marktplatz 4`),
    ev('gym', `DTSTART;TZID=Europe/Berlin:${ics(plus(-26))}T140000\nDURATION:PT1H\nRRULE:FREQ=WEEKLY\nSUMMARY:Krankengymnastik`),
    ev('fuss', `DTSTART;TZID=Europe/Berlin:${ics(plus(6))}T110000\nDURATION:PT45M\nSUMMARY:Fußpflege`),
    'END:VCALENDAR'].join('\n');
  const db = {};
  let stand = 1, nr = 0;
  const lege = (art, x) => { const id = x.id || art + ++nr; (db[art] = db[art] || {})[id] = { von: 'Thomas', vonId: 'p2', am: Date.now() - 2 * TAG, ...x, id }; return id; };
  lege('person', { id: 'p1', name: 'Maria', rolle: 'verwaltung', geraete: 2 });
  lege('person', { id: 'p2', name: 'Thomas', rolle: 'angehoerige', geraete: 1 });
  lege('person', { id: 'p3', name: 'Pflegedienst Sonnenhof', rolle: 'pflege', geraete: 3 });
  const a = (titel, fuer, rhythmus, mehr) => lege('aufgabe', { titel, fuer, rhythmus, info: '', tage: [], alle: 1, start: plus(-20), zeit: '', ...mehr });
  const med = a('Medikamentenbox füllen', 'angehoerige', 'woche', { tage: [wt(-1)], info: 'Plan hängt innen an der Küchentür.' });
  const trink = a('Trinkprotokoll eintragen', 'pflege', 'tag', { zeit: '10:00' });
  a('Blumen gießen', 'alle', 'woche', { tage: [wt(0), wt(3)] });
  a('Bettwäsche wechseln', 'pflege', 'woche', { tage: [wt(2)], alle: 2 });
  a('Rezept beim Hausarzt bestellen', 'angehoerige', 'monat', { start: plus(-25) });
  lege('erledigt', { id: trink + '_' + h, aufgabe: trink, datum: h, von: 'Pflegedienst Sonnenhof', am: Date.now() });
  for (const [t, f] of [['2 Liter Milch'], ['Bananen'], ['Haferflocken'], ['Spülmittel', 1]]) lege('einkauf', { text: t, fertig: !!f, fertigVon: f ? 'Thomas' : '' });
  lege('kontakt', { name: 'Dr. Berger', rolle: 'Hausarzt', tel: '07000 111222', adresse: 'Marktplatz 4', info: 'Sprechstunde Mo bis Fr 8 bis 12 Uhr. Rezepte am besten vormittags telefonisch bestellen.', wichtig: true });
  lege('kontakt', { name: 'Pflegedienst Sonnenhof', rolle: 'Ambulante Pflege', tel: '07000 333444', info: 'Bereitschaft auch am Wochenende.', wichtig: true });
  lege('kontakt', { name: 'Frau Keller', rolle: 'Nachbarin', tel: '07000 555666', info: 'Hat einen Hausschlüssel.', familie: true });
  lege('notiz', { titel: 'Was beruhigt', text: 'Musik aus den 60ern, das Fotoalbum im Wohnzimmer und ein kurzer Spaziergang.\nBitte nicht korrigieren, sondern auf das Thema eingehen.' });
  lege('notiz', { titel: 'Versicherungsunterlagen', text: 'Blauer Ordner im Arbeitszimmer, zweites Fach.', familie: true });
  lege('info', { uid: 'arzt', k: '', text: 'Versichertenkarte und Medikamentenplan mitnehmen. Thomas fährt, Abfahrt 9:30 Uhr.' });
  lege('wunsch', { uid: 'fuss', k: '', titel: 'Fußpflege', alt: plus(6) + 'T11:00', was: 'verschieben', datum: plus(7), zeit: '14:00', text: 'Vormittags ist der Pflegedienst da.', status: 'offen', antwort: '', von: 'Pflegedienst Sonnenhof', vonId: 'p3' });
  const kopie = (x) => JSON.parse(JSON.stringify(x));
  const speicher = {
    liste: async (art) => Object.values(db[art] || {}).map(kopie),
    lies: async (art, id) => ((db[art] || {})[id] ? kopie(db[art][id]) : null),
    schreib: async (art, x) => { (db[art] = db[art] || {})[x.id] = kopie(x); stand++; },
    weg: async (art, id) => { if (db[art]) delete db[art][id]; stand++; },
    aufraeumen: async () => {},
    stand: async () => stand,
  };
  let ich = 'p1';
  return {
    waehle: (id) => { ich = id; },
    async ruf(weg, b) {
      const p = await speicher.lies('person', ich);
      const [name, frage] = weg.split('?');
      if (name === 'daten') return daten(speicher, p);
      if (name === 'stand') return { stand };
      if (name === 'termine') { const q = new URLSearchParams(frage); return termineAus(kalender, q.get('von'), q.get('bis')); }
      if (name === 'einladen') return { code: 'DEMO-DEMO-DEMO', bis: Date.now() + 7 * TAG, geraete: 3 };
      if (name === 'abmelden') return {};
      return aktion(speicher, p, name, b);
    },
  };
})();
