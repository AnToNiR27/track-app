// Track App – Gefühl, Heißhunger, Ort beim Essen und Zyklus
// Daten bleiben auf dem Handy:
//   track.mood  = [{id,date,time,feel:1–5,crave:0–3,want:[…],sit:[…],place,gave:true/false/null,note}]
//   track.cycle = {periods:[{start,end}], days:{"YYYY-MM-DD":[Beschwerden]}, on:true/false}
//   Tagebuch-Einträge bekommen optional das Feld place (Wo gegessen?).
// API: window.TrackMood.phase(date), .analyze(tage), .open()
(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const diff=(a,b)=>Math.round((parseDay(b)-parseDay(a))/864e5);
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const int=n=>Math.round(n).toLocaleString("de-DE");
const fmt=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const nowT=()=>{const d=new Date();return pad(d.getHours())+":"+pad(d.getMinutes())};
const uid=()=>"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

const FEEL=[["😣","sehr schlecht"],["🙁","schlecht"],["😐","okay"],["🙂","gut"],["😄","sehr gut"]];
const CRAVE=["Kein Heißhunger","Leicht","Mittel","Stark"];
const WANT=["Süßes","Salziges","Fettiges","Fast Food","Brot/Nudeln","Alkohol","Egal, einfach essen"];
const SIT=["Stress","Langeweile","Müde","Traurig/Frust","Wütend","Einsam","Feiern/Gesellschaft","Belohnung","Fernsehen/Handy","Nach dem Sport","Echter Hunger"];
const PLACES=["Zuhause","Arbeit/Schule","Unterwegs","Auto","Restaurant/Imbiss","Bei Freunden/Familie","Supermarkt","Sonstiges"];
const SYMPT=["Krämpfe","Blähbauch","Kopfschmerzen","Müde","Reizbar","Traurig","Brustspannen","Pickel","Heißhunger"];
// Kurze Tipps je Auslöser
const TIP={
  "Stress":"Bei Stress hilft oft 5 Minuten raus an die Luft, tief durchatmen oder ein Glas Wasser, bevor du zum Essen greifst.",
  "Langeweile":"Gegen Langeweile-Hunger: Snacks außer Sichtweite stellen und eine kleine Ersatz-Beschäftigung parat haben (Spaziergang, Anruf, Musik).",
  "Müde":"Müdigkeit macht Hunger. Mehr Schlaf ist hier der stärkste Hebel, kurzfristig hilft frische Luft oder ein Kaffee statt Süßem.",
  "Traurig/Frust":"Essen tröstet nur kurz. Schreib auf, was dich gerade belastet, oder sprich mit jemandem. Wenn es oft passiert, hol dir gern Unterstützung.",
  "Wütend":"Bei Wut hilft Bewegung besser als Essen: ein paar Minuten zügig gehen baut die Anspannung ab.",
  "Einsam":"Wenn Einsamkeit Hunger macht: jemanden anrufen oder schreiben hilft oft mehr als der Snack.",
  "Feiern/Gesellschaft":"Bei Treffen vorher etwas Eiweißreiches essen und dir ein Limit setzen, z. B. ein Teller, dann ist Schluss.",
  "Belohnung":"Belohn dich öfter mit etwas ohne Essen: neue Musik, ein Bad, eine Folge deiner Serie.",
  "Fernsehen/Handy":"Beim Fernsehen isst man unbemerkt mehr. Portion vorher auf einen Teller tun, Packung wegräumen.",
  "Nach dem Sport":"Hunger nach dem Sport ist normal. Plane eine eiweißreiche Mahlzeit direkt danach ein.",
  "Echter Hunger":"Echter Hunger ist ein gutes Zeichen. Achte darauf, dass deine Mahlzeiten genug Eiweiß und Ballaststoffe haben, dann hält es länger."
};
const PHASE={men:"Periode",fol:"Follikelphase",ovu:"Eisprung-Tage",lut:"Lutealphase",pms:"Tage vor der Periode"};

const moods=()=>(get("track.mood",[])||[]).filter(m=>m&&m.date);
const cyc=()=>Object.assign({periods:[],days:{}},get("track.cycle",{})||{});
const prof=()=>get("track.profile",null)||{};
const cycleOn=()=>{const c=get("track.cycle",{})||{};return c.on!=null?!!c.on:prof().sex==="w"};

/* ---------- Zyklus ---------- */
function cycleInfo(){
  const P=cyc().periods.filter(p=>p.start).sort((a,b)=>a.start.localeCompare(b.start));
  const lens=[];for(let i=1;i<P.length;i++){const l=diff(P[i-1].start,P[i].start);if(l>=18&&l<=45)lens.push(l)}
  const recent=lens.slice(-6),len=recent.length?Math.round(recent.reduce((a,b)=>a+b)/recent.length):28;
  const bl=P.filter(p=>p.end).map(p=>diff(p.start,p.end)+1).filter(x=>x>0&&x<12),bleed=bl.length?Math.round(bl.reduce((a,b)=>a+b)/bl.length):5;
  return{P,len,bleed,known:recent.length,irregular:recent.length>=3&&Math.max(...recent)-Math.min(...recent)>7};
}
function phase(date){
  const I=cycleInfo();const last=[...I.P].reverse().find(p=>p.start<=date);if(!last)return null;
  const day=diff(last.start,date)+1;if(day>I.len+15)return null;
  const end=last.end?diff(last.start,last.end)+1:I.bleed,ovu=I.len-14;
  const ph=day<=end?"men":day<ovu-1?"fol":day<=ovu+1?"ovu":day>I.len-5?"pms":"lut";
  return{day,ph,len:I.len,next:shift(last.start,I.len)};
}

/* ---------- Auswertung ---------- */
const tod=t=>{const h=num(String(t||"12").split(":")[0]);return h<5?"Nachts":h<11?"Morgens":h<14?"Mittags":h<18?"Nachmittags":h<22?"Abends":"Nachts"};
const WD=["So","Mo","Di","Mi","Do","Fr","Sa"];
function count(list,fn){const c={};list.forEach(x=>[].concat(fn(x)||[]).forEach(k=>{if(k)c[k]=(c[k]||0)+1}));return Object.entries(c).sort((a,b)=>b[1]-a[1])}
function analyze(n){
  const t=today(),from=shift(t,-(n-1)),M=moods().filter(m=>m.date>=from&&m.date<=t);
  const cr=M.filter(m=>num(m.crave)>0),strong=cr.filter(m=>num(m.crave)>=2);
  const gave=cr.filter(m=>m.gave===true).length,gaveKnown=cr.filter(m=>m.gave!=null).length;
  const feel=M.filter(m=>num(m.feel));const avgFeel=feel.length?feel.reduce((s,m)=>s+num(m.feel),0)/feel.length:0;
  // Kalorien je Tag
  const E=(get("track.entries",[])||[]).filter(e=>e.date>=from&&e.date<=t);const K={};E.forEach(e=>K[e.date]=(K[e.date]||0)+num(e.kcal));
  const dayFeel={};feel.forEach(m=>{(dayFeel[m.date]=dayFeel[m.date]||[]).push(num(m.feel))});
  const kBy=f=>{const ds2=Object.keys(dayFeel).filter(d=>K[d]&&f(dayFeel[d].reduce((a,b)=>a+b)/dayFeel[d].length));return ds2.length?{k:ds2.reduce((s,d)=>s+K[d],0)/ds2.length,n:ds2.length}:null};
  // Schlaf → Heißhunger am Tag danach
  let sleepLink=null;
  if(window.TrackHabits){const H=TrackHabits.habits(),grp={s:{d:0,c:0},l:{d:0,c:0}};
    for(let i=0;i<n;i++){const d=shift(t,-i),h=TrackHabits.sleepHours(H[d]);if(!h)continue;const g=h<7?grp.s:grp.l;g.d++;g.c+=cr.filter(m=>m.date===d).length}
    if(grp.s.d>=3&&grp.l.d>=3)sleepLink={short:grp.s.c/grp.s.d,long:grp.l.c/grp.l.d}}
  // Zyklus
  let cyc2=null;
  if(cycleOn()&&cycleInfo().P.length){const g={};for(let i=0;i<n;i++){const d=shift(t,-i),p=phase(d);if(!p)continue;const x=g[p.ph]||(g[p.ph]={d:0,c:0,k:0,kd:0});x.d++;x.c+=cr.filter(m=>m.date===d).length;if(K[d]){x.k+=K[d];x.kd++}}
    if(Object.keys(g).length>=2)cyc2=g}
  // Essorte
  const pl={};E.filter(e=>e.place).forEach(e=>{const x=pl[e.place]||(pl[e.place]={k:0,n:0});x.k+=num(e.kcal);x.n++});
  // Monate (für Jahr)
  const months=[];if(n>60){for(let i=11;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const key=ds(d).slice(0,7),mm=M.filter(m=>m.date.startsWith(key));const f=mm.filter(m=>num(m.feel));
    months.push({label:d.toLocaleDateString("de-DE",{month:"short"}),feel:f.length?f.reduce((s,m)=>s+num(m.feel),0)/f.length:0,crave:mm.filter(m=>num(m.crave)>0).length})}}
  return{n,M,cr,strong,gave,gaveKnown,avgFeel,sit:count(cr,m=>m.sit),place:count(cr,m=>m.place),want:count(cr,m=>m.want),time:count(cr,m=>tod(m.time)),wd:count(cr,m=>WD[parseDay(m.date).getDay()]),
    kLow:kBy(f=>f<=2.5),kHigh:kBy(f=>f>=3.5),sleepLink,cyc:cyc2,pl:Object.entries(pl).sort((a,b)=>b[1].k-a[1].k),months};
}

/* ---------- Styles ---------- */
const css=document.createElement("style");
css.textContent=`
.md-feel{display:flex;gap:6px;margin-top:6px}
.md-feel button{flex:1;padding:0;font-size:24px;min-height:52px}
.md-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.md-chips button{min-height:36px;font-size:14px;font-weight:500;padding:0 12px;border-radius:99px}
.md-feel button[aria-pressed=true],.md-chips button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
.md-sub{margin-top:14px;font-size:14px;color:var(--mute);font-weight:600}
.md-log{margin-top:12px}
.md-log div{display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--line);padding:8px 0;font-size:14px}
.md-log button{min-height:32px;font-size:13px;padding:0 10px;flex:none}
.md-hb{display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:6px 8px;align-items:center;font-size:14px;margin-top:8px}
.md-hb i{display:block;height:10px;border-radius:0 4px 4px 0;background:var(--tom)}
.md-hb b{font-weight:600;white-space:nowrap}
.md-seg{display:flex;gap:6px;margin-bottom:12px}.md-seg button{min-height:36px;font-size:14px;flex:1}
.md-seg button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
.md-ins{margin:10px 0 0;padding-left:20px}.md-ins li{margin:6px 0}
.md-cyc{background:var(--bg);border-radius:12px;padding:12px;margin-top:10px}
.md-cyc b{font:700 20px Sora,system-ui,sans-serif}
.md-months{display:flex;align-items:flex-end;gap:2px;height:80px;border-bottom:1px solid var(--line);margin-top:8px}
.md-months i{flex:1;background:var(--green);border-radius:4px 4px 0 0}
.md-ax{display:flex;justify-content:space-between;font-size:11px;color:var(--mute)}
`;
document.head.appendChild(css);

/* ---------- Tagebuch: Wie geht's dir? ---------- */
const card=document.createElement("div");card.className="card";card.id="mdCard";
let draft={feel:0,crave:0,want:[],sit:[],place:"",gave:null};
const curDay=()=>($("day")&&$("day").value)||today();
const chips=(key,list,multi)=>`<div class="md-chips" role="group">${list.map(x=>`<button data-k="${key}" data-v="${esc(x)}" aria-pressed="${multi?draft[key].includes(x):draft[key]===x}">${esc(x)}</button>`).join("")}</div>`;

function renderCard(){
  if(!card.isConnected)return;
  const d=curDay(),list=moods().filter(m=>m.date===d).sort((a,b)=>String(a.time).localeCompare(String(b.time)));
  const C=cyc(),on=cycleOn(),ph=on?phase(d):null,I=on?cycleInfo():null,sym=C.days[d]||[];
  const inPeriod=on&&I.P.some(p=>p.start<=d&&(p.end?p.end>=d:diff(p.start,d)<I.bleed));
  card.innerHTML=`<h2>Wie geht's dir?</h2>
  <p class="hint" style="margin-top:0">Trag ein, wie du dich fühlst und wann Heißhunger kommt. Der Coach findet daraus deine Muster.</p>
  <div class="md-sub">Stimmung</div>
  <div class="md-feel" role="group" aria-label="Stimmung">${FEEL.map((f,i)=>`<button data-feel="${i+1}" aria-pressed="${draft.feel===i+1}" aria-label="${f[1]}" title="${f[1]}">${f[0]}</button>`).join("")}</div>
  <div class="md-sub">Heißhunger?</div>
  <div class="md-chips">${CRAVE.map((c,i)=>`<button data-crave="${i}" aria-pressed="${draft.crave===i}">${c}</button>`).join("")}</div>
  ${draft.crave>0?`<div class="md-sub">Worauf?</div>${chips("want",WANT,true)}`:""}
  <div class="md-sub">${draft.crave>0?"Was war los? (mehrere möglich)":"Was ist gerade los? (optional)"}</div>${chips("sit",SIT,true)}
  <div class="md-sub">${draft.crave>0?"Wo kam der Hunger?":"Wo bist du?"}</div>${chips("place",PLACES,false)}
  ${draft.crave>0?`<div class="md-sub">Hast du nachgegeben?</div><div class="md-chips"><button data-gave="1" aria-pressed="${draft.gave===true}">Ja</button><button data-gave="0" aria-pressed="${draft.gave===false}">Nein, widerstanden</button></div>`:""}
  <div class="row"><div><label for="mdT">Uhrzeit</label><input id="mdT" type="time" value="${d===today()?nowT():"12:00"}"></div><div><label for="mdN">Notiz (optional)</label><input id="mdN" placeholder="z. B. Streit mit Chef"></div></div>
  <div class="btns"><button class="pri" data-save="1">Speichern</button></div>
  <div class="md-log">${list.map(m=>`<div><span>${esc(m.time)} · ${m.feel?FEEL[m.feel-1][0]+" ":""}${m.crave?"Heißhunger "+esc(CRAVE[m.crave].toLowerCase())+(m.want&&m.want.length?" auf "+esc(m.want.join(", ")):""):""}${m.sit&&m.sit.length?" · "+esc(m.sit.join(", ")):""}${m.place?" · "+esc(m.place):""}${m.gave===true?" · nachgegeben":m.gave===false?" · widerstanden 💪":""}${m.note?" · „"+esc(m.note)+"“":""}</span><button data-del="${esc(m.id)}" aria-label="Eintrag löschen">Löschen</button></div>`).join("")}</div>
  <details style="margin-top:14px"${on?" open":""}><summary>Zyklus${on?"":" (für Frauen, hier einschalten)"}</summary>
   ${on?`<div class="md-cyc">${ph?`<div>Zyklustag <b>${ph.day}</b> · ${esc(PHASE[ph.ph])}</div><div class="hint" style="margin-top:4px">Nächste Periode etwa am ${parseDay(ph.next).toLocaleDateString("de-DE",{day:"numeric",month:"long"})} · Ø Zyklus ${I.len} Tage${I.known?"":" (Standardwert, wird mit deinen Daten genauer)"}${I.irregular?" · Dein Zyklus schwankt stark, die Vorhersage ist ungenau.":""}</div>`:`<div class="hint" style="margin-top:0">Noch keine Periode eingetragen.</div>`}</div>
   <div class="btns">${inPeriod?`<button data-pend="1">Periode an diesem Tag zu Ende</button>`:`<button class="pri" data-pstart="1">Periode hat an diesem Tag begonnen</button>`}</div>
   <div class="md-sub">Beschwerden an diesem Tag</div>
   <div class="md-chips">${SYMPT.map(x=>`<button data-sym="${esc(x)}" aria-pressed="${sym.includes(x)}">${esc(x)}</button>`).join("")}</div>
   ${I.P.length?`<div class="md-log">${I.P.slice(-4).reverse().map(p=>`<div><span>Periode ab ${parseDay(p.start).toLocaleDateString("de-DE")}${p.end?" bis "+parseDay(p.end).toLocaleDateString("de-DE"):""}</span><button data-pdel="${esc(p.start)}">Löschen</button></div>`).join("")}</div>`:""}
   <p class="hint">Gut zu wissen: In den Tagen vor der Periode sind Heißhunger und 0,5–2 kg mehr auf der Waage (Wasser) normal. Der Körper verbraucht in dieser Phase auch etwas mehr Energie.</p>
   <div class="btns"><button data-cyc="0">Zyklus-Tracking ausschalten</button></div>`
   :`<div class="btns"><button data-cyc="1">Zyklus-Tracking einschalten</button></div>`}
  </details>`;
}
card.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const d=curDay();
  if(b.dataset.feel){draft.feel=draft.feel===+b.dataset.feel?0:+b.dataset.feel}
  else if(b.dataset.crave!=null){draft.crave=+b.dataset.crave;if(!draft.crave){draft.want=[];draft.gave=null}}
  else if(b.dataset.k){const k=b.dataset.k,v=b.dataset.v;if(Array.isArray(draft[k]))draft[k]=draft[k].includes(v)?draft[k].filter(x=>x!==v):draft[k].concat(v);else draft[k]=draft[k]===v?"":v}
  else if(b.dataset.gave!=null){draft.gave=b.dataset.gave==="1"}
  else if(b.dataset.save){
    if(!draft.feel&&!draft.crave&&!draft.sit.length){b.textContent="Erst Stimmung oder Heißhunger wählen";setTimeout(()=>b.textContent="Speichern",1800);return}
    const all=get("track.mood",[])||[];all.push({id:uid(),date:d,time:$("mdT").value||nowT(),feel:draft.feel||null,crave:draft.crave,want:draft.want,sit:draft.sit,place:draft.place,gave:draft.crave?draft.gave:null,note:$("mdN").value.trim(),createdAt:Date.now()});
    put("track.mood",all);draft={feel:0,crave:0,want:[],sit:[],place:"",gave:null};window.dispatchEvent(new CustomEvent("track:mood"));
  }
  else if(b.dataset.del){put("track.mood",(get("track.mood",[])||[]).filter(m=>m.id!==b.dataset.del))}
  else if(b.dataset.cyc!=null){const c=cyc();c.on=b.dataset.cyc==="1";put("track.cycle",c)}
  else if(b.dataset.pstart){const c=cyc();if(!c.periods.some(p=>p.start===d))c.periods.push({start:d});c.periods.sort((a,b)=>a.start.localeCompare(b.start));put("track.cycle",c)}
  else if(b.dataset.pend){const c=cyc(),p=[...c.periods].reverse().find(p=>p.start<=d);if(p)p.end=d;put("track.cycle",c)}
  else if(b.dataset.pdel){const c=cyc();c.periods=c.periods.filter(p=>p.start!==b.dataset.pdel);put("track.cycle",c)}
  else if(b.dataset.sym){const c=cyc(),s=c.days[d]||[];c.days[d]=s.includes(b.dataset.sym)?s.filter(x=>x!==b.dataset.sym):s.concat(b.dataset.sym);if(!c.days[d].length)delete c.days[d];put("track.cycle",c)}
  else return;
  renderCard();
});

/* ---------- Tagebuch-Eintrag: Wo gegessen? ---------- */
function addPlaceField(){
  const fm=$("fM");if(!fm||$("fPlace"))return;
  const wrap=document.createElement("div");
  wrap.innerHTML=`<label for="fPlace">Wo gegessen? (optional)</label><select id="fPlace"><option value="">–</option>${PLACES.map(p=>`<option>${esc(p)}</option>`).join("")}</select>`;
  const host=fm.parentElement;host.parentElement.insertBefore(wrap,host.nextSibling);
}

/* ---------- Coach: Muster-Analyse ---------- */
const an=document.createElement("div");an.className="card";an.id="mdAnalysis";
let span=7;
const hbars=(rows,total,fmtv)=>{const max=Math.max(...rows.map(r=>r[1]),1);return `<div class="md-hb">${rows.map(r=>`<span>${esc(r[0])}</span><i style="width:${Math.max(2,r[1]/max*100)}%" title="${esc(r[0]+": "+fmtv(r[1]))}"></i><b>${esc(fmtv(r[1]))}</b>`).join("")}</div>`};
function renderAnalysis(){
  if(!an.isConnected)return;
  const A=analyze(span),pct=v=>A.cr.length?Math.round(v/A.cr.length*100)+" %":v;
  const ins=[];
  if(A.cr.length){
    if(A.sit.length){const [s,c]=A.sit[0];ins.push("Dein Heißhunger kommt am häufigsten bei „"+s+"“ ("+Math.round(c/A.cr.length*100)+" % der Fälle). "+(TIP[s]||""))}
    if(A.place.length&&A.place[0][1]>=2)ins.push("Der häufigste Ort ist „"+A.place[0][0]+"“. Dort hilft es, gesunde Snacks griffbereit zu haben und Süßes gar nicht erst zu lagern.");
    if(A.time.length&&A.time[0][1]>=2)ins.push("Die kritische Tageszeit ist „"+A.time[0][0]+"“. Plane genau davor eine sättigende Mahlzeit mit Eiweiß ein.");
    if(A.gaveKnown>=3)ins.push("Du hast "+(A.gaveKnown-A.gave)+" von "+A.gaveKnown+" Heißhunger-Momenten widerstanden"+(A.gave/A.gaveKnown<0.5?". Stark!":". Jedes Mal Widerstehen trainiert die Gewohnheit."));
  }
  if(A.kLow&&A.kHigh&&A.kLow.n>=2&&A.kHigh.n>=2){const dk=A.kLow.k-A.kHigh.k;if(Math.abs(dk)>=150)ins.push("An Tagen mit schlechter Stimmung isst du im Schnitt "+int(Math.abs(dk))+" kcal "+(dk>0?"mehr":"weniger")+" als an guten Tagen.")}
  if(A.sleepLink&&A.sleepLink.short>A.sleepLink.long*1.3&&A.sleepLink.short>0.3)ins.push("Nach Nächten unter 7 Stunden hast du deutlich öfter Heißhunger ("+fmt(A.sleepLink.short)+" statt "+fmt(A.sleepLink.long)+" Mal pro Tag). Mehr Schlaf hilft direkt gegen Heißhunger.");
  if(A.cyc){const g=A.cyc,rate=p=>g[p]&&g[p].d?g[p].c/g[p].d:null,pms=rate("pms"),fol=rate("fol");
    if(pms!=null&&fol!=null&&pms>fol*1.3&&pms>0.2)ins.push("In den Tagen vor deiner Periode hast du öfter Heißhunger als in der Follikelphase. Das ist hormonell normal. Plane in dieser Zeit bewusst eine kleine Extra-Portion (ca. 100–200 kcal) ein, statt dich zu verbieten.")}
  if(A.pl.length>=2){const [p,x]=A.pl[0];ins.push("Die meisten Kalorien isst du am Ort „"+p+"“ ("+int(x.k)+" kcal in diesem Zeitraum).")}
  if(!A.M.length)ins.push("Noch keine Einträge in diesem Zeitraum. Trag im Tagebuch unter „Wie geht's dir?“ ein, wie du dich fühlst und wann Heißhunger kommt. Nach 1–2 Wochen siehst du hier deine Muster.");
  const cycRows=A.cyc?["men","fol","ovu","lut","pms"].filter(p=>A.cyc[p]).map(p=>[PHASE[p],A.cyc[p].c/A.cyc[p].d]):[];
  an.innerHTML=`<h2>Deine Muster</h2>
  <div class="md-seg" role="group" aria-label="Zeitraum">${[[7,"Woche"],[30,"Monat"],[365,"Jahr"]].map(([n,l])=>`<button data-span="${n}" aria-pressed="${span===n}">${l}</button>`).join("")}</div>
  <div class="hb-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px">
   <div style="border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)">Ø Stimmung<span style="display:block;font:600 18px Figtree,sans-serif;color:var(--ink)">${A.avgFeel?FEEL[Math.round(A.avgFeel)-1][0]+" "+fmt(A.avgFeel)+" / 5":"–"}</span></div>
   <div style="border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)">Heißhunger<span style="display:block;font:600 18px Figtree,sans-serif;color:var(--ink)">${A.cr.length}× (${A.strong.length}× stark)</span></div>
   <div style="border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)">Widerstanden<span style="display:block;font:600 18px Figtree,sans-serif;color:var(--ink)">${A.gaveKnown?(A.gaveKnown-A.gave)+" von "+A.gaveKnown:"–"}</span></div>
  </div>
  <ul class="md-ins">${ins.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
  ${A.sit.length?`<div class="md-sub">Heißhunger nach Situation</div>${hbars(A.sit.slice(0,6),A.cr.length,pct)}`:""}
  ${A.place.length?`<div class="md-sub">Wo der Hunger kam</div>${hbars(A.place.slice(0,5),A.cr.length,pct)}`:""}
  ${A.want.length?`<div class="md-sub">Worauf</div>${hbars(A.want.slice(0,5),A.cr.length,pct)}`:""}
  ${A.cr.length>=3?`<div class="md-sub">Tageszeit</div>${hbars(A.time,A.cr.length,pct)}`:""}
  ${span>=30&&A.cr.length>=5?`<div class="md-sub">Wochentag</div>${hbars(A.wd,A.cr.length,v=>v+"×")}`:""}
  ${cycRows.length>=2?`<div class="md-sub">Heißhunger pro Tag nach Zyklusphase</div>${hbars(cycRows,0,v=>fmt(v)+"×")}`:""}
  ${A.pl.length?`<div class="md-sub">Kalorien nach Essort</div>${hbars(A.pl.slice(0,5).map(([p,x])=>[p,x.k]),0,v=>int(v)+" kcal")}`:""}
  ${span===365&&A.months.some(m=>m.feel)?`<div class="md-sub">Stimmung pro Monat</div><div class="md-months" role="img" aria-label="Durchschnittliche Stimmung pro Monat">${A.months.map(m=>`<i style="height:${m.feel/5*100}%" title="${esc(m.label+": "+(m.feel?fmt(m.feel)+" / 5":"keine Einträge")+", "+m.crave+"× Heißhunger")}"></i>`).join("")}</div><div class="md-ax"><span>${esc(A.months[0].label)}</span><span>${esc(A.months[11].label)}</span></div>`:""}`;
}
an.addEventListener("click",e=>{const b=e.target.closest("[data-span]");if(b){span=+b.dataset.span;renderAnalysis()}});

/* ---------- Einhängen ---------- */
function mount(){
  const dia=$("v-diary");
  if(dia&&!card.isConnected){const after=$("hbStats")||$("hbCard")||dia.querySelector(".card");if(after&&after.nextSibling)dia.insertBefore(card,after.nextSibling);else dia.appendChild(card)}
  const co=$("v-coach");
  if(co&&!an.isConnected){const w=$("cxWeek");if(w&&w.nextSibling)co.insertBefore(an,w.nextSibling);else co.appendChild(an)}
  addPlaceField();renderCard();renderAnalysis();
  const dk=$("dayK");if(dk)new MutationObserver(()=>{renderCard()}).observe(dk,{childList:true,characterData:true,subtree:true});
}
let lastDay="";
window.addEventListener("track:view",e=>{mount();if(e.detail==="diary"){if(curDay()!==lastDay)renderCard();lastDay=curDay()}if(e.detail==="coach")renderAnalysis()});
window.addEventListener("track:mood",()=>renderAnalysis());
window.addEventListener("storage",e=>{if(/^track\.(mood|cycle)/.test(e.key||"")){renderCard();renderAnalysis()}});

window.TrackMood={phase,analyze,cycleOn,open(){if(window.TrackApp)TrackApp.view("diary");setTimeout(()=>card.scrollIntoView({behavior:"smooth"}),60)}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
