// Nuvio – Personal Coach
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
const hm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+" h"+(m%60?" "+(m%60)+" min":"")};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

const PROT={hold:1.4,lose:1.6,cut:2.0,lean:2.0,gain:1.8};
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
  // Eiweißziel aus „Mein Bedarf“ (bei Muskelaufbau 2 g pro kg Körpergewicht), sonst eigene Schätzung
  const pg=num(get("track.protGoal",0));
  const protT=pg||(refKg?Math.round(refKg*(PROT[goal]||1.4)):0);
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
  if(window.TrackHabits){const H=TrackHabits.habits(),sl=days.map(d=>TrackHabits.sleepHours(H[d])).filter(Boolean);
    if(sl.length>=3){const avg=sl.reduce((a,b)=>a+b)/sl.length;parts.push({name:"Schlaf",w:15,v:Math.max(0,Math.min(1,(avg-5)/2)),txt:"Ø "+hm(avg)+" pro Nacht"})}}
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
  const cy=window.TrackMood&&TrackMood.cycleOn()?TrackMood.phase(today()):null;
  const pre=cy&&(cy.ph==="pms"||cy.ph==="men")?" Hinweis: Rund um die Periode lagert der Körper oft 0,5–2 kg Wasser ein. Vergleiche dein Gewicht am besten immer am gleichen Zyklustag.":"";
  return trendAdvice0(D,T,avgK)+pre;
}
function trendAdvice0(D,T,avgK){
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


/* ---------- Stimmt die Rechnung? Ziel an den echten Verbrauch anpassen ---------- */
// Echter Verbrauch = Ø gegessene kcal − (Gewichtstrend kg/Tag × 7.700 kcal). Einzelne Tage zählen nicht, nur der Trend.
function adapt(D){
  const P=D.profile||{},t=today(),C=D.coach,goal=D.goal;
  if(!D.hasProfile||!D.goalK)return null;
  const w=D.kg||num(P.wgt),h=num(P.hgt),a=num(P.age),bf=num(P.bf),pal=num(P.pal)||1.375;
  const bmr=bf>0&&bf<60?370+21.6*w*(1-bf/100):10*w+6.25*h-5*a+(P.sex==="w"?-161:5),model=bmr*pal;
  const last=C.adjust&&C.adjust.date,since=last?daysBetween(last,t):999;
  const from=shift(t,-27),start=last&&since<28?last:from;
  const W=D.body.filter(b=>b.date>=start&&b.date<=t);
  const span=W.length>=2?daysBetween(W[0].date,W[W.length-1].date):0;
  const minDays=10;
  if(W.length<3||span<minDays-2){
    const day=W.length?daysBetween(W[0].date,t)+1:0;
    return{wait:true,day,minDays,weights:W.length,since:last?since:null};
  }
  const xs=W.map(b=>daysBetween(W[0].date,b.date)),ys=W.map(b=>b.kg),mx=xs.reduce((p,c)=>p+c)/xs.length,my=ys.reduce((p,c)=>p+c)/ys.length;
  let sxy=0,sxx=0;xs.forEach((x,i)=>{sxy+=(x-mx)*(ys[i]-my);sxx+=(x-mx)**2});
  const perDay=sxx?sxy/sxx:0;
  const days=[];for(let d=W[0].date;d<=W[W.length-1].date;d=shift(d,1))days.push(d);
  const logged=days.filter(d=>D.byDay[d]&&D.byDay[d].n&&D.byDay[d].k>600);
  const cover=logged.length/days.length;
  if(cover<0.7)return{cover,logged:logged.length,days:days.length};
  const avgK=logged.reduce((s2,d)=>s2+D.byDay[d].k,0)/logged.length;
  const real=avgK-perDay*7700;
  const delta=D.goalK-model;               // geplanter Überschuss/Defizit
  const min=P.sex==="w"?1200:1500;
  let sug=Math.round((real+delta)/10)*10;
  sug=Math.max(min,Math.min(D.goalK+300,Math.max(D.goalK-300,sug)));
  const expWeek=delta*7/7700,realWeek=perDay*7;
  return{real,model,avgK,perWeek:realWeek,expWeek,sug,diff:sug-D.goalK,cover,span,since:last?since:null};
}
const ASKQ="Ich halte mich seit 10 Tagen an mein Kalorienziel, sehe aber keinen Erfolg auf der Waage. Was soll ich ändern?";
const ASKBOX=`<div class="warn" style="background:rgba(31,77,58,.10);margin-top:12px">Kein Erfolg nach 10 Tagen? Dann frag den Coach um Rat.<div class="btns" style="margin-top:8px"><button data-askcoach="1">Coach um Rat fragen</button></div></div>`;
function askCoach(){
  go("coach");
  setTimeout(()=>{const q=document.getElementById("askq"),c=document.getElementById("askc");if(q){q.value=ASKQ;q.dispatchEvent(new Event("input"))}(c||document.getElementById("cxAdapt")).scrollIntoView({behavior:"smooth"})},80);
}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-askcoach]");if(b){e.preventDefault();askCoach()}});
function needHint(){
  const need=document.getElementById("v-need");if(!need||document.getElementById("cxNeedHint"))return;
  const out=need.querySelector(".out");const d=document.createElement("div");d.id="cxNeedHint";d.className="card";
  d.innerHTML=`<p style="margin:0">Dein Kalorienziel ist eine Schätzung. Der Coach vergleicht es mit deinem echten Gewichtsverlauf und passt es spätestens nach 10 Tagen an.</p>`+ASKBOX;
  if(out&&out.nextSibling)need.insertBefore(d,out.nextSibling);else need.appendChild(d);
}
needHint();window.addEventListener("track:view",e=>{if(e.detail==="need")needHint()});
function adaptHtml(D){
  const h0=adaptHtml0(D);return h0?h0+ASKBOX:"";
}
function adaptHtml0(D){
  const A=adapt(D);if(!A)return"";
  const lose=D.goal==="lose"||D.goal==="cut",gain=D.goal==="lean"||D.goal==="gain";
  let h=`<h2>Stimmt die Rechnung?</h2>`;
  if(A.wait){
    h+=`<p style="margin:0">${A.weights?`Tag ${Math.min(A.day,A.minDays)} von ${A.minDays}. `:""}${lose?"Wenn die Waage in den ersten Tagen nicht sinkt, ist das völlig normal.":gain?"Wenn die Waage in den ersten Tagen nicht steigt, ist das völlig normal.":"Dein Gewicht schwankt von Tag zu Tag, das ist normal."} Wasser, Salz, Kohlenhydrate, Verdauung und Training lassen das Gewicht täglich um 1–2 kg schwanken. Das überdeckt am Anfang den echten Fortschritt.</p>
    <p class="hint">${A.since!=null&&A.since<10?"Dein Ziel wurde vor "+A.since+" Tagen angepasst. ":""}Wiege dich jeden Morgen und trag dein Essen ein. Spätestens nach ${A.minDays} Tagen rechne ich mit deinen echten Werten nach und schlage dir ein angepasstes Kalorienziel vor, falls die Rechnung nicht stimmt.${A.weights<3?" Bisher "+A.weights+" Messung"+(A.weights===1?"":"en")+".":""}</p>`;
    return h;
  }
  if(A.cover!=null&&A.real==null){
    return h+`<p style="margin:0">Ich kann noch nicht sicher nachrechnen: Nur an ${A.logged} von ${A.days} Tagen ist dein Essen vollständig eingetragen. Trag mindestens 5 von 7 Tagen komplett ein, auch Getränke und Snacks, dann sehe ich, ob dein Kalorienziel passt.</p>`;
  }
  const s=v=>(v>0?"+":"")+fmt(v)+" kg";
  h+=`<div class="row" style="margin-top:0">
    <div><label>Erwartet pro Woche</label><b class="big" style="font-size:22px">${s(A.expWeek)}</b></div>
    <div><label>Tatsächlich pro Woche</label><b class="big" style="font-size:22px">${s(A.perWeek)}</b></div>
    <div><label>Dein echter Verbrauch</label><b class="big" style="font-size:22px">${int(A.real)} kcal</b></div></div>`;
  if(Math.abs(A.diff)<100){
    h+=`<p>✅ Die Rechnung stimmt. Du isst im Schnitt ${int(A.avgK)} kcal und dein Gewicht verändert sich wie geplant. Dein Ziel von ${int(D.goalK)} kcal passt, weiter so!</p>`;
  }else{
    const why=A.real<A.model?"Dein Körper verbraucht etwa "+int(A.model-A.real)+" kcal weniger als die Formel geschätzt hat. Das ist normal, Formeln liegen bei vielen Menschen 10 % daneben.":"Dein Körper verbraucht etwa "+int(A.real-A.model)+" kcal mehr als die Formel geschätzt hat.";
    const over=A.avgK-D.goalK;
    const note=over>150?" Außerdem isst du im Schnitt "+int(over)+" kcal mehr als dein Ziel. Trag wirklich alles ein und versuch, dein Ziel zu treffen.":over<-150?" Du isst im Schnitt "+int(-over)+" kcal weniger als dein Ziel. Falls Einträge fehlen, trag sie nach, sonst stimmt die Rechnung nicht.":"";
    const what=A.diff<0?(lose?"Damit du wie geplant abnimmst, schlage ich vor:":"Damit du nicht ungewollt zunimmst, schlage ich vor:"):(gain?"Damit du wie geplant zunimmst, schlage ich vor:":lose?"Du nimmst schneller ab als geplant. Damit du keine Muskeln verlierst, darfst du mehr essen:":"Du darfst etwas mehr essen:");
    h+=`<p>${esc(why+note)} ${esc(what)}</p>
    <div class="out" style="margin:10px 0"><div style="opacity:.85">Neues Kalorienziel</div><div class="big" style="font-size:36px">${int(A.sug)} kcal</div><div style="opacity:.85;font-size:14px">bisher ${int(D.goalK)} kcal (${A.diff>0?"+":""}${int(A.diff)})</div></div>
    <div class="btns"><button class="pri" data-adapt="${A.sug}">Neues Ziel übernehmen</button></div>
    <p class="hint">Ich passe höchstens 300 kcal auf einmal an und prüfe nach weiteren 10 Tagen wieder. Berechnet aus ${A.span} Tagen Gewichtstrend und deinem Tagebuch. Unter ${D.profile&&D.profile.sex==="w"?"1.200":"1.500"} kcal gehe ich nicht.</p>`;
  }
  return h;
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
// Grundlage: ACSM Position Stand Krafttraining 2026 (mind. 2×/Woche alle großen Muskelgruppen, 2–3 Wdh. vor dem Limit,
// ≥10 Sätze pro Muskelgruppe/Woche für Muskelaufbau, ≥80 % 1RM für Maximalkraft, Last 30–100 % 1RM bei Muskelaufbau gleich wirksam,
// Periodisierung ohne klaren Zusatznutzen, Zuhause/Geräte gleichwertig, Power-Training 30–70 % 1RM für Ältere)
// und Plan-Aufbau nach FITT-VP (Häufigkeit, Intensität, Zeit, Art, Umfang, Steigerung) mit klarer Dosierung und Sicherheitshinweisen.
const SESS={
  A:["Ganzkörper A",["squat","push","row","hinge","side","core"]],
  B:["Ganzkörper B",["leg","push2","pull","lunge","ohp","tri"]],
  C:["Ganzkörper C",["squat","push2","pull2","hinge","ohp","bi"]],
  U1:["Oberkörper 1",["push","row","push2","pull","side","tri"]],
  L1:["Unterkörper 1",["squat","hinge","lunge","calf","core"]],
  U2:["Oberkörper 2",["push","pull2","ohp","row","bi","side"]],
  L2:["Unterkörper 2",["leg","hinge","lunge","calf","core"]],
  PU:["Drücken (Brust, Schulter, Trizeps)",["push","ohp","push2","side","tri"]],
  PL:["Ziehen (Rücken, Bizeps)",["pull","row","pull2","bi","core"]],
  LE:["Beine und Po",["squat","hinge","leg","lunge","calf"]]
};
const SPLIT={2:["A","B"],3:["A","B","C"],4:["U1","L1","U2","L2"],5:["PU","PL","LE","U2","L2"],6:["PU","PL","LE","PU","PL","LE"]};
// Welche Muskelgruppen eine Übung trifft (1 = Hauptmuskel, 0,5 = hilft mit) – für die Sätze pro Muskelgruppe und Woche.
const MUS={squat:{Beine:1,Po:.5},leg:{Beine:1,Po:.5},lunge:{Beine:1,Po:1},hinge:{Po:1,Beine:.5},push:{Brust:1,Schultern:.5},push2:{Brust:1,Schultern:.5},ohp:{Schultern:1},row:{Rücken:1},pull:{Rücken:1},pull2:{Rücken:1},side:{Schultern:1},bi:{},tri:{},core:{},calf:{}};
const MAJOR=["Brust","Rücken","Schultern","Beine","Po"];
const FOCUS={muscle:"Muskeln aufbauen",strength:"Stärker werden (Maximalkraft)",fit:"Fit und gesund bleiben"};
const defFocus=goal=>goal==="lean"||goal==="gain"||goal==="cut"?"muscle":"fit";
const sessEx=(key,plan)=>plan.level==="new"?SESS[key][1].slice(0,5):SESS[key][1];
function weekCount(plan){ // Übungen pro Muskelgruppe und Woche
  const c={};MAJOR.forEach(m=>c[m]=0);
  (SPLIT[plan.days]||SPLIT[3]).forEach(k=>sessEx(k,plan).forEach(x=>Object.entries(MUS[x]).forEach(([m,v])=>c[m]+=v)));
  return c;
}
function dose(plan,goal,age){
  const focus=plan.focus||defFocus(goal),home=plan.place==="home",cnt=weekCount(plan);
  const minC=Math.min(...MAJOR.map(m=>cnt[m]));
  let sets,reps,inten,tempo,rest,restMin;
  if(focus==="muscle"){
    sets=Math.max(2,Math.min(4,Math.ceil(10/minC)));
    reps=home?"8–20 Wiederholungen":"6–15 Wiederholungen";
    inten="Leichtes oder schweres Gewicht wirkt gleich gut, solange du 2–3 Wiederholungen vor dem Limit aufhörst.";
    tempo="Gewicht in ca. 3 Sekunden kontrolliert absenken, dann zügig hoch. Das Absenken ist ein starker Wachstumsreiz.";
    rest="ca. 2 Minuten";restMin=2;
  }else if(focus==="strength"){
    sets=3;reps="3–6 Wiederholungen";
    inten=home?"Für echte Maximalkraft braucht es schwere Lasten (ab 80 % deines Maximalgewichts). Zuhause nimmst du die schwerste Variante, die du sauber 3–6 Mal schaffst. Im Studio geht das besser.":"Schwer: mindestens 80 % deines Maximalgewichts, also ein Gewicht, das du höchstens ca. 8 Mal schaffen würdest. Mach nur 3–6, dann bleiben 2–3 im Tank.";
    if(plan.level==="new")inten="Die ersten 4 Wochen erst die Technik lernen: mittleres Gewicht, 8–10 Wiederholungen. Danach schwer werden. "+inten;
    tempo="Kontrolliert absenken, kraftvoll hochdrücken. Kleine Übungen (Arme, Schultern, Waden) mit 8–12 Wiederholungen.";
    rest="2–3 Minuten";restMin=2.5;
  }else{
    sets=2;reps="8–15 Wiederholungen";
    inten="Mittel bis fordernd: Hör auf, wenn noch 2–3 Wiederholungen gehen würden.";
    tempo="Ruhig und kontrolliert, ca. 2–3 Sekunden absenken.";
    rest="1–2 Minuten";restMin=1.5;
  }
  const weekly={};MAJOR.forEach(m=>weekly[m]=Math.round(cnt[m]*sets));
  const startSets=plan.level==="new"?Math.max(1,sets-1):sets;
  const exPerSess=Math.round((SPLIT[plan.days]||SPLIT[3]).reduce((s,k)=>s+sessEx(k,plan).length,0)/plan.days);
  const minutes=Math.round((exPerSess*sets*(0.75+restMin)+5)/5)*5;
  const power=age>=60?"Extra für dich ab 60: Mach bei einer Übung pro Training die Aufwärtsbewegung bewusst schnell und explosiv, mit leichtem bis mittlerem Gewicht (z. B. schnell vom Stuhl aufstehen). Das hält Kraft und Gangsicherheit im Alltag.":"";
  return{focus,sets,startSets,reps,inten,tempo,rest,weekly,minutes,power};
}
function cardioFor(goal){
  return goal==="lose"||goal==="cut"?"20–30 Min. lockeres Ausdauertraining nach dem Krafttraining oder an freien Tagen (Rad, zügig gehen, Crosstrainer).":goal==="hold"?"Zusätzlich 1–2× pro Woche 30 Min. Ausdauer, wenn du magst.":"Ausdauer nur locker halten, z. B. täglich spazieren.";
}
function sessionHtml(key,plan,goal,Do){
  const ex=EX[plan.place]||EX.gym;
  const ISO=["side","bi","tri","calf"];
  const rep=k=>k==="core"?"20–45 Sek.":Do.focus==="strength"&&ISO.includes(k)?"8–12":Do.reps.replace(" Wiederholungen","");
  return `<b>${esc(SESS[key][0])}</b><ol class="cx-ol">${sessEx(key,plan).map(k=>`<li>${esc(ex[k])} <span class="cx-dose">${Do.sets} × ${esc(rep(k))}</span></li>`).join("")}</ol>`;
}
function planHead(P,goal,Do){
  const w=Do.weekly,low=MAJOR.filter(m=>w[m]<10);
  const vol=Do.focus==="muscle"?(low.length?`Pro Muskelgruppe ca. ${MAJOR.map(m=>m+" "+w[m]).join(", ")} Sätze pro Woche. Für maximalen Muskelaufbau sind 10+ ideal${P.days<4?", das schaffst du leichter mit einem Training mehr pro Woche":""}.`:`Jede große Muskelgruppe bekommt 10 oder mehr Sätze pro Woche (${MAJOR.map(m=>m+" "+w[m]).join(", ")}). Das ist die Empfehlung für Muskelaufbau.`):
    `Pro Übung ${Do.sets} Sätze, das reicht laut Leitlinien für Kraftzuwächse.`;
  const rows=[
    ["Häufigkeit",P.days+"× pro Woche, jede große Muskelgruppe mind. 2× pro Woche"+(P.days===2?" (das Minimum, das nachweislich wirkt)":"")+"."],
    ["Intensität",Do.inten],
    ["Zeit","Ca. "+Do.minutes+" Min. pro Training, Pause zwischen den Sätzen "+Do.rest+". Vorher 5 Min. aufwärmen."],
    ["Art",(P.place==="home"?"Zuhause mit Körpergewicht und Alltagsgegenständen. Das ist laut Leitlinien genauso wirksam wie Geräte, solange es fordert.":"Grundübungen im Studio mit freien Gewichten und Maschinen.")],
    ["Umfang",(Do.startSets<Do.sets?"Die ersten 2 Wochen "+(Do.startSets===1?"1 Satz":Do.startSets+" Sätze")+" pro Übung zum Lernen, danach "+Do.sets+". ":"")+vol],
    ["Tempo",Do.tempo],
    ["Steigerung","Schaffst du in allen Sätzen das obere Ende der Wiederholungen und es bleiben noch 2–3 im Tank, nimm nächstes Mal 2,5–5 % mehr Gewicht"+(P.place==="home"?" oder eine schwerere Variante":"")+". Ständiges Wechseln des Plans ist nicht nötig: Dranbleiben schlägt den perfekten Plan."]
  ];
  return `<dl class="cx-fitt">${rows.map(r=>`<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>${Do.power?`<p class="warn" style="background:rgba(31,77,58,.12)">${esc(Do.power)}</p>`:""}
  <p class="hint">Ausdauer: ${esc(cardioFor(goal))}</p>`;
}
const SAFETY="Sicherheit: Muskelbrennen ist normal, stechender Schmerz in Gelenken oder Rücken nicht. Dann die Übung abbrechen. Saubere Technik geht immer vor Gewicht. Bei Herz-Kreislauf-Erkrankungen, Bluthochdruck, Schwangerschaft, nach Verletzungen oder Operationen vorher ärztlich abklären. Brustschmerz, Atemnot oder Schwindel: sofort aufhören.";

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
"Öl und Butter beim Kochen mitzählen! Ein Esslöffel Öl hat schon rund 90 kcal.",
"Du musst nicht bis zum Muskelversagen trainieren. Hör auf, wenn noch 2–3 Wiederholungen gehen würden. Das wirkt fast genauso gut und schont Gelenke.",
"Schon 2 Krafttrainings pro Woche bringen messbar mehr Kraft und Muskeln. Regelmäßig dranbleiben ist wichtiger als der perfekte Plan.",
"Für Muskelaufbau ist es egal, ob du leicht oder schwer trainierst, solange die letzten Wiederholungen richtig anstrengend sind.",
"Lass das Gewicht in ca. 3 Sekunden kontrolliert runter. Diese Absenk-Phase ist ein besonders starker Reiz für deine Muskeln.",
"Training zu Hause mit Körpergewicht oder Rucksack wirkt genauso gut wie im Studio, solange es dich fordert.",
"Rund 60 Minuten Krafttraining pro Woche senken das Risiko, früh zu sterben, um etwa 15 Prozent. Mehr Gesundheit für zwei kurze Einheiten."];

/* ---------- Oberfläche ---------- */
const css=document.createElement("style");
css.textContent=`
.cx-score{display:flex;align-items:center;gap:16px}
.cx-ring{--p:0;flex:none;width:96px;height:96px;border-radius:50%;background:conic-gradient(#fff calc(var(--p)*1%),rgba(255,255,255,.2) 0);display:grid;place-items:center}
.cx-ring span{width:76px;height:76px;border-radius:50%;background:var(--green);display:grid;place-items:center;font:700 28px Inter,system-ui,sans-serif}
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
.cx-dose{color:var(--mute);font-size:14px;white-space:nowrap}
.cx-fitt{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:8px 0 0;font-size:14px}
.cx-fitt dt{font-weight:600}.cx-fitt dd{margin:0;color:var(--mute)}
@media(max-width:420px){.cx-fitt{grid-template-columns:1fr}.cx-fitt dd{margin-bottom:6px}}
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
<div class="card" id="cxAdapt"></div>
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
window.addEventListener("track:habits",()=>{if(!sec.hidden)render()});
window.addEventListener("track:mood",()=>{if(!sec.hidden)render()});
window.addEventListener("track:health",()=>{if(!sec.hidden)render()});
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
    <div><div style="opacity:.85;font-size:14px">Deine Woche (letzte 7 Tage)</div><div style="font:700 20px/1.25 Inter,system-ui,sans-serif">${esc(verdict(W.score))}</div>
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
    const muscle=D.goal==="lean"||D.goal==="gain"||(D.coach.plan&&D.coach.plan.focus==="muscle");
    if(gap>15)todo.push(["🥚","Noch "+gap+" g Eiweiß (Ziel "+D.protT+" g)",(muscle&&D.kg?"Für Muskelaufbau brauchst du ca. 2 g Eiweiß pro kg Körpergewicht, bei dir also "+D.protT+" g am Tag. ":"")+"Zum Beispiel "+protIdeas(gap,D.goalK?D.goalK-td.k:0)+"."]);
    else todo.push(["💪","Eiweißziel erreicht","Deine Muskeln sagen danke."]);
  }
  const HT=window.TrackHealth?TrackHealth.today():{},sickNow=HT.state==="sick"||HT.state==="coming";
  if(HT.state==="sick"){const hard=(HT.sym||[]).some(x=>/Fieber|Gliederschmerzen|Husten|Übelkeit|Erbrechen|Durchfall|Bauch/.test(x))||Number(HT.temp)>=38;
    todo.push(["🤒","Gute Besserung!",hard?"Heute kein Training. Mit Fieber oder Beschwerden im ganzen Körper ist Sport gefährlich fürs Herz. Viel trinken, Tee, schlafen.":"Nur Schnupfen oder Halsweh? Ein lockerer Spaziergang ist okay, hartes Training nicht. Viel trinken und früh schlafen.",`<button data-go="diary">Tipps ansehen</button>`])}
  else if(HT.state==="coming")todo.push(["🤧","Du wirst vielleicht krank","Heute Training nur ganz locker oder Pause, früh ins Bett, viel trinken (Tee, Wasser), kein Alkohol. Obst und Gemüse essen."]);
  if(sickNow){}
  else if(D.coach.plan){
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
  if(window.TrackHabits){
    const S=TrackHabits.summary(7),H=TrackHabits.habits();
    if(!TrackHabits.sleepHours(H[t])&&hour>=5&&hour<16)todo.push(["😴","Wie hast du geschlafen?","Trag ein, wann du eingeschlafen und aufgewacht bist. Schlaf entscheidet mit über Hunger und Muskelaufbau.",`<button data-habit="sleep">Schlaf eintragen</button>`]);
    else if(S.sleepN>=3&&S.sleepAvg<7)todo.push(["🌙","Heute früher ins Bett","Du schläfst im Schnitt nur "+hm(S.sleepAvg)+". Ziel sind 7–9. Handy eine Stunde vorher weglegen hilft."]);
    if(S.usesNicotine){const td=H[t]||{},n=num(td.cig)+num(td.snus);
      if(td.cig==null&&td.snus==null)todo.push(["🚭","Rauchen / Snus heute","Zähl mit, wie viele Zigaretten oder Beutel es heute werden. Was man misst, kann man senken.",`<button data-habit="smoke">Zählen</button>`]);
      else if(!n)todo.push(["🌿","Heute nikotinfrei","Stark! Jeder freie Tag zählt für Herz, Lunge und Ausdauer."]);}
  }
  if(window.TrackMood){
    const M=(get("track.mood",[])||[]).filter(m=>m.date===t);
    if(!M.length&&hour>=12)todo.push(["💭","Wie geht's dir heute?","Ein Klick auf deine Stimmung, und wenn du Heißhunger hattest, wann und wo. So finden wir deine Muster.",`<button data-mood="1">Gefühl eintragen</button>`]);
    const ph=TrackMood.cycleOn()?TrackMood.phase(t):null;
    if(ph&&ph.ph==="pms")todo.push(["🌸","Die Tage vor deiner Periode","Mehr Hunger und 0,5–2 kg mehr auf der Waage (Wasser) sind jetzt normal. Nicht verunsichern lassen. Eine kleine Extra-Portion Eiweiß oder Obst ist okay."]);
    else if(ph&&ph.ph==="men")todo.push(["🌸","Periode, Zyklustag "+ph.day,"Hör auf deinen Körper. Leichtes Training und Spazierengehen können Krämpfe lindern. Eisenreich essen (Fleisch, Hülsenfrüchte, Haferflocken)."]);
  }
  if(window.TrackHealth){
    const wg=TrackHealth.waterGoal(t),wh=num((get("track.water",{})||{})[t]);
    if(hour>=13&&wh<wg*0.6)todo.push(["💧","Noch "+fmt((wg-wh)/1000)+" l trinken","Dein Ziel heute: "+fmt(wg/1000)+" l. Stell dir eine Flasche sichtbar hin.",`<button data-go="diary">Wasser eintragen</button>`]);
    const BC=TrackHealth.bloodCheck(t);
    if(BC&&BC.items.length){todo.push(["🩸","Blutwerte-Check heute"+(BC.score!=null?": "+BC.score+" %":""),"Passend zu deinen Blutwerten vom "+new Date(BC.B.date).toLocaleDateString("de-DE")+":",
      `<ul class="hl-check">${BC.items.map(i=>`<li><i>${i.ok===true?"✅":i.ok===false?"⬜":"☀️"}</i><span>${esc(i.txt)}</span></li>`).join("")}</ul>`])}
  }
  if(window.TrackCrave){const nx=TrackCrave.next(),risk=TrackCrave.todayRisk();
    if(nx&&nx.when==="heute"){const nh=new Date().getHours()+new Date().getMinutes()/60;if(nx.alertH-nh<=3)todo.push(["🍫","Heißhunger-Zeit ab ca. "+nx.start+" Uhr",(risk.length?risk[0]+", da ist das Risiko bei dir höher. ":"")+TrackCrave.tipFor(nx,0)])}}
  // Serie
  let streak=0,d=td.n?t:shift(t,-1);while(D.byDay[d]&&D.byDay[d].n){streak++;d=shift(d,-1)}
  if(streak>=3)todo.push(["🔥",streak+" Tage in Folge eingetragen","Super Serie! Gewohnheiten entstehen genau so."]);
  $("cxTodo").innerHTML=todo.map(x=>`<li><i aria-hidden="true" class="cxi">${CXI(x[0])}</i><div><b>${esc(x[1])}</b><p>${esc(x[2])}</p>${x[3]||""}</div></li>`).join("");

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
  if(D.protT&&avgP&&avgP<D.protT*0.8)adv.push("Eiweiß ist dein größter Hebel: Ø "+int(avgP)+" g, Ziel "+D.protT+" g"+((D.goal==="lean"||D.goal==="gain"||(D.coach.plan&&D.coach.plan.focus==="muscle"))?" (2 g pro kg Körpergewicht für Muskelaufbau)":"")+". Plane zu jeder Mahlzeit 30–40 g Eiweiß ein.");
  adv.push(trendAdvice(D,T,avgK));
  if(window.TrackHabits){const S=TrackHabits.summary(7),S2=(()=>{const a=TrackHabits.summary(14);return{g:a.alcG-S.alcG,c:a.cig-S.cig,s:a.snus-S.snus}})();
    if(S.alcG>=1)adv.push("Alkohol: "+int(S.alcG)+" g in 7 Tagen ("+fmt(S.alcG/10)+" Standardgläser, "+int(S.alcK)+" kcal), an "+S.alcDays+(S.alcDays===1?" Tag. ":" Tagen. ")+(S.alcDays>=4?"Plane mehr alkoholfreie Tage ein, das hilft beim Fettabbau und beim Schlaf.":S2.g>S.alcG?"Weniger als in der Woche davor, gut so!":"Alkohol bremst Fettabbau und Muskelreparatur, weniger ist immer besser."));
    if(S.sleepN>=3)adv.push("Schlaf: Ø "+hm(S.sleepAvg)+(S.shortNights?", "+S.shortNights+" Nächte unter 7 h. Zu wenig Schlaf macht mehr Hunger und bremst die Erholung.":". Sehr gut, das hilft deinem Training."));
    if(S.cig+S.snus>0||S2.c+S2.s>0){const now=S.cig+S.snus,prev=S2.c+S2.s;adv.push("Nikotin: "+(S.cig?S.cig+" Zigaretten ":"")+(S.snus?S.snus+" Snus-Beutel ":"")+"in 7 Tagen. "+(prev?(now<prev?"Insgesamt "+now+" Stück, weniger als die Woche davor ("+prev+"). Weiter so!":now>prev?"Insgesamt "+now+" Stück, mehr als die Woche davor ("+prev+"). Versuch, jeden Tag eins weniger zu nehmen.":"Genauso viel wie die Woche davor."):""))}
  }
  if(window.TrackToilet){const S=TrackToilet.summary(7);if(S.logged>=3){let x="Toilette: Ø "+fmt(S.peeAvg)+"× klein und "+fmt(S.pooAvg)+"× groß pro Tag.";
    if(S.peeAvg<4)x+=" Eher wenig klein, trink mehr Wasser.";else if(S.hard>=2)x+=" Öfter harter Stuhl: mehr trinken und Ballaststoffe essen.";else if(S.noPooStreak>=3)x+=" Seit "+S.noPooStreak+" Tagen kein Stuhlgang: mehr Wasser, Ballaststoffe, Bewegung.";else x+=" Sieht normal aus.";adv.push(x)}}
  if(window.TrackCrave){const R=TrackCrave.analyze();if(R.enough&&R.windows.length){const w=TrackCrave.next()||R.windows[0];adv.push("Heißhunger: kommt bei dir oft "+(w.group==="all"?"":w.label+" ")+"ab ca. "+w.start+" Uhr. "+TrackCrave.tipFor(w,0))}
    else if(!R.enough)adv.push("Heißhunger-Warnung: noch "+Math.max(R.need,1)+" Tage eintragen, dann erkenne ich deine Heißhunger-Zeiten.")}
  if(D.coach.plan){const done=D.coach.log.filter(l=>W.days.includes(l.date)).length;if(done<D.coach.plan.days)adv.push(done+" von "+D.coach.plan.days+" Trainings geschafft. Leg dir feste Tage in den Kalender, das hilft enorm.")}
  $("cxWeek").innerHTML=`<h2>Wochenanalyse</h2>
    <div class="row" style="margin-top:0">
      <div><label>Ø Kalorien</label><b class="big" style="font-size:24px">${avgK?int(avgK):"–"}</b></div>
      <div><label>Ø Eiweiß</label><b class="big" style="font-size:24px">${avgP?int(avgP)+" g":"–"}</b></div>
      <div><label>Gewicht pro Woche</label><b class="big" style="font-size:24px">${T?(T.perWeek>0?"+":"")+fmt(T.perWeek)+" kg":"–"}</b></div>
    </div>
    <ul class="cx-list">${adv.map(a=>`<li>${esc(a)}</li>`).join("")}</ul>`;

  $("cxAdapt").innerHTML=adaptHtml(D);$("cxAdapt").hidden=!$("cxAdapt").innerHTML;

  /* Trainingsplan */
  const P=D.coach.plan,age=num(D.profile&&D.profile.age);
  if(!P||D.coach.editing){
    const p=P||{days:3,place:"gym",level:"new",focus:defFocus(D.goal)};
    $("cxPlan").innerHTML=`<h2>Dein Trainingsplan</h2><p class="hint" style="margin-top:0">Aufgebaut nach den Krafttraining-Leitlinien des American College of Sports Medicine (2026). Passend zu deinem Ziel „${esc(GOALNAME[D.goal]||"Fit werden")}“.</p>
      <div class="row">
        <div><label for="cxFocus">Was willst du vor allem?</label><select id="cxFocus">${Object.entries(FOCUS).map(([k,v])=>`<option value="${k}"${k===(p.focus||defFocus(D.goal))?" selected":""}>${esc(v)}</option>`).join("")}</select></div>
        <div><label for="cxDays">Wie oft pro Woche?</label><select id="cxDays">${[2,3,4,5,6].map(n=>`<option value="${n}"${n==p.days?" selected":""}>${n}× pro Woche${n===2?" (reicht schon)":""}</option>`).join("")}</select></div>
        <div><label for="cxPlace">Wo?</label><select id="cxPlace"><option value="gym"${p.place==="gym"?" selected":""}>Fitnessstudio</option><option value="home"${p.place==="home"?" selected":""}>Zuhause, ohne Geräte</option></select></div>
        <div><label for="cxLevel">Erfahrung</label><select id="cxLevel"><option value="new"${p.level==="new"?" selected":""}>Anfänger</option><option value="adv"${p.level==="adv"?" selected":""}>Fortgeschritten</option></select></div>
      </div>
      <div class="btns"><button class="pri" data-mkplan="1">Plan erstellen</button>${P?`<button data-cancelplan="1">Abbrechen</button>`:""}</div>`;
  }else{
    const Do=dose(P,D.goal,age),keys=SPLIT[P.days]||SPLIT[3],nextI=D.coach.log.length%keys.length;
    const seen=new Set();
    const order=keys.filter(k=>{if(seen.has(k))return false;seen.add(k);return true});
    $("cxPlan").innerHTML=`<h2>Dein Trainingsplan</h2>
      <p class="hint" style="margin-top:0">${esc(FOCUS[Do.focus])} · ${P.days}× pro Woche · ${P.place==="home"?"Zuhause":"Fitnessstudio"} · ${P.level==="new"?"Anfänger":"Fortgeschritten"}. Reihenfolge: ${esc(keys.map(k=>SESS[k][0]).join(" → "))}, dann von vorn. Mindestens einen Tag Pause, bevor du dieselben Muskeln wieder trainierst.</p>
      ${order.map(k=>keys[nextI]===k?`<div class="cx-sess next"><small style="color:var(--tom);font-weight:600">ALS NÄCHSTES</small><br>${sessionHtml(k,P,D.goal,Do)}</div>`:`<details class="cx-sess"><summary><b>${esc(SESS[k][0])}</b></summary>${sessionHtml(k,P,D.goal,Do).replace(/^<b>.*?<\/b>/,"")}</details>`).join("")}
      <h2 style="margin-top:18px;font-size:17px">So trainierst du richtig</h2>
      ${planHead(P,D.goal,Do)}
      <p class="hint">${esc(SAFETY)}</p>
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
  if(b.dataset.adapt){const old=num(get("track.goal",0)),nk=num(b.dataset.adapt);put("track.goal",nk);put("track.goalMode","own");C.adjust={date:today(),from:old,to:nk};put("track.coach",C);render();return}
  if(b.dataset.mood){if(window.TrackMood)TrackMood.open();return}
  if(b.dataset.habit){if(window.TrackHabits)TrackHabits.open(b.dataset.habit);return}
  if(b.dataset.scroll){$(b.dataset.scroll).scrollIntoView({behavior:"smooth"});return}
  if(b.dataset.done){const keys=SPLIT[(C.plan||{}).days]||SPLIT[3];C.log.push({date:today(),s:keys[C.log.length%keys.length]});put("track.coach",C);render();return}
  if(b.dataset.undo){const i=C.log.map(l=>l.date).lastIndexOf(today());if(i>=0)C.log.splice(i,1);put("track.coach",C);render();return}
  if(b.dataset.kg){if(addWeight($("cxKg").value))render();else{$("cxKg").focus();$("cxKg").setCustomValidity("Bitte ein Gewicht in kg eingeben");$("cxKg").reportValidity();$("cxKg").setCustomValidity("")}return}
  if(b.dataset.mkplan){C.plan={focus:$("cxFocus").value,days:+$("cxDays").value,place:$("cxPlace").value,level:$("cxLevel").value,created:today()};delete C.editing;put("track.coach",C);const pi=document.getElementById("wgt");if(pi)pi.dispatchEvent(new Event("input"));render();$("cxPlan").scrollIntoView({behavior:"smooth"});return}
  if(b.dataset.editplan){C.editing=true;put("track.coach",C);render();return}
  if(b.dataset.cancelplan){delete C.editing;put("track.coach",C);render();return}
});
sec.addEventListener("keydown",e=>{if(e.target.id==="cxKg"&&e.key==="Enter"){const b=sec.querySelector("[data-kg]");if(b)b.click()}});

const CXI=(()=>{const P={user:'<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',note:'<path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h6M8 12h6M8 16h4"/>',bowl:'<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/>',walk:'<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-3 2-1 3"/>',check:'<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.7 2.7L16 10"/>',egg:'<path d="M12 3c3.5 0 6.5 6 6.5 10a6.5 6.5 0 0 1-13 0C5.5 9 8.5 3 12 3z"/>',arm:'<path d="M5 19c3-1 9-1 13-3 2-1 2-4 0-5-2-1-4 0-5 1l-2-5c-1-2-3-2-4-1l2 6c-2 0-4 2-4 4v3z"/>',therm:'<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',sofa:'<path d="M4 12V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 12h18v5H3zM5 17v2M19 17v2"/>',moon:'<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',dumbbell:'<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',scale:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 9.5a5 5 0 0 1 7 0l-2.3 2.3"/>',nosmoke:'<path d="M3 3l18 18M3 14h11M17 14h4v3h-1M3 17h14"/>',leaf:'<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7"/>',heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',flower:'<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5V4M12 14.5V20M9.5 12H4M14.5 12H20"/>',drop:'<path d="M12 3.5c3 3.6 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 3-6.9 6-10.5z"/>',flame:'<path d="M12 21a6 6 0 0 0 6-6c0-3.5-2.5-5.5-3.5-8-1 2-2.5 3-3.5 3 0-2-.5-4-2-6.5C8.5 7 6 9.5 6 15a6 6 0 0 0 6 6z"/>'};
const M={"👤":"user","🎯":"target","📝":"note","🍽️":"bowl","🚶":"walk","✅":"check","🥚":"egg","💪":"arm","🤒":"therm","🤧":"therm","🏆":"trophy","🛋️":"sofa","😴":"moon","🏋️":"dumbbell","⚖️":"scale","🌙":"moon","🚭":"nosmoke","🌿":"leaf","💭":"heart","🌸":"flower","💧":"drop","🩸":"drop","🔥":"flame","🍫":"flame"};
return e=>{const k=M[e];return k?'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+P[k]+'</svg>':e}})();
document.head.appendChild(Object.assign(document.createElement("style"),{textContent:"#cxTodo i.cxi{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--soft);color:var(--wine);font-style:normal;flex:none}"}));
window.TrackCoach={render};
})();
