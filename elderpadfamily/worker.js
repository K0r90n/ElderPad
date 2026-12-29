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

const HTML = "<!DOCTYPE html>\n<html lang=\"de\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"apple-mobile-web-app-title\" content=\"ElderPadFamily\">\n<meta name=\"robots\" content=\"noindex\">\n<meta name=\"theme-color\" content=\"#fbf7ef\" media=\"(prefers-color-scheme: light)\">\n<meta name=\"theme-color\" content=\"#12161d\" media=\"(prefers-color-scheme: dark)\">\n<title>ElderPadFamily</title>\n<style>\n:root{color-scheme:light dark;--bg:#fbf7ef;--karte:#fff;--ink:#16181c;--soft:#5a5f68;--linie:#e4ddd0;--blau:#1d4e89;--aufblau:#fff;--blauT:#e3ecf7;--blauI:#12345c;--gruen:#2e8b47;--gruenT:#dcf2e0;--gruenI:#174d27;--orange:#e07b17;--orangeT:#fde3c6;--orangeI:#6b3500;--rot:#b3161b;--grau:#747474}\n@media(prefers-color-scheme:dark){:root{--bg:#12161d;--karte:#1b212b;--ink:#ece7db;--soft:#aaa598;--linie:#303845;--blau:#8fb4e3;--aufblau:#0f1a29;--blauT:#1c2a3d;--blauI:#cfe0f5;--gruen:#5cc27a;--gruenT:#173322;--gruenI:#c9f0d4;--orange:#e8923a;--orangeT:#3d2813;--orangeI:#f6d3a8;--rot:#ff8f8f;--grau:#8f959f}}\n*{box-sizing:border-box}\nhtml{-webkit-text-size-adjust:100%}\nbody{margin:0;background:var(--bg);color:var(--ink);font:17px/1.45 system-ui,-apple-system,\"Segoe UI\",sans-serif;overflow-wrap:anywhere}\nbutton,input,select,textarea{font:inherit;color:inherit}\nbutton{cursor:pointer;border:0;background:none;padding:0;text-align:left;touch-action:manipulation}\n:focus-visible{outline:3px solid var(--blau);outline-offset:2px}\nh1,h2,h3,p{margin:0}\na{color:var(--blau)}\n[hidden]{display:none!important}\n.kopf{display:flex;justify-content:space-between;align-items:center;gap:12px;max-width:1100px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 16px 4px}\n.kopf h1{font-size:26px;line-height:1.15}\n.kopf p{color:var(--soft)}\nmain{max-width:1100px;margin:0 auto;padding:12px 16px calc(96px + env(safe-area-inset-bottom))}\nnav{position:fixed;left:0;right:0;bottom:0;z-index:5;display:flex;background:var(--karte);border-top:1px solid var(--linie);padding-bottom:env(safe-area-inset-bottom)}\nnav button{flex:1;min-width:0;min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12.5px;color:var(--soft);position:relative}\nnav svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}\nnav button[aria-current]{color:var(--blau);font-weight:700}\nnav i{position:absolute;top:6px;left:calc(50% + 8px);min-width:19px;height:19px;border-radius:10px;padding:0 5px;background:var(--rot);color:var(--bg);font:700 12px/19px system-ui;text-align:center}\nsection{margin-bottom:28px}\n.titel{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;min-height:44px}\nh2{font-size:21px}\nh3{font-size:17px;margin:18px 0 6px;color:var(--soft)}\n.liste{display:flex;flex-direction:column;gap:8px}\n.zeile{display:flex;align-items:flex-start;gap:12px;width:100%;background:var(--karte);border:1px solid var(--linie);border-radius:12px;padding:12px 14px}\n.zeile>.mitte{flex:1;min-width:0}\n.mitte b{display:block}\n.klein{color:var(--soft);font-size:15px}\n.termin{border:0;border-left:7px solid var(--blau);background:var(--blauT);color:var(--blauI)}\n.termin .klein{color:inherit;opacity:.85}\n.termin .zeit{flex:0 0 3.1em;font-weight:700;font-variant-numeric:tabular-nums}\n.termin.jetzt{border-color:var(--gruen);background:var(--gruenT);color:var(--gruenI)}\n.termin.ganz{border-color:var(--orange);background:var(--orangeT);color:var(--orangeI)}\n.termin.vorbei{border-color:var(--grau);background:none;color:var(--grau)}\n.marke{display:inline-block;border:1px solid currentColor;border-radius:6px;padding:0 7px;font-size:14px;margin:4px 6px 0 0}\n.spaet{color:var(--rot);font-weight:600}\n.haken{flex:none;width:44px;height:44px;margin:-8px -4px -8px -10px;display:grid;place-items:center}\n.haken::before{content:\"\";width:26px;height:26px;border:2.5px solid var(--blau);border-radius:7px}\n.haken[aria-checked=true]::before{content:\"✓\";background:var(--gruen);border-color:var(--gruen);color:var(--karte);font:700 19px/21px system-ui;text-align:center}\n.fertig b{text-decoration:line-through;color:var(--grau);font-weight:400}\n.knopf{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 16px;border-radius:10px;border:1.5px solid var(--blau);color:var(--blau);font-weight:600;text-decoration:none;background:none;flex:none;max-width:100%;overflow-wrap:normal}\n.knopf.voll{background:var(--blau);color:var(--aufblau)}\n.knopf.rot{border-color:var(--rot);color:var(--rot)}\n.knoepfe{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}\n.leer{color:var(--soft);padding:8px 0}\n.meldung{border:1.5px solid var(--rot);border-radius:10px;padding:10px 14px;margin-bottom:16px;color:var(--rot)}\n.neu{display:flex;gap:8px;margin-bottom:14px}\ninput:not([type=checkbox]),select,textarea{width:100%;min-height:46px;border:1.5px solid var(--grau);border-radius:10px;background:var(--karte);padding:9px 12px;font-size:17px;-webkit-appearance:none;appearance:none}\ntextarea{min-height:110px;resize:vertical}\ninput[type=checkbox]{width:22px;height:22px;flex:none;accent-color:var(--blau)}\nlabel{display:block;margin-top:14px;font-weight:600}\nlabel>input:not([type=checkbox]),label>select,label>textarea{margin-top:4px;font-weight:400}\nlabel.wahl{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:400;margin-top:8px}\n.paar{display:grid;grid-template-columns:1fr 1fr;gap:12px}\nfieldset{border:0;padding:0;margin:14px 0 0}\nlegend{font-weight:600;padding:0;margin-bottom:4px}\n.tage{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}\n.tage label{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px;font-weight:400;padding:8px 0;border:1px solid var(--linie);border-radius:8px}\ndialog{border:0;padding:0;background:var(--bg);color:var(--ink);width:min(560px,100%);max-width:none;max-height:92dvh;border-radius:18px;overflow:auto;overscroll-behavior:contain}\ndialog::backdrop{background:rgba(0,0,0,.5)}\n.blatt:focus{outline:none}\n.blatt{padding:20px 18px calc(22px + env(safe-area-inset-bottom))}\n.blatt h2{font-size:23px;line-height:1.2}\n.blatt .text{white-space:pre-wrap;margin-top:4px}\n.blatt .zeile{margin-top:8px}\n@media(max-width:600px){dialog{margin:auto 0 0;border-radius:18px 18px 0 0}}\n#login{max-width:440px;margin:12vh auto 0;padding:20px}\n#login h1{font-size:30px;line-height:1.15;margin-bottom:10px}\n#demo{background:var(--orangeT);color:var(--orangeI);padding:max(8px,env(safe-area-inset-top)) 16px 8px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}\n#demo select{width:auto;min-height:40px;padding:4px 10px}\n#toast{position:fixed;left:16px;right:16px;bottom:calc(76px + env(safe-area-inset-bottom));margin:auto;width:fit-content;max-width:calc(100% - 32px);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:10px;z-index:9}\n@media(min-width:900px){\n nav{position:sticky;top:0;bottom:auto;max-width:1100px;margin:0 auto;border:0;background:var(--bg);padding:6px 16px;gap:6px}\n nav button{flex-direction:row;gap:8px;font-size:16px;min-height:48px;border-radius:10px}\n nav button[aria-current]{background:var(--blauT)}\n nav i{position:static}\n main{padding-bottom:40px}\n .zwei{display:grid;grid-template-columns:1.15fr 1fr;gap:36px;align-items:start}\n .schmal{max-width:720px}\n}\n</style>\n</head>\n<body>\n<div id=\"demo\" hidden></div>\n<form id=\"login\" hidden>\n  <h1>ElderPadFamily</h1>\n  <p id=\"logintext\"></p>\n  <label>Code<input name=\"code\" autocomplete=\"off\" autocapitalize=\"characters\" spellcheck=\"false\" required></label>\n  <p class=\"spaet\" id=\"loginfehler\" role=\"alert\"></p>\n  <div class=\"knoepfe\"><button class=\"knopf voll\">Anmelden</button></div>\n</form>\n<div id=\"app\" hidden>\n  <header class=\"kopf\"><div><h1 id=\"gross\"></h1><p id=\"wer\"></p></div><button class=\"knopf\" data-a=\"konto\" id=\"kontoknopf\">Konto</button></header>\n  <nav id=\"nav\" aria-label=\"Bereiche\"></nav>\n  <main id=\"haupt\"></main>\n</div>\n<dialog id=\"dlg\"></dialog>\n<div id=\"toast\" role=\"status\" hidden></div>\n<script>\n(function(){\n'use strict';\nconst demo=typeof DEMO!=='undefined'?DEMO:null;\nconst $=id=>document.getElementById(id);\nconst esc=s=>String(s==null?'':s).replace(/[&<>\"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[m]));\nconst TAG=864e5,WT=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];\nconst MON=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];\nconst ROLLE={verwaltung:'Verwaltung',angehoerige:'Angehörige',pflege:'Pflege'};\nconst FUER={alle:'Für alle',angehoerige:'Für Angehörige',pflege:'Für Pflege'};\nconst WAS={verschieben:'Verschieben',absagen:'Absagen',neu:'Neuer Termin',sonstiges:'Sonstiges'};\nconst STATUS={offen:'offen',uebernommen:'übernommen',abgelehnt:'abgelehnt'};\n\n// ===== Datum: Tage als \"JJJJ-MM-TT\", immer nach deutscher Uhr =====\nconst uhrF=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});\nfunction jetzt(ms){const p={};for(const x of uhrF.formatToParts(ms==null?Date.now():ms))p[x.type]=x.value;return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`}\nconst heute=()=>jetzt().slice(0,10);\nconst ms=t=>Date.parse(t.slice(0,10)+'T00:00Z');\nconst plus=(t,n)=>new Date(ms(t)+n*TAG).toISOString().slice(0,10);\nconst wtag=t=>new Date(ms(t)).getUTCDay();\nconst lang=t=>`${WT[wtag(t)]}, ${+t.slice(8,10)}. ${MON[+t.slice(5,7)-1]}`;\nconst kurz=t=>`${WT[wtag(t)].slice(0,2)}, ${+t.slice(8,10)}.${+t.slice(5,7)}.`;\nconst nah=t=>{const n=(ms(t)-ms(heute()))/TAG;return n===0?'Heute':n===1?'Morgen':n===-1?'Gestern':lang(t)};\nconst wann=t=>t?kurz(t)+(t.length>10?` um ${t.slice(11,16)} Uhr`:''):'';\n\n// ===== Wiederkehrende Aufgaben =====\nfunction faellig(a,t){\n  if(t<a.start)return false;\n  if(a.rhythmus==='einmal')return t===a.start;\n  if(a.rhythmus==='tag')return ((ms(t)-ms(a.start))/TAG)%a.alle===0;\n  if(a.rhythmus==='woche'){\n    const mo=x=>ms(x)-((wtag(x)+6)%7)*TAG;\n    return a.tage.includes(wtag(t))&&((mo(t)-mo(a.start))/(7*TAG))%a.alle===0;\n  }\n  const y=+t.slice(0,4),m=+t.slice(5,7),letzter=new Date(Date.UTC(y,m,0)).getUTCDate();\n  const n=(y-+a.start.slice(0,4))*12+m-+a.start.slice(5,7);\n  return n%a.alle===0&&+t.slice(8,10)===Math.min(+a.start.slice(8,10),letzter);\n}\nfunction rhythmus(a){\n  const n=a.alle;\n  if(a.rhythmus==='einmal')return 'Einmal am '+kurz(a.start);\n  if(a.rhythmus==='tag')return n>1?`Alle ${n} Tage`:'Täglich';\n  if(a.rhythmus==='woche'){const t=a.tage.slice().sort((x,y)=>(x+6)%7-(y+6)%7).map(x=>WT[x].slice(0,2)).join(', ');return n>1?`Alle ${n} Wochen: ${t}`:`Jede Woche: ${t}`}\n  return (n>1?`Alle ${n} Monate`:'Jeden Monat')+` am ${+a.start.slice(8,10)}.`;\n}\n// Heute dran: heute fällige und liegen gebliebene Aufgaben. Tägliche werden nicht nachgetragen.\nfunction heuteDran(){\n  const h=heute(),fertig=new Map(D.erledigt.map(e=>[e.id,e])),out=[];\n  for(const a of D.aufgaben){\n    let t=null;\n    if(faellig(a,h))t=h;\n    else if(a.rhythmus==='einmal')t=a.start<h?a.start:null;\n    else if(!(a.rhythmus==='tag'&&a.alle===1))for(let i=1;i<=62&&!t;i++)if(faellig(a,plus(h,-i)))t=plus(h,-i);\n    if(!t)continue;\n    const e=fertig.get(a.id+'_'+t);\n    if(t<h&&e&&jetzt(e.am).slice(0,10)!==h)continue;\n    out.push({a,t,e,spaet:t<h&&!e});\n  }\n  return out.sort((x,y)=>(!!x.e-!!y.e)||(y.spaet-x.spaet)||(x.a.zeit||'99').localeCompare(y.a.zeit||'99')||x.a.titel.localeCompare(y.a.titel));\n}\nfunction naechste(a){const h=heute();for(let i=1;i<=370;i++)if(faellig(a,plus(h,i)))return plus(h,i);return null}\n\n// ===== Zustand und Verbindung =====\nlet D=null,TERMINE=[],TFEHLER='',TAB='heute',WOCHEN=2,STAND=null,TAGDA='',EFEHLER='',EDA=false;\nasync function ruf(weg,b){\n  if(demo)return demo.ruf(weg,b);\n  let r;\n  try{r=await fetch('/api/'+weg,b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}:{cache:'no-store'})}\n  catch(e){throw new Error('Keine Verbindung zum Internet.')}\n  const d=await r.json().catch(()=>({}));\n  if(r.status===401&&weg!=='anmelden'){zeigeLogin();throw new Error('')}\n  if(!r.ok)throw new Error(d.fehler||'Das hat gerade nicht geklappt.');\n  return d;\n}\nasync function ladeDaten(){const alt=D;D=await ruf('daten');STAND=D.stand;if(D.bring&&alt&&alt.bring)D.einkauf=alt.einkauf}\n// Mit Bring! kommt die Einkaufsliste von dort; bei einem Ausfall bleibt der letzte Stand stehen\nasync function ladeEinkauf(){\n  if(!D||!D.bring)return;\n  try{const l=await ruf('einkauf');if(D)D.einkauf=l;EFEHLER='';EDA=true}catch(e){EFEHLER=e.message}\n}\nasync function ladeTermine(){\n  TAGDA=heute();\n  try{TERMINE=await ruf(`termine?von=${TAGDA}&bis=${plus(TAGDA,WOCHEN*7)}`);TFEHLER=''}catch(e){TFEHLER=e.message}\n}\nasync function alles(){\n  await ladeDaten();\n  $('login').hidden=true;$('app').hidden=false;male();\n  await Promise.all([ladeTermine().then(male),ladeEinkauf().then(male)]);\n}\nasync function tu(weg,b){const r=await ruf(weg,b);await (D.bring&&(weg==='einkauf-haken'||b.art==='einkauf')?ladeEinkauf():ladeDaten());male();return r}\nlet tt;function toast(t){if(!t)return;$('toast').textContent=t;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>{$('toast').hidden=true},4000)}\nfunction zeigeLogin(){\n  D=null;$('app').hidden=true;$('login').hidden=false;if($('dlg').open)$('dlg').close();\n  const c=/[#&]code=([\\w-]+)/.exec(location.hash);\n  if(c){$('login').code.value=c[1];history.replaceState(null,'','/')}\n  $('logintext').textContent=$('login').code.value?'Du wurdest eingeladen. Tippe auf „Anmelden“, dann bleibt dieses Gerät angemeldet.':'Bitte gib den Code aus deiner Einladung ein.';\n}\n$('login').addEventListener('submit',async ev=>{\n  ev.preventDefault();$('loginfehler').textContent='';\n  try{await ruf('anmelden',{code:$('login').code.value});$('login').reset();await alles()}catch(e){$('loginfehler').textContent=e.message}\n});\n\n// ===== Anzeige =====\nconst darf=()=>D.ich.rolle!=='pflege',chef=()=>D.ich.rolle==='verwaltung';\nconst SYM={heute:'<path d=\"M4 11l8-7 8 7v9H4z\"/>',termine:'<path d=\"M4 6h16v14H4zM4 10h16M8 3v4M16 3v4\"/>',aufgaben:'<path d=\"M4 6l2 2 3-4M4 13l2 2 3-4M4 20l2 2 3-4M13 6h7M13 13h7M13 20h7\"/>',einkauf:'<path d=\"M3 4h3l2 11h10l2-8H7\"/><path d=\"M9 20h.01M17 20h.01\"/>',wichtiges:'<path d=\"M5 4h14v16H5z\"/><path d=\"M9 9h6M9 13h6\"/>'};\nconst TABS=[['heute','Heute'],['termine','Termine'],['aufgaben','Aufgaben'],['einkauf','Einkauf'],['wichtiges','Wichtiges']];\nconst infosZu=t=>D.infos.filter(i=>i.uid===t.uid&&(!i.k||i.k===t.k));\nconst wuenscheZu=t=>D.wuensche.filter(w=>w.uid===t.uid&&w.k===t.k);\nconst offen=()=>D.wuensche.filter(w=>w.status==='offen');\n\nfunction terminZeile(t,i){\n  const n=jetzt(),en=t.ende>t.start?t.ende:new Date(Date.parse(t.start+'Z')+18e5).toISOString().slice(0,16);   // ohne Ende: 30 Minuten\n  const cls=t.ganztags?'ganz':t.start>n?'':en>n?'jetzt':'vorbei';\n  const inf=infosZu(t).length||t.notiz,w=wuenscheZu(t).some(x=>x.status==='offen');\n  return `<button class=\"zeile termin ${cls}\" data-a=\"termin\" data-i=\"${i}\"><span class=\"zeit\">${t.ganztags?'Tag':t.start.slice(11)}</span><span class=\"mitte\"><b>${esc(t.titel)}</b>${t.ort?`<span class=\"klein\">${esc(t.ort)}</span><br>`:''}${inf?'<span class=\"marke\">Infos</span>':''}${w?'<span class=\"marke\">Änderungswunsch</span>':''}</span></button>`;\n}\nfunction termineAm(t){\n  const a=t+'T00:00',b=plus(t,1)+'T00:00';\n  return TERMINE.map((x,i)=>[x,i]).filter(([x])=>x.start<b&&(x.ende>a||x.start>=a)).sort((p,q)=>q[0].ganztags-p[0].ganztags||p[0].start.localeCompare(q[0].start)).map(([x,i])=>terminZeile(x,i));\n}\nconst liste=(z,leer)=>z.length?`<div class=\"liste\">${z.join('')}</div>`:`<p class=\"leer\">${leer}</p>`;\nconst kopf=(t,a,k)=>`<div class=\"titel\"><h2>${t}</h2>${a?`<button class=\"knopf\" data-a=\"${a}\">${k}</button>`:''}</div>`;\nconst tfehler=()=>TFEHLER?`<p class=\"meldung\">${esc(TFEHLER)}</p>`:'';\n\nfunction aufgabeZeile(x){\n  const {a,t,e}=x;\n  return `<div class=\"zeile ${e?'fertig':''}\"><button class=\"haken\" role=\"checkbox\" aria-checked=\"${!!e}\" aria-label=\"${esc(a.titel)} erledigt\" data-a=\"haken\" data-id=\"${a.id}\" data-t=\"${t}\"></button><button class=\"mitte\" data-a=\"aufgabe\" data-id=\"${a.id}\"><b>${esc(a.titel)}</b><span class=\"klein\">${e?`Erledigt von ${esc(e.von)}`:(x.spaet?`<span class=\"spaet\">Offen seit ${kurz(t)}</span> · `:'')+(a.zeit?a.zeit+' Uhr · ':'')+FUER[a.fuer]}</span></button></div>`;\n}\nfunction wunschZeile(w){\n  const ziel=w.datum?` auf ${wann(w.datum+(w.zeit?'T'+w.zeit:''))}`:'';\n  return `<button class=\"zeile\" data-a=\"wunsch\" data-id=\"${w.id}\"><span class=\"mitte\"><b>${esc(w.titel)}</b><span class=\"klein\">${w.was==='neu'?'Neuer Termin'+(w.datum?' am '+wann(w.datum+(w.zeit?'T'+w.zeit:'')):''):WAS[w.was]+(w.was==='verschieben'?ziel:'')} · von ${esc(w.von)}</span><br><span class=\"marke\">${STATUS[w.status]}</span></span></button>`;\n}\nconst SEITE={\n  heute(){\n    const h=heute(),dran=heuteDran(),n=D.einkauf.filter(x=>!x.fertig).length,w=offen();\n    return `<div class=\"zwei\"><div><section>${kopf('Termine heute')}${tfehler()}${liste(termineAm(h),'Heute stehen keine Termine an.')}</section><section>${kopf('Morgen')}${liste(termineAm(plus(h,1)),'Morgen stehen keine Termine an.')}</section></div>\n    <div><section>${kopf('Aufgaben heute')}${liste(dran.map(aufgabeZeile),'Für heute ist nichts offen.')}</section>\n    ${w.length?`<section>${kopf('Offene Änderungswünsche')}${liste(w.map(wunschZeile))}</section>`:''}\n    <section>${kopf('Einkauf')}<button class=\"zeile\" data-a=\"tab\" data-t=\"einkauf\"><span class=\"mitte\"><b>${EFEHLER&&!EDA?'Einkaufsliste nicht erreichbar':D.bring&&!EDA?'Wird geladen':n?`${n} Artikel offen`:'Alles eingekauft'}</b>${n?`<span class=\"klein\">${esc(D.einkauf.filter(x=>!x.fertig).slice(0,4).map(x=>x.text).join(', '))}${n>4?' …':''}</span>`:''}</span></button></section></div></div>`;\n  },\n  termine(){\n    const h=heute(),tage=[];\n    for(let i=0;i<WOCHEN*7;i++){const t=plus(h,i),z=termineAm(t);if(z.length)tage.push(`<h3>${nah(t)}${i<2?', '+lang(t):''}</h3><div class=\"liste\">${z.join('')}</div>`)}\n    const w=D.wuensche.slice().sort((a,b)=>(a.status!=='offen')-(b.status!=='offen')||b.am-a.am);\n    return `<div class=\"zwei\"><section>${kopf('Termine')}${tfehler()}${tage.join('')||'<p class=\"leer\">In diesem Zeitraum stehen keine Termine an.</p>'}${WOCHEN<26?'<div class=\"knoepfe\"><button class=\"knopf\" data-a=\"mehr\">Spätere Termine zeigen</button></div>':''}</section>\n    <section>${kopf('Änderungswünsche','wunsch-neu','Termin wünschen')}${liste(w.map(wunschZeile),'Es gibt keine Änderungswünsche. Tippe auf einen Termin, um einen zu hinterlassen.')}</section></div>`;\n  },\n  aufgaben(){\n    const spaeter=D.aufgaben.map(a=>[a,naechste(a)]).filter(x=>x[1]).sort((x,y)=>x[1].localeCompare(y[1])||x[0].titel.localeCompare(y[0].titel));\n    return `<div class=\"zwei\"><section>${kopf('Heute dran',darf()?'aufgabe-neu':'','Neue Aufgabe')}${liste(heuteDran().map(aufgabeZeile),'Für heute ist nichts offen.')}</section>\n    <section>${kopf('Als Nächstes')}${liste(spaeter.map(([a,t])=>`<button class=\"zeile\" data-a=\"aufgabe\" data-id=\"${a.id}\"><span class=\"mitte\"><b>${esc(a.titel)}</b><span class=\"klein\">${nah(t)} · ${rhythmus(a)} · ${FUER[a.fuer]}</span></span></button>`),'Keine weiteren Aufgaben geplant.')}</section></div>`;\n  },\n  einkauf(){\n    const br=D.bring,s=br?D.einkauf:D.einkauf.slice().sort((a,b)=>a.am-b.am),z=x=>`<div class=\"zeile ${x.fertig?'fertig':''}\"><button class=\"haken\" role=\"checkbox\" aria-checked=\"${x.fertig}\" aria-label=\"${esc(x.text)} gekauft\" data-a=\"gekauft\" data-id=\"${x.id}\"></button><button class=\"mitte\" data-a=\"artikel\" data-id=\"${x.id}\"><b>${esc(x.text)}</b><span class=\"klein\">${br?esc(x.detail):x.fertig?`Gekauft von ${esc(x.fertigVon)}`:`Von ${esc(x.von)}`}</span></button></div>`;\n    const da=s.filter(x=>x.fertig);\n    return `<div class=\"schmal\"><section>${kopf('Einkaufsliste')}${br?'<p class=\"klein\" style=\"margin-bottom:10px\">Gemeinsame Liste mit Bring!</p>':''}${EFEHLER?`<p class=\"meldung\">${esc(EFEHLER)}${EDA?' Du siehst den letzten Stand.':''}</p>`:''}<form class=\"neu\" id=\"artikelneu\"><input id=\"artikeltext\" aria-label=\"Neuer Artikel\" placeholder=\"Was fehlt?\" maxlength=\"120\" enterkeyhint=\"done\" autocomplete=\"off\"><button class=\"knopf voll\">Hinzufügen</button></form>${liste(s.filter(x=>!x.fertig).map(z),br&&!EDA?(EFEHLER?'':'Wird geladen'):'Die Liste ist leer.')}</section>\n    ${da.length?`<section>${br?kopf('Zuletzt gekauft'):kopf('Gekauft','leeren','Gekaufte entfernen')}${liste(da.map(z))}</section>`:''}</div>`;\n  },\n  wichtiges(){\n    const k=D.kontakte.slice().sort((a,b)=>!!b.wichtig-!!a.wichtig||a.name.localeCompare(b.name));\n    return `<div class=\"zwei\"><section>${kopf('Ansprechpartner',darf()?'kontakt-neu':'','Neu')}${liste(k.map(x=>`<div class=\"zeile\"><button class=\"mitte\" data-a=\"kontakt\" data-id=\"${x.id}\"><b>${esc(x.name)}</b><span class=\"klein\">${esc(x.rolle)}</span>${x.familie?'<br><span class=\"marke\">Nur Familie</span>':''}</button>${x.tel?`<a class=\"knopf\" href=\"tel:${tel(x.tel)}\" aria-label=\"${esc(x.name)} anrufen\">Anrufen</a>`:''}</div>`),'Noch keine Ansprechpartner eingetragen.')}</section>\n    <section>${kopf('Notizen',darf()?'notiz-neu':'','Neu')}${liste(D.notizen.slice().sort((a,b)=>a.titel.localeCompare(b.titel)).map(x=>`<button class=\"zeile\" data-a=\"notiz\" data-id=\"${x.id}\"><span class=\"mitte\"><b>${esc(x.titel)}</b><span class=\"klein\">${esc(x.text.length>110?x.text.slice(0,110)+' …':x.text)}</span>${x.familie?'<br><span class=\"marke\">Nur Familie</span>':''}</span></button>`),'Noch keine Notizen.')}</section></div>`;\n  }\n};\nconst tel=s=>encodeURIComponent(String(s).replace(/[^\\d+*#]/g,'')).replace(/%2B/g,'+');\nfunction male(){\n  if(!D)return;\n  const akt=$('artikeltext'),alt=akt&&{w:akt.value,f:document.activeElement===akt};\n  $('gross').textContent=lang(heute());\n  $('wer').textContent=`${D.ich.name} · ${ROLLE[D.ich.rolle]}`;\n  const zahl={termine:chef()?offen().length:0,aufgaben:heuteDran().filter(x=>!x.e).length};\n  $('nav').innerHTML=TABS.map(([id,n])=>`<button data-a=\"tab\" data-t=\"${id}\"${id===TAB?' aria-current=\"page\"':''}><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\">${SYM[id]}</svg>${n}${zahl[id]?`<i>${zahl[id]}</i>`:''}</button>`).join('');\n  $('haupt').innerHTML=SEITE[TAB]();\n  const neu=$('artikeltext');if(neu&&alt){neu.value=alt.w;if(alt.f)neu.focus()}\n}\n\n// ===== Fenster =====\nconst zu=()=>$('dlg').close();\nfunction blatt(h){const d=$('dlg');d.innerHTML=`<div class=\"blatt\" tabindex=\"-1\"${/<form/.test(h)?'':' autofocus'}>${h}</div>`;if(!d.open)d.showModal();d.scrollTop=0}\nconst knopf=(a,t,k,mehr)=>`<button type=\"button\" class=\"knopf ${k||''}\" data-a=\"${a}\" ${mehr||''}>${t}</button>`;\n$('dlg').addEventListener('click',e=>{if(e.target===$('dlg')&&!$('dlg').querySelector('form'))zu()});\nconst F={\n  text:(n,l,w,m)=>`<label>${l}<input name=\"${n}\" value=\"${esc(w)}\" ${m||''}></label>`,\n  lang:(n,l,w,m)=>`<label>${l}<textarea name=\"${n}\" ${m||''}>${esc(w)}</textarea></label>`,\n  wahl:(n,l,w,o)=>`<label>${l}<select name=\"${n}\">${Object.entries(o).map(([k,t])=>`<option value=\"${k}\"${String(w)===k?' selected':''}>${t}</option>`).join('')}</select></label>`,\n  haken:(n,l,w)=>`<label class=\"wahl\"><input type=\"checkbox\" name=\"${n}\"${w?' checked':''}>${l}</label>`\n};\nconst NURF='Nur für Familie sichtbar, nicht für die Pflege';\n// Formular öffnen; senden(daten) speichert, danach schließt das Fenster\nfunction formular(titel,felder,senden,loeschen,knopfText){\n  blatt(`<h2>${titel}</h2><form novalidate>${felder}<p class=\"spaet\" role=\"alert\"></p><div class=\"knoepfe\"><button class=\"knopf voll\">${knopfText||'Speichern'}</button>${knopf('zu','Abbrechen')}${loeschen?knopf('weg','Löschen','rot'):''}</div></form>`);\n  const f=$('dlg').querySelector('form'),fehler=f.querySelector('[role=alert]');\n  const los=async fn=>{const b=f.querySelector('.voll');b.disabled=true;fehler.textContent='';try{if(await fn()!==false)zu()}catch(e){fehler.textContent=e.message}b.disabled=false};\n  f.addEventListener('submit',e=>{\n    e.preventDefault();\n    const d=Object.fromEntries(new FormData(f));\n    f.querySelectorAll('input[type=checkbox]:not([name=tage])').forEach(c=>{d[c.name]=c.checked});\n    d.tage=[...f.querySelectorAll('input[name=tage]:checked')].map(c=>+c.value);\n    los(()=>senden(d));\n  });\n  const w=f.querySelector('[data-a=weg]');\n  if(w)w.addEventListener('click',()=>{if(w.dataset.ja)los(loeschen);else{w.dataset.ja=1;w.textContent='Wirklich löschen?'}});\n  return f;\n}\nconst speichern=(art,id)=>async d=>{await tu('speichern',{art,id,daten:d});toast('Gespeichert')};\nconst loeschen=(art,id)=>id?async()=>{await tu('loeschen',{art,id});toast('Gelöscht')}:null;\n\nfunction aufgabeForm(a){\n  const n=a||{titel:'',info:'',fuer:'alle',rhythmus:'woche',tage:[wtag(heute())],alle:1,start:heute(),zeit:''};\n  const f=formular(a?'Aufgabe ändern':'Neue Aufgabe',F.text('titel','Aufgabe',n.titel,'maxlength=\"120\"')+F.wahl('fuer','Wer ist zuständig?',n.fuer,{alle:'Alle',angehoerige:'Angehörige',pflege:'Pflege'})\n   +F.wahl('rhythmus','Wiederholung',n.rhythmus,{einmal:'Einmal',tag:'Täglich',woche:'Wöchentlich',monat:'Monatlich'})\n   +`<fieldset id=\"ftage\"><legend>An welchen Tagen?</legend><div class=\"tage\">${[1,2,3,4,5,6,0].map(t=>`<label>${WT[t].slice(0,2)}<input type=\"checkbox\" name=\"tage\" value=\"${t}\"${n.tage.includes(t)?' checked':''}></label>`).join('')}</div></fieldset>`\n   +`<label id=\"falle\">Abstand<select name=\"alle\"></select></label>`\n   +`<div class=\"paar\">${F.text('start','Ab',n.start,'type=\"date\"')}${F.text('zeit','Uhrzeit (freiwillig)',n.zeit,'type=\"time\"')}</div>`+F.lang('info','Hinweise',n.info),speichern('aufgabe',a&&a.id),loeschen('aufgabe',a&&a.id));\n  const passe=()=>{\n    const r=f.rhythmus.value,[ein,viele]={tag:['Jeden Tag','Tage'],woche:['Jede Woche','Wochen'],monat:['Jeden Monat','Monate']}[r]||['',''],w=f.alle.value||n.alle;\n    $('ftage').hidden=r!=='woche';$('falle').hidden=r==='einmal';\n    f.alle.innerHTML=Array.from({length:12},(_,i)=>`<option value=\"${i+1}\"${+w===i+1?' selected':''}>${i?`Alle ${i+1} ${viele}`:ein}</option>`).join('');\n  };\n  f.rhythmus.addEventListener('change',passe);passe();\n}\nfunction kontaktForm(k,vor){\n  const n=k||vor||{};\n  const f=formular(k?'Ansprechpartner ändern':'Neuer Ansprechpartner',(k?'':`<label>Aus der Kontakte-App übernehmen (freiwillig)<input type=\"file\" id=\"vcf\" accept=\".vcf,text/vcard,text/x-vcard\"></label>`)\n   +F.text('name','Name',n.name)+F.text('rolle','Aufgabe, zum Beispiel Hausarzt',n.rolle)+F.text('tel','Telefon',n.tel,'type=\"tel\"')+F.text('tel2','Zweite Nummer',n.tel2,'type=\"tel\"')+F.text('mail','E-Mail',n.mail,'type=\"email\"')+F.text('adresse','Adresse',n.adresse)+F.lang('info','Informationen',n.info)+F.haken('wichtig','Oben anzeigen',n.wichtig)+F.haken('familie',NURF,n.familie),speichern('kontakt',k&&k.id),loeschen('kontakt',k&&k.id));\n  const v=$('vcf');\n  if(v)v.addEventListener('change',async()=>{\n    const l=vcard(await v.files[0].text());\n    if(!l.length)return toast('In dieser Datei steckt kein Kontakt.');\n    if(l.length===1)return kontaktForm(null,l[0]);\n    blatt(`<h2>${l.length} Kontakte übernehmen?</h2><p class=\"text\">${esc(l.map(x=>x.name).join('\\n'))}</p><div class=\"knoepfe\">${knopf('','Alle übernehmen','voll','id=\"viele\"')}${knopf('zu','Abbrechen')}</div>`);\n    $('viele').addEventListener('click',async()=>{$('viele').disabled=true;try{for(const x of l)await ruf('speichern',{art:'kontakt',daten:x});await ladeDaten();male();zu();toast('Kontakte übernommen')}catch(e){toast(e.message)}});\n  });\n}\n// Visitenkarte (.vcf) aus der Kontakte-App lesen\nfunction vcard(t){\n  const un=s=>s.replace(/\\\\([nN,;:\\\\])/g,(_,c)=>/n/i.test(c)?'\\n':c).trim(),out=[];\n  let k=null;\n  for(const z of t.replace(/\\r\\n?/g,'\\n').replace(/\\n[ \\t]/g,'').split('\\n')){\n    if(/^BEGIN:VCARD/i.test(z)){k={tels:[]};continue}\n    if(/^END:VCARD/i.test(z)){if(k){k.tel=k.tels[0]||'';k.tel2=k.tels[1]||'';delete k.tels;k.name=k.name||k.org||'';delete k.org;if(k.name)out.push(k)}k=null;continue}\n    const m=k&&/^(?:[\\w-]+\\.)?([A-Za-z-]+)(?:;[^:]*)?:(.*)$/.exec(z);if(!m)continue;\n    const n=m[1].toUpperCase(),w=m[2];\n    if(n==='FN')k.name=un(w);else if(n==='ORG')k.org=un(w.split(';')[0]);else if(n==='TITLE')k.rolle=un(w);else if(n==='TEL')k.tels.push(un(w.replace(/^tel:/i,'')));\n    else if(n==='EMAIL')k.mail=k.mail||un(w);else if(n==='NOTE')k.info=un(w);\n    else if(n==='ADR'&&!k.adresse){const p=(w.match(/(?:\\\\.|[^;\\\\])*(?:;|$)/g)||[]).map(x=>un(x.replace(/;$/,'')));k.adresse=[p[2],[p[5],p[3]].filter(Boolean).join(' ')].filter(Boolean).join(', ')}\n  }\n  return out;\n}\nlet OFFEN=null;\nfunction terminBlatt(t){\n  OFFEN=t;const inf=infosZu(t),w=wuenscheZu(t);\n  const z=t.ganztags?(ms(t.ende)-ms(t.start)>TAG?`${lang(t.start)} bis ${lang(plus(t.ende,-1))}`:lang(t.start)+', ganztägig'):`${lang(t.start)}, ${t.start.slice(11)}${t.ende>t.start?` bis ${t.ende.slice(0,10)===t.start.slice(0,10)?t.ende.slice(11):wann(t.ende).replace(' Uhr','')}`:''} Uhr`;\n  blatt(`<h2>${esc(t.titel)}</h2><p>${z}</p>${t.ort?`<h3>Ort</h3><p><a href=\"https://maps.apple.com/?q=${encodeURIComponent(t.ort)}\" target=\"_blank\" rel=\"noopener noreferrer\">${esc(t.ort)}</a></p>`:''}${t.notiz?`<h3>Aus dem Kalender</h3><p class=\"text\">${esc(t.notiz)}</p>`:''}\n  <h3>Informationen</h3>${inf.map(i=>`<div class=\"zeile\"><span class=\"mitte\"><span class=\"text\">${esc(i.text)}</span><br><span class=\"klein\">${esc(i.von)}${t.serie?(i.k?' · nur dieser Termin':' · alle Termine der Serie'):''}${i.familie?' · nur Familie':''}</span></span>${darf()?`<button class=\"knopf\" data-a=\"info\" data-id=\"${i.id}\">Ändern</button>`:''}</div>`).join('')||'<p class=\"leer\">Noch keine Informationen hinterlegt.</p>'}\n  ${w.length?`<h3>Änderungswünsche</h3>${w.map(wunschZeile).join('')}`:''}\n  <div class=\"knoepfe\">${knopf('wunsch-termin','Änderung wünschen','voll')}${darf()?knopf('info-neu','Info hinzufügen'):''}${knopf('zu','Schließen')}</div>`);\n}\nfunction infoForm(i,t){\n  formular(i?'Information ändern':'Information hinzufügen',F.lang('text','Was sollten alle wissen?',i&&i.text)+(!i&&t.serie?F.wahl('gilt','Gilt für',t.k,{[t.k]:'Nur diesen Termin','':'Alle Termine dieser Serie'}):'')+F.haken('familie',NURF,i&&i.familie),\n    d=>speichern('info',i&&i.id)({...d,uid:t.uid,k:t.serie?d.gilt:''}),loeschen('info',i&&i.id));\n}\nfunction wunschForm(t){\n  const f=formular(t?'Änderung wünschen':'Termin wünschen',(t?`<p>${esc(t.titel)}, ${wann(t.ganztags?t.start.slice(0,10):t.start)}</p>`+F.wahl('was','Was soll sich ändern?','verschieben',{verschieben:'Verschieben',absagen:'Absagen',sonstiges:'Etwas anderes'}):F.text('titel','Welcher Termin?',''))\n   +`<div class=\"paar\" id=\"wneu\">${F.text('datum','Neuer Tag',t?t.start.slice(0,10):'','type=\"date\"')}${F.text('zeit','Uhrzeit',t&&!t.ganztags?t.start.slice(11):'','type=\"time\"')}</div>`+F.lang('text','Nachricht',''),\n   async d=>{if(d.was&&d.was!=='verschieben')d.datum=d.zeit='';await tu('speichern',{art:'wunsch',daten:t?{...d,uid:t.uid,k:t.k,titel:t.titel,alt:t.ganztags?t.start.slice(0,10):t.start}:{...d,was:'neu'}});toast('Wunsch gespeichert')},null,'Wunsch abgeben');\n  if(t)f.was.addEventListener('change',()=>{$('wneu').hidden=f.was.value!=='verschieben'});\n}\nfunction wunschBlatt(w){\n  blatt(`<h2>${esc(w.titel)}</h2><p class=\"klein\">Wunsch von ${esc(w.von)}, ${STATUS[w.status]}</p>${w.alt?`<h3>Bisher</h3><p>${wann(w.alt)}</p>`:''}<h3>Gewünscht</h3><p>${WAS[w.was]}${w.datum?': '+wann(w.datum+(w.zeit?'T'+w.zeit:'')):''}</p>${w.text?`<p class=\"text\">${esc(w.text)}</p>`:''}\n  ${w.antwort?`<h3>Antwort von ${esc(w.antwortVon)}</h3><p class=\"text\">${esc(w.antwort)}</p>`:''}\n  ${chef()&&w.status==='offen'?`<h3>Entscheiden</h3><p>Trage die Änderung zuerst in der Kalender-App ein und markiere den Wunsch dann als übernommen.</p><label>Antwort (freiwillig)<textarea id=\"wantwort\"></textarea></label>`:''}\n  <div class=\"knoepfe\">${chef()&&w.status==='offen'?knopf('wunsch-ok','Übernommen','voll',`data-id=\"${w.id}\"`)+knopf('wunsch-nein','Ablehnen','',`data-id=\"${w.id}\"`):''}${chef()||w.vonId===D.ich.id?knopf('wunsch-weg',w.vonId===D.ich.id&&w.status==='offen'?'Zurückziehen':'Löschen','rot',`data-id=\"${w.id}\"`):''}${knopf('zu','Schließen')}</div>`);\n}\nfunction konto(){\n  if(!D)return;\n  const p=D.personen;\n  blatt(`<h2>${esc(D.ich.name)}</h2><p>Rolle: ${ROLLE[D.ich.rolle]}</p>${p?`<div class=\"titel\" style=\"margin-top:16px\"><h2>Personen</h2>${knopf('person-neu','Einladen')}</div>${p.sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<button class=\"zeile\" data-a=\"person\" data-id=\"${x.id}\"><span class=\"mitte\"><b>${esc(x.name)}</b><span class=\"klein\">${ROLLE[x.rolle]} · ${x.geraete?`${x.geraete} ${x.geraete===1?'Anmeldung':'Anmeldungen'}`:x.einladungBis?'eingeladen':'noch nicht angemeldet'}</span></span></button>`).join('')}`:''}\n  <div class=\"knoepfe\">${knopf('abmelden','Auf diesem Gerät abmelden')}${knopf('zu','Schließen')}</div>`);\n}\nconst ROLLENWAHL={angehoerige:'Angehörige: sehen und pflegen alles',pflege:'Pflege: ohne Familien-Einträge',verwaltung:'Verwaltung: dazu Personen und Wünsche'};\nfunction personForm(x){\n  formular(x?'Person ändern':'Person einladen',F.text('name','Name',x&&x.name)+F.wahl('rolle','Rolle',x?x.rolle:'angehoerige',ROLLENWAHL),async d=>{\n    const r=await tu('person',{id:x&&x.id,name:d.name,rolle:d.rolle});\n    if(x){toast('Gespeichert');konto()}else await einladung(r.id);\n    return false;\n  },x&&x.id!==D.ich.id?async()=>{await tu('person-weg',{id:x.id});toast('Entfernt');konto();return false}:null);\n  if(x){\n    $('dlg').querySelector('.knoepfe').insertAdjacentHTML('beforeend',knopf('neue-einladung','Neue Einladung','',`data-id=\"${x.id}\"`)+knopf('geraete-ab','Überall abmelden','',`data-id=\"${x.id}\"`));\n  }\n}\nasync function einladung(id){\n  const e=await ruf('einladen',{id}),x=D.personen.find(p=>p.id===id)||{name:''},link=(demo?'https://beispiel.workers.dev':location.origin)+'/#code='+e.code;\n  await ladeDaten();male();\n  blatt(`<h2>Einladung für ${esc(x.name)}</h2><p>Schicke diesen Link nur an ${esc(x.name)}. Er gilt 7 Tage und für höchstens ${e.geraete} Geräte. Wer ihn öffnet, bekommt den Zugang.</p><label>Link<input readonly id=\"elink\" value=\"${esc(link)}\"></label><label>Oder Code zum Abtippen<input readonly value=\"${esc(e.code)}\"></label><div class=\"knoepfe\">${knopf('teilen','Link teilen','voll')}${knopf('konto','Fertig')}</div>`);\n}\n\n// ===== Bedienung =====\nconst hol=(l,id)=>D[l].find(x=>x.id===id);\nconst A={\n  zu,konto,neuladen:()=>location.reload(),\n  tab(b){TAB=b.dataset.t;male();scrollTo(0,0)},\n  async mehr(){WOCHEN=Math.min(26,WOCHEN+4);await ladeTermine();male()},\n  termin:b=>terminBlatt(TERMINE[+b.dataset.i]),\n  'info-neu':()=>infoForm(null,OFFEN),\n  info:b=>infoForm(hol('infos',b.dataset.id),OFFEN),\n  'wunsch-termin':()=>wunschForm(OFFEN),\n  'wunsch-neu':()=>wunschForm(null),\n  wunsch:b=>wunschBlatt(hol('wuensche',b.dataset.id)),\n  async 'wunsch-ok'(b){await tu('wunsch-antwort',{id:b.dataset.id,status:'uebernommen',antwort:$('wantwort').value});zu();await ladeTermine();male()},\n  async 'wunsch-nein'(b){await tu('wunsch-antwort',{id:b.dataset.id,status:'abgelehnt',antwort:$('wantwort').value});zu()},\n  async 'wunsch-weg'(b){if(!b.dataset.ja){b.dataset.ja=1;b.textContent='Wirklich?';return}await tu('loeschen',{art:'wunsch',id:b.dataset.id});zu()},\n  'aufgabe-neu':()=>aufgabeForm(),\n  aufgabe(b){\n    const a=hol('aufgaben',b.dataset.id);\n    blatt(`<h2>${esc(a.titel)}</h2><p>${rhythmus(a)}${a.zeit?`, ${a.zeit} Uhr`:''}</p><p class=\"klein\">${FUER[a.fuer]}</p>${a.info?`<h3>Hinweise</h3><p class=\"text\">${esc(a.info)}</p>`:''}<h3>Zuletzt erledigt</h3>${D.erledigt.filter(e=>e.aufgabe===a.id).sort((x,y)=>y.am-x.am).slice(0,5).map(e=>`<p>${wann(jetzt(e.am))}, ${esc(e.von)}</p>`).join('')||'<p class=\"leer\">Noch nicht.</p>'}<div class=\"knoepfe\">${darf()?knopf('aufgabe-form','Ändern','voll',`data-id=\"${a.id}\"`):''}${knopf('zu','Schließen')}</div>`);\n  },\n  'aufgabe-form':b=>aufgabeForm(hol('aufgaben',b.dataset.id)),\n  haken:b=>tu('erledigt',{aufgabe:b.dataset.id,datum:b.dataset.t,an:b.getAttribute('aria-checked')!=='true'}),\n  gekauft:b=>tu('einkauf-haken',{id:b.dataset.id,an:b.getAttribute('aria-checked')!=='true'}),\n  artikel(b){const x=hol('einkauf',b.dataset.id);formular('Artikel ändern',F.text('text','Artikel',x.text,'maxlength=\"120\"')+(D.bring?F.text('detail','Menge oder Hinweis',x.detail,'maxlength=\"120\"'):''),speichern('einkauf',x.id),loeschen('einkauf',x.id))},\n  leeren:()=>tu('einkauf-leeren',{}),\n  'kontakt-neu':()=>kontaktForm(),\n  kontakt(b){\n    const k=hol('kontakte',b.dataset.id),nr=t=>t?`<a class=\"knopf voll\" href=\"tel:${tel(t)}\">${esc(t)}</a>`:'';\n    blatt(`<h2>${esc(k.name)}</h2><p>${esc(k.rolle)}</p><div class=\"knoepfe\">${nr(k.tel)}${nr(k.tel2)}</div>${k.mail?`<h3>E-Mail</h3><p><a href=\"mailto:${encodeURIComponent(k.mail).replace(/%40/g,'@')}\">${esc(k.mail)}</a></p>`:''}${k.adresse?`<h3>Adresse</h3><p><a href=\"https://maps.apple.com/?q=${encodeURIComponent(k.adresse)}\" target=\"_blank\" rel=\"noopener noreferrer\">${esc(k.adresse)}</a></p>`:''}${k.info?`<h3>Informationen</h3><p class=\"text\">${esc(k.info)}</p>`:''}<div class=\"knoepfe\">${darf()?knopf('kontakt-form','Ändern','',`data-id=\"${k.id}\"`):''}${knopf('zu','Schließen')}</div>`);\n  },\n  'kontakt-form':b=>kontaktForm(hol('kontakte',b.dataset.id)),\n  'notiz-neu':()=>A['notiz-form'](),\n  notiz(b){const n=hol('notizen',b.dataset.id);blatt(`<h2>${esc(n.titel)}</h2><p class=\"text\">${esc(n.text)}</p><p class=\"klein\" style=\"margin-top:12px\">Von ${esc(n.von)}</p><div class=\"knoepfe\">${darf()?knopf('notiz-form','Ändern','',`data-id=\"${n.id}\"`):''}${knopf('zu','Schließen')}</div>`)},\n  'notiz-form'(b){const n=b?hol('notizen',b.dataset.id):null;formular(n?'Notiz ändern':'Neue Notiz',F.text('titel','Titel',n&&n.titel)+F.lang('text','Text',n&&n.text)+F.haken('familie',NURF,n&&n.familie),speichern('notiz',n&&n.id),loeschen('notiz',n&&n.id))},\n  'person-neu':()=>personForm(),\n  person:b=>personForm(hol('personen',b.dataset.id)),\n  'neue-einladung':b=>einladung(b.dataset.id),\n  async 'geraete-ab'(b){await tu('abmelden-alle',{id:b.dataset.id});toast('Alle Geräte dieser Person sind abgemeldet');if(D)konto()},\n  async teilen(){const u=$('elink');if(navigator.share)await navigator.share({title:'ElderPadFamily',url:u.value}).catch(()=>{});else{u.select();await navigator.clipboard.writeText(u.value);toast('Link kopiert')}},\n  async abmelden(){await ruf('abmelden',{});if(demo)return toast('In der Vorschau gibt es keine Anmeldung');zeigeLogin()}\n};\ndocument.addEventListener('click',async e=>{\n  const b=e.target.closest('[data-a]');if(!b||!Object.hasOwn(A,b.dataset.a))return;\n  try{await A[b.dataset.a](b)}catch(err){toast(err.message)}\n});\ndocument.addEventListener('submit',async e=>{\n  if(e.target.id!=='artikelneu')return;\n  e.preventDefault();const i=$('artikeltext'),t=i.value.trim();if(!t)return;\n  i.value='';try{await tu('speichern',{art:'einkauf',daten:{text:t}})}catch(err){$('artikeltext').value=t;toast(err.message)}\n});\n\n// ===== Aktuell halten: nur solange die Seite sichtbar ist =====\nlet runde=0;\nasync function abgleich(){\n  if(!D||document.hidden)return;\n  try{\n    if((await ruf('stand')).stand!==STAND)await ladeDaten();\n    if(++runde%5===0||TAGDA!==heute())await ladeTermine();\n    if(runde%2===0||runde%5===0)await ladeEinkauf();\n    male();\n  }catch(e){/* beim nächsten Mal */}\n}\nsetInterval(abgleich,30000);\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden){runde=4;abgleich()}});\nif(demo){\n  $('demo').hidden=false;\n  $('demo').innerHTML='<label class=\"wahl\" style=\"margin:0\">Vorschau mit erfundenen Daten, Ansicht als<select><option value=\"p1\">Verwaltung</option><option value=\"p2\">Angehörige</option><option value=\"p3\">Pflege</option></select></label>';\n  $('demo').querySelector('select').addEventListener('change',e=>{demo.waehle(e.target.value);alles()});\n}\nif(/[#&]code=/.test(location.hash)&&!demo)zeigeLogin();\nelse alles().catch(e=>{if(e.message&&!D){$('app').hidden=false;$('haupt').innerHTML=`<p class=\"meldung\">${esc(e.message)}</p>${knopf('neuladen','Erneut versuchen','voll')}`}});\n})();\n</script>\n</body>\n</html>\n";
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
