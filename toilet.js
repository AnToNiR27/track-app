// Nuvio – Toilettengänge: klein und groß zählen, optional Stuhl-Art (Bristol-Skala) und Urin-Farbe.
// Daten bleiben auf dem Gerät (und im Konto, falls angemeldet):
//   localStorage "track.toilet" = { "YYYY-MM-DD": {pee:Anzahl, poo:[{t:"08:10", bs:1–7|null}], urin:1–3|null} }
// Nachträglich eintragen: einfach oben im Tagebuch den Tag wechseln.
// API: window.TrackToilet.summary(tage), .day(datum), .open()
(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)&&n>=0?n:0};
const fmt=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const nowT=()=>{const d=new Date();return pad(d.getHours())+":"+pad(d.getMinutes())};
const shortD=d=>parseDay(d).toLocaleDateString("de-DE",{day:"numeric",month:"numeric"});

// Bristol-Stuhlformen-Skala (vereinfacht beschrieben)
const BS=[null,["Harte Kügelchen","Verstopfung"],["Hart, klumpig","leichte Verstopfung"],["Wurst mit Rissen","normal"],["Weich, glatt","ideal"],["Weiche Stücke","eher weich"],["Breiig","leichter Durchfall"],["Flüssig","Durchfall"]];
const URIN=[null,["Hell","gut getrunken"],["Gelb","okay"],["Dunkel","mehr trinken"]];

const all=()=>get("track.toilet",{})||{};
const day=d=>{const x=all()[d]||{};return{pee:num(x.pee),poo:Array.isArray(x.poo)?x.poo:[],urin:x.urin||null}};
function save(d,v){const A=all();if(!v.pee&&!v.poo.length&&!v.urin)delete A[d];else A[d]={pee:v.pee,poo:v.poo,urin:v.urin||null};put("track.toilet",A);window.dispatchEvent(new CustomEvent("track:toilet"))}

function summary(n){
  const t=today(),A=all();let pee=0,poo=0,logged=0,noPoo=0,hard=0,soft=0,typed=0,bsSum=0,dark=0;
  for(let i=0;i<n;i++){const d=shift(t,-i),x=A[d];if(!x)continue;logged++;const v=day(d);pee+=v.pee;poo+=v.poo.length;if(!v.poo.length)noPoo++;if(v.urin===3)dark++;
    v.poo.forEach(p=>{if(p.bs){typed++;bsSum+=p.bs;if(p.bs<=2)hard++;if(p.bs>=6)soft++}})}
  // Tage ohne Stuhlgang am Stück (bis heute)
  let streak=0;for(let i=0;i<30;i++){const d=shift(t,-i);if(!A[d]){if(i===0)continue;break}if(day(d).poo.length)break;streak++}
  return{days:n,logged,pee,poo,peeAvg:logged?pee/logged:0,pooAvg:logged?poo/logged:0,noPoo,hard,soft,typed,bsAvg:typed?bsSum/typed:0,dark,noPooStreak:streak};
}

/* ---------- Styles ---------- */
const css=document.createElement("style");
css.textContent=`
#wcCard .wc-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#wcCard .wc-box{border:1px solid var(--line);border-radius:14px;padding:10px 12px}
#wcCard .wc-box label{font-weight:600}
#wcCard .hb-count{justify-content:space-between}
#wcCard .hb-count button{width:48px;padding:0;font-size:22px}
#wcCard .wc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
#wcCard .wc-chips button{min-height:36px;font-size:13.5px;font-weight:500;padding:0 11px;border-radius:99px}
#wcCard .wc-chips button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
#wcCard .wc-log{margin-top:8px;font-size:14px}
#wcCard .wc-log div{display:flex;justify-content:space-between;gap:8px;align-items:center;border-top:1px solid var(--line);padding:7px 0}
#wcCard .wc-sub{margin-top:14px;font-size:14px;color:var(--mute);font-weight:600}
@media(max-width:420px){#wcCard .wc-row{grid-template-columns:1fr}}
`;document.head.appendChild(css);

const card=document.createElement("div");card.className="card";card.id="wcCard";
const stat=document.createElement("div");stat.className="card";stat.id="wcStats";
let sel=-1; // welcher Stuhlgang gerade für die Stuhl-Art ausgewählt ist (Index), -1 = der letzte
const curDay=()=>($("day")&&$("day").value)||today();

function bars(vals,labels,title,unit){
  const max=Math.max(...vals,1)*1.1;
  return `<div class="hb-chart"><h3>${esc(title)}</h3><div class="hb-bars" role="img" aria-label="${esc(title)}">${vals.map((v,i)=>`<i tabindex="0" style="height:${v/max*100}%" data-tip="${esc(labels[i]+": "+v+" "+unit)}" title="${esc(labels[i]+": "+v+" "+unit)}"></i>`).join("")}</div>
  <div class="hb-axis"><span>${esc(labels[0])}</span><span>${esc(labels[labels.length-1])}</span></div><div class="hb-tip" aria-live="polite"></div></div>`;
}

function render(){
  if(!card.isConnected)return;
  const d=curDay(),t=today(),v=day(d);
  if(sel>=v.poo.length)sel=-1;
  const si=sel<0?v.poo.length-1:sel,cur=v.poo[si];
  card.innerHTML=`<h2>🚽 Toilette</h2>
  <p class="hint" style="margin-top:0">Für ${d===t?"heute":esc(parseDay(d).toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"}))}. Tag oben wechseln zum Nachtragen.</p>
  <div class="wc-row">
    <div class="wc-box"><label>💧 Klein</label><div class="hb-count"><button data-wc="pee" data-d="-1" aria-label="Einmal klein weniger">−</button><b>${v.pee}</b><button data-wc="pee" data-d="1" aria-label="Einmal klein mehr">+</button></div></div>
    <div class="wc-box"><label>💩 Groß</label><div class="hb-count"><button data-wc="poo" data-d="-1" aria-label="Einmal groß weniger">−</button><b>${v.poo.length}</b><button data-wc="poo" data-d="1" aria-label="Einmal groß mehr">+</button></div></div>
  </div>
  ${v.poo.length?`<div class="wc-sub">Wie war der Stuhl? <span style="font-weight:400">(freiwillig${v.poo.length>1?", für Nr. "+(si+1):""})</span></div>
   <div class="wc-chips">${[1,2,3,4,5,6,7].map(i=>`<button data-bs="${i}" aria-pressed="${cur&&cur.bs===i}" title="${esc(BS[i][1])}">${i} · ${esc(BS[i][0])}</button>`).join("")}</div>
   <div class="wc-log">${v.poo.map((p,i)=>`<div><span>Nr. ${i+1}${p.t?" · "+esc(p.t)+" Uhr":""}${p.bs?" · Typ "+p.bs+" ("+esc(BS[p.bs][1])+")":""}</span><span style="display:flex;gap:6px;flex:none">${v.poo.length>1?`<button data-pick="${i}" style="min-height:32px;font-size:13px;padding:0 10px">${i===si?"✓ gewählt":"Art wählen"}</button>`:""}<input type="time" data-time="${i}" value="${esc(p.t||"")}" aria-label="Uhrzeit Nr. ${i+1}" style="width:auto;min-height:32px;padding:0 6px"></span></div>`).join("")}</div>`:""}
  <div class="wc-sub">Urin-Farbe <span style="font-weight:400">(freiwillig, zeigt ob du genug trinkst)</span></div>
  <div class="wc-chips">${[1,2,3].map(i=>`<button data-urin="${i}" aria-pressed="${v.urin===i}">${["","🟡 ","🟠 ","🟤 "][i]}${esc(URIN[i][0])}</button>`).join("")}</div>
  ${v.pee||v.poo.length||v.urin?`<div class="btns"><button data-wcclear="1">Tag zurücksetzen</button></div>`:""}`;
  renderStats();
}

function renderStats(){
  if(!stat.isConnected)return;
  const t=today(),A=all(),S=summary(14),S30=summary(30);
  if(!S30.logged){stat.innerHTML=`<h2>Toilette: Verlauf</h2><p class="hint" style="margin-top:0">Sobald du ein paar Tage eingetragen hast, siehst du hier deinen Verlauf und Tipps.</p>`;return}
  const l14=[];for(let i=13;i>=0;i--)l14.push(shift(t,-i));
  const tips=[];
  if(S.logged>=3&&S.peeAvg<4)tips.push("Du warst im Schnitt nur "+fmt(S.peeAvg)+"× am Tag klein. Normal sind etwa 4–8×. Das kann heißen, dass du zu wenig trinkst.");
  if(S.dark>=2)tips.push("Dein Urin war an "+S.dark+" Tagen dunkel. Trink über den Tag verteilt mehr Wasser.");
  if(S.noPooStreak>=3)tips.push("Seit "+S.noPooStreak+" Tagen kein Stuhlgang eingetragen. Mehr Wasser, Ballaststoffe (Gemüse, Vollkorn, Haferflocken) und Bewegung helfen. Hält es länger an oder hast du Schmerzen, geh zum Arzt.");
  if(S.hard>=2)tips.push("Öfter harter Stuhl (Typ 1–2): Trink mehr und iss mehr Ballaststoffe, z. B. Leinsamen, Obst, Gemüse.");
  if(S.soft>=3)tips.push("Öfter sehr weicher oder flüssiger Stuhl (Typ 6–7): Viel trinken. Hält das länger als ein paar Tage an, lass es ärztlich abklären.");
  // Zusammenhang mit Wasser
  const W=get("track.water",{})||{};let wHi=[],wLo=[];
  Object.keys(A).filter(d=>d>=shift(t,-29)).forEach(d=>{const ml=num(W[d]);if(!ml)return;(ml>=2000?wHi:wLo).push(day(d).pee)});
  if(wHi.length>=3&&wLo.length>=3){const a=wHi.reduce((x,y)=>x+y,0)/wHi.length,b=wLo.reduce((x,y)=>x+y,0)/wLo.length;
    tips.push("An Tagen mit mindestens 2 l Wasser warst du im Schnitt "+fmt(a)+"× klein, sonst "+fmt(b)+"×.")}
  if(!tips.length&&S.logged>=5)tips.push("Alles im normalen Bereich. Zwischen 3× am Tag und 3× pro Woche Stuhlgang ist normal.");
  stat.innerHTML=`<h2>Toilette: Verlauf</h2>
  <div class="hb-grid"><div>Ø klein pro Tag (14 T.)<span>${S.logged?fmt(S.peeAvg):"–"}</span></div><div>Ø groß pro Tag (14 T.)<span>${S.logged?fmt(S.pooAvg):"–"}</span></div><div>Tage ohne Stuhlgang<span>${S.noPoo} von ${S.logged}</span></div><div>Häufigste Stuhl-Art<span>${S.typed?"Typ "+Math.round(S.bsAvg)+" ("+esc(BS[Math.round(S.bsAvg)][1])+")":"–"}</span></div></div>
  ${bars(l14.map(d=>day(d).pee),l14.map(shortD),"Klein pro Tag, letzte 14 Tage","×")}
  ${bars(l14.map(d=>day(d).poo.length),l14.map(shortD),"Groß pro Tag, letzte 14 Tage","×")}
  ${tips.length?`<ul class="hb-facts">${tips.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
  <details><summary>Was ist normal?</summary><ul class="hb-facts">
   <li>Klein: etwa 4–8× am Tag. Viel öfter oder plötzlich deutlich seltener kann ein Zeichen für ein Problem sein.</li>
   <li>Groß: zwischen 3× am Tag und 3× pro Woche ist normal. Wichtig ist, was für dich üblich ist.</li>
   <li>Bristol-Skala: Typ 3–4 ist ideal. Typ 1–2 heißt eher Verstopfung, Typ 6–7 eher Durchfall.</li>
   <li>Heller Urin heißt meist: genug getrunken. Dunkelgelb: mehr trinken.</li>
   <li>Blut im Stuhl, starke Schmerzen oder lang anhaltende Änderungen bitte immer ärztlich abklären. Die App ersetzt keinen Arzt.</li></ul></details>`;
}

function onClick(e){
  const b=e.target.closest("button,.hb-bars i");if(!b)return;
  if(b.matches(".hb-bars i")){b.closest(".hb-chart").querySelector(".hb-tip").textContent=b.dataset.tip;return}
  const d=curDay(),v=day(d);
  if(b.dataset.wc){const k=b.dataset.wc,dd=+b.dataset.d;
    if(k==="pee")v.pee=Math.max(0,v.pee+dd);
    else if(dd>0){v.poo.push({t:d===today()?nowT():"",bs:null});sel=-1}else{v.poo.pop();sel=-1}
    save(d,v);render();return}
  if(b.dataset.bs){if(!v.poo.length)return;const i=sel<0?v.poo.length-1:sel,n=+b.dataset.bs;v.poo[i].bs=v.poo[i].bs===n?null:n;save(d,v);render();return}
  if(b.dataset.pick){sel=+b.dataset.pick;render();return}
  if(b.dataset.urin){const n=+b.dataset.urin;v.urin=v.urin===n?null:n;save(d,v);render();return}
  if(b.dataset.wcclear){save(d,{pee:0,poo:[],urin:null});sel=-1;render();return}
}
card.addEventListener("click",onClick);stat.addEventListener("click",onClick);
card.addEventListener("change",e=>{const i=e.target.dataset&&e.target.dataset.time;if(i==null)return;const d=curDay(),v=day(d);if(v.poo[+i]){v.poo[+i].t=e.target.value||"";save(d,v);render()}});
stat.addEventListener("mouseover",e=>{const i=e.target.closest(".hb-bars i");if(i)i.closest(".hb-chart").querySelector(".hb-tip").textContent=i.dataset.tip});

function mount(){
  const dia=$("v-diary");if(!dia||card.isConnected)return;
  const after=$("mdCard")||$("hbStats")||$("hbCard")||dia.querySelector(".card");
  if(after&&after.nextSibling)dia.insertBefore(card,after.nextSibling);else dia.appendChild(card);
  dia.insertBefore(stat,card.nextSibling);
  const dk=$("dayK");if(dk)new MutationObserver(render).observe(dk,{childList:true,characterData:true,subtree:true});
  const di=$("day");if(di)di.addEventListener("change",()=>{sel=-1;render()});
  render();
}
window.addEventListener("track:view",e=>{if(e.detail==="diary")render()});
window.addEventListener("storage",e=>{if((e.key||"")==="track.toilet")render()});
window.addEventListener("track:sync",render);

window.TrackToilet={summary,day,open(){if(window.TrackApp)TrackApp.view("diary");setTimeout(()=>{render();card.scrollIntoView({behavior:"smooth"})},60)}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
