// Nuvio KI – Assistent im Coach. Gibt Tipps aus den eigenen Daten.
// Ohne Einrichtung: kostenlose Antworten direkt in der App (läuft auf dem Handy) + „In Claude öffnen“ (gratis mit eigenem Claude-Konto).
// Optional: eigener Claude-API-Schlüssel. Dann antwortet Claude direkt in der App. Der Schlüssel bleibt nur auf diesem Gerät
// ("nuvio.aikey", absichtlich ohne "track."-Präfix, damit er nie in Datensicherungen landet). Verlauf: "track.aichat".
(function(){
"use strict";
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const int=n=>Math.round(n).toLocaleString("de-DE"),fmt1=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const pad=n=>String(n).padStart(2,"0"),ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const GOALS={hold:"Gewicht halten",lose:"Abnehmen",cut:"Fettverlust, Muskeln halten",lean:"Muskelaufbau",gain:"Zunehmen"};
const KEY="nuvio.aikey",HIST="track.aichat",MODEL="claude-opus-5-5";
const aiKey=()=>{try{return localStorage.getItem(KEY)||""}catch(e){return""}};

/* ---------- Daten ---------- */
function profile(){return get("track.profile",{})||{}}
function weight(){const B=get("track.body",[])||[];const l=B.filter(x=>num(x.kg)>0).sort((a,b)=>String(a.date).localeCompare(String(b.date))).pop();return num(l&&l.kg)||num(profile().wgt)||75}
function move(a){const p=profile(),w=weight(),h=num(p.hgt)||175;a=a||{};
  const st=num(a.steps),km=num(a.km)||(st?Math.round(st*h*(p.sex==="w"?.413:.415)/1000)/100:0),kc=num(a.active)||(st?Math.round(st*.04*w/70):0);
  return{st,km,kc,estKm:!num(a.km)&&st>0,estKc:!num(a.active)&&st>0}}
function day(k){const E=(get("track.entries",[])||[]).filter(e=>e.date===k);const g=f=>E.reduce((s,e)=>s+num(e[f])*num(e.grams)/100,0);
  return{n:E.length,kcal:E.reduce((s,e)=>s+num(e.kcal),0),p:g("p100"),c:g("c100"),f:g("f100"),a:(get("track.activity",{})||{})[k]||{}}}
function last(n){const out=[];for(let i=n-1;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=ds(d);out.push(Object.assign({k},day(k)))}return out}
function summary(){
  const p=profile(),L=[];
  L.push("Profil: "+(p.sex==="w"?"weiblich":"männlich")+", "+(p.age||"?")+" Jahre, "+(p.hgt||"?")+" cm, "+(p.wgt||"?")+" kg"+(p.bf?", "+p.bf+" % Körperfett":"")+(p.tw?", Zielgewicht "+p.tw+" kg":"")+". Ziel: "+(GOALS[p.goal]||"–")+". Tagesziel: "+(get("track.goal",0)||"–")+" kcal.");
  L.push("Letzte 7 Tage:\n"+last(7).map(d=>{const m=move(d.a);return d.k.slice(5)+": "+(d.n?Math.round(d.kcal)+" kcal, "+Math.round(d.p)+" g Eiweiß":"nichts eingetragen")+(m.st?", "+m.st+" Schritte, "+fmt1(m.km)+" km":"")+(m.kc?", "+m.kc+" kcal verbrannt":"")}).join("\n"));
  const W=(get("track.workouts",[])||[]).slice(-8);if(W.length)L.push("Letzte Trainings: "+W.map(w=>w.date.slice(5)+" "+w.type+(w.min?" "+Math.round(w.min)+" min":"")+(w.km?" "+fmt1(w.km)+" km":"")).join("; ")+".");
  const top={};(get("track.entries",[])||[]).slice(-60).forEach(e=>top[e.name]=(top[e.name]||0)+1);
  const t=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0]);if(t.length)L.push("Häufig gegessen: "+t.join(", ")+".");
  const B=(get("track.body",[])||[]).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(B.length){const f=B[0],l=B[B.length-1];L.push("Gewichtsverlauf: "+f.date+" "+f.kg+" kg → "+l.date+" "+l.kg+" kg"+(l.waist?", Bauchumfang "+l.waist+" cm":"")+".")}
  try{if(window.TrackHabits&&window.TrackHabits.summary){const h=window.TrackHabits.summary(7);const s=typeof h==="string"?h:JSON.stringify(h);if(s&&s.length<600)L.push("Gewohnheiten (7 Tage): "+s)}}catch(e){}
  try{if(window.TrackToilet){const w=window.TrackToilet.summary(7);if(w.logged)L.push("Toilette (7 Tage): Ø "+w.peeAvg.toFixed(1)+"× klein, "+w.pooAvg.toFixed(1)+"× groß pro Tag"+(w.typed?", Stuhl Ø Bristol-Typ "+w.bsAvg.toFixed(1):"")+".")}}catch(e){}
  try{if(window.TrackCrave){const r=window.TrackCrave.analyze();if(r.enough&&r.windows.length)L.push("Heißhunger meist: "+r.windows.map(w=>w.label+" ab "+w.start).join(", ")+(r.factors.length?"; häufiger "+r.factors.map(f=>f.txt).join(", "):"")+".")}}catch(e){}
  return L.join("\n");
}

/* ---------- Kostenlose Antworten direkt in der App ---------- */
function proteinGoal(){const g=num(get("track.goal",2200))||2200;return Math.min(Math.round(weight()*1.8),Math.round(g*.35/4))}
function local(q){
  q=q.toLowerCase();const goal=num(get("track.goal",0)),t=day(ds(new Date())),wk=last(7),P=proteinGoal(),p=profile();
  const logged=wk.filter(d=>d.n),avg=logged.length?logged.reduce((s,d)=>s+d.kcal,0)/logged.length:0,avgP=logged.length?logged.reduce((s,d)=>s+d.p,0)/logged.length:0;
  const has=(...w)=>w.some(x=>q.includes(x));
  if(has("essen","abend","hunger","snack","mittag","frühstück","rezept")){
    if(!goal)return"Leg zuerst dein Tagesziel unter „Bedarf“ fest. Dann kann ich dir genau sagen, wie viel heute noch passt.";
    const left=Math.round(goal-t.kcal),pl=Math.max(0,Math.round(P-t.p));
    if(left<150)return`Heute bist du schon bei ${int(t.kcal)} von ${int(goal)} kcal. Wenn du noch Hunger hast: Gemüse, ein Glas Wasser oder ein kleiner Magerquark (ca. 100 kcal, 18 g Eiweiß). Morgen ist ein neuer Tag.`;
    const idea=pl>30?"Hähnchen, Fisch, Tofu oder Magerquark":"etwas Leichtes mit viel Gemüse";
    return`Dir bleiben heute noch etwa ${int(left)} kcal${pl?` und ${pl} g Eiweiß bis zu deinem Ziel`:""}. Gut passt ${idea}. Beispiel: ${left>600?"150 g Hähnchenbrust, 200 g Reis gekocht und Gemüse (ca. 550 kcal, 45 g Eiweiß)":"250 g Magerquark mit Beeren (ca. 250 kcal, 30 g Eiweiß)"}.`}
  if(has("woche","bewert","fortschritt","wie läuft","analyse")){
    if(!logged.length)return"In den letzten 7 Tagen ist noch nichts eingetragen. Trag ein paar Tage ein, dann bewerte ich deine Woche.";
    const steps=wk.reduce((s,d)=>s+move(d.a).st,0)/7,km=wk.reduce((s,d)=>s+move(d.a).km,0);
    const tips=[];if(goal&&avg>goal*1.1)tips.push("Du liegst im Schnitt über deinem Ziel. Achte vor allem auf Getränke, Soßen und Snacks.");
    if(goal&&avg<goal*.75)tips.push("Du isst deutlich unter deinem Ziel. Das bremst auf Dauer Energie und Muskeln. Iss lieber etwas mehr Eiweiß.");
    if(avgP<P*.8)tips.push(`Eiweiß ist dein größter Hebel: im Schnitt ${int(avgP)} g, Ziel ${P} g.`);
    if(steps<7000)tips.push("Mehr Alltagsbewegung hilft: ein 20-Minuten-Spaziergang nach dem Essen bringt ca. 2.500 Schritte.");
    if(logged.length<5)tips.push("Trag an mindestens 5 Tagen ein, dann werden die Auswertungen genauer.");
    if(!tips.length)tips.push("Das sieht richtig gut aus. Bleib genau so dran.");
    return`An ${logged.length} von 7 Tagen eingetragen, im Schnitt ${int(avg)} kcal und ${int(avgP)} g Eiweiß. Diese Woche ${fmt1(km)} km gelaufen, im Schnitt ${int(steps)} Schritte am Tag.\n\n`+tips.map(x=>"• "+x).join("\n")}
  if(has("schritt","lauf","gelaufen","verbrannt","bewegung","km","joggen")){
    const m=move(t.a);if(!m.st&&!m.kc)return"Für heute sind noch keine Schritte da. In der iPhone-App kommen sie automatisch aus Apple Health, sonst kannst du sie unter „Bedarf“ eintragen.";
    return`Heute: ${int(m.st)} Schritte, ${m.estKm?"ca. ":""}${fmt1(m.km)} km und ${m.estKc?"ca. ":""}${int(m.kc)} kcal durch Bewegung verbrannt. ${m.st>=10000?"10.000 geschafft, stark!":`Noch ${int(10000-m.st)} Schritte bis 10.000, das sind etwa ${Math.ceil((10000-m.st)/110)} Minuten zügiges Gehen.`}`}
  if(has("abnehm","nehme nicht","gewicht","diät","fett")){
    const tips=["Die Waage schwankt täglich um 1 bis 2 kg durch Wasser. Schau auf den Wochenschnitt, nicht auf einzelne Tage."];
    if(goal&&avg>goal)tips.push(`Du liegst im Schnitt ${int(avg-goal)} kcal über deinem Ziel. Wieg Öl, Nüsse und Soßen mit ab, dort verstecken sich die meisten Kalorien.`);
    if(logged.length<5)tips.push("Trag wirklich alles ein, auch Getränke und kleine Snacks. Nur so stimmt die Rechnung.");
    tips.push(`Viel Eiweiß (Ziel ${P} g) und Krafttraining halten die Muskeln, während das Fett geht.`);
    return tips.map(x=>"• "+x).join("\n")}
  if(has("training","trainingsplan","plan","muskel","kraft","workout","sport"))
    return`Einen passenden Plan baut dir der Bereich „Dein Trainingsplan“ weiter unten in dieser Seite. Kurz gesagt: ${p.goal==="lean"||p.goal==="gain"?"3 bis 4 Krafttrainings pro Woche, jede Übung 3 Sätze mit 8 bis 12 Wiederholungen, und jede Woche ein bisschen mehr Gewicht":"2 bis 3 Krafttrainings pro Woche plus täglich 8.000 Schritte, das bringt am meisten für die Figur"}. Für einen genauen Plan mit Übungen frag am besten Claude.`;
  if(has("wasser","trinken"))return"Als Faustregel 35 ml pro kg Körpergewicht, an Sporttagen etwa 0,5 l mehr. Eine Flasche in Sichtweite hilft am meisten.";
  if(has("schlaf","müde"))return"7 bis 9 Stunden Schlaf helfen beim Abnehmen und beim Muskelaufbau. Wenig Schlaf macht mehr Hunger, besonders auf Süßes. Eine feste Uhrzeit und kein Handy 30 Minuten vor dem Schlafen helfen.";
  return"Darauf habe ich ohne Claude noch keine gute Antwort. Frag mich nach deinem Essen heute, deiner Woche, Schritten oder Abnehmen. Oder tipp unten auf „In Claude öffnen“, dann bekommst du eine ausführliche Antwort.";
}

/* ---------- Claude über eigenen Schlüssel ---------- */
const SYS=()=>"Du bist Nuvio KI, ein freundlicher Fitness- und Ernährungscoach in einer Tracking-App. Antworte auf Deutsch, einfach, konkret und kurz (höchstens etwa 150 Wörter, gern mit kurzen Aufzählungen). Beziehe dich auf die Daten der Person. Du ersetzt keine ärztliche Beratung; bei Schmerzen, Krankheit oder Essstörungen empfiehl ärztlichen Rat.\n\nDaten der Person (heute ist "+ds(new Date())+"):\n"+summary();
async function claude(hist){
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{
    "content-type":"application/json","x-api-key":aiKey(),"anthropic-version":"2026-10-21",
    "anthropic-beta":"server-side-fallback-2026-07-01","anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model:MODEL,max_tokens:4000,output_config:{effort:"low"},fallbacks:"default",system:SYS(),
      messages:hist.slice(-12).map(m=>({role:m.r==="me"?"user":"assistant",content:m.t}))})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const m=j&&j.error&&j.error.message||"";
    if(r.status===401)throw new Error("Der Schlüssel stimmt nicht. Prüf ihn unter „Mit Claude verbinden“.");
    if(r.status===402||/credit|billing/i.test(m))throw new Error("Auf deinem Claude-Konto ist kein Guthaben. Lade es in der Claude Console auf oder nutz „In Claude öffnen“.");
    if(r.status===429)throw new Error("Gerade zu viele Anfragen. Versuch es in einer Minute nochmal.");
    throw new Error("Claude antwortet gerade nicht ("+r.status+"). "+m)}
  if(j.stop_reason==="refusal")return"Dazu kann ich leider nichts sagen. Frag mich gern etwas anderes zu Ernährung oder Training.";
  return(j.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("").trim()||"Keine Antwort erhalten.";
}

/* ---------- Oberfläche ---------- */
const css=document.createElement("style");css.textContent=`
#askc .aihd{display:flex;align-items:center;gap:10px;margin-bottom:4px}#askc .aihd h2{margin:0}
#askc .aiav{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:linear-gradient(135deg,var(--wine),var(--blue));color:#fff;flex:none}
#askc .aiav svg{width:19px;height:19px}
#askc .aimode{font-size:12.5px;color:var(--mute);margin-left:auto;display:flex;align-items:center;gap:6px;white-space:nowrap}
#askc .aimode i{width:8px;height:8px;border-radius:50%;background:var(--mute);display:inline-block}#askc .aimode.on i{background:#2f9e6a}
#askc .ailog{display:flex;flex-direction:column;gap:10px;margin:14px 0 4px;max-height:420px;overflow-y:auto;scroll-behavior:smooth}
#askc .ailog:empty{display:none}
#askc .b{max-width:88%;padding:10px 13px;border-radius:16px;font-size:15px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
#askc .b.me{align-self:flex-end;background:var(--blue);color:#fff;border-bottom-right-radius:6px}
#askc .b.ai{align-self:flex-start;background:var(--soft);color:var(--ink);border-bottom-left-radius:6px}
#askc .b.ai small{display:block;color:var(--mute);font-size:12px;margin-top:6px}
#askc .b.err{background:light-dark(#fdecea,#3a1f22);color:light-dark(#8a1c12,#f3b3ab)}
#askc .dots span{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:var(--mute);animation:aid 1s infinite alternate}
#askc .dots span:nth-child(2){animation-delay:.2s}#askc .dots span:nth-child(3){animation-delay:.4s}
@keyframes aid{from{opacity:.25}to{opacity:1}}
#askc .aichips{display:flex;gap:6px;overflow-x:auto;margin:12px -4px 0;padding:0 4px 2px;scrollbar-width:none}#askc .aichips::-webkit-scrollbar{display:none}
#askc .aichips button{flex:none;min-height:34px;font-size:13.5px;border-radius:999px;padding:0 12px}
#askc .aiin{display:flex;gap:8px;margin-top:12px;align-items:flex-end}
#askc .aiin textarea{flex:1;font:16px/1.4 Inter,system-ui,sans-serif;min-height:48px;max-height:140px;resize:none;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
#askc .aiin textarea:focus{outline:none;border-color:var(--blue)}
#askc .aiin button{min-height:48px;width:48px;padding:0;border-radius:14px;display:grid;place-items:center}
#askc .aiin button svg{width:20px;height:20px}
#askc .ailinks{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:8px}
#askc .ailinks button{border:0;background:none;color:var(--blue);min-height:34px;padding:0;font-size:14px}
#askc details.aiset{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}
#askc details.aiset summary{cursor:pointer;color:var(--blue);font-size:14.5px;min-height:32px;display:flex;align-items:center}
#askc .aiopt{background:var(--soft);border-radius:12px;padding:12px 14px;margin-top:10px;font-size:14px}
#askc .aiopt b{display:block;font-size:15px;margin-bottom:2px}#askc .aiopt p{margin:4px 0 0;color:var(--mute)}
#askc .aiopt a{color:var(--blue)}`;
document.head.appendChild(css);
const SPARK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>';
const SEND='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/></svg>';

function mount(){
  const sec=document.getElementById("v-coach");if(!sec||document.getElementById("askc"))return!!sec;
  const c=document.createElement("div");c.className="card";c.id="askc";
  c.innerHTML=`<div class="aihd"><span class="aiav">${SPARK}</span><h2>Nuvio KI</h2><span class="aimode" id="aiMode"></span></div>
  <p class="hint" style="margin-top:4px">Frag mich etwas zu deinem Essen, Training oder Fortschritt. Ich antworte mit deinen eigenen Daten.</p>
  <div class="ailog" id="aiLog" aria-live="polite"></div>
  <div class="aichips" id="aiChips"></div>
  <form class="aiin" id="aiForm"><textarea id="askq" rows="1" placeholder="Frag Nuvio KI …" aria-label="Deine Frage"></textarea><button class="pri" type="submit" aria-label="Senden">${SEND}</button></form>
  <div class="ailinks"><button type="button" id="askGo">In Claude öffnen</button><button type="button" id="askShow">Was wird gesendet?</button><button type="button" id="aiClear">Verlauf löschen</button></div>
  <pre id="askPrev" hidden style="white-space:pre-wrap;font:13px/1.45 Inter,system-ui,sans-serif;background:var(--soft);border-radius:10px;padding:10px;margin:10px 0 0"></pre>
  <details class="aiset" id="aiSet"><summary>Mit Claude verbinden</summary>
   <div class="aiopt"><b>Kostenlos: In Claude öffnen</b>Tipp auf „In Claude öffnen“. Deine Frage und eine kurze Zusammenfassung deiner Daten gehen an Claude, mit deinem eigenen kostenlosen Claude-Konto.</div>
   <div class="aiopt"><b>Direkt in der App: eigener Schlüssel</b>Mit einem eigenen Claude-API-Schlüssel antwortet Claude direkt hier im Chat. Den Schlüssel bekommst du in der <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">Claude Console</a>. Die Kosten zahlst du dort selbst, meist etwa 1 bis 2 Cent pro Frage. Der Schlüssel bleibt nur auf diesem Gerät und kommt nicht in Datensicherungen.
    <div class="row"><div><label for="aiKey">API-Schlüssel</label><input id="aiKey" type="password" autocomplete="off" placeholder="sk-ant-…"></div></div>
    <div class="btns"><button class="pri" type="button" id="aiSave">Speichern</button><button type="button" id="aiDel">Entfernen</button></div>
    <div class="msg" id="aiMsg"></div></div>
   <p class="hint">Ohne Schlüssel antwortet Nuvio KI kostenlos direkt auf deinem Handy, mit einfacheren Antworten.</p>
  </details>`;
  sec.insertBefore(c,sec.children[1]||null);
  const $=s=>c.querySelector(s),log=$("#aiLog"),ta=$("#askq");
  const hist=()=>get(HIST,[])||[];
  const mode=()=>{const on=!!aiKey();$("#aiMode").className="aimode"+(on?" on":"");$("#aiMode").innerHTML=`<i></i>${on?"Claude verbunden":"Kostenlos"}`};
  const bubble=m=>`<div class="b ${m.r==="me"?"me":"ai"}${m.err?" err":""}">${esc(m.t)}${m.r==="ai"&&m.src?`<small>${m.src==="claude"?"Antwort von Claude":"Nuvio KI · kostenlos auf deinem Handy"}</small>`:""}</div>`;
  const draw=extra=>{log.innerHTML=hist().map(bubble).join("")+(extra||"");log.scrollTop=log.scrollHeight};
  const chips=["Was soll ich heute noch essen?","Bewerte meine Woche","Wie viel bin ich heute gelaufen?","Warum nehme ich nicht ab?","Mach mir einen Trainingsplan"];
  chips.forEach(t=>{const b=document.createElement("button");b.type="button";b.textContent=t;b.onclick=()=>{ta.value=t;send()};$("#aiChips").appendChild(b)});
  let busy=false;
  async function send(){
    const q=ta.value.trim();if(!q||busy)return;busy=true;ta.value="";ta.style.height="";
    const H=hist();H.push({r:"me",t:q});put(HIST,H.slice(-30));
    draw(`<div class="b ai dots" aria-label="Antwort kommt"><span></span><span></span><span></span></div>`);
    let a;
    if(aiKey()){try{a={r:"ai",t:await claude(hist()),src:"claude"}}catch(e){a={r:"ai",t:e.message+"\n\nHier meine kostenlose Antwort:\n"+local(q),src:"local",err:false}}}
    else{await new Promise(r=>setTimeout(r,350));a={r:"ai",t:local(q),src:"local"}}
    const H2=hist();H2.push(a);put(HIST,H2.slice(-30));draw();busy=false;
  }
  $("#aiForm").onsubmit=e=>{e.preventDefault();send()};
  ta.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}});
  ta.addEventListener("input",()=>{ta.style.height="";ta.style.height=Math.min(140,ta.scrollHeight)+"px"});
  const lastQ=()=>{const h=hist().filter(m=>m.r==="me");return ta.value.trim()||(h.length?h[h.length-1].t:"")};
  const prompt=()=>"Du bist mein persönlicher Fitness- und Ernährungscoach. Antworte auf Deutsch, einfach und konkret.\n\nMeine Frage: "+(lastQ()||"Bewerte meine letzte Woche und gib mir 3 konkrete Tipps.")+"\n\nMeine Daten aus Nuvio:\n"+summary();
  $("#askShow").onclick=()=>{const p=$("#askPrev");p.hidden=!p.hidden;p.textContent=prompt()};
  $("#askGo").onclick=async()=>{const t=prompt();try{await navigator.clipboard.writeText(t)}catch(e){}
    const url="https://claude.ai/new?q="+encodeURIComponent(t.slice(0,6000));const w=window.open(url,"_blank");if(!w)location.href=url};
  $("#aiClear").onclick=()=>{put(HIST,[]);draw()};
  $("#aiKey").value=aiKey()?"••••••••••••":"";
  $("#aiSave").onclick=async()=>{const v=$("#aiKey").value.trim(),msg=$("#aiMsg");
    if(!/^sk-ant-/.test(v)){msg.className="msg err";msg.textContent="Das sieht nicht wie ein Claude-Schlüssel aus. Er beginnt mit „sk-ant-“.";return}
    try{localStorage.setItem(KEY,v)}catch(e){}msg.className="msg";msg.textContent="Wird geprüft …";
    try{await claude([{r:"me",t:"Sag nur: Verbunden."}]);msg.textContent="Verbunden. Ab jetzt antwortet Claude direkt im Chat.";$("#aiKey").value="••••••••••••"}
    catch(e){localStorage.removeItem(KEY);msg.className="msg err";msg.textContent=e.message}
    mode()};
  $("#aiDel").onclick=()=>{localStorage.removeItem(KEY);$("#aiKey").value="";$("#aiMsg").className="msg";$("#aiMsg").textContent="Schlüssel entfernt.";mode()};
  mode();draw();
  return true;
}
if(!mount()){const mo=new MutationObserver(()=>{if(mount())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true});}
window.TrackAI={summary,local,move};
})();
