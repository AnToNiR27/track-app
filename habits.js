// Track App – Alkohol, Rauchen/Snus und Schlaf
// Alkohol wird als normaler Tagebuch-Eintrag gespeichert (track.entries, source "Alkohol"), damit die kcal überall mitzählen.
// Rauchen, Snus und Schlaf: localStorage "track.habits" = { "YYYY-MM-DD": {cig, snus, bed:"23:15", wake:"07:00", sleep:Stunden, q:1–5} }
// Einstellungen (Preise): "track.habits.cfg". API: window.TrackHabits.summary(tage) für den Coach.
(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)&&n>=0?n:0};
const int=n=>Math.round(n).toLocaleString("de-DE");
const fmt=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const hm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+" h"+(m%60?" "+(m%60)+" min":"")};
const eur=n=>n.toLocaleString("de-DE",{style:"currency",currency:"EUR",maximumFractionDigits:n>=100?0:2});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const nowT=()=>{const d=new Date();return pad(d.getHours())+":"+pad(d.getMinutes())};
const ETH=0.789,STD=10; // g Alkohol pro ml reinem Alkohol; 1 Standardglas ≈ 10 g Alkohol

// [Name, ml, % vol, kcal pro 100 ml] – typische Werte, Marken können abweichen
const DRINKS=[["Bier 0,5 l",500,5,42],["Bier 0,33 l",330,5,42],["Weizen 0,5 l",500,5.4,45],["Radler 0,5 l",500,2.5,40],["Alkoholfreies Bier 0,5 l",500,0.4,25],
["Rotwein 0,2 l",200,13,85],["Weißwein 0,2 l",200,11.5,80],["Sekt 0,1 l",100,11,85],["Schnaps 2 cl",20,40,230],["Longdrink 0,3 l (4 cl + Cola/Energy)",300,5.3,67],["Cocktail 0,3 l",300,12,85]];

const habits=()=>get("track.habits",{})||{};
const cfg=()=>{const c=Object.assign({cigPack:9,cigPer:20,snusCan:3.99,snusPer:30},get("track.habits.cfg",{})||{});if(c.snusCan===7&&c.snusPer===20){c.snusCan=3.99;c.snusPer=30}return c};
function setDay(d,patch){const H=habits();H[d]=Object.assign({},H[d]||{},patch);Object.keys(H[d]).forEach(k=>{if(H[d][k]===null)delete H[d][k]});put("track.habits",H);window.dispatchEvent(new CustomEvent("track:habits"))}

/* ---------- Alkohol aus dem Tagebuch ---------- */
const volOf=e=>e.alcVol!=null?num(e.alcVol):(()=>{const m=String(e.name||"").match(/\((\d+(?:[.,]\d+)?)\s?%\)/);return m?num(m[1]):0})();
const isAlc=e=>e&&(e.source==="Alkohol"||e.alcVol!=null);
const alcG=e=>num(e.grams)*volOf(e)/100*ETH;
function alcByDay(){
  const m={};(get("track.entries",[])||[]).filter(isAlc).forEach(e=>{const d=m[e.date]||(m[e.date]={g:0,k:0,n:0});d.g+=alcG(e);d.k+=num(e.kcal);d.n++});return m;
}
function addDrink(name,ml,vol,k100,date){
  const e=get("track.entries",[])||[],now=Date.now(),kAlc=ml*vol/100*ETH*7;
  const same=e.find(x=>isAlc(x)&&x.date===date&&x.name==="🍺 "+name+" ("+fmt(vol)+" %)");
  if(same&&window.TrackApp&&TrackApp.changeQty){TrackApp.changeQty(same.id,1);return}
  if(!k100)k100=ml?kAlc/ml*100:0;
  const c100=Math.max(0,(k100-kAlc/ml*100)/4);
  e.push({id:"e"+now.toString(36)+Math.random().toString(36).slice(2,6),name:"🍺 "+name+" ("+fmt(vol)+" %)",grams:ml,kcal100:Math.round(k100*10)/10,p100:0,c100:Math.round(c100*10)/10,f100:0,kcal:Math.round(k100*ml/100),
    date,time:date===today()?nowT():"20:00",meal:"Snack",source:"Alkohol",alcVol:vol,createdAt:now,updatedAt:now});
  put("track.entries",e);
  if(window.TrackApp&&TrackApp.reloadEntries)TrackApp.reloadEntries();
  window.dispatchEvent(new CustomEvent("track:habits"));
}

/* ---------- Schlaf ---------- */
function sleepHours(h){
  if(!h)return 0;if(num(h.sleep))return num(h.sleep);
  if(h.bed&&h.wake){const [a,b]=h.bed.split(":").map(Number),[c,d]=h.wake.split(":").map(Number);let m=(c*60+d)-(a*60+b);if(m<=0)m+=1440;return m/60}
  return 0;
}

/* ---------- Auswertung ---------- */
function range(end,n){return [...Array(n)].map((_,i)=>shift(end,-(n-1-i)))}
function monthDays(y,m){const out=[],d=new Date(y,m,1);while(d.getMonth()===m){out.push(ds(d));d.setDate(d.getDate()+1)}return out}
function summary(n){
  n=n||7;const t=today(),days=range(t,n),H=habits(),A=alcByDay();
  const sl=days.map(d=>sleepHours(H[d])).filter(Boolean);
  const cig=days.map(d=>num(H[d]&&H[d].cig)),snus=days.map(d=>num(H[d]&&H[d].snus));
  const loggedSmoke=days.filter(d=>H[d]&&(H[d].cig!=null||H[d].snus!=null)).length;
  return{days:n,alcG:days.reduce((s,d)=>s+(A[d]?A[d].g:0),0),alcK:days.reduce((s,d)=>s+(A[d]?A[d].k:0),0),alcDays:days.filter(d=>A[d]&&A[d].g>=1).length,
    sleepAvg:sl.length?sl.reduce((a,b)=>a+b)/sl.length:0,sleepN:sl.length,shortNights:sl.filter(h=>h<7).length,lastSleep:sleepHours(H[t]),
    cig:cig.reduce((a,b)=>a+b,0),snus:snus.reduce((a,b)=>a+b,0),smokeLogged:loggedSmoke,usesNicotine:Object.values(H).some(h=>num(h.cig)||num(h.snus)),todayLogged:!!(H[t]&&(sleepHours(H[t])||H[t].cig!=null||H[t].snus!=null))};
}

/* ---------- Oberfläche ---------- */
const css=document.createElement("style");
css.textContent=`
.hb-tabs{display:flex;gap:6px;margin:0 0 12px;flex-wrap:wrap}
.hb-tabs button{min-height:38px;font-size:14px}
.hb-tabs button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
.hb-count{display:flex;align-items:center;gap:12px;margin-top:10px}
.hb-count b{font:700 34px 'Source Serif 4',Georgia,system-ui,sans-serif;min-width:56px;text-align:center}
.hb-count button{width:52px;font-size:22px;padding:0}
.hb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:12px}
.hb-grid div{border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)}
.hb-grid span{display:block;font:600 18px Inter,sans-serif;color:var(--ink);white-space:nowrap}
.hb-chart{margin-top:14px}
.hb-chart h3{font-size:14px;margin:0 0 6px;color:var(--ink)}
.hb-bars{position:relative;display:flex;align-items:flex-end;gap:2px;height:90px;border-bottom:1px solid var(--line)}
.hb-bars i{flex:1;background:var(--tom);border-radius:4px 4px 0 0;min-height:0;position:relative}
.hb-bars i.ok{background:#2e8b57}.hb-bars i.short{background:#d9822b}
.hb-bars i:hover,.hb-bars i:focus{outline:2px solid var(--ink);outline-offset:1px}
.hb-ref{position:absolute;left:0;right:0;border-top:1px dashed var(--mute);pointer-events:none}
.hb-ref span{position:absolute;right:0;top:-17px;font-size:11px;color:var(--mute);background:var(--card);padding:0 3px}
.hb-axis{display:flex;justify-content:space-between;font-size:11px;color:var(--mute);margin-top:3px}
.hb-tip{font-size:13px;color:var(--mute);min-height:1.3em;margin-top:4px}
.hb-facts{margin:8px 0 0;padding-left:20px;font-size:14px}.hb-facts li{margin:5px 0}
.hb-drinks{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.hb-drinks button{min-height:38px;font-size:14px;font-weight:500}
`;
document.head.appendChild(css);

const card=document.createElement("div");
card.className="card";card.id="hbCard";
card.innerHTML=`<h2>Alkohol, Rauchen und Schlaf</h2>
<p class="hint" style="margin-top:0" id="hbDay"></p>
<div class="hb-tabs" role="group" aria-label="Bereich">
  <button data-tab="alc" aria-pressed="true">🍺 Alkohol</button><button data-tab="smoke" aria-pressed="false">🚬 Rauchen / Snus</button><button data-tab="sleep" aria-pressed="false">😴 Schlaf</button>
</div>
<div id="hbBody"></div>`;
const statCard=document.createElement("div");
statCard.className="card";statCard.id="hbStats";

function mount(){
  const sec=$("v-diary");if(!sec||$("hbCard"))return;
  const first=sec.querySelector(".card");
  if(first&&first.nextSibling)sec.insertBefore(card,first.nextSibling);else sec.appendChild(card);
  sec.insertBefore(statCard,card.nextSibling);
  const dk=$("dayK");if(dk)new MutationObserver(render).observe(dk,{childList:true,characterData:true,subtree:true});
  const di=$("day");if(di)di.addEventListener("change",render);
  render();
}
let tab="alc";
const curDay=()=>($("day")&&$("day").value)||today();

function bars(vals,labels,opts){
  const max=Math.max(opts.ref||0,...vals,0.0001)*1.1;
  const ref=opts.ref?`<div class="hb-ref" style="bottom:${opts.ref/max*100}%"><span>${esc(opts.refLabel)}</span></div>`:"";
  return `<div class="hb-chart"><h3>${esc(opts.title)}</h3><div class="hb-bars" role="img" aria-label="${esc(opts.title)}">${ref}${vals.map((v,i)=>`<i tabindex="0" class="${opts.ok?(opts.ok(v)?"ok":"short"):""}" style="height:${v/max*100}%" data-tip="${esc(labels[i]+": "+opts.fmt(v))}" title="${esc(labels[i]+": "+opts.fmt(v))}"></i>`).join("")}</div>
  <div class="hb-axis"><span>${esc(labels[0])}</span><span>${esc(labels[labels.length-1])}</span></div><div class="hb-tip" aria-live="polite"></div></div>`;
}
const shortD=d=>parseDay(d).toLocaleDateString("de-DE",{day:"numeric",month:"numeric"});
const monthName=(y,m)=>new Date(y,m,1).toLocaleDateString("de-DE",{month:"long"});

function render(){
  if(!$("hbBody"))return;
  const d=curDay(),H=habits(),h=H[d]||{},C=cfg(),t=today();
  $("hbDay").textContent="Für "+(d===t?"heute":parseDay(d).toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"}))+". Tag oben wechseln zum Nachtragen.";
  card.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===tab));
  const A=alcByDay(),a=A[d]||{g:0,k:0,n:0};
  const now=new Date(),y=now.getFullYear(),m=now.getMonth(),md=monthDays(y,m).filter(x=>x<=t),pm=monthDays(m?y:y-1,m?m-1:11);
  let body="",stats="";
  if(tab==="alc"){
    body=`<div class="hb-grid"><div>Getränke<span>${a.n}</span></div><div>Reiner Alkohol<span>${fmt(a.g)} g</span></div><div>Standardgläser<span>${fmt(a.g/STD)}</span></div><div>Kalorien (zählen mit)<span>${int(a.k)} kcal</span></div></div>
    ${(()=>{const L=(get("track.entries",[])||[]).filter(e=>isAlc(e)&&e.date===d).sort((x,y)=>String(x.time).localeCompare(String(y.time)));return L.length?`<div class="md-log" style="margin-top:10px">${L.map(e=>`<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;border-top:1px solid var(--line);padding:8px 0;font-size:14px"><span>${esc(String(e.name).replace(/^🍺 /,""))}<br><small style="color:var(--mute)">${int(e.kcal)} kcal</small></span><span style="display:flex;align-items:center;gap:4px;flex:none"><button data-qd="${esc(e.id)}" data-q="-1" aria-label="Eins weniger" style="width:40px;padding:0;font-size:20px">−</button><b style="min-width:22px;text-align:center">${e.qty||1}</b><button data-qd="${esc(e.id)}" data-q="1" aria-label="Eins mehr" style="width:40px;padding:0;font-size:20px">+</button></span></div>`).join("")}</div>`:""})()}
    <p class="hint">Tippe auf ein Getränk, um es einzutragen. Es zählt zu deinen Kalorien. Mit + und − rechts änderst du die Anzahl, bei 1 und − ist es weg.</p>
    <div class="hb-drinks">${DRINKS.map((x,i)=>`<button data-drink="${i}">${esc(x[0])}</button>`).join("")}</div>
    <details style="margin-top:12px"><summary>Eigenes Getränk</summary>
      <div class="row"><div><label for="hbN">Name</label><input id="hbN" placeholder="z. B. Aperol Spritz"></div><div><label for="hbMl">Menge (ml)</label><input id="hbMl" type="number" inputmode="decimal" placeholder="200"></div>
      <div><label for="hbV">Alkohol % vol</label><input id="hbV" type="number" inputmode="decimal" placeholder="11"></div><div><label for="hbK">kcal / 100 ml (optional)</label><input id="hbK" type="number" inputmode="decimal"></div></div>
      <div class="btns"><button class="pri" data-own="1">Eintragen</button></div></details>`;
    const sum=ds2=>ds2.reduce((s,x)=>({g:s.g+(A[x]?A[x].g:0),k:s.k+(A[x]?A[x].k:0),n:s.n+(A[x]?A[x].n:0),dry:s.dry+(A[x]&&A[x].g>=1?0:1)}),{g:0,k:0,n:0,dry:0});
    const M=sum(md),P=sum(pm),last30=range(t,30);
    const diff=P.g?Math.round((M.g/md.length-P.g/pm.length)/(P.g/pm.length)*100):null;
    stats=`<h2>Alkohol im ${esc(monthName(y,m))}</h2>
    <div class="hb-grid"><div>Reiner Alkohol<span>${int(M.g)} g</span></div><div>Standardgläser<span>${fmt(M.g/STD)}</span></div><div>Getränke<span>${M.n}</span></div><div>Kalorien aus Alkohol<span>${int(M.k)} kcal</span></div><div>Tage ohne Alkohol<span>${M.dry} von ${md.length}</span></div><div>${esc(monthName(m?y:y-1,m?m-1:11))}<span>${int(P.g)} g</span></div></div>
    ${diff!=null?`<p class="hint">Pro Tag gerechnet ${diff<=0?Math.abs(diff)+" % weniger":diff+" % mehr"} als im Vormonat.${M.k>=500?" Die Alkohol-Kalorien diesen Monat entsprechen etwa "+fmt(M.k/7700*1000)+" g Körperfett.":""}</p>`:""}
    ${bars(last30.map(x=>A[x]?A[x].g:0),last30.map(shortD),{title:"Gramm Alkohol pro Tag, letzte 30 Tage",fmt:v=>fmt(v)+" g ("+fmt(v/STD)+" Standardgläser)"})}
    <details><summary>Was Alkohol mit deinem Körper macht</summary><ul class="hb-facts">
      <li>1 g Alkohol hat 7 kcal, fast so viel wie Fett. Ein halber Liter Bier hat rund 200 kcal.</li>
      <li>Solange Alkohol abgebaut wird, verbrennt der Körper kaum Fett. Dazu kommt oft Heißhunger.</li>
      <li>Alkohol stört den Tiefschlaf und bremst die Muskelreparatur nach dem Training.</li>
      <li>Laut Deutscher Gesellschaft für Ernährung (2024) gibt es keine gesundheitlich unbedenkliche Menge. Schon kleine Mengen erhöhen u. a. das Krebsrisiko. Weniger ist immer besser.</li>
      <li>1 Standardglas ≈ 10 g reiner Alkohol (z. B. 0,25 l Bier, 0,1 l Wein, 2 cl Schnaps).</li></ul></details>`;
  }else if(tab==="smoke"){
    const cig=num(h.cig),snus=num(h.snus);
    body=`<div class="row" style="margin-top:0"><div><label>Zigaretten</label><div class="hb-count"><button data-cnt="cig" data-d="-1" aria-label="Eine Zigarette weniger">−</button><b>${cig}</b><button data-cnt="cig" data-d="1" aria-label="Eine Zigarette mehr">+</button></div></div>
      <div><label>Snus / Nikotinbeutel</label><div class="hb-count"><button data-cnt="snus" data-d="-1" aria-label="Einen Beutel weniger">−</button><b>${snus}</b><button data-cnt="snus" data-d="1" aria-label="Einen Beutel mehr">+</button></div></div></div>
      <div class="btns"><button data-zero="1">Heute rauchfrei ✓</button>${h.cig!=null||h.snus!=null?`<button data-rmsmoke="1">Eintrag löschen</button>`:""}</div>
      <details style="margin-top:12px"><summary>Preise einstellen</summary><div class="row">
        <div><label for="hbCp">Preis Schachtel (€)</label><input id="hbCp" type="number" inputmode="decimal" value="${C.cigPack}"></div><div><label for="hbCn">Zigaretten pro Schachtel</label><input id="hbCn" type="number" inputmode="numeric" value="${C.cigPer}"></div>
        <div><label for="hbSp">Preis Dose Snus (€)</label><input id="hbSp" type="number" inputmode="decimal" value="${C.snusCan}"></div><div><label for="hbSn">Beutel pro Dose</label><input id="hbSn" type="number" inputmode="numeric" value="${C.snusPer}"></div></div></details>`;
    const cost=(c,s)=>c*C.cigPack/Math.max(1,C.cigPer)+s*C.snusCan/Math.max(1,C.snusPer);
    const tot=ds2=>ds2.reduce((s,x)=>({c:s.c+num(H[x]&&H[x].cig),s:s.s+num(H[x]&&H[x].snus),free:s.free+(H[x]&&H[x].cig!=null&&!num(H[x].cig)&&!num(H[x].snus)?1:0)}),{c:0,s:0,free:0});
    const M=tot(md),P=tot(pm),l30=range(t,30),T30=tot(l30),perDay=cost(T30.c,T30.s)/30;
    stats=`<h2>Rauchen und Snus im ${esc(monthName(y,m))}</h2>
    <div class="hb-grid"><div>Zigaretten<span>${int(M.c)}</span></div><div>Snus-Beutel<span>${int(M.s)}</span></div><div>Ø pro Tag (30 Tage)<span>${fmt(T30.c/30)} Zig. · ${fmt(T30.s/30)} Snus</span></div><div>Kosten diesen Monat<span>${eur(cost(M.c,M.s))}</span></div><div>Hochgerechnet aufs Jahr<span>${eur(perDay*365)}</span></div><div>Rauchfreie Tage<span>${M.free}</span></div></div>
    ${P.c+P.s?`<p class="hint">Vormonat: ${int(P.c)} Zigaretten, ${int(P.s)} Beutel.</p>`:""}
    ${bars(l30.map(x=>num(H[x]&&H[x].cig)+num(H[x]&&H[x].snus)),l30.map(shortD),{title:"Zigaretten + Snus-Beutel pro Tag, letzte 30 Tage",fmt:v=>int(v)+" Stück"})}
    <details><summary>Was Rauchen und Snus mit deinem Körper machen</summary><ul class="hb-facts">
      <li><b>Rauchen:</b> Kohlenmonoxid bindet an die roten Blutkörperchen, deine Muskeln bekommen weniger Sauerstoff. Ausdauer und Erholung leiden spürbar.</li>
      <li>Rauchen schädigt Lunge, Gefäße und Herz und ist der größte vermeidbare Krebs-Risikofaktor.</li>
      <li><b>Snus / Nikotinbeutel:</b> Nikotin erhöht Puls und Blutdruck und macht schnell abhängig. Studien zeigen steifere Gefäße bei regelmäßiger Nutzung.</li>
      <li>Snus schadet Zahnfleisch und Mundschleimhaut (Zahnfleischrückgang, weiße Stellen). Es ist weniger schädlich für die Lunge als Rauchen, aber nicht harmlos.</li>
      <li><b>Aufhören lohnt sich sofort:</b> Nach 20 Minuten sinken Puls und Blutdruck, nach 12 Stunden ist das Kohlenmonoxid aus dem Blut, nach 2–12 Wochen werden Kreislauf und Lunge besser, nach 1 Jahr halbiert sich das Herzinfarkt-Risiko.</li>
      <li>Hilfe beim Aufhören, kostenlos: Rauchfrei-Telefon der BIÖG unter 0800 8 31 31 31 oder rauchfrei-info.de.</li></ul></details>`;
  }else{
    const hrs=sleepHours(h);
    body=`<p class="hint" style="margin-top:0">Die Nacht, die an diesem Morgen endete.</p>
    <div class="row"><div><label for="hbBed">Eingeschlafen</label><input id="hbBed" type="time" value="${esc(h.bed||"")}"></div><div><label for="hbWake">Aufgewacht</label><input id="hbWake" type="time" value="${esc(h.wake||"")}"></div>
    <div><label for="hbQ">Wie erholt?</label><select id="hbQ"><option value="">–</option>${["sehr schlecht","schlecht","okay","gut","sehr gut"].map((x,i)=>`<option value="${i+1}"${num(h.q)===i+1?" selected":""}>${x}</option>`).join("")}</select></div></div>
    <div class="btns"><button class="pri" data-sleep="1">Schlaf speichern</button>${hrs?`<button data-rmsleep="1">Schlaf-Eintrag löschen</button>`:""}</div>
    <div class="hb-grid"><div>Geschlafen<span>${hrs?hm(hrs):"–"}</span></div></div>`;
    const l14=range(t,14),vals=l14.map(x=>sleepHours(H[x])),got=vals.filter(Boolean);
    const avg=got.length?got.reduce((a,b)=>a+b)/got.length:0;
    const mv=md.map(x=>sleepHours(H[x])).filter(Boolean);
    stats=`<h2>Dein Schlaf</h2>
    <div class="hb-grid"><div>Ø letzte 14 Tage<span>${avg?hm(avg):"–"}</span></div><div>Nächte unter 7 h<span>${got.filter(v=>v<7).length} von ${got.length}</span></div><div>Ø im ${esc(monthName(y,m))}<span>${mv.length?hm(mv.reduce((a,b)=>a+b)/mv.length):"–"}</span></div></div>
    ${bars(vals,l14.map(shortD),{title:"Stunden Schlaf pro Nacht, letzte 14 Tage",ref:7,refLabel:"7 h",ok:v=>v>=7,fmt:v=>v?hm(v):"nicht eingetragen"})}
    <p class="hint">Grün = 7 Stunden oder mehr, orange = weniger. Tippe auf einen Balken für den Wert.</p>
    <details><summary>Warum Schlaf so wichtig ist</summary><ul class="hb-facts">
      <li>Erwachsene brauchen 7–9 Stunden Schlaf pro Nacht.</li>
      <li>Wer zu wenig schläft, hat mehr Hunger (vor allem auf Süßes und Fettiges) und isst im Schnitt mehr.</li>
      <li>Beim Abnehmen mit wenig Schlaf verlierst du mehr Muskeln und weniger Fett.</li>
      <li>Im Tiefschlaf repariert der Körper die Muskeln. Ohne guten Schlaf bringt das Training weniger.</li>
      <li>Tipps: feste Zeiten, Handy 30–60 Min. vorher weg, kühles dunkles Zimmer, kein Koffein nach 14 Uhr, Alkohol am Abend vermeiden.</li></ul></details>`;
  }
  $("hbBody").innerHTML=body;statCard.innerHTML=stats;
}

function onClick(e){
  const b=e.target.closest("button,.hb-bars i");if(!b)return;
  if(b.matches(".hb-bars i")){const tip=b.closest(".hb-chart").querySelector(".hb-tip");tip.textContent=b.dataset.tip;return}
  const d=curDay();
  if(b.dataset.tab){tab=b.dataset.tab;render();return}
  if(b.dataset.qd){if(window.TrackApp&&TrackApp.changeQty)TrackApp.changeQty(b.dataset.qd,+b.dataset.q);render();return}
  if(b.dataset.rmdrink){put("track.entries",(get("track.entries",[])||[]).filter(e=>e.id!==b.dataset.rmdrink));if(window.TrackApp&&TrackApp.reloadEntries)TrackApp.reloadEntries();window.dispatchEvent(new CustomEvent("track:habits"));render();return}
  if(b.dataset.rmsleep){setDay(d,{bed:null,wake:null,sleep:null,q:null});render();return}
  if(b.dataset.drink){const x=DRINKS[+b.dataset.drink];addDrink(x[0],x[1],x[2],x[3],d);render();return}
  if(b.dataset.own){const n=$("hbN").value.trim()||"Getränk",ml=num($("hbMl").value),v=num($("hbV").value);if(!ml){$("hbMl").focus();return}addDrink(n+" "+fmt(ml)+" ml",ml,v,num($("hbK").value),d);render();return}
  if(b.dataset.cnt){const H=habits(),cur=num(H[d]&&H[d][b.dataset.cnt]);const p={};p[b.dataset.cnt]=Math.max(0,cur+ +b.dataset.d);setDay(d,p);render();return}
  if(b.dataset.rmsmoke){setDay(d,{cig:null,snus:null});render();return}
  if(b.dataset.zero){setDay(d,{cig:0,snus:0});render();return}
  if(b.dataset.sleep){const bed=$("hbBed").value,wake=$("hbWake").value;if(!bed||!wake){(bed?$("hbWake"):$("hbBed")).focus();return}setDay(d,{bed,wake,sleep:null,q:$("hbQ").value?+$("hbQ").value:null});render();return}
}
card.addEventListener("click",onClick);statCard.addEventListener("click",onClick);
statCard.addEventListener("focusin",e=>{const i=e.target.closest(".hb-bars i");if(i)i.closest(".hb-chart").querySelector(".hb-tip").textContent=i.dataset.tip});
statCard.addEventListener("mouseover",e=>{const i=e.target.closest(".hb-bars i");if(i)i.closest(".hb-chart").querySelector(".hb-tip").textContent=i.dataset.tip});
card.addEventListener("change",e=>{
  const id=e.target.id;if(!["hbCp","hbCn","hbSp","hbSn"].includes(id))return;
  const c=get("track.habits.cfg",{})||{};c.cigPack=num($("hbCp").value)||9;c.cigPer=num($("hbCn").value)||20;c.snusCan=num($("hbSp").value)||3.99;c.snusPer=num($("hbSn").value)||30;put("track.habits.cfg",c);render();
});
window.addEventListener("track:view",e=>{if(e.detail==="diary")render()});
window.addEventListener("storage",e=>{if(/^track\.(habits|entries)/.test(e.key||""))render()});

window.TrackHabits={summary,alcByDay,sleepHours,habits,open(t){if(t)tab=t;if(window.TrackApp)TrackApp.view("diary");setTimeout(()=>{render();card.scrollIntoView({behavior:"smooth"})},50)}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
