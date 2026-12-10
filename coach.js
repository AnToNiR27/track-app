// Track App – Personal Coach
// Läuft komplett auf dem Handy, ohne Server und ohne bezahlte Dienste.
// Liest: track.entries (Tagebuch), track.goal (kcal-Ziel), track.profile (Mein Bedarf), track.body (Körperdaten).
// Schreibt: track.coach (Trainingsplan + erledigte Trainings).
(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const daysBetween=(a,b)=>Math.round((parseDay(b)-parseDay(a))/864e5);
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const int=n=>Math.round(n).toLocaleString("de-DE");
const fmt=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

const PROT={hold:1.4,lose:1.6,cut:2.0,lean:1.8,gain:1.6};
const GOALNAME={hold:"Gewicht halten",lose:"Abnehmen",cut:"Fett verlieren, Muskeln halten",lean:"Muskelaufbau",gain:"Zunehmen"};

/* ---------- Daten lesen ---------- */
function data(){
  const entries=get("track.entries",[])||[];
  const profile=get("track.profile",null);
  const goalK=num(get("track.goal",0))||0;
  const body=(window.TrackBody&&TrackBody.all?TrackBody.all():get("track.body",[])||[])
    .filter(b=>b&&b.date&&num(b.kg)>0).map(b=>({date:b.date,kg:num(b.kg)})).sort((a,b)=>a.date.localeCompare(b.date));
  const coach=get("track.coach",{})||{};
  coach.log=coach.log||[];
  const goal=(profile&&profile.goal)||"hold";
  const kg=body.length?body[body.length-1].kg:num(profile&&profile.wgt);
  // Bei deutlichem Übergewicht Eiweiß auf ein Referenzgewicht (BMI 25) bzw. die fettfreie Masse beziehen, sonst wird das Ziel unrealistisch hoch.
  const hm=num(profile&&profile.hgt)/100,bf=num(profile&&profile.bf);
  let refKg=kg;
  if(kg&&bf>0&&bf<60)refKg=Math.min(kg,kg*(1-bf/100)/0.85);
  else if(kg&&hm>1&&kg/(hm*hm)>27)refKg=25*hm*hm;
  const protT=refKg?Math.round(refKg*(PROT[goal]||1.4)):0;
  const byDay={};
  entries.forEach(e=>{if(!e||!e.date)return;const d=byDay[e.date]||(byDay[e.date]={k:0,p:0,n:0});d.k+=num(e.kcal);d.p+=num(e.p100)*num(e.grams)/100;d.n++});
  return{entries,profile,goalK,body,coach,goal,kg,protT,byDay,hasProfile:!!(profile&&num(profile.wgt)&&num(profile.hgt)&&num(profile.age))};
}

/* ---------- Bewertung einer Woche (0–100) ---------- */
function weekScore(D,end){ // end = letzter Tag (inkl.), 7 Tage zurück
  const days=[...Array(7)].map((_,i)=>shift(end,-i));
  const logged=days.filter(d=>D.byDay[d]&&D.byDay[d].n);
  const parts=[];
  parts.push({name:"Eintragen",w:25,v:logged.length/7,txt:logged.length+" von 7 Tagen eingetragen"});
  if(D.goalK&&logged.length){
    const v=logged.reduce((s,d)=>{const dev=Math.abs(D.byDay[d].k-D.goalK)/D.goalK;return s+Math.max(0,Math.min(1,(0.35-dev)/0.25))},0)/logged.length;
    const hit=logged.filter(d=>Math.abs(D.byDay[d].k-D.goalK)/D.goalK<=0.1).length;
    parts.push({name:"Kalorien",w:30,v,txt:hit+" Tage nah am Ziel (±10 %)"});
  }
  if(D.protT&&logged.length){
    const v=logged.reduce((s,d)=>s+Math.min(1,D.byDay[d].p/D.protT),0)/logged.length;
    const avg=logged.reduce((s,d)=>s+D.byDay[d].p,0)/logged.length;
    parts.push({name:"Eiweiß",w:20,v,txt:"Ø "+int(avg)+" von "+D.protT+" g"});
  }
  if(D.coach.plan){
    const done=D.coach.log.filter(l=>days.includes(l.date)).length;
    parts.push({name:"Training",w:25,v:Math.min(1,done/D.coach.plan.days),txt:done+" von "+D.coach.plan.days+" Trainings"});
  }
  const W=parts.reduce((s,p)=>s+p.w,0);
  const score=Math.round(parts.reduce((s,p)=>s+p.w*p.v,0)/W*100);
  return{score,parts,logged:logged.length,days};
}
const verdict=s=>s>=85?"Stark! Du bist voll auf Kurs.":s>=70?"Gut gemacht, nur noch Feinschliff.":s>=50?"Solide Basis, da geht noch mehr.":s>=25?"Guter Anfang. Bleib dran, jeden Tag ein bisschen.":"Los geht's: Trag jeden Tag ein, dann kann ich dir besser helfen.";

/* ---------- Gewichtstrend (kg pro Woche) ---------- */
function trend(body){
  const t=today(),pts=body.filter(b=>daysBetween(b.date,t)<=35);
  if(pts.length<2)return null;
  const span=daysBetween(pts[0].date,pts[pts.length-1].date);
  if(span<7)return null;
  const xs=pts.map(p=>daysBetween(pts[0].date,p.date)),ys=pts.map(p=>p.kg);
  const mx=xs.reduce((a,b)=>a+b)/xs.length,my=ys.reduce((a,b)=>a+b)/ys.length;
  let sxy=0,sxx=0;xs.forEach((x,i)=>{sxy+=(x-mx)*(ys[i]-my);sxx+=(x-mx)**2});
  return{perWeek:sxx?sxy/sxx*7:0,span,n:pts.length};
}
function trendAdvice(D,T,avgK){
  if(!T)return D.body.length<2?"Wiege dich 2–3 Mal pro Woche morgens nach dem Klo. Ab etwa 2 Wochen Messungen kann ich dir sagen, ob dein Plan wirkt.":"Noch zu wenig Messungen für einen Trend. Wiege dich weiter 2–3 Mal pro Woche.";
  const w=T.perWeek,pct=D.kg?w/D.kg*100:0,s=(w>0?"+":"")+fmt(w)+" kg pro Woche";
  const onTarget=avgK&&D.goalK?Math.abs(avgK-D.goalK)/D.goalK<=0.1:false;
  const over=avgK&&D.goalK&&avgK>D.goalK*1.1;
  if(D.goal==="lose"||D.goal==="cut"){
    if(pct<-1.2)return s+": Das ist sehr schnell. Iss etwas mehr (ca. +150–200 kcal), sonst verlierst du Muskeln und Energie.";
    if(w<=-0.2)return s+": Perfekt, so verlierst du Fett ohne Muskeln zu opfern. Weiter so!";
    if(over)return s+": Kaum Veränderung, weil du im Schnitt über deinem Ziel liegst. Erst mal das Ziel konsequent treffen.";
    if(onTarget)return s+": Du triffst dein Ziel, aber das Gewicht steht. Senke dein Tagesziel um 150 kcal oder gehe täglich 2.000 Schritte mehr.";
    return s+": Noch kein klarer Abwärtstrend. Trag alles ein, auch Getränke und Öl, das wird oft vergessen.";
  }
  if(D.goal==="lean"||D.goal==="gain"){
    const max=D.goal==="lean"?0.35:0.6;
    if(w>max)return s+": Etwas zu schnell, da kommt auch Fett mit. Iss ca. 150 kcal weniger.";
    if(w>=0.1)return s+": Sauberer Aufbau. Weiter so und im Training die Gewichte langsam steigern.";
    return s+": Das Gewicht steigt nicht. Iss ca. 200 kcal mehr, z. B. eine Handvoll Nüsse oder ein Glas Milch extra.";
  }
  if(Math.abs(w)<=0.25)return s+": Stabil, genau richtig für dein Ziel.";
  return s+(w>0?": Du nimmst leicht zu. Achte auf Snacks und Getränke.":": Du nimmst leicht ab. Iss etwas mehr, wenn das nicht gewollt ist.");
}

/* ---------- Eiweiß-Vorschläge ---------- */
const PROTFOOD=[["250 g Magerquark",30,170],["200 g Skyr",22,126],["150 g Hähnchenbrust",35,165],["1 Dose Thunfisch (130 g)",30,150],["3 Eier",20,230],["200 g Hüttenkäse",24,190],["150 g Linsen gekocht",14,175],["1 Proteinshake mit Milch",35,250],["150 g Tofu",18,180],["150 g Lachs",30,310]];
function protIdeas(gap,kLeft){
  const ok=PROTFOOD.filter(f=>!kLeft||f[2]<=Math.max(kLeft,180)).sort((a,b)=>b[1]/b[2]-a[1]/a[2]);
  const pick=[];let g=0;for(const f of ok){if(g>=gap||pick.length>=2)break;pick.push(f[0]+" ("+f[1]+" g Eiweiß)");g+=f[1]}
  return pick.join(" oder ");
}

/* ---------- Trainingsplan ---------- */
const EX={
  gym:{squat:"Kniebeugen",hinge:"Rumänisches Kreuzheben",leg:"Beinpresse",lunge:"Ausfallschritte mit Kurzhanteln",push:"Bankdrücken",push2:"Schrägbankdrücken Kurzhantel",ohp:"Schulterdrücken",row:"Rudern am Kabel",pull:"Latzug",pull2:"Klimmzüge (oder unterstützt)",side:"Seitheben",bi:"Bizepscurls",tri:"Trizepsdrücken am Kabel",core:"Plank",calf:"Wadenheben"},
  home:{squat:"Kniebeugen (Rucksack als Gewicht)",hinge:"Hüftheben (Glute Bridge)",leg:"Bulgarische Split-Kniebeugen",lunge:"Ausfallschritte",push:"Liegestütze (auf Knien geht auch)",push2:"Liegestütze mit Füßen erhöht",ohp:"Pike-Liegestütze",row:"Rudern unter dem Tisch",pull:"Rudern mit Rucksack vorgebeugt",pull2:"Superman",side:"Seitheben mit Wasserflaschen",bi:"Bizepscurls mit Rucksack",tri:"Dips am Stuhl",core:"Plank",calf:"Wadenheben auf einer Stufe"}
};
const SESS={
  A:["Ganzkörper A",["squat","push","row","hinge","side","core"]],
  B:["Ganzkörper B",["leg","ohp","pull","lunge","tri","core"]],
  C:["Ganzkörper C",["hinge","push2","pull2","squat","bi","calf"]],
  U1:["Oberkörper 1",["push","row","ohp","pull","bi","tri"]],
  L1:["Unterkörper 1",["squat","hinge","lunge","calf","core"]],
  U2:["Oberkörper 2",["push2","pull2","ohp","row","side","tri"]],
  L2:["Unterkörper 2",["leg","hinge","lunge","calf","core"]],
  PU:["Drücken (Brust, Schulter, Trizeps)",["push","ohp","push2","side","tri"]],
  PL:["Ziehen (Rücken, Bizeps)",["pull","row","pull2","bi","core"]],
  LE:["Beine",["squat","hinge","leg","lunge","calf"]]
};
const SPLIT={2:["A","B"],3:["A","B","C"],4:["U1","L1","U2","L2"],5:["PU","PL","LE","U2","L2"],6:["PU","PL","LE","PU","PL","LE"]};
function setsFor(goal,level){
  const s=level==="new"?"3 Sätze":"3–4 Sätze";
  if(goal==="lean"||goal==="gain")return s+" à 6–12 Wiederholungen";
  if(goal==="lose")return s+" à 10–15 Wiederholungen";
  return s+" à 8–12 Wiederholungen";
}
function cardioFor(goal){
  return goal==="lose"||goal==="cut"?"Danach 20–30 Min. lockeres Ausdauertraining (Rad, zügig gehen, Crosstrainer).":goal==="hold"?"Zusätzlich 1–2× pro Woche 30 Min. Ausdauer, wenn du magst.":"Ausdauer nur locker halten, z. B. täglich spazieren.";
}
function sessionHtml(key,plan,goal){
  const [name,list]=SESS[key],ex=EX[plan.place]||EX.gym,items=plan.level==="new"?list.slice(0,5):list;
  return `<b>${esc(name)}</b><ol class="cx-ol">${items.map(k=>`<li>${esc(ex[k])}</li>`).join("")}</ol><p class="hint">${esc(setsFor(goal,plan.level))}. 1–2 Wiederholungen „im Tank“ lassen, 1–2 Min. Pause. Wenn alle Sätze sauber klappen, nächstes Mal etwas mehr Gewicht oder Wiederholungen.</p><p class="hint">${esc(cardioFor(goal))}</p>`;
}

/* ---------- Tipps des Tages ---------- */
const TIPS=["Iss zu jeder Mahlzeit eine Portion Eiweiß (Quark, Eier, Fleisch, Fisch, Hülsenfrüchte). Das macht länger satt und schützt deine Muskeln.",
"Trinke vor jeder Mahlzeit ein großes Glas Wasser. Durst fühlt sich oft wie Hunger an.",
"7–9 Stunden Schlaf helfen beim Abnehmen. Wer schlecht schläft, hat mehr Heißhunger.",
"Gemüse füllt den Teller mit wenig Kalorien. Mach die Hälfte deines Tellers grün.",
"Wiege dein Essen ein paar Wochen lang ab. Danach kannst du Portionen viel besser schätzen.",
"Ein Ausrutscher ruiniert nichts. Was zählt, ist der Schnitt über Wochen, nicht ein einzelner Tag.",
"Kalorien aus Getränken (Saft, Softdrinks, Alkohol) machen nicht satt. Wasser, Tee und Kaffee schwarz sind die besten Begleiter.",
"8.000–10.000 Schritte am Tag verbrennen oft mehr als eine Sporteinheit. Nimm die Treppe und telefoniere im Gehen.",
"Steigere im Krafttraining langsam Gewicht oder Wiederholungen. Nur so wachsen Muskeln weiter.",
"Dein Gewicht schwankt täglich um 1–2 kg durch Wasser und Salz. Schau auf den Trend über Wochen.",
"Plane Snacks vor: Obst, Skyr oder Nüsse griffbereit, dann greifst du seltener zu Süßem.",
"Öl und Butter beim Kochen mitzählen! Ein Esslöffel Öl hat schon rund 90 kcal."];

/* ---------- Oberfläche ---------- */
const css=document.createElement("style");
css.textContent=`
.cx-score{display:flex;align-items:center;gap:16px}
.cx-ring{--p:0;flex:none;width:96px;height:96px;border-radius:50%;background:conic-gradient(#fff calc(var(--p)*1%),rgba(255,255,255,.2) 0);display:grid;place-items:center}
.cx-ring span{width:76px;height:76px;border-radius:50%;background:var(--green);display:grid;place-items:center;font:700 28px Sora,system-ui,sans-serif}
.cx-todo{list-style:none;margin:0;padding:0}
.cx-todo li{display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--line);align-items:flex-start}
.cx-todo li:first-child{border-top:0;padding-top:0}
.cx-todo i{flex:none;font-style:normal;font-size:22px;line-height:1.2}
.cx-todo b{display:block}
.cx-todo p{margin:2px 0 0;font-size:14px;color:var(--mute)}
.cx-todo button{margin-top:8px;min-height:38px;font-size:14px}
.cx-bars{display:grid;gap:8px;margin-top:14px}
.cx-bars div{font-size:13px}
.cx-bars .meter{height:8px;margin-top:3px;background:rgba(255,255,255,.2)}
.cx-bars .meter i{background:#fff}
.cx-ol{margin:8px 0 0;padding-left:22px}
.cx-ol li{padding:2px 0}
.cx-sess{border:1px solid var(--line);border-radius:12px;padding:12px;margin-top:10px}
.cx-sess.next{border:2px solid var(--tom)}
details.cx-sess{color:var(--ink);font-size:16px}details.cx-sess summary{cursor:pointer}
.cx-list{margin:8px 0 0;padding-left:20px}.cx-list li{margin:6px 0}
.cx-inline{display:flex;gap:8px;align-items:flex-end;margin-top:8px}.cx-inline input{margin:0}.cx-inline button{flex:none}
`;
document.head.appendChild(css);

const sec=document.createElement("section");
sec.id="v-coach";sec.hidden=true;
sec.innerHTML=`
<div class="out" id="cxScoreCard"></div>
<div class="card"><h2>Heute zu tun</h2><ul class="cx-todo" id="cxTodo"></ul></div>
<div class="card" id="cxWeek"></div>
<div class="card" id="cxPlan"></div>
<div class="card"><h2>Tipp des Tages</h2><p id="cxTip" style="margin:0"></p></div>
<p class="hint">Der Coach gibt allgemeine Hinweise und ersetzt keine ärztliche Beratung. Bei Vorerkrankungen oder Schmerzen bitte vorher ärztlich abklären.</p>`;
(document.querySelector("main")||document.body).appendChild(sec);

const nav=document.querySelector("nav");
if(nav&&!nav.querySelector('[data-v="coach"]')){
  const b=document.createElement("button");b.dataset.v="coach";b.textContent="Coach";b.setAttribute("aria-current","false");
  nav.appendChild(b);
}
function go(v){
  if(window.TrackApp&&TrackApp.view)return TrackApp.view(v);
  const b=document.querySelector(`nav button[data-v="${v}"]`);if(b)b.click();
}
// Falls die App (noch) kein generisches view() hat: selbst ein-/ausblenden.
if(nav)nav.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;sec.hidden=b.dataset.v!=="coach";if(b.dataset.v==="coach")render()});
window.addEventListener("track:view",e=>{if(e.detail==="coach"){sec.hidden=false;render()}});
window.addEventListener("track:body",()=>{if(!sec.hidden)render()});
window.addEventListener("storage",()=>{if(!sec.hidden)render()});

function bodyTab(){const b=[...document.querySelectorAll("nav button")].find(x=>/body|körper|koerper/i.test(x.dataset.v||""));return b&&b.dataset.v}
function addWeight(kg){
  kg=num(kg);if(!(kg>20&&kg<400))return false;
  const date=today();
  if(window.TrackBody&&TrackBody.add){TrackBody.add({date,kg})}
  else{const all=get("track.body",[])||[],now=Date.now();all.push({id:"b"+now.toString(36)+Math.random().toString(36).slice(2,6),date,kg,createdAt:now,updatedAt:now});put("track.body",all);window.dispatchEvent(new CustomEvent("track:body"))}
  return true;
}

function render(){
  const D=data(),t=today(),hour=new Date().getHours();
  /* Bewertung: letzte 7 Tage inkl. heute */
  const W=weekScore(D,t),Wprev=weekScore(D,shift(t,-7));
  const delta=W.score-Wprev.score,hasPrev=Wprev.logged>0;
  $("cxScoreCard").innerHTML=`
    <div class="cx-score"><div class="cx-ring" style="--p:${W.score}"><span>${W.score}</span></div>
    <div><div style="opacity:.85;font-size:14px">Deine Woche (letzte 7 Tage)</div><div style="font:700 20px/1.25 Sora,system-ui,sans-serif">${esc(verdict(W.score))}</div>
    ${hasPrev?`<div style="font-size:14px;opacity:.9;margin-top:4px">${delta>0?"▲ "+delta+" Punkte besser":delta<0?"▼ "+(-delta)+" Punkte weniger":"Gleich"} als die Woche davor</div>`:""}</div></div>
    <div class="cx-bars">${W.parts.map(p=>`<div>${esc(p.name)} · ${esc(p.txt)}<div class="meter"><i style="width:${Math.round(p.v*100)}%"></i></div></div>`).join("")}</div>
    ${D.hasProfile?`<div style="font-size:14px;opacity:.85;margin-top:10px">Ziel: ${esc(GOALNAME[D.goal]||"")}${D.goalK?" · "+int(D.goalK)+" kcal":""}${D.protT?" · "+D.protT+" g Eiweiß":""}</div>`:""}`;

  /* Heute zu tun */
  const todo=[],td=D.byDay[t]||{k:0,p:0,n:0};
  if(!D.hasProfile)todo.push(["👤","Erzähl mir etwas über dich","Trag unter „Mein Bedarf“ Alter, Größe, Gewicht und dein Ziel ein. Dann passe ich alles an dich an.",`<button class="pri" data-go="need">Zu „Mein Bedarf“</button>`]);
  else if(!get("track.goal",null))todo.push(["🎯","Tagesziel festlegen","Tippe in „Mein Bedarf“ auf „Als Tagesziel übernehmen“, damit ich weiß, wie viel du essen solltest.",`<button data-go="need">Zu „Mein Bedarf“</button>`]);
  if(D.goalK){
    const left=D.goalK-td.k;
    if(!td.n)todo.push(["📝",hour<11?"Starte mit dem Frühstück":"Heute ist noch nichts eingetragen","Trag ein, was du isst, auch kleine Snacks und Getränke. Nachtragen geht jederzeit.",`<button data-go="scan">Essen eintragen</button>`]);
    else if(left>D.goalK*0.1)todo.push(["🍽️","Noch "+int(left)+" kcal übrig",hour>=20?"Wenn du noch Hunger hast: lieber etwas Eiweißreiches als Süßes. Kleinere Reste sind okay.":"Verteile den Rest auf die nächsten Mahlzeiten. Nicht zu wenig essen, sonst kommt abends der Heißhunger."]);
    else if(left<-D.goalK*0.1){const walk=D.kg?Math.round(3.5*D.kg*0.5):150;todo.push(["🚶",int(-left)+" kcal über dem Ziel","Kein Drama, ein Tag entscheidet nichts. 30 Minuten zügig spazieren verbrennen etwa "+walk+" kcal. Morgen ganz normal weiter, nicht hungern."])}
    else todo.push(["✅","Kalorien heute im Ziel","Genau richtig. So kann es weitergehen!"]);
  }
  if(D.protT&&td.n){
    const gap=Math.round(D.protT-td.p);
    if(gap>15)todo.push(["🥚","Noch "+gap+" g Eiweiß","Zum Beispiel "+protIdeas(gap,D.goalK?D.goalK-td.k:0)+"."]);
    else todo.push(["💪","Eiweißziel erreicht","Deine Muskeln sagen danke."]);
  }
  if(D.coach.plan){
    const doneToday=D.coach.log.some(l=>l.date===t);
    const keys=SPLIT[D.coach.plan.days]||SPLIT[3],next=keys[D.coach.log.length%keys.length];
    const week=D.coach.log.filter(l=>daysBetween(l.date,t)<7).length;
    const yest=D.coach.log.some(l=>l.date===shift(t,-1));
    if(doneToday)todo.push(["🏆","Training erledigt","Stark! Heute gut essen, viel trinken und früh schlafen, dann wachsen die Muskeln.",`<button data-undo="1">Rückgängig</button>`]);
    else if(week>=D.coach.plan.days)todo.push(["🛋️","Wochenziel geschafft","Du hast diese Woche schon "+week+"× trainiert. Heute Erholung oder ein Spaziergang."]);
    else if(yest&&D.coach.plan.days<=3)todo.push(["😴","Heute Ruhetag","Du hast gestern trainiert. Muskeln wachsen in der Pause. Nächstes Mal: "+SESS[next][0]+".",`<button data-done="1">Trotzdem trainiert</button>`]);
    else todo.push(["🏋️","Training: "+SESS[next][0],"Noch "+(D.coach.plan.days-week)+" Training(s) diese Woche. Übungen siehst du unten im Plan.",`<button class="pri" data-done="1">Training erledigt</button>`]);
  }else todo.push(["🏋️","Trainingsplan erstellen","Sag mir, wie oft und wo du trainieren kannst. Ich baue dir einen Plan.",`<button data-scroll="cxPlan">Plan erstellen</button>`]);
  const lastW=D.body[D.body.length-1],since=lastW?daysBetween(lastW.date,t):null;
  if(since===null||since>=4){
    const bt=bodyTab();
    todo.push(["⚖️",since===null?"Wiege dich":"Letztes Wiegen vor "+since+" Tagen","Am besten morgens nach dem Klo, vor dem Frühstück. So sehen wir, ob dein Plan wirkt.",
      `<div class="cx-inline"><div style="flex:1"><label for="cxKg">Gewicht heute (kg)</label><input id="cxKg" type="number" inputmode="decimal" step="0.1" placeholder="${D.kg?esc(fmt(D.kg)):"z. B. 80"}"></div><button class="pri" data-kg="1">Speichern</button></div>${bt?`<button data-go="${esc(bt)}">Alle Körperdaten</button>`:""}`]);
  }
  // Serie
  let streak=0,d=td.n?t:shift(t,-1);while(D.byDay[d]&&D.byDay[d].n){streak++;d=shift(d,-1)}
  if(streak>=3)todo.push(["🔥",streak+" Tage in Folge eingetragen","Super Serie! Gewohnheiten entstehen genau so."]);
  $("cxTodo").innerHTML=todo.map(x=>`<li><i aria-hidden="true">${x[0]}</i><div><b>${esc(x[1])}</b><p>${esc(x[2])}</p>${x[3]||""}</div></li>`).join("");

  /* Wochenanalyse */
  const logged=W.days.filter(x=>D.byDay[x]&&D.byDay[x].n);
  const avgK=logged.length?logged.reduce((s,x)=>s+D.byDay[x].k,0)/logged.length:0;
  const avgP=logged.length?logged.reduce((s,x)=>s+D.byDay[x].p,0)/logged.length:0;
  const T=trend(D.body);
  const adv=[];
  if(logged.length<4)adv.push("Trag an mindestens 5 Tagen pro Woche ein. Dann werden meine Auswertungen richtig genau.");
  if(D.goalK&&avgK){
    const dev=(avgK-D.goalK)/D.goalK;
    if(dev>0.1)adv.push("Du isst im Schnitt "+int(avgK-D.goalK)+" kcal über deinem Ziel. Schau, welche Mahlzeit am meisten ausmacht, und tausche dort eine Sache.");
    else if(dev<-0.15)adv.push("Du isst im Schnitt "+int(D.goalK-avgK)+" kcal unter deinem Ziel. Zu wenig essen bremst Training und Stimmung. Oder fehlen Einträge?");
    else adv.push("Deine Kalorien passen im Schnitt sehr gut zum Ziel.");
  }
  if(D.protT&&avgP&&avgP<D.protT*0.8)adv.push("Eiweiß ist dein größter Hebel: Ø "+int(avgP)+" g, Ziel "+D.protT+" g. Plane zu jeder Mahlzeit eine Eiweißquelle ein.");
  adv.push(trendAdvice(D,T,avgK));
  if(D.coach.plan){const done=D.coach.log.filter(l=>W.days.includes(l.date)).length;if(done<D.coach.plan.days)adv.push(done+" von "+D.coach.plan.days+" Trainings geschafft. Leg dir feste Tage in den Kalender, das hilft enorm.")}
  $("cxWeek").innerHTML=`<h2>Wochenanalyse</h2>
    <div class="row" style="margin-top:0">
      <div><label>Ø Kalorien</label><b class="big" style="font-size:24px">${avgK?int(avgK):"–"}</b></div>
      <div><label>Ø Eiweiß</label><b class="big" style="font-size:24px">${avgP?int(avgP)+" g":"–"}</b></div>
      <div><label>Gewicht pro Woche</label><b class="big" style="font-size:24px">${T?(T.perWeek>0?"+":"")+fmt(T.perWeek)+" kg":"–"}</b></div>
    </div>
    <ul class="cx-list">${adv.map(a=>`<li>${esc(a)}</li>`).join("")}</ul>`;

  /* Trainingsplan */
  const P=D.coach.plan;
  if(!P||D.coach.editing){
    const p=P||{days:3,place:"gym",level:"new"};
    $("cxPlan").innerHTML=`<h2>Dein Trainingsplan</h2><p class="hint" style="margin-top:0">Passend zu deinem Ziel „${esc(GOALNAME[D.goal]||"Fit werden")}“.</p>
      <div class="row">
        <div><label for="cxDays">Wie oft pro Woche?</label><select id="cxDays">${[2,3,4,5,6].map(n=>`<option value="${n}"${n==p.days?" selected":""}>${n}× pro Woche</option>`).join("")}</select></div>
        <div><label for="cxPlace">Wo?</label><select id="cxPlace"><option value="gym"${p.place==="gym"?" selected":""}>Fitnessstudio</option><option value="home"${p.place==="home"?" selected":""}>Zuhause, ohne Geräte</option></select></div>
        <div><label for="cxLevel">Erfahrung</label><select id="cxLevel"><option value="new"${p.level==="new"?" selected":""}>Anfänger</option><option value="adv"${p.level==="adv"?" selected":""}>Fortgeschritten</option></select></div>
      </div>
      <div class="btns"><button class="pri" data-mkplan="1">Plan erstellen</button>${P?`<button data-cancelplan="1">Abbrechen</button>`:""}</div>`;
  }else{
    const keys=SPLIT[P.days]||SPLIT[3],nextI=D.coach.log.length%keys.length;
    const seen=new Set();
    const order=keys.map((k,i)=>({k,i})).filter(o=>{if(seen.has(o.k))return false;seen.add(o.k);return true});
    $("cxPlan").innerHTML=`<h2>Dein Trainingsplan</h2>
      <p class="hint" style="margin-top:0">${P.days}× pro Woche · ${P.place==="home"?"Zuhause":"Fitnessstudio"} · ${P.level==="new"?"Anfänger":"Fortgeschritten"}. Reihenfolge: ${esc(keys.map(k=>SESS[k][0]).join(" → "))}, dann von vorn. Immer mindestens einen Tag Pause, wenn du dieselben Muskeln trainierst.</p>
      ${order.map(o=>keys[nextI]===o.k?`<div class="cx-sess next"><small style="color:var(--tom);font-weight:600">ALS NÄCHSTES</small><br>${sessionHtml(o.k,P,D.goal)}</div>`:`<details class="cx-sess"><summary><b>${esc(SESS[o.k][0])}</b></summary>${sessionHtml(o.k,P,D.goal).replace(/^<b>.*?<\/b>/,"")}</details>`).join("")}
      <p class="hint">Vorher 5 Min. aufwärmen (z. B. Hampelmann, Armkreisen, leichte Kniebeugen). Saubere Technik geht vor Gewicht.</p>
      <div class="btns"><button data-editplan="1">Plan ändern</button></div>`;
  }

  /* Tipp */
  const n=Math.floor(parseDay(t)/864e5);
  $("cxTip").textContent=TIPS[((n%TIPS.length)+TIPS.length)%TIPS.length];
}

sec.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const C=get("track.coach",{})||{};C.log=C.log||[];
  if(b.dataset.go){go(b.dataset.go);return}
  if(b.dataset.scroll){$(b.dataset.scroll).scrollIntoView({behavior:"smooth"});return}
  if(b.dataset.done){const keys=SPLIT[(C.plan||{}).days]||SPLIT[3];C.log.push({date:today(),s:keys[C.log.length%keys.length]});put("track.coach",C);render();return}
  if(b.dataset.undo){const i=C.log.map(l=>l.date).lastIndexOf(today());if(i>=0)C.log.splice(i,1);put("track.coach",C);render();return}
  if(b.dataset.kg){if(addWeight($("cxKg").value))render();else{$("cxKg").focus();$("cxKg").setCustomValidity("Bitte ein Gewicht in kg eingeben");$("cxKg").reportValidity();$("cxKg").setCustomValidity("")}return}
  if(b.dataset.mkplan){C.plan={days:+$("cxDays").value,place:$("cxPlace").value,level:$("cxLevel").value,created:today()};delete C.editing;put("track.coach",C);render();$("cxPlan").scrollIntoView({behavior:"smooth"});return}
  if(b.dataset.editplan){C.editing=true;put("track.coach",C);render();return}
  if(b.dataset.cancelplan){delete C.editing;put("track.coach",C);render();return}
});
sec.addEventListener("keydown",e=>{if(e.target.id==="cxKg"&&e.key==="Enter"){const b=sec.querySelector("[data-kg]");if(b)b.click()}});

window.TrackCoach={render};
})();
