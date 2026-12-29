import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {d1} from './d1.mjs';
const src=readFileSync(new URL('../worker.js',import.meta.url),'utf8');
const W=(await import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {termineAus,wanduhr,alsZeit};').toString('base64')));
const ICS=`BEGIN:VCALENDAR
BEGIN:VEVENT
UID:s
DTSTART;TZID=Europe/Berlin:20260105T090000
DTEND;TZID=Europe/Berlin:20260105T100000
RRULE:FREQ=WEEKLY;UNTIL=20270331T215959Z
EXDATE;TZID=Europe/Berlin:20260112T090000
SUMMARY:Gym\\, leicht
DESCRIPTION:Zeile1\\nZeile2
LOCATION;X-A="b:c;d":Praxis
END:VEVENT
BEGIN:VEVENT
UID:s
RECURRENCE-ID;TZID=Europe/Berlin:20260119T090000
DTSTART;TZID=Europe/Berlin:20260120T110000
DURATION:PT1H
SUMMARY:Gym verlegt
END:VEVENT
BEGIN:VEVENT
UID:z
DTSTART:20260701T080000Z
SUMMARY:UTC
END:VEVENT
BEGIN:VEVENT
UID:ny
DTSTART;TZID=America/New_York:20260701T080000
SUMMARY:NY
END:VEVENT
BEGIN:VEVENT
UID:l
DTSTART;VALUE=DATE:20260130
RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1
SUMMARY:Letzter Werktag
END:VEVENT
END:VCALENDAR`;
test('Kalender',()=>{
 let t=W.termineAus(ICS,'2026-01-01','2026-02-01');
 assert.deepEqual(t.map(x=>x.start+x.titel),['2026-01-05T09:00Gym, leicht','2026-01-20T11:00Gym verlegt','2026-01-26T09:00Gym, leicht','2026-01-30T00:00Letzter Werktag']);
 assert.equal(t[1].k,'2026-01-19T09:00');assert.equal(t[0].notiz,'Zeile1\nZeile2');assert.equal(t[0].ort,'Praxis');
 t=W.termineAus(ICS,'2026-07-01','2026-07-02');assert.deepEqual(t.map(x=>x.start),['2026-07-01T10:00','2026-07-01T14:00']);
 assert.deepEqual(W.termineAus(ICS,'2026-02-02','2026-03-03').filter(x=>x.uid==='l').map(x=>x.start),['2026-02-27T00:00']);
});
const O='https://t.example';const env={DB:d1(),KALENDER_URL:'webcal://k.example/a',ADMIN_CODE:'sehr-geheimer-code-123'};
globalThis.fetch=async()=>new Response(ICS);
const ruf=async(weg,b,c,o=O)=>{const r=await W.default.fetch(new Request(O+'/api/'+weg,b?{method:'POST',headers:{origin:o,'content-type':'application/json',cookie:c||''},body:JSON.stringify(b)}:{headers:{cookie:c||''}}),env);return {s:r.status,d:await r.json(),c:(r.headers.get('set-cookie')||'').split(';')[0]}};
test('Rechte und Einladungen',async()=>{
 assert.equal((await ruf('daten')).s,401);assert.equal((await ruf('anmelden',{code:'falsch'})).s,401);
 const v=(await ruf('anmelden',{code:env.ADMIN_CODE})).c;assert.ok(v);
 const lad=async(name,rolle)=>{const {d}=await ruf('person',{name,rolle},v);const e=(await ruf('einladen',{id:d.id},v)).d;return {id:d.id,code:e.code,c:(await ruf('anmelden',{code:e.code.toLowerCase()})).c}};
 const a=await lad('Anna','angehoerige'),p=await lad('Pflege','pflege');
 assert.equal((await ruf('anmelden',{code:p.code})).s,200);assert.equal((await ruf('anmelden',{code:p.code})).s,200);assert.equal((await ruf('anmelden',{code:p.code})).s,401);
 const sp=(c,art,daten,id)=>ruf('speichern',{art,daten,id},c);
 const k=(await sp(a.c,'kontakt',{name:'Geheim',familie:true})).d.id;await sp(a.c,'kontakt',{name:'Arzt'});
 await sp(a.c,'notiz',{titel:'N',familie:true});await sp(a.c,'info',{uid:'s',text:'privat',familie:true});await sp(a.c,'wunsch',{titel:'X',was:'neu'});
 const auf={titel:'T',rhythmus:'tag',start:'2026-01-01'};
 const ta=(await sp(a.c,'aufgabe',{...auf,fuer:'angehoerige'})).d.id,tp=(await sp(a.c,'aufgabe',{...auf,fuer:'pflege'})).d.id;
 const d=(await ruf('daten',0,p.c)).d;
 assert.deepEqual(d.kontakte.map(x=>x.name),['Arzt']);assert.equal(d.notizen.length+d.infos.length+d.wuensche.length,0);assert.deepEqual(d.aufgaben.map(x=>x.id),[tp]);assert.equal(d.personen,undefined);
 assert.ok(!JSON.stringify((await ruf('daten',0,v)).d.personen).includes('"code"'));
 for(const [n,b] of [['speichern',{art:'kontakt',daten:{name:'x'}}],['speichern',{art:'aufgabe',daten:{...auf,fuer:'alle'}}],['person',{name:'x',rolle:'verwaltung'}],['einladen',{id:p.id}],['wunsch-antwort',{id:'x',status:'offen'}],['loeschen',{art:'notiz',id:d.kontakte[0].id}],['erledigt',{aufgabe:ta,datum:'2026-01-02',an:true}],['person-weg',{id:a.id}],['abmelden-alle',{id:a.id}]]){const r=await ruf(n,b,p.c);assert.ok([403,404].includes(r.s),n+r.s)}
 assert.equal((await ruf('loeschen',{art:'kontakt',id:d.kontakte[0].id},p.c)).s,403);
 assert.equal((await ruf('person',{name:'x',rolle:'verwaltung'},a.c)).s,403);
 assert.equal((await ruf('erledigt',{aufgabe:tp,datum:'2026-12-22',an:true},p.c)).s,200);assert.equal((await ruf('daten',0,p.c)).d.erledigt.length,1);
 const e=(await sp(p.c,'einkauf',{text:'Milch'})).d.id;await ruf('einkauf-haken',{id:e,an:true},a.c);await sp(p.c,'einkauf',{text:'Milch 2'},e);
 assert.equal((await ruf('daten',0,p.c)).d.einkauf[0].fertig,true);await ruf('einkauf-leeren',{},p.c);assert.equal((await ruf('daten',0,p.c)).d.einkauf.length,0);
 const w=(await sp(p.c,'wunsch',{titel:'Arzt',was:'absagen'})).d.id;assert.equal((await ruf('wunsch-antwort',{id:w,status:'uebernommen',antwort:'ok'},a.c)).s,403);assert.equal((await ruf('wunsch-antwort',{id:w,status:'uebernommen',antwort:'ok'},v)).s,200);assert.equal((await ruf('daten',0,p.c)).d.wuensche[0].status,'uebernommen');
 assert.equal((await ruf('einkauf-leeren',{},v,'https://boese.example')).s,403);
 const s1=(await ruf('stand',0,p.c)).d.stand;await sp(p.c,'einkauf',{text:'x'});assert.ok((await ruf('stand',0,p.c)).d.stand>s1);
 assert.equal((await ruf('termine?von=2026-01-01&bis=2026-02-01',0,p.c)).d.length,4);
 await ruf('abmelden-alle',{id:p.id},v);assert.equal((await ruf('daten',0,p.c)).s,401);
 await ruf('person-weg',{id:a.id},v);assert.equal((await ruf('daten',0,a.c)).s,401);
 const roh=JSON.stringify(env.DB.roh.prepare('select * from eintraege').all());assert.ok(!roh.includes(p.code.replace(/-/g,''))&&!roh.includes(v.split('=')[1]));
});
