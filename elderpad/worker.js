// Cloudflare Worker für ElderPad, das Dashboard an der Wand.
// Diese Datei wird von build.mjs zu ../worker.js zusammengebaut (die Seite wird dabei eingebettet).
//
// Einstellungen (Cloudflare › Worker › Settings › Variables and Secrets):
//   SCHLUESSEL    Geheimes Wort; die Seite wird mit ?k=<SCHLUESSEL> aufgerufen
//   KALENDER_URL  Link des öffentlichen iCloud-Kalenders (webcal://…); mehrere mit Leerzeichen trennen
//   FOTOALBUM_URL Link der öffentlichen Website des geteilten Albums (https://www.icloud.com/sharedalbum/#…)
//   WETTER_ORT    Ort für das Wetter: Ortsname oder Postleitzahl (z. B. „Bonn“ oder „53113“) oder „50.73,7.10“

const HTML = "<!DOCTYPE html>\n<html lang=\"de\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\">\n<meta name=\"apple-mobile-web-app-title\" content=\"ElderPad\">\n<title>ElderPad</title>\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n<link href=\"https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap\" rel=\"stylesheet\">\n<style>\n:root{color-scheme:light;--bg:#fbf7ef;--card:#ffffff;--ink:#0d0f12;--soft:#3d424a;--line:#d9d2c4;--blue:#1d4e89;--blueTint:#e3ecf7;--red:#c4161c;--redDark:#9e0f14;--past:#767676}\nbody.night{color-scheme:dark;--bg:#0f131a;--card:#171c25;--ink:#e8e2d4;--soft:#a39d90;--line:#2a313d;--blue:#8fb4e3;--blueTint:#1c2a3d;--red:#b3262b;--redDark:#8d1b1f;--past:#8a8f99}\n*{box-sizing:border-box;min-width:0}\nhtml,body{height:100%;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}\nbody{margin:0;background:#111;color:var(--ink);font:clamp(16px,1.6vw,26px)/1.3 \"Atkinson Hyperlegible\",system-ui,sans-serif;overflow:hidden;transition:color .6s}\nbutton{font:inherit;color:inherit;cursor:pointer;border:0;background:none}\n#bg{position:fixed;inset:0;z-index:0;background:#1b2230;overflow:hidden}\n#bg .layer{position:absolute;inset:0;opacity:0;transition:opacity 3s ease}\n#bg .layer.on{opacity:1}\n#bg .blur{position:absolute;inset:-40px;background:center/cover no-repeat;filter:blur(28px) brightness(.8)}\n#bg .pic{position:absolute;inset:0;background:center/cover no-repeat}\n#bg .pic.tall{background-size:contain}\n#shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.62) 0%,rgba(0,0,0,.45) 45%,rgba(0,0,0,.2) 100%)}\n#tint{position:absolute;inset:0;transition:background-color 2s}\n#hero{position:fixed;inset:0;z-index:3;opacity:0;pointer-events:none;background:#000;overflow:hidden}\n#hero .blur{position:absolute;inset:-40px;background:center/cover no-repeat;filter:blur(28px) brightness(.7)}\n#hero .pic{position:absolute;inset:0;background:center/contain no-repeat}\n#dim{position:fixed;inset:0;z-index:4;background:#000;opacity:0;pointer-events:none;transition:opacity 60s}\n.app{transition:transform 4s ease}\n.app{position:relative;z-index:1;height:100vh;display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:clamp(12px,2vw,32px);padding:clamp(14px,2.4vw,40px);padding-top:max(clamp(14px,2.4vw,40px),env(safe-area-inset-top))}\n.now{grid-column:1;grid-row:1;display:flex;flex-direction:column;justify-content:center;gap:.15em;color:#f4efe4;text-shadow:0 2px 12px rgba(0,0,0,.45)}\n.day{font-size:clamp(56px,8.4vw,190px);font-weight:700;line-height:1;letter-spacing:-.01em}\n.date{font-size:clamp(30px,4.2vw,88px);font-weight:700;line-height:1.1}\n.clock{display:flex;align-items:center;gap:.3em;margin-top:.35em;font-size:clamp(60px,12vw,250px);font-weight:700;line-height:1;font-variant-numeric:tabular-nums}\n.wetter{display:flex;align-items:center;gap:.35em;margin-top:.45em;font-size:clamp(28px,3.9vw,80px);font-weight:700;line-height:1.05}\n.wetter:empty{display:none}\n.wetter svg{width:2em;height:2em;flex:none;filter:drop-shadow(0 2px 6px rgba(0,0,0,.4))}\n.wetter small{display:block;font-size:.62em;font-weight:400;opacity:.9;margin-top:.1em}\n.part{font-size:clamp(30px,4.2vw,84px);color:#9cc6ff;font-weight:700;margin-top:.1em}\n.agenda{grid-column:2;grid-row:1;background:var(--card);border:2px solid var(--line);border-radius:24px;padding:clamp(14px,1.8vw,30px);display:flex;flex-direction:column;gap:.6em;overflow:hidden}\n.agenda h2{margin:0;font-size:1.25em}\n.slots{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:.5em;overflow:hidden}\n.slot h3 .sum{font-weight:400;color:var(--past);font-size:.85em}\n.agenda h2{margin:0 0 .15em;font-size:1.75em;line-height:1.1;color:var(--ink)}\n.slot h3{margin:0 0 .15em;font-size:1.3em;font-weight:700;color:var(--soft)}\n.slot.cur h3{color:var(--ink)}\n.morgen{margin-top:auto;border-top:2px solid var(--line);padding-top:.5em}\n.slot ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.35em}\n.ev{position:relative;overflow:hidden;display:grid;grid-template-columns:3.3em minmax(0,1fr);gap:.4em;padding:.3em .55em;border-radius:12px;border-left:10px solid;font-size:1.32em;line-height:1.2;font-weight:700}\n.ev .t{font-weight:700;font-variant-numeric:tabular-nums}\n.ev.future{background:#c4dcff;border-color:#1666e0;color:#06235a}\n.ev.jetzt{background:#a8edb9;border-color:#0f9d3a;color:#033d14;box-shadow:0 0 0 3px #0f9d3a inset}\n.ev.allday{background:#ffcf8f;border-color:#ff7300;color:#4a2000;grid-template-columns:minmax(0,1fr)}\n.ev.done{background:#eeeeee;border-color:#a0a0a0;color:var(--past);font-weight:400}\n.ev.done::after{content:\"erledigt\";position:absolute;right:.5em;top:50%;transform:translateY(-50%) rotate(-6deg);font-size:1.5em;font-weight:700;text-transform:uppercase;letter-spacing:.12em;opacity:.3;pointer-events:none}\nbody.night .ev.future{background:#173a6e;border-color:#5b9bff;color:#e2eeff}\nbody.night .ev.jetzt{background:#145c2a;border-color:#3fd46c;color:#e3ffe9;box-shadow:0 0 0 3px #3fd46c inset}\nbody.night .ev.allday{background:#6b3a07;border-color:#ff9a2e;color:#ffe6c7}\nbody.night .ev.done{background:#20252e;border-color:#4a505b}\n.none{color:var(--soft);opacity:.7;font-size:.9em;padding-left:.2em}\n@media(prefers-reduced-motion:reduce){#bg .layer,#tint{transition:none}}\n@media(orientation:portrait){\n .app{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}\n .now{grid-row:1;justify-content:flex-start}\n .agenda{grid-column:1;grid-row:2}\n}\n</style>\n</head>\n<body>\n<div id=\"bg\" aria-hidden=\"true\"><div class=\"layer\"></div><div class=\"layer\"></div><div id=\"shade\"></div><div id=\"tint\"></div></div>\n<main class=\"app\">\n  <section class=\"now\" aria-live=\"polite\">\n    <div class=\"day\" id=\"day\"></div>\n    <div class=\"date\" id=\"date\"></div>\n    <div class=\"clock\"><span id=\"time\"></span></div>\n    <div class=\"part\" id=\"part\"></div>\n    <div class=\"wetter\" id=\"wetter\"></div>\n  </section>\n  <section class=\"agenda\">\n    <div class=\"slots\" id=\"slots\"></div>\n    <div class=\"morgen\" id=\"morgen\"></div>\n  </section>\n</main>\n<div id=\"hero\" aria-hidden=\"true\"></div>\n<div id=\"dim\" aria-hidden=\"true\"></div>\n\n<script>\n(function(){\n'use strict';\n// Aufruf: https://<dienst>/?k=<schluessel>     Vorschau ohne Dienst: index.html?demo\nconst Q=new URLSearchParams(location.search);\nconst DEMO=Q.has('demo');\nconst KEY=Q.get('k')||'';\nconst api=p=>p+(KEY?'?k='+encodeURIComponent(KEY):'');\n\nconst DAYS=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];\nconst MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];\nconst $=id=>document.getElementById(id);\nconst esc=s=>String(s).replace(/[&<>\"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[m]));\nconst pad=n=>String(n).padStart(2,'0');\nconst hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());\nconst dayStart=(d,add)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+(add||0));\nconst store={get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};\n\n// ============ iCalendar (ICS) einlesen, inkl. Serienterminen ============\nfunction icsDate(v){\n  const m=/^(\\d{4})(\\d{2})(\\d{2})(?:T(\\d{2})(\\d{2})(\\d{2})?(Z)?)?/.exec(v||'');\n  if(!m)return {d:new Date(NaN),allDay:false};\n  const y=+m[1],mo=+m[2]-1,da=+m[3];\n  if(!m[4])return {d:new Date(y,mo,da),allDay:true};\n  // Ortszeit mit TZID wird als Zeit des iPads gelesen (Kalender und iPad in derselben Zeitzone)\n  if(m[7])return {d:new Date(Date.UTC(y,mo,da,+m[4],+m[5],+(m[6]||0))),allDay:false};\n  return {d:new Date(y,mo,da,+m[4],+m[5],+(m[6]||0)),allDay:false};\n}\nfunction durMs(v){\n  const m=/^([+-])?P(?:(\\d+)W)?(?:(\\d+)D)?(?:T(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?)?/.exec(v||'');\n  if(!m)return 0;\n  return (m[1]==='-'?-1:1)*((+m[2]||0)*6048e5+(+m[3]||0)*864e5+(+m[4]||0)*36e5+(+m[5]||0)*6e4+(+m[6]||0)*1e3);\n}\nconst unesc=s=>s.replace(/\\\\n/gi,' ').replace(/\\\\([,;\\\\])/g,'$1');\nfunction parseICS(text){\n  const lines=text.replace(/\\r\\n?/g,'\\n').replace(/\\n[ \\t]/g,'').split('\\n');\n  const evs=[];let cur=null,depth=0;\n  for(const line of lines){\n    if(line==='BEGIN:VEVENT'){cur={exdate:[]};depth=0;continue}\n    if(line==='END:VEVENT'){if(cur)evs.push(cur);cur=null;continue}\n    if(!cur)continue;\n    if(line.startsWith('BEGIN:')){depth++;continue}   // z. B. VALARM überspringen\n    if(line.startsWith('END:')){depth--;continue}\n    if(depth>0)continue;\n    const i=line.indexOf(':');if(i<0)continue;\n    const name=line.slice(0,i).split(';')[0].toUpperCase(),val=line.slice(i+1);\n    if(name==='SUMMARY')cur.title=unesc(val);\n    else if(name==='UID')cur.uid=val;\n    else if(name==='DTSTART')cur.start=icsDate(val);\n    else if(name==='DTEND')cur.end=icsDate(val);\n    else if(name==='DURATION')cur.dur=val;\n    else if(name==='RRULE')cur.rrule=val;\n    else if(name==='EXDATE')val.split(',').forEach(v=>cur.exdate.push(icsDate(v).d.getTime()));\n    else if(name==='RECURRENCE-ID')cur.recId=icsDate(val).d.getTime();\n    else if(name==='STATUS')cur.status=val.trim().toUpperCase();\n  }\n  return evs;\n}\nfunction nthWeekday(y,mo,n,wd){\n  const all=[],dim=new Date(y,mo+1,0).getDate();\n  for(let d=1;d<=dim;d++){const x=new Date(y,mo,d);if(x.getDay()===wd)all.push(x)}\n  if(!n)return all;\n  const x=n>0?all[n-1]:all[all.length+n];\n  return x?[x]:[];\n}\nfunction occurrences(s,rule,to){\n  const r={};rule.split(';').forEach(p=>{const k=p.split('=');r[k[0].toUpperCase()]=k[1]});\n  const freq=r.FREQ,iv=Math.max(1,+(r.INTERVAL||1)),count=r.COUNT?+r.COUNT:Infinity;\n  let untilT=Infinity;\n  if(r.UNTIL){const u=icsDate(r.UNTIL).d.getTime();untilT=r.UNTIL.length===8?u+864e5-1:u}\n  const WD=['SU','MO','TU','WE','TH','FR','SA'];\n  const byday=(r.BYDAY?r.BYDAY.split(','):[]).map(x=>{const m=/^([+-]?\\d+)?([A-Z]{2})$/.exec(x.trim());return m?{n:m[1]?+m[1]:0,wd:WD.indexOf(m[2])}:null}).filter(Boolean);\n  const bymd=(r.BYMONTHDAY?r.BYMONTHDAY.split(','):[]).map(Number);\n  const H=s.getHours(),M=s.getMinutes(),S=s.getSeconds();\n  const y0=s.getFullYear(),m0=s.getMonth(),d0=s.getDate();\n  const mk=(y,mo,d)=>new Date(y,mo,d,H,M,S);\n  const out=[];let n=0;\n  const take=list=>{\n    list.sort((a,b)=>a-b);\n    for(const c of list){\n      if(c<s)continue;\n      if(c.getTime()>untilT||n>=count||c>=to)return false;\n      n++;out.push(c);\n    }\n    return true;\n  };\n  for(let i=0;i<40000;i++){\n    let list;\n    if(freq==='DAILY'){\n      const c=mk(y0,m0,d0+i*iv);\n      list=(!byday.length||byday.some(b=>b.wd===c.getDay()))?[c]:[];\n    }else if(freq==='WEEKLY'){\n      const mon=new Date(y0,m0,d0-((s.getDay()+6)%7)+i*7*iv);\n      const days=byday.length?byday.map(b=>b.wd):[s.getDay()];\n      list=days.map(wd=>mk(mon.getFullYear(),mon.getMonth(),mon.getDate()+((wd+6)%7)));\n    }else if(freq==='MONTHLY'){\n      const first=new Date(y0,m0+i*iv,1),y=first.getFullYear(),mo=first.getMonth();\n      if(byday.length)list=[].concat(...byday.map(b=>nthWeekday(y,mo,b.n,b.wd))).map(d=>mk(y,mo,d.getDate()));\n      else{\n        const dim=new Date(y,mo+1,0).getDate();\n        list=(bymd.length?bymd:[d0]).map(md=>{const dd=md<0?dim+md+1:md;return dd>=1&&dd<=dim?mk(y,mo,dd):null}).filter(Boolean);\n      }\n    }else if(freq==='YEARLY'){\n      const c=mk(y0+i*iv,m0,d0);list=c.getMonth()===m0?[c]:[];\n    }else break;\n    if(!take(list))break;\n  }\n  return out;\n}\nfunction expand(evs,from,to){\n  const out=[];\n  const moved=new Set(evs.filter(e=>e.recId!=null&&e.uid).map(e=>e.uid+'|'+e.recId));\n  for(const e of evs){\n    if(!e.start||isNaN(e.start.d)||e.status==='CANCELLED')continue;\n    const s=e.start.d,allDay=e.start.allDay;\n    const len=e.end&&!isNaN(e.end.d)?e.end.d-s:e.dur?durMs(e.dur):(allDay?864e5:0);\n    const add=st=>{\n      const en=allDay?new Date(st.getFullYear(),st.getMonth(),st.getDate()+Math.max(1,Math.round(len/864e5))):new Date(st.getTime()+len);\n      if(st<to&&(en>from||(len<=0&&st>=from)))out.push({start:st,end:en,allDay,title:e.title||'Termin'});\n    };\n    if(!e.rrule||e.recId!=null){add(s);continue}\n    for(const st of occurrences(s,e.rrule,to)){\n      if(e.exdate.indexOf(st.getTime())>=0)continue;\n      if(e.uid&&moved.has(e.uid+'|'+st.getTime()))continue;\n      add(st);\n    }\n  }\n  return out.sort((a,b)=>a.start-b.start||a.title.localeCompare(b.title));\n}\nconst onDay=(e,a,b)=>e.start<b&&(e.end>a||(e.end<=e.start&&e.start>=a));\n\n// ============ Anzeige ============\nlet ICS='',EVENTS=[],EXPANDED_FOR=0,VERSION=null,FOTOS=[];\n\nfunction partOf(h){\n  if(h>=5&&h<10)return 'Morgen';\n  if(h>=10&&h<12)return 'Vormittag';\n  if(h>=12&&h<14)return 'Mittag';\n  if(h>=14&&h<18)return 'Nachmittag';\n  if(h>=18&&h<21)return 'Abend';\n  return 'Nacht';\n}\n// ---------- Wetter: Symbole und Texte zu den WMO-Wettercodes ----------\nconst W_SUN='<circle cx=\"24\" cy=\"24\" r=\"9\" fill=\"#ffc21a\"/><g stroke=\"#ffc21a\" stroke-width=\"3.5\" stroke-linecap=\"round\"><path d=\"M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M10 38l4-4M34 14l4-4\"/></g>';\nconst W_MOON='<path d=\"M30 6a18 18 0 1 0 12 28A16 16 0 0 1 30 6z\" fill=\"#f4efe4\"/>';\nconst W_CLOUD=(c,y)=>`<path transform=\"translate(0 ${y||0})\" d=\"M13 38h23a8.5 8.5 0 0 0 0-17 11.5 11.5 0 0 0-22 3.5A7 7 0 0 0 13 38z\" fill=\"${c||'#e6ecf3'}\"/>`;\nconst W_SMALLSUN='<g transform=\"translate(-7 -8) scale(.75)\">'+W_SUN+'</g>';\nconst W_SMALLMOON='<g transform=\"translate(-4 -6) scale(.7)\">'+W_MOON+'</g>';\nfunction wIcon(code,tag){\n  const sky=tag?W_SMALLSUN:W_SMALLMOON;\n  const drops='<g stroke=\"#5fb0ff\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M17 41l-2 5M25 41l-2 5M33 41l-2 5\"/></g>';\n  const flakes='<g fill=\"#fff\"><circle cx=\"16\" cy=\"44\" r=\"2.2\"/><circle cx=\"24\" cy=\"46\" r=\"2.2\"/><circle cx=\"32\" cy=\"44\" r=\"2.2\"/></g>';\n  let g;\n  if(code===0||code===1)g=tag?W_SUN:W_MOON;\n  else if(code===2)g=sky+W_CLOUD();\n  else if(code===3)g=W_CLOUD('#c9d2dc');\n  else if(code===45||code===48)g=W_CLOUD('#c9d2dc',-6)+'<g stroke=\"#e6ecf3\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M10 40h28M14 46h22\"/></g>';\n  else if((code>=51&&code<=67)||(code>=80&&code<=82))g=W_CLOUD('#c9d2dc',-6)+drops;\n  else if((code>=71&&code<=77)||code===85||code===86)g=W_CLOUD('#e6ecf3',-6)+flakes;\n  else if(code>=95)g=W_CLOUD('#9aa5b1',-6)+'<path d=\"M26 32l-6 9h5l-3 7 8-10h-5l3-6z\" fill=\"#ffc21a\"/>';\n  else g=W_CLOUD();\n  return `<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\">${g}</svg>`;\n}\nfunction wText(c){\n  if(c===0)return 'Klar';if(c===1)return 'Überwiegend klar';if(c===2)return 'Leicht bewölkt';if(c===3)return 'Bedeckt';\n  if(c===45||c===48)return 'Nebel';if(c>=51&&c<=57)return 'Nieselregen';if(c===66||c===67)return 'Eisregen';\n  if(c>=61&&c<=65)return 'Regen';if(c>=71&&c<=77)return 'Schnee';if(c>=80&&c<=82)return 'Regenschauer';\n  if(c===85||c===86)return 'Schneeschauer';if(c>=95)return 'Gewitter';return '';\n}\nlet WETTER=null;\nfunction renderWetter(){\n  const w=WETTER,el=$('wetter');\n  if(!w||w.temp==null||isNaN(w.temp)){el.innerHTML='';return}\n  const rng=w.min!=null&&w.max!=null?`<small>Heute ${w.min} bis ${w.max} °C</small>`:'';\n  el.innerHTML=`${wIcon(w.code,w.tag)}<div>${w.temp} °C · ${esc(wText(w.code))}${rng}</div>`;\n}\nfunction inWords(min){\n  if(min<1)return 'jetzt';\n  if(min<60)return `in ${min} Minuten`;\n  const h=Math.floor(min/60),m=min%60;\n  const hs=h===1?'einer Stunde':`${h} Stunden`;\n  return m<10?`in ${hs}`:`in ${hs} und ${m} Minuten`;\n}\n// Sonnenauf- und -untergang grob für Deutschland: Winter, Frühling, Sommer, Herbst\nconst SUN=[[8.2,16.6],[6.5,19.6],[5.2,21.5],[7.3,18.3]];\nfunction tint(d,h){\n  const m=d.getMonth(),sun=SUN[m===11||m<2?0:m<5?1:m<8?2:3];\n  const st=h<sun[0]-.7||h>sun[1]+.7?'night':h<sun[0]+1.2?'dawn':h>sun[1]-1.2?'dusk':'day';\n  $('tint').style.backgroundColor={night:'rgba(8,16,48,.55)',dawn:'rgba(255,160,80,.18)',dusk:'rgba(255,110,40,.22)',day:'rgba(0,0,0,0)'}[st];\n  return st;\n}\n\nfunction render(){\n  const d=new Date(),h=d.getHours()+d.getMinutes()/60;\n  $('day').textContent=DAYS[d.getDay()];\n  $('date').textContent=`${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;\n  $('time').textContent=hm(d);\n  tint(d,h);\n  $('part').textContent='Es ist '+partOf(h);\n  document.body.classList.toggle('night',h>=21||h<6);\n\n  const t0=dayStart(d),t1=dayStart(d,1),t2=dayStart(d,2);\n  if(EXPANDED_FOR!==+t0){EXPANDED_FOR=+t0;EVENTS=ICS?expand(parseICS(ICS),t0,dayStart(d,3)):[]}\n  const today=EVENTS.filter(e=>onDay(e,t0,t1));\n  const allDay=today.filter(e=>e.allDay),timed=today.filter(e=>!e.allDay);\n  // Abschnitte; Termine vor 6 Uhr zählen zu Morgens, ab 21 Uhr zu Abends. Reihenfolge bleibt chronologisch.\n  const SLOTS=[['Morgens','6–11 Uhr',0,11],['Mittags','11–13 Uhr',11,13],['Nachmittags','13–17 Uhr',13,17],['Abends','17–21 Uhr',17,24]];\n  const state=e=>{const en=e.end>e.start?e.end:new Date(+e.start+30*6e4);return en<=d?'done':e.start<=d?'jetzt':'future'};\n  const li=(e,cls)=>`<li class=\"ev ${cls}\">${e.allDay?'':`<span class=\"t\">${hm(e.start)}</span>`}<span class=\"w\">${esc(e.title)}</span></li>`;\n  const list=items=>items.length?`<ul>${items.join('')}</ul>`:'<div class=\"none\">–</div>';\n\n  // Morgen: nur ganztägige Termine (zuerst zeichnen, damit der Platz für heute feststeht)\n  const tm=EVENTS.filter(e=>e.allDay&&onDay(e,t1,t2));\n  $('morgen').innerHTML=`<h2>Morgen, ${DAYS[t1.getDay()]}</h2>`+(tm.length?`<div class=\"slot\"><ul>${tm.map(e=>li(e,'allday')).join('')}</ul></div>`:'<div class=\"none\">Keine ganztägigen Termine</div>');\n\n  const sections=SLOTS.map(([n,r,a,b])=>({n,cur:h>=a&&h<b,ev:timed.filter(e=>{const x=e.start<t0?0:e.start.getHours();return x>=a&&x<b}).map(e=>({e,st:state(e)}))}));\n  // Stufe 0: alles; 1: ganz vorbei Abschnitte auf eine Zeile; 2: auch einzelne erledigte Termine weglassen;\n  // 3 und mehr: zusätzlich Schrift schrittweise kleiner. Kommende und laufende Termine bleiben immer stehen.\n  const build=level=>'<h2>Heute</h2>'+(allDay.length?`<div class=\"slot\">${list(allDay.map(e=>li(e,'allday')))}</div>`:'')\n    +sections.map(sec=>{\n      const done=sec.ev.filter(x=>x.st==='done').length;\n      const allDone=sec.ev.length>0&&done===sec.ev.length&&!sec.cur;\n      if(level>=1&&allDone)return `<div class=\"slot\"><h3>${sec.n} <span class=\"sum\">· ${done} erledigt</span></h3></div>`;\n      const shown=level>=2?sec.ev.filter(x=>x.st!=='done'):sec.ev;\n      const sum=level>=2&&done?` <span class=\"sum\">· ${done} erledigt</span>`:'';\n      return `<div class=\"slot${sec.cur?' cur':''}\"><h3>${sec.n}${sum}</h3>${list(shown.map(x=>li(x.e,x.st)))}</div>`;\n    }).join('');\n  const box=$('slots'),SCALE=[1,1,1,.92,.85,.78,.72,.66];\n  for(let level=0;level<SCALE.length;level++){\n    box.style.fontSize=SCALE[level]===1?'':SCALE[level]+'em';\n    box.innerHTML=build(level);\n    if(box.scrollHeight<=box.clientHeight+1)break;\n  }\n}\n\n\n// ============ Fotos im Hintergrund, Wechsel alle 45 Sekunden ============\nconst layers=[...document.querySelectorAll('#bg .layer')];\nlet fi=0,li=0;\nfunction showFoto(){\n  if(!FOTOS.length)return;\n  const f=FOTOS[fi++%FOTOS.length],img=new Image();\n  img.onload=()=>{\n    const L=layers[li],u=f.url.replace(/'/g,'%27');\n    L.innerHTML=`<div class=\"blur\" style=\"background-image:url('${u}')\"></div><div class=\"pic${img.naturalHeight>img.naturalWidth?' tall':''}\" style=\"background-image:url('${u}')\"></div>`;\n    L.classList.add('on');layers[1-li].classList.remove('on');li=1-li;\n    hero(u);\n  };\n  img.onerror=()=>{if(FOTOS.length>1)setTimeout(showFoto,2000)};\n  img.src=f.url;\n}\n// Neues Foto erst 3,5 Sekunden groß zeigen, dann in 6 Sekunden in den Hintergrund ausblenden\nlet heroTimer=null;\nfunction hero(u){\n  const H=$('hero');\n  clearTimeout(heroTimer);\n  H.style.transition='opacity 1.2s ease-out';\n  H.innerHTML=`<div class=\"blur\" style=\"background-image:url('${u}')\"></div><div class=\"pic\" style=\"background-image:url('${u}')\"></div>`;\n  void H.offsetWidth;H.style.opacity='1';\n  heroTimer=setTimeout(()=>{H.style.transition='opacity 6s ease-in';H.style.opacity='0'},4700);   // 1,2 s einblenden + 3,5 s stehen\n}\nfunction shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}\n\n// ============ Daten laden ============\nfunction setICS(t){ICS=t;EXPANDED_FOR=0;render()}\nasync function loadConfig(){\n  const r=await fetch(api('/api/config'),{cache:'no-store'});if(!r.ok)throw new Error(r.status);\n  const c=await r.json();\n  if(VERSION&&c.version!==VERSION)return location.reload();   // neue Version des Dashboards\n  VERSION=c.version;\n}\nasync function loadKalender(){\n  const r=await fetch(api('/api/kalender'),{cache:'no-store'});if(!r.ok)throw new Error(r.status);\n  const t=await r.text();store.set('ics',t);setICS(t);\n}\nasync function loadWetter(){\n  const r=await fetch(api('/api/wetter'),{cache:'no-store'});if(!r.ok)throw new Error(r.status);\n  WETTER=await r.json();store.set('wetter',WETTER);renderWetter();\n}\nasync function loadFotos(){\n  const r=await fetch(api('/api/fotos'),{cache:'no-store'});if(!r.ok)throw new Error(r.status);\n  const first=!FOTOS.length;FOTOS=shuffle(await r.json());if(first)showFoto();\n}\nconst quiet=f=>()=>f().catch(e=>console.warn(e));\n\nif(DEMO){\n  const D=new Date(),ymd=x=>x.getFullYear()+pad(x.getMonth()+1)+pad(x.getDate());\n  const tod=ymd(D),tom=ymd(dayStart(D,1)),past=ymd(dayStart(D,-30));\n  setICS(['BEGIN:VCALENDAR',\n    `BEGIN:VEVENT\\nUID:a\\nDTSTART;TZID=Europe/Berlin:${past}T080000\\nDTEND;TZID=Europe/Berlin:${past}T081500\\nRRULE:FREQ=DAILY\\nSUMMARY:Tabletten nehmen\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:b\\nDTSTART;TZID=Europe/Berlin:${tod}T093000\\nDURATION:PT1H\\nSUMMARY:Pflegedienst kommt\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:c\\nDTSTART;TZID=Europe/Berlin:${past}T120000\\nRRULE:FREQ=DAILY\\nSUMMARY:Mittagessen\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:d\\nDTSTART;TZID=Europe/Berlin:${tod}T150000\\nSUMMARY:Anna kommt zum Kaffee\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:e\\nDTSTART;VALUE=DATE:${tod}\\nDTEND;VALUE=DATE:${tom}\\nSUMMARY:Lenas Geburtstag\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:g\\nDTSTART;TZID=Europe/Berlin:${past}T180000\\nDURATION:PT45M\\nRRULE:FREQ=DAILY\\nSUMMARY:Abendbrot und Tabletten\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:h\\nDTSTART;VALUE=DATE:${tom}\\nSUMMARY:Müllabfuhr\\nEND:VEVENT`,\n    `BEGIN:VEVENT\\nUID:f\\nDTSTART;TZID=Europe/Berlin:${tom}T100000\\nSUMMARY:Arzttermin bei Dr. Berger\\\\, Thomas fährt\\nEND:VEVENT`,\n    ...(Q.get('demo')==='voll'?[['0700','Aufstehen und waschen'],['0730','Frühstück'],['1000','Spaziergang mit Frau Yilmaz'],['1100','Fußpflege'],['1300','Mittagsruhe'],['1400','Gymnastik'],['1600','Telefonat mit Thomas'],['1630','Blumen gießen'],['1900','Tagesschau'],['2000','Abendtabletten']].map(([t,n],i)=>`BEGIN:VEVENT\\nUID:v${i}\\nDTSTART;TZID=Europe/Berlin:${tod}T${t}00\\nDURATION:PT20M\\nSUMMARY:${n}\\nEND:VEVENT`):[]),\n    'END:VCALENDAR'].join('\\n'));\n  WETTER={temp:Q.get('wt')?+Q.get('wt'):6,code:Q.get('wc')?+Q.get('wc'):2,tag:new Date().getHours()>=8&&new Date().getHours()<17,min:2,max:8};renderWetter();\n  FOTOS=['fruehling','sommer','herbst','winter'].map(n=>({url:`../../docs/demo-bilder/${n}.svg`}));showFoto();\n}else{\n  const t=store.get('ics');\n  if(t)setICS(t);\n  WETTER=store.get('wetter');renderWetter();\n  quiet(loadWetter)();setInterval(quiet(loadWetter),15*6e4);\n  quiet(loadConfig)();quiet(loadKalender)();quiet(loadFotos)();\n  setInterval(quiet(loadConfig),10*6e4);\n  setInterval(quiet(loadKalender),5*6e4);\n  setInterval(quiet(loadFotos),60*6e4);   // Foto-Links von iCloud laufen nach einigen Stunden ab\n}\nrender();\nsetInterval(render,15000);\n// Dauerbetrieb: Inhalt alle 10 Minuten um ein paar Pixel verschieben, nachts (23–6 Uhr) stark abdunkeln\nconst SHIFT=[[0,0],[6,4],[-5,6],[4,-5],[-6,-3],[3,7]];let si=0;\nfunction protect(){\n  const s=SHIFT[si++%SHIFT.length],h=new Date().getHours();\n  document.querySelector('.app').style.transform=`translate(${s[0]}px,${s[1]}px)`;\n  $('dim').style.opacity=(h>=23||h<6)?'.6':'0';\n}\nprotect();setInterval(protect,10*6e4);\nsetInterval(showFoto,45000);\n// Einmal pro Nacht frisch laden, damit Safari über Wochen stabil läuft\nsetInterval(()=>{const d=new Date();if(d.getHours()===3&&d.getMinutes()<5&&performance.now()>36e5)location.reload()},6e4);\n})();\n</script>\n</body>\n</html>\n";
const VERSION = "89e6d2b2d4";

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
