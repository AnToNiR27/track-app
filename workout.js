// Nuvio – Sport eintragen (Karte im Tagebuch). Jede Sportart aus sports.js (MET-Werte) oder eine eigene.
// Speichert in "track.workouts" (gleiche Liste wie Apple Health): {id,date,type,min,kcal,net,met,intensity,inHealth,source:"manuell"}.
// kcal = MET × kg × Stunden (gesamt verbrannt). net = (MET − 1) × kg × Stunden: das, was zusätzlich zum Grundumsatz verbraucht wurde.
// Das Tagesziel steigt um net (über sportBonus in index.html). Was schon in Apple Health steckt (inHealth), zählt nicht doppelt.
(function(){
"use strict";
const $=id=>document.getElementById(id);
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const int=n=>Math.round(n).toLocaleString("de-DE");
const pad=n=>String(n).padStart(2,"0"),today=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ß/g,"ss");
const SP=window.SPORTS||[],INT=window.SPORT_INTENSITY||[["Mittel",5.5]];
const FAV=["Krafttraining, normal","Laufen 9,5 km/h","Radfahren, normal (16–19 km/h)","Gehen, zügig (6 km/h)","Fußball, Freizeit","Schwimmen, gemütlich","HIIT","Yoga, Power / Vinyasa"];
const LVL=[["Locker",0.8],["Normal",1],["Hart",1.2]];
// Synonyme, damit die Suche auch Umgangssprache findet
const SYN={gym:"krafttraining",fitnessstudio:"krafttraining",pumpen:"krafttraining",hanteln:"krafttraining",joggen:"laufen",rennen:"laufen",running:"laufen",fahrrad:"radfahren",rad:"radfahren",bike:"radfahren",velo:"radfahren",spazieren:"gehen",walken:"walking",kicken:"fussball",soccer:"fussball",ski:"ski",fitness:"fitness",cardio:"crosstrainer",tanz:"tanzen",dance:"tanzen",kampf:"kampfsport",box:"boxen",schwimm:"schwimmen",yoga:"yoga",klettern:"klettern",boulder:"bouldern"};

const weight=()=>{const B=(get("track.body",[])||[]).filter(x=>num(x.kg)>0).sort((a,b)=>String(a.date).localeCompare(String(b.date)));return num(B.length&&B[B.length-1].kg)||num((get("track.profile",{})||{}).wgt)||75};
// Vorsichtig schätzen: lieber zu wenig als zu viel (−10 %, auf 5 kcal abgerundet).
// Fußball: ein normales Training (90 Min.) = 779 kcal, anteilig nach Dauer, nie höher. Werte von der Apple Watch werden unverändert übernommen.
const FOOTBALL=779,isFoot=n=>/fu(ß|ss)ball|futsal|kicken/i.test(n||"");
const calc=(met,min,name)=>{const w=weight(),h=min/60,dn=x=>Math.max(0,Math.floor(x/5)*5);
  if(isFoot(name)){const k=Math.floor(FOOTBALL*min/90*Math.min(1,met/((SP.find(x=>x[0]===name)||[0,met])[1]||met)));return{kcal:k,net:dn(Math.max(0,k-w*h))}}
  return{kcal:dn(met*w*h*.9),net:dn(Math.max(0,met-1)*w*h*.9)}};

const css=document.createElement("style");css.textContent=`
#spCard .spres{display:flex;flex-direction:column;gap:4px;margin-top:8px}
#spCard .spres button{text-align:left;font-weight:500;font-size:15px;padding:8px 12px;display:flex;justify-content:space-between;gap:10px;min-height:42px}
#spCard .spres small{color:var(--mute);white-space:nowrap}
#spCard .spsel{border:2px solid var(--tom);border-radius:14px;padding:12px;margin-top:10px}
#spCard .spseg{display:flex;gap:6px;margin-top:6px}#spCard .spseg button{flex:1;min-height:40px;font-size:14px}
#spCard .spseg button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
#spCard .splist div{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid var(--line);padding:10px 0;font-size:15px}
#spCard .splist small{display:block;color:var(--mute);font-size:13px}
#spCard .splist button{min-height:36px;font-size:13px;padding:0 10px;flex:none}
#spCard .spsum{background:var(--bg);border-radius:12px;padding:10px 12px;margin-top:10px;font-size:15px}
#spCard .spchk{display:flex;gap:8px;align-items:flex-start;font-size:14px;color:var(--ink);margin-top:10px}#spCard .spchk input{width:auto;min-height:0;margin-top:3px}
`;document.head.appendChild(css);

const card=document.createElement("div");card.className="card";card.id="spCard";
let q="",sel=null,lvl=1,ownInt=1,min=45,msg="";
const curDay=()=>($("day")&&$("day").value)||today();

function search(t){
  let n=norm(t).trim();if(!n)return FAV.map(f=>SP.find(s=>s[0]===f)).filter(Boolean);
  Object.keys(SYN).forEach(k=>{if(n.includes(k))n=n.replace(k,SYN[k])});
  const words=n.split(/\s+/).filter(Boolean);
  return SP.filter(s=>{const h=norm(s[0]+" "+s[2]);return words.every(w=>h.includes(w))}).slice(0,12);
}
function render(){
  if(!card.isConnected)return;
  const d=curDay(),W=(get("track.workouts",[])||[]).filter(x=>x.date===d);
  const man=W.filter(x=>x.source==="manuell"),bonus=man.filter(x=>!x.inHealth).reduce((s,x)=>s+num(x.net),0),burned=W.reduce((s,x)=>s+num(x.kcal),0);
  const res=search(q),mode=!!get("track.sportMode",false),g=(get("track.profile",{})||{}).goal,f=g==="lose"||g==="cut"?.75:1;
  let selHtml="";
  if(sel){
    const met=sel.own?INT[ownInt][1]:sel.met*LVL[lvl][1],c=calc(met,min,sel.own?"":sel.name);
    selHtml=`<div class="spsel"><b>${esc(sel.name)}</b>
     <div class="row"><div><label for="spMin">Dauer (Minuten)</label><input id="spMin" type="number" inputmode="numeric" min="1" value="${min}"></div></div>
     <label style="margin-top:10px">Wie anstrengend?</label>
     <div class="spseg">${sel.own?INT.map((x,i)=>`<button data-oi="${i}" aria-pressed="${i===ownInt}">${esc(x[0].split(" (")[0])}</button>`).join(""):LVL.map((x,i)=>`<button data-lv="${i}" aria-pressed="${i===lvl}">${x[0]}</button>`).join("")}</div>
     ${sel.own?`<p class="hint">${esc(INT[ownInt][0])}</p>`:""}
     <p style="margin:10px 0 0">Ca. <b>${int(c.kcal)} kcal</b> verbrannt</p>
     <label class="spchk"><input type="checkbox" id="spHealth"> Schon mit Uhr oder Apple Health aufgezeichnet (dann zählt es nicht doppelt)</label>
     <div class="btns"><button class="pri" data-save="1">Eintragen</button><button data-cancel="1">Abbrechen</button></div></div>`;
  }
  card.innerHTML=`<h2>Sport</h2>
   ${W.length?`<div class="splist">${W.map(x=>`<div><span>${esc(x.type||"Training")}<small>${[x.min?Math.round(x.min)+" min":"",num(x.kcal)?"ca. "+int(x.kcal)+" kcal":"",x.source==="manuell"?(x.inHealth?"schon in Apple Health":""):"aus Apple Health"].filter(Boolean).join(" · ")}</small></span>${x.source==="manuell"?`<button data-del="${esc(x.id)}">Löschen</button>`:""}</div>`).join("")}</div>
   <div class="spsum">Sport an diesem Tag: ca. <b>${int(burned)} kcal</b> verbrannt.${mode&&bonus?` Dein Tagesziel steigt dadurch um <b>+${int(bonus*f)} kcal</b>.`:""}${f<1&&bonus&&mode?`<br><small class="hint">Beim Abnehmen rechnet die App nur 75 % davon an, weil Sport-Schätzungen oft zu hoch sind.</small>`:""}</div>`:""}
   ${sel?selHtml:`<div class="row"><div><label for="spQ">Welcher Sport?</label><input id="spQ" placeholder="z. B. Fußball, Boxen, Schwimmen, Klettern …" value="${esc(q)}" autocomplete="off"></div></div>
   <div class="spres">${res.map(s=>`<button data-sp="${esc(s[0])}"><span>${esc(s[0])}</span><small>${esc(s[2])}</small></button>`).join("")}
   ${q.trim()?`<button data-own="1"><span>„${esc(q.trim())}“ als eigene Sportart</span><small>eigene</small></button>`:`<p class="hint" style="margin:4px 0 0">Über ${Math.floor(SP.length/10)*10} Sportarten. Nicht dabei? Einfach eintippen und als eigene Sportart eintragen.</p>`}</div>`}
   ${msg?`<div class="msg">${esc(msg)}</div>`:""}`;
}
card.addEventListener("input",e=>{
  if(e.target.id==="spQ"){q=e.target.value;const pos=e.target.selectionStart;render();const i=$("spQ");if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(_){}}}
  if(e.target.id==="spMin"){min=Math.max(1,Math.min(600,num(e.target.value)||0));const kc=card.querySelector(".spsel p b");if(kc&&sel){const met=sel.own?INT[ownInt][1]:sel.met*LVL[lvl][1];kc.textContent=int(calc(met,min,sel.own?"":sel.name).kcal)+" kcal"}}
});
card.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.sp){const s=SP.find(x=>x[0]===b.dataset.sp);sel={name:s[0],met:s[1]};lvl=1;msg="";if(isFoot(s[0]))min=90}
  else if(b.dataset.own){sel={name:q.trim(),own:true};ownInt=1;msg=""}
  else if(b.dataset.lv!=null){lvl=+b.dataset.lv}
  else if(b.dataset.oi!=null){ownInt=+b.dataset.oi}
  else if(b.dataset.cancel){sel=null}
  else if(b.dataset.save){
    min=Math.max(1,num(($("spMin")||{}).value)||min);
    const met=Math.round((sel.own?INT[ownInt][1]:sel.met*LVL[lvl][1])*10)/10,c=calc(met,min,sel.own?"":sel.name),inHealth=!!($("spHealth")||{}).checked;
    const W=get("track.workouts",[])||[];
    W.push({id:"w"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),date:curDay(),type:sel.name,min,kcal:c.kcal,net:c.net,met,intensity:sel.own?INT[ownInt][0]:LVL[lvl][0],inHealth,source:"manuell",createdAt:Date.now()});
    put("track.workouts",W);
    msg=sel.name+" eingetragen: ca. "+int(c.kcal)+" kcal.";
    // Sport-Modus einschalten: Alltag wird ohne Sport gerechnet, Sport kommt pro Tag dazu (sonst doppelt gezählt)
    if(!get("track.sportMode",false)){const cb=$("sportMode");if(cb){cb.checked=true;cb.dispatchEvent(new Event("change"))}else put("track.sportMode",true);msg+=" Ab jetzt rechnet die App deinen Alltag ohne Sport und zählt jeden Sport einzeln dazu.";}
    sel=null;q="";refresh();
  }
  else if(b.dataset.del){put("track.workouts",(get("track.workouts",[])||[]).filter(x=>x.id!==b.dataset.del));msg="";refresh()}
  else return;
  render();
});
function refresh(){if(window.TrackApp&&TrackApp.reloadEntries)TrackApp.reloadEntries();window.dispatchEvent(new CustomEvent("track:workouts"));render()}

function mount(){
  const dc=$("diaryCard"),dia=$("v-diary");if(!dia||card.isConnected)return;
  if(dc&&dc.nextSibling)dia.insertBefore(card,dc.nextSibling);else dia.appendChild(card);
  const dk=$("dayK");if(dk)new MutationObserver(()=>{if(!card.contains(document.activeElement))render()}).observe(dk,{childList:true,characterData:true,subtree:true});
  render();
}
window.addEventListener("track:view",e=>{mount();if(e.detail==="diary")render()});
window.addEventListener("storage",e=>{if(e.key==="track.workouts")render()});
window.TrackWorkout={calc,search,open(){if(window.TrackApp)TrackApp.view("diary");setTimeout(()=>card.scrollIntoView({behavior:"smooth"}),60)}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
