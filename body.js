// Körper-Log: Gewicht, Körperfett, Maße (auch nachträglich) + Fortschritts-Grafiken.
// Daten: localStorage "track.body" = [{id,date,kg,bf,waist,chest,hip,arm,thigh,neck,note,createdAt,updatedAt}]
// API für andere Teile der App: window.TrackBody.all() / .latest() / .add(obj) / .metrics; Event "track:body".
(function(){
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const numOrNull=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)&&n>0?n:null};
const r1=n=>Math.round(n*10)/10, fmt=n=>r1(n).toLocaleString("de-DE"), int=n=>Math.round(n).toLocaleString("de-DE");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const dLong=s=>parseDay(s).toLocaleDateString("de-DE",{day:"numeric",month:"long",year:"numeric"});
const dShort=s=>parseDay(s).toLocaleDateString("de-DE",{day:"numeric",month:"short"});

const M=[
  {k:"kg",t:"Gewicht",u:"kg"},{k:"bf",t:"Körperfett",u:"%"},{k:"waist",t:"Bauch / Taille",u:"cm"},
  {k:"chest",t:"Brust",u:"cm"},{k:"hip",t:"Hüfte",u:"cm"},{k:"arm",t:"Oberarm",u:"cm"},{k:"thigh",t:"Oberschenkel",u:"cm"},{k:"neck",t:"Hals",u:"cm"},
  {k:"sf_chest",t:"Falte Brust",u:"mm"},{k:"sf_abd",t:"Falte Bauch",u:"mm"},{k:"sf_thigh",t:"Falte Bein",u:"mm"},{k:"sf_glute",t:"Falte Po",u:"mm"},
  {k:"sf_back",t:"Falte unterer Rücken",u:"mm"},{k:"sf_tri",t:"Falte Trizeps",u:"mm"},{k:"sf_supra",t:"Falte Hüfte",u:"mm"}];
const MK=Object.fromEntries(M.map(m=>[m.k,m]));

let body=get("track.body",[]);
const sorted=()=>body.slice().sort((a,b)=>a.date.localeCompare(b.date)||(a.updatedAt||0)-(b.updatedAt||0));
function persist(){set("track.body",body);window.dispatchEvent(new CustomEvent("track:body"));}
function add(o){
  const now=Date.now(),old=o.id&&body.find(x=>x.id===o.id);
  const e={id:o.id||("b"+now.toString(36)+Math.random().toString(36).slice(2,6)),date:o.date||today(),note:o.note||"",
    createdAt:old?old.createdAt:now,updatedAt:now};
  M.forEach(m=>e[m.k]=o[m.k]!==undefined?numOrNull(o[m.k]):(old&&old[m.k]!=null?old[m.k]:null));
  body=body.filter(x=>x.id!==e.id).concat(e);persist();syncProfile();return e;
}
window.TrackBody={all:sorted,latest:()=>{const s=sorted();return s[s.length-1]||null},add,metrics:M};

// Neuestes Gewicht/Körperfett auch in "Mein Bedarf" übernehmen
function syncProfile(){
  const s=sorted(),lastKg=[...s].reverse().find(e=>e.kg),lastBf=[...s].reverse().find(e=>e.bf);
  const p=get("track.profile",null)||{};let ch=false;
  if(lastKg&&String(p.wgt)!==String(lastKg.kg)){p.wgt=lastKg.kg;ch=true;if($("wgt")){$("wgt").value=lastKg.kg;$("wgt").dispatchEvent(new Event("input"))}}
  if(lastBf&&String(p.bf)!==String(lastBf.bf)){p.bf=lastBf.bf;ch=true;if($("bf")){$("bf").value=lastBf.bf;$("bf").dispatchEvent(new Event("input"))}}
  if(ch&&!$("wgt"))set("track.profile",p);
}

/* ---------- Oberfläche einhängen ---------- */
const css=`
.bstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:14px}
.bstats div{background:rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13px}
.bstats span{display:block;font-size:18px;font-weight:600;white-space:nowrap}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chips button{min-height:36px;padding:0 12px;font-size:14px;border-radius:99px;white-space:nowrap;flex:none}
.chips button[aria-pressed=true]{background:var(--ink);color:var(--card);border-color:var(--ink)}
.chartbox{position:relative;margin-top:10px;touch-action:pan-y}
.chartbox svg{display:block;width:100%;overflow:visible}
.chartbox text{font:12px Inter,system-ui,sans-serif;fill:var(--mute)}
.ctip{position:absolute;top:0;pointer-events:none;background:var(--ink);color:var(--card);font-size:13px;border-radius:8px;padding:5px 9px;white-space:nowrap;transform:translateX(-50%)}
.ctip b{font-size:15px}
.chsum{font-size:14px;color:var(--mute);margin-top:6px}
.chsum b{color:var(--ink)}
.calcfig{display:flex;gap:14px;align-items:flex-start;margin-top:12px;flex-wrap:wrap}
.calcfig svg{flex:none;max-width:42%;height:auto}
.calcfig ol{flex:1;min-width:170px;margin:0;padding-left:20px;font-size:14px;color:var(--ink)}
.calcfig li{margin-bottom:8px}.calcfig li small{display:block;color:var(--mute)}
.calcres{margin-top:12px;padding:12px 14px;border-radius:12px;background:var(--bg);font-size:14px;color:var(--mute)}
.calcres b{display:block;font:700 28px Sora,system-ui,sans-serif;color:var(--ink)}
.fold{display:grid;grid-template-columns:auto minmax(0,1fr) 96px;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.fold .fnum{width:24px;height:24px;border-radius:50%;background:var(--tom);color:#fff;font:700 13px Figtree,sans-serif;display:grid;place-items:center}
.fold label{color:var(--ink);font-size:15px}.fold label small,.ftx>small{color:var(--mute);font-size:13px;display:block}.fold label small{display:inline}
.fold input{margin:0;text-align:center}
.calcfig svg{width:100%;max-width:340px;height:auto;max-height:none}
#bCalc summary,#bMore summary{cursor:pointer;color:var(--ink)}
nav button{font-size:13px;padding:0 4px;line-height:1.2}
.blist .ent{grid-template-columns:minmax(0,1fr) auto}
.bprog{height:10px;background:rgba(255,255,255,.25);border-radius:99px;overflow:hidden;margin-top:12px}
.bprog i{display:block;height:100%;background:#fff;border-radius:99px}
`;
document.head.insertAdjacentHTML("beforeend","<style>"+css+"</style>");

const sec=document.createElement("section");sec.id="v-body";sec.hidden=true;
sec.innerHTML=`
<div class="out">
  <div style="opacity:.85">Aktuelles Gewicht</div>
  <div class="big" id="bNow">–</div>
  <div class="bstats" id="bStats"></div>
  <div id="bGoal"></div>
</div>
<div class="card" id="bCalc">
  <h2>Körperfett messen</h2>
  <p class="hint" style="margin-top:0">Miss deine Speckfalten oder deinen Umfang. Die App rechnet daraus dein Körperfett aus und zeigt dir jede Stelle im Verlauf.</p>
  <div class="chips" id="cMeth" style="margin-top:10px"></div>
  <div class="row">
    <div><label for="c_date">Datum</label><input id="c_date" type="date"></div>
    <div><label for="c_sex">Geschlecht</label><select id="c_sex"><option value="m">männlich</option><option value="w">weiblich</option></select></div>
    <div class="c-fold"><label for="c_age">Alter</label><input id="c_age" type="number" inputmode="numeric"></div>
    <div class="c-tape"><label for="c_hgt">Größe (cm)</label><input id="c_hgt" type="number" inputmode="decimal"></div>
  </div>
  <div class="c-fold">
    <div class="calcfig"><svg id="cFig" viewBox="0 0 340 272" role="img" aria-label="Messstellen am Körper, vorne und hinten"></svg></div>
    <div style="display:flex;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap"><span class="hint" style="margin:0">Einheit:</span><div class="chips" id="cUnit"></div></div>
    <div id="cFolds"></div>
    <details><summary>So misst du richtig</summary>
      <p>Falte mit Daumen und Zeigefinger kräftig greifen und leicht vom Muskel abziehen. Am genauesten misst du mit einer <b>Fettzange (Caliper)</b>, die gibt es ab ca. 5 €. Ohne Zange miss den Abstand zwischen den Fingern mit einem Lineal. Das ist nur grob (± 3–5 %), zeigt dir aber trotzdem gut, ob es weniger wird. Miss immer auf der rechten Körperseite, jede Stelle 2–3 Mal, und nimm den Mittelwert. Am besten morgens, vor dem Sport.</p>
    </details>
  </div>
  <div class="c-tape">
    <div class="row">
      <div><label for="c_neck">Hals (cm)</label><input id="c_neck" type="number" inputmode="decimal" step="0.5"></div>
      <div><label for="c_waist">Bauch (cm)</label><input id="c_waist" type="number" inputmode="decimal" step="0.5"></div>
      <div id="c_hipW"><label for="c_hip">Hüfte (cm)</label><input id="c_hip" type="number" inputmode="decimal" step="0.5"></div>
    </div>
    <p class="hint" id="cTapeHint"></p>
  </div>
  <div class="calcres" id="cRes" aria-live="polite"></div>
  <div class="btns"><button class="pri" id="cUse" disabled>Messung speichern</button></div>
  <div class="msg" id="cMsg"></div>
</div>
<div class="card">
  <h2>Verlauf</h2>
  <div class="chips" id="bMetric"></div>
  <div class="chips" id="bRange" style="margin-top:6px"></div>
  <div class="chartbox" id="bChart"></div>
  <div class="chsum" id="bSum"></div>
</div>
<div class="card" id="bForm">
  <h2 id="bfTitle">Neuer Eintrag</h2>
  <div class="row">
    <div><label for="b_date">Datum</label><input id="b_date" type="date"></div>
    <div><label for="b_kg">Gewicht (kg)</label><input id="b_kg" type="number" inputmode="decimal" step="0.1" min="0"></div>
    <div><label for="b_bf">Körperfett (%)</label><input id="b_bf" type="number" inputmode="decimal" step="0.1" min="0"></div>
  </div>
  <details id="bMore"><summary>Körpermaße in cm (optional)</summary>
    <div class="row">
      ${["waist","chest","hip","arm","thigh","neck"].map(k=>`<div><label for="b_${k}">${MK[k].t}</label><input id="b_${k}" type="number" inputmode="decimal" step="0.5" min="0"></div>`).join("")}
    </div>
    <p class="hint">Immer an der gleichen Stelle messen, am besten morgens. Bauch: auf Höhe des Bauchnabels.</p>
  </details>
  <div class="row"><div><label for="b_note">Notiz (optional)</label><input id="b_note" placeholder="z. B. nach Urlaub, neue Waage"></div></div>
  <p class="hint">Ältere Werte nachtragen: einfach das Datum ändern.</p>
  <div class="btns"><button class="pri" id="bSave">Speichern</button><button id="bCancel" hidden>Abbrechen</button><button id="bDel" hidden>Löschen</button></div>
  <div class="msg" id="bMsg"></div>
</div>
<div class="card">
  <h2>Ernährung im Verlauf</h2>
  <div class="chips" id="kMetric"></div>
  <div class="chips" id="kRange" style="margin-top:6px"></div>
  <div class="chartbox" id="kChart"></div>
  <div class="chsum" id="kSum"></div>
</div>
<div class="card blist">
  <h2>Alle Einträge</h2>
  <div id="bList"></div>
</div>`;
document.querySelector("main").appendChild(sec);
const nb=document.createElement("button");nb.dataset.v="body";nb.textContent="Fortschritt";
const nav=document.querySelector("nav"),needBtn=nav.querySelector('[data-v="need"]');
nav.insertBefore(nb,needBtn||null);
// Falls die App noch das alte view() hat: selbst umschalten
nb.addEventListener("click",()=>{if(!window.TrackApp){document.querySelectorAll("main>section").forEach(s=>s.hidden=s.id!=="v-body");nav.querySelectorAll("button").forEach(b=>b.setAttribute("aria-current",b===nb));renderAll()}});
window.addEventListener("track:view",e=>{if(e.detail==="body")renderAll()});

/* ---------- Formular ---------- */
let editId=null;
const F=["kg","bf","waist","chest","hip","arm","thigh","neck"];
function resetForm(){
  editId=null;$("b_date").value=today();F.forEach(k=>$("b_"+k).value="");$("b_note").value="";
  $("bfTitle").textContent="Neuer Eintrag";$("bSave").textContent="Speichern";$("bCancel").hidden=$("bDel").hidden=true;
  $("bForm").classList.remove("editing");
}
function bmsg(t,err){$("bMsg").textContent=t;$("bMsg").className="msg"+(err?" err":"")}
$("bSave").onclick=()=>{
  const o={id:editId,date:$("b_date").value||today(),note:$("b_note").value.trim()};
  F.forEach(k=>o[k]=$("b_"+k).value);
  if(!F.some(k=>numOrNull(o[k]))){bmsg("Bitte mindestens einen Wert eintragen, z. B. dein Gewicht.",true);$("b_kg").focus();return}
  const kg=numOrNull(o.kg),bf=numOrNull(o.bf);
  if(kg&&(kg<25||kg>400)){bmsg("Das Gewicht sieht ungewöhnlich aus. Bitte in kg eintragen.",true);return}
  if(bf&&bf>70){bmsg("Körperfett bitte in Prozent eintragen (z. B. 22).",true);return}
  if(o.date>today()){bmsg("Das Datum liegt in der Zukunft.",true);return}
  const was=!!editId;const e=add(o);resetForm();
  bmsg(was?"Eintrag geändert.":"Gespeichert für "+dLong(e.date)+".");renderAll();
};
$("bCancel").onclick=()=>{resetForm();bmsg("")};
$("bDel").onclick=()=>{
  if($("bDel").dataset.sure){body=body.filter(e=>e.id!==editId);persist();syncProfile();resetForm();delete $("bDel").dataset.sure;bmsg("Eintrag gelöscht.");renderAll()}
  else{$("bDel").dataset.sure=1;$("bDel").textContent="Wirklich löschen?"}
};
function edit(id){
  const e=body.find(x=>x.id===id);if(!e)return;editId=id;
  $("b_date").value=e.date;F.forEach(k=>$("b_"+k).value=e[k]??"");$("b_note").value=e.note||"";
  if(["waist","chest","hip","arm","thigh","neck"].some(k=>e[k]))$("bMore").open=true;
  $("bfTitle").textContent="Eintrag bearbeiten";$("bSave").textContent="Änderung speichern";
  $("bCancel").hidden=$("bDel").hidden=false;$("bDel").textContent="Löschen";delete $("bDel").dataset.sure;
  $("bForm").classList.add("editing");$("bForm").scrollIntoView({behavior:"smooth",block:"start"});bmsg("");
}
$("bList").addEventListener("click",e=>{const r=e.target.closest(".ent");if(r)edit(r.dataset.id)});
$("bList").addEventListener("keydown",e=>{const r=e.target.closest(".ent");if(r&&e.key==="Enter")edit(r.dataset.id)});

/* ---------- Körperfett-Rechner ---------- */
// Speckfalten: Körperfett nach Jackson & Pollock, 3 Stellen (1978/1980), + Siri-Formel.
// Po und unterer Rücken gehen nicht in die Formel ein (dafür gibt es keine geprüfte Formel), werden aber gespeichert und im Verlauf gezeigt.
// Maßband: U.S.-Navy-Methode (Hodgdon & Beckett 1984).
let cMeth="fold",cUnit=get("track.sfunit","cm");
// [key, Name, Anleitung, Ansicht (v=vorne,h=hinten), x, y, Winkel]
const SITE={
  sf_chest:["Brust","Schräge Falte, genau zwischen Achsel und Brustwarze.","v",64,82,-40],
  sf_abd:["Bauch","Senkrechte Falte, 2 cm rechts neben dem Bauchnabel.","v",76,124,90],
  sf_thigh:["Bein (Oberschenkel)","Senkrechte Falte vorne, in der Mitte zwischen Leiste und Knie.","v",66,196,90],
  sf_supra:["Hüfte","Schräge Falte direkt über dem Hüftknochen, seitlich.","v",56,138,-45],
  sf_glute:["Po","Senkrechte Falte mitten auf der rechten Pobacke.","h",103,162,90],
  sf_back:["Unterer Rücken","Waagerechte Falte, 5 cm rechts neben der Wirbelsäule, auf Höhe des Bauchnabels.","h",102,126,0],
  sf_tri:["Trizeps","Senkrechte Falte hinten am Oberarm, mittig zwischen Schulter und Ellbogen.","h",132,100,90]};
const FORMULA={m:["sf_chest","sf_abd","sf_thigh"],w:["sf_tri","sf_supra","sf_thigh"]};
const siteList=sex=>sex==="w"?["sf_tri","sf_supra","sf_thigh","sf_abd","sf_chest","sf_glute","sf_back"]:["sf_chest","sf_abd","sf_thigh","sf_glute","sf_back"];
function figure(sex){
  const f='fill="var(--line)"';
  const man=dx=>`<g transform="translate(${dx} 0)"><circle cx="85" cy="26" r="17" ${f}/><rect x="78" y="40" width="14" height="12" rx="4" ${f}/>
  <path d="M52 54 Q85 46 118 54 L122 112 Q120 140 116 150 L54 150 Q50 140 48 112 Z" ${f}/>
  <path d="M52 56 L34 66 L26 140 L36 142 L46 82 Z" ${f}/><path d="M118 56 L136 66 L144 140 L134 142 L124 82 Z" ${f}/>
  <path d="M54 148 L84 150 L82 262 L64 262 L56 200 Z" ${f}/><path d="M116 148 L86 150 L88 262 L106 262 L114 200 Z" ${f}/></g>`;
  let g=man(0)+man(170)+`<circle cx="85" cy="124" r="2.2" fill="var(--mute)"/><line x1="255" y1="58" x2="255" y2="146" stroke="var(--mute)" stroke-width="1" stroke-dasharray="3 3"/>
  <text x="85" y="271" text-anchor="middle" style="font:600 12px Figtree,sans-serif;fill:var(--mute)">vorne</text><text x="255" y="271" text-anchor="middle" style="font:600 12px Figtree,sans-serif;fill:var(--mute)">hinten</text>`;
  siteList(sex).forEach((k,i)=>{const s=SITE[k],x=s[3]+(s[2]==="h"?170:0),y=s[4],lx=x+(s[2]==="h"?(x<255?-16:16):(x<85?-16:16));
    g+=`<ellipse cx="${x}" cy="${y}" rx="9" ry="3.2" transform="rotate(${s[5]} ${x} ${y})" fill="none" stroke="var(--tom)" stroke-width="2"/>
    <circle cx="${lx}" cy="${y-12}" r="8" fill="var(--tom)"/><text x="${lx}" y="${y-8}" text-anchor="middle" style="font:700 11px Figtree,sans-serif;fill:#fff">${i+1}</text>`});
  return g;
}
function bfClass(bf,sex){
  const t=sex==="w"?[[14,"sehr niedrig"],[21,"sportlich"],[25,"fit"],[32,"durchschnittlich"],[99,"erhöht"]]:[[6,"sehr niedrig"],[14,"sportlich"],[18,"fit"],[25,"durchschnittlich"],[99,"erhöht"]];
  return t.find(x=>bf<x[0])[1];
}
let foldMM={};
const toUnit=mm=>mm==null||mm===""?"":r1(cUnit==="cm"?mm/10:mm);
function calcInit(){
  const p=get("track.profile",null)||{};
  if(!$("c_date").value)$("c_date").value=today();
  if(p.sex&&!calcInit.done)$("c_sex").value=p.sex;if(p.age&&!$("c_age").value)$("c_age").value=p.age;if(p.hgt&&!$("c_hgt").value)$("c_hgt").value=p.hgt;
  const lv=k=>{const e=[...sorted()].reverse().find(x=>x[k]);return e?e[k]:""};
  if(!$("c_neck").value)$("c_neck").value=lv("neck");if(!$("c_waist").value)$("c_waist").value=lv("waist");if(!$("c_hip").value)$("c_hip").value=lv("hip");
  calcInit.done=true;calcUI();
}
function calcUI(){
  const sex=$("c_sex").value,prev=[...sorted()].reverse();
  chips($("cMeth"),[["fold","Speckfalten"],["tape","Maßband"]],cMeth,v=>{cMeth=v;calcUI()});
  chips($("cUnit"),[["cm","cm"],["mm","mm"]],cUnit,v=>{cUnit=v;set("track.sfunit",v);calcUI()});
  sec.querySelectorAll(".c-fold").forEach(e=>e.hidden=cMeth!=="fold");
  sec.querySelectorAll(".c-tape").forEach(e=>e.hidden=cMeth!=="tape");
  $("cFig").innerHTML=figure(sex);
  const need=FORMULA[sex];
  $("cFolds").innerHTML=siteList(sex).map((k,i)=>{const s=SITE[k],last=prev.find(e=>e[k]);
    return `<div class="fold"><span class="fnum">${i+1}</span><div class="ftx"><label for="cf_${k}"><b>${esc(s[0])}</b>${need.includes(k)?"":" <small>(nur Verlauf)</small>"}</label><small>${esc(s[1])}${last?" Zuletzt: "+esc(fmt(cUnit==="cm"?last[k]/10:last[k]))+" "+cUnit:""}</small></div>
    <input id="cf_${k}" data-k="${k}" type="number" inputmode="decimal" step="${cUnit==="cm"?"0.1":"0.5"}" min="0" placeholder="${cUnit}" value="${esc(toUnit(foldMM[k]))}"></div>`}).join("");
  $("c_hipW").hidden=sex!=="w";
  $("cTapeHint").textContent=sex==="w"?"Hals: direkt unter dem Kehlkopf. Bauch: an der schmalsten Stelle der Taille. Hüfte: an der breitesten Stelle des Pos. Maßband locker anlegen, ausatmen.":"Hals: direkt unter dem Kehlkopf. Bauch: auf Höhe des Bauchnabels. Maßband locker anlegen, entspannt ausatmen.";
  calc();
}
let cResult=null;
function calc(){
  const sex=$("c_sex").value,n=id=>numOrNull($(id).value);let bf=null,how="",err="";
  if(cMeth==="fold"){
    const need=FORMULA[sex],v=need.map(k=>numOrNull(foldMM[k])),age=n("c_age");
    if(v.every(x=>x)&&age){
      const S=v.reduce((a,b)=>a+b,0);
      const bd=sex==="w"?1.0994921-0.0009929*S+0.0000023*S*S-0.0001392*age:1.10938-0.0008267*S+0.0000016*S*S-0.0002574*age;
      bf=495/bd-450;how="Speckfalten";
    }else err="Für das Körperfett brauche ich dein Alter und die Falten "+need.map(k=>SITE[k][0].replace(/ \(.*/,"")).join(", ")+". Po und unterer Rücken kannst du zusätzlich eintragen, um sie im Verlauf zu sehen.";
  }else{
    const h=n("c_hgt"),ne=n("c_neck"),wa=n("c_waist"),hi=n("c_hip");
    if(h&&ne&&wa&&(sex==="m"||hi)){
      const x=sex==="w"?wa+hi-ne:wa-ne;
      if(x<=0)err="Bauch muss größer sein als Hals. Bitte Maße prüfen.";
      else bf=sex==="w"?495/(1.29579-0.35004*Math.log10(x)+0.22100*Math.log10(h))-450:495/(1.0324-0.19077*Math.log10(x)+0.15456*Math.log10(h))-450;
      how="Maßband";
    }else err="Trag Größe, Hals und Bauch"+(sex==="w"?" und Hüfte":"")+" in cm ein.";
  }
  if(bf!=null&&(bf<2||bf>70)){err="Das Ergebnis ist unrealistisch ("+fmt(bf)+" %). Bitte Messwerte prüfen"+(cMeth==="fold"?", vor allem die Einheit (cm oder mm).":".");bf=null}
  cResult=bf!=null?{bf:r1(bf),how}:null;
  const anyFold=cMeth==="fold"&&siteList(sex).some(k=>numOrNull(foldMM[k]));
  $("cUse").disabled=!(cResult||anyFold);
  $("cRes").innerHTML=cResult?`Dein Körperfett<b>${esc(fmt(cResult.bf))} %</b>Bereich: ${esc(bfClass(cResult.bf,sex))} · berechnet aus ${esc(how)}. Das ist eine Schätzung und kann um einige Prozent abweichen. Wichtig ist der Verlauf, also immer gleich messen.`:esc(err);
}
$("bCalc").addEventListener("input",e=>{const k=e.target.dataset.k;if(k){const v=numOrNull(e.target.value);foldMM[k]=v==null?null:(cUnit==="cm"?v*10:v)}calc()});
$("c_sex").addEventListener("change",calcUI);
$("cUse").onclick=()=>{
  const date=$("c_date").value||today();if(date>today()){$("cMsg").textContent="Das Datum liegt in der Zukunft.";return}
  const o={date};
  if(cResult)o.bf=cResult.bf;
  if(cMeth==="fold")siteList($("c_sex").value).forEach(k=>{const v=numOrNull(foldMM[k]);if(v)o[k]=r1(v)});
  else ["neck","waist","hip"].forEach(k=>{const v=numOrNull($("c_"+k).value);if(v&&(k!=="hip"||$("c_sex").value==="w"))o[k]=v});
  // gleiche Tagesmessung ergänzen statt doppelt anzulegen
  const same=[...sorted()].reverse().find(e=>e.date===date);
  if(same){o.id=same.id;o.note=same.note}else o.note=cResult?"Körperfett: "+cResult.how:"";
  add(o);foldMM={};$("cMsg").textContent="Gespeichert für "+dLong(date)+(cResult?": "+fmt(cResult.bf)+" % Körperfett.":".");
  if(o.bf){metric="bf"}renderAll();
};

/* ---------- Auswahl-Chips ---------- */
let metric="kg",range=90,kRange=30,kMetric="kcal";
const RANGES=[[30,"1 Monat"],[90,"3 Monate"],[365,"1 Jahr"],[0,"Alles"]];
function chips(el,items,cur,onPick){
  el.innerHTML=items.map(([v,t])=>`<button data-v="${v}" aria-pressed="${String(v)===String(cur)}">${esc(t)}</button>`).join("");
  el.onclick=e=>{const b=e.target.closest("button");if(b)onPick(b.dataset.v)};
}

/* ---------- Diagramm (SVG, ohne Bibliothek) ---------- */
function niceTicks(lo,hi,n){
  const span=hi-lo||1,step0=span/n,mag=Math.pow(10,Math.floor(Math.log10(step0)));
  const step=[1,2,2.5,5,10].map(s=>s*mag).find(s=>s>=step0)||10*mag;
  const a=Math.floor(lo/step)*step,b=Math.ceil(hi/step)*step,t=[];
  for(let v=a;v<=b+step/2;v+=step)t.push(Math.round(v*100)/100);return t;
}
// pts: [{x:dateStr,y:number,label}] ; opts: {kind:"line"|"bar", unit, ref:{y,label}}
function drawChart(box,pts,opts){
  const W=Math.max(280,box.clientWidth||320),H=210,L=40,R=10,T=26,B=24;
  if(!pts.length){box.innerHTML=`<p class="empty">${esc(opts.empty||"Noch keine Daten.")}</p>`;return}
  const t0=parseDay(opts.from||pts[0].x).getTime(),t1=parseDay(opts.to||pts[pts.length-1].x).getTime();
  const span=Math.max(t1-t0,864e5);
  const X=s=>L+(opts.kind==="bar"?((parseDay(s).getTime()-t0)/864e5+.5)/(span/864e5+1):(pts.length===1?.5:(parseDay(s).getTime()-t0)/span))*(W-L-R);
  let ys=pts.map(p=>p.y);if(opts.ref)ys.push(opts.ref.y);
  let lo=Math.min(...ys),hi=Math.max(...ys);
  if(opts.kind==="bar")lo=0;else{const padY=Math.max((hi-lo)*.15,hi*.01,.5);lo-=padY;hi+=padY}
  const ticks=niceTicks(lo,hi,4);lo=ticks[0];hi=ticks[ticks.length-1];
  const Y=v=>T+(1-(v-lo)/(hi-lo||1))*(H-T-B);
  let g="";
  ticks.forEach(v=>{g+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${esc(fmt(v))}</text>`});
  // x-Achse: 3–4 Datumslabels
  const xl=[];const nX=W<380?3:4;for(let i=0;i<nX;i++){xl.push(ds(new Date(t0+span*i/(nX-1))))}
  xl.forEach((s,i)=>{g+=`<text x="${X(s)}" y="${H-6}" text-anchor="${i===0?"start":i===nX-1?"end":"middle"}">${esc(dShort(s))}</text>`});
  if(opts.kind==="bar"){
    const bw=Math.max(3,Math.min(26,(W-L-R)/(span/864e5+1)-2));
    pts.forEach(p=>{const x=X(p.x)-bw/2,y=Y(p.y),h=Y(lo)-y;if(h<=0)return;const r=Math.min(4,bw/2,h);
      g+=`<path d="M${x},${Y(lo)}V${y+r}Q${x},${y} ${x+r},${y}H${x+bw-r}Q${x+bw},${y} ${x+bw},${y+r}V${Y(lo)}Z" fill="${opts.ref&&p.y>opts.ref.y*1.05?"var(--tom)":"var(--green)"}"/>`});
  }else{
    const d=pts.map((p,i)=>(i?"L":"M")+X(p.x).toFixed(1)+","+Y(p.y).toFixed(1)).join("");
    g+=`<path d="${d}" fill="none" stroke="var(--tom)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if(pts.length<=15)pts.forEach(p=>{g+=`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" fill="var(--tom)" stroke="var(--card)" stroke-width="2"/>`});
    const last=pts[pts.length-1];g+=`<circle cx="${X(last.x)}" cy="${Y(last.y)}" r="5.5" fill="var(--tom)" stroke="var(--card)" stroke-width="2"/>`;
  }
  if(opts.ref){const y=Y(opts.ref.y);g+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4" opacity=".7"/><text x="${L+4}" y="${y+16}" text-anchor="start" style="fill:var(--ink);paint-order:stroke;stroke:var(--card);stroke-width:4px">${esc(opts.ref.label)}</text>`}
  g+=`<line id="xh" x1="0" x2="0" y1="${T}" y2="${H-B}" stroke="var(--mute)" stroke-width="1" visibility="hidden"/><circle id="xd" r="6" fill="var(--tom)" stroke="var(--card)" stroke-width="2" visibility="hidden"/>`;
  box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(opts.aria||"Verlauf")}">${g}<rect x="${L}" y="0" width="${W-L-R}" height="${H}" fill="transparent"/></svg><div class="ctip" hidden></div>`;
  const svg=box.querySelector("svg"),tip=box.querySelector(".ctip"),xh=svg.querySelector("#xh"),xd=svg.querySelector("#xd");
  function show(ev){
    const r=svg.getBoundingClientRect(),cx=(ev.clientX-r.left)*W/r.width;
    let best=pts[0],bd=1e9;pts.forEach(p=>{const dd=Math.abs(X(p.x)-cx);if(dd<bd){bd=dd;best=p}});
    const x=X(best.x),y=Y(best.y);
    xh.setAttribute("x1",x);xh.setAttribute("x2",x);xh.setAttribute("visibility","visible");
    if(opts.kind!=="bar"){xd.setAttribute("cx",x);xd.setAttribute("cy",y);xd.setAttribute("visibility","visible")}
    tip.hidden=false;tip.innerHTML=`<b>${esc(fmt(best.y))} ${esc(opts.unit)}</b> · ${esc(dShort(best.x))}`+(best.label?`<br>${esc(best.label)}`:"");
    const px=x*r.width/W,tw=tip.offsetWidth;tip.style.left=Math.min(Math.max(px,tw/2),r.width-tw/2)+"px";
  }
  function hide(){tip.hidden=true;xh.setAttribute("visibility","hidden");xd.setAttribute("visibility","hidden")}
  svg.addEventListener("pointermove",show);svg.addEventListener("pointerdown",show);svg.addEventListener("pointerleave",hide);
}

/* ---------- Rendern ---------- */
function diffTxt(d,u,goodDown){
  if(d==null||Math.abs(d)<.05)return"±0 "+u;
  return (d>0?"+":"−")+fmt(Math.abs(d))+" "+u;
}
function renderHero(){
  const s=sorted(),ks=s.filter(e=>e.kg),last=ks[ks.length-1],first=ks[0];
  const p=get("track.profile",null)||{},h=numOrNull(p.hgt),tw=numOrNull(p.tw);
  $("bNow").textContent=last?fmt(last.kg)+" kg":"–";
  const st=[];
  if(last){
    st.push(["Seit Beginn",diffTxt(last.kg-first.kg,"kg")+"",`seit ${dShort(first.date)}`]);
    const ago=shift(today(),-30),ref=[...ks].reverse().find(e=>e.date<=ago)||first;
    if(ref!==last)st.push(["Letzte 30 Tage",diffTxt(last.kg-ref.kg,"kg")]);
    if(h)st.push(["BMI",fmt(last.kg/((h/100)**2))]);
  }
  const lb=[...s].reverse().find(e=>e.bf);if(lb)st.push(["Körperfett",fmt(lb.bf)+" %"]);
  const lw=[...s].reverse().find(e=>e.waist),fw=s.find(e=>e.waist);
  if(lw)st.push(["Bauchumfang",fmt(lw.waist)+" cm"+(fw&&fw!==lw?" ("+diffTxt(lw.waist-fw.waist,"cm")+")":"")]);
  $("bStats").innerHTML=st.length?st.map(x=>`<div>${esc(x[0])}<span>${esc(x[1])}</span></div>`).join(""):`<div style="grid-column:1/-1">Trag unten dein erstes Gewicht ein. Dann siehst du hier deinen Fortschritt.</div>`;
  let gh="";
  if(last&&tw&&first&&Math.abs(first.kg-tw)>=.5){
    const tot=first.kg-tw,done=first.kg-last.kg,pct=Math.max(0,Math.min(100,done/tot*100));
    const rest=last.kg-tw;
    gh=`<div class="bprog" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <div style="font-size:14px;margin-top:6px;opacity:.9">${Math.round(pct)} % geschafft · Ziel ${esc(fmt(tw))} kg · ${Math.abs(rest)<.05||(tot>0?rest<=0:rest>=0)?"Ziel erreicht 🎉":"noch "+esc(fmt(Math.abs(rest)))+" kg"}</div>`;
  }else if(last&&!tw)gh=`<div style="font-size:14px;margin-top:10px;opacity:.85">Tipp: Unter „Mein Bedarf“ ein Zielgewicht eintragen, dann siehst du hier deinen Fortschritt zum Ziel.</div>`;
  $("bGoal").innerHTML=gh;
}
function renderChart(){
  const avail=M.filter(m=>m.k==="kg"||body.some(e=>e[m.k]));
  if(!avail.find(m=>m.k===metric))metric="kg";
  chips($("bMetric"),avail.map(m=>[m.k,m.t]),metric,v=>{metric=v;renderChart()});
  chips($("bRange"),RANGES,range,v=>{range=+v;renderChart()});
  const m=MK[metric],from=range?shift(today(),-range):null;
  const pts=sorted().filter(e=>e[metric]&&(!from||e.date>=from)).map(e=>({x:e.date,y:e[metric],label:e.note}));
  // pro Tag nur den letzten Wert
  const byDay=new Map();pts.forEach(p=>byDay.set(p.x,p));const P=[...byDay.values()];
  const tw=numOrNull((get("track.profile",null)||{}).tw);
  drawChart($("bChart"),P,{kind:"line",unit:m.u,aria:m.t+" im Verlauf",ref:metric==="kg"&&tw?{y:tw,label:"Ziel "+fmt(tw)+" kg"}:null,
    empty:range?"Keine Werte in diesem Zeitraum. Wähle „Alles“ oder trag Werte nach.":"Noch keine Werte. Trag unten deinen ersten Wert ein."});
  if(P.length>=2){
    const a=P[0],b=P[P.length-1],d=b.y-a.y,days=(parseDay(b.x)-parseDay(a.x))/864e5,wk=days>=7?d/(days/7):null;
    $("bSum").innerHTML=`${esc(m.t)}: <b>${esc(diffTxt(d,m.u))}</b> von ${esc(dShort(a.x))} bis ${esc(dShort(b.x))}`+(wk!=null?` · im Schnitt ${esc(diffTxt(wk,m.u))} pro Woche`:"");
  }else $("bSum").textContent=P.length===1?"Ab dem zweiten Eintrag siehst du hier eine Linie.":"";
}
const NM=[["kcal","Kalorien","kcal"],["p","Eiweiß","g"],["c","Kohlenh.","g"],["f","Fett","g"]];
function renderKcal(){
  chips($("kMetric"),NM.map(m=>[m[0],m[1]]),kMetric,v=>{kMetric=v;renderKcal()});
  chips($("kRange"),[[7,"Woche"],[30,"Monat"],[90,"3 Monate"],[365,"Jahr"]],kRange,v=>{kRange=+v;renderKcal()});
  const m=NM.find(x=>x[0]===kMetric),entries=get("track.entries",[]),goal=numOrNull(get("track.goal",2200));
  const to=today(),from=shift(to,-(kRange-1)),day={};
  entries.forEach(e=>{if(e.date>=from&&e.date<=to){const g=(+e.grams||0)/100;
    const v=kMetric==="kcal"?(+e.kcal||0):(+e[kMetric+"100"]||0)*g;day[e.date]=(day[e.date]||0)+v}});
  let pts=Object.keys(day).sort().map(d=>({x:d,y:Math.round(day[d])}));
  const nDays=pts.length,avg=nDays?pts.reduce((s,p)=>s+p.y,0)/nDays:0;
  const weekly=kRange>90;
  if(weekly){ // Wochen-Durchschnitt, Woche ab Montag
    const wk={};pts.forEach(p=>{const d=parseDay(p.x);d.setDate(d.getDate()-((d.getDay()+6)%7));const k=ds(d);(wk[k]=wk[k]||[]).push(p.y)});
    pts=Object.keys(wk).sort().map(k=>({x:k,y:Math.round(wk[k].reduce((a,b)=>a+b,0)/wk[k].length),label:"Wochenschnitt ("+wk[k].length+" Tage)"}));
  }
  const ref=kMetric==="kcal"&&goal?{y:goal,label:"Ziel "+int(goal)}:null;
  drawChart($("kChart"),pts,{kind:"line",unit:m[2],aria:m[1]+" im Verlauf",from,to,ref,empty:"In diesem Zeitraum gibt es noch keine Einträge im Tagebuch."});
  if(nDays){
    $("kSum").innerHTML=`${esc(m[1])}: im Schnitt <b>${esc(int(avg))} ${esc(m[2])}</b> pro Tag (${nDays} Tag${nDays>1?"e":""} mit Einträgen)`+
      (ref?` · ${avg>goal?esc(int(avg-goal))+" kcal über":esc(int(goal-avg))+" kcal unter"} deinem Ziel`:"")+
      (weekly?". Jeder Punkt ist ein Wochenschnitt.":".")+" Tage ohne Einträge zählen nicht mit.";
  }else $("kSum").textContent="";
}
function renderList(){
  const all=sorted().reverse(),s=showAll?all:all.slice(0,15);
  $("bList").innerHTML=!s.length?'<p class="empty">Noch keine Einträge.</p>':s.map(e=>{
    const main=e.kg?fmt(e.kg)+" kg":"";
    const rest=M.filter(m=>m.k!=="kg"&&e[m.k]).map(m=>m.t+" "+fmt(e[m.k])+" "+m.u);
    return `<div class="ent" role="button" tabindex="0" data-id="${esc(e.id)}"><span class="en">${esc(dLong(e.date))}</span><span class="ek">${esc(main)}</span><span class="ed">${esc(rest.concat(e.note?["„"+e.note+"“"]:[]).join(" · ")||"Tippen zum Bearbeiten")}</span></div>`}).join("")+(all.length>s.length?`<div class="btns"><button id="bAll">Alle ${all.length} Einträge zeigen</button></div>`:"");
  if($("bAll"))$("bAll").onclick=()=>{showAll=true;renderList()};
}
let showAll=false;
function renderAll(){renderHero();calcInit();renderChart();renderKcal();renderList()}
let rz;window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!sec.hidden){renderChart();renderKcal()}},150)});
window.addEventListener("track:body",()=>{body=get("track.body",[]);if(!sec.hidden)renderAll()});
window.addEventListener("storage",e=>{if(e.key==="track.body"){body=get("track.body",[]);if(!sec.hidden)renderAll()}});

resetForm();
})();
