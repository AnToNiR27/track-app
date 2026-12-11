// Nuvio – „Claude fragen“: fasst die eigenen Daten zusammen und öffnet Claude mit der Frage (gratis über das eigene Claude-Konto).
(function(){
"use strict";
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const pad=n=>String(n).padStart(2,"0"),ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const GOALS={hold:"Gewicht halten",lose:"Abnehmen",cut:"Fettverlust, Muskeln halten",lean:"Muskelaufbau",gain:"Zunehmen"};
function summary(){
  const p=get("track.profile",{})||{},L=[];
  L.push("Profil: "+(p.sex==="w"?"weiblich":"männlich")+", "+(p.age||"?")+" Jahre, "+(p.hgt||"?")+" cm, "+(p.wgt||"?")+" kg"+(p.bf?", "+p.bf+" % Körperfett":"")+(p.tw?", Zielgewicht "+p.tw+" kg":"")+". Ziel: "+(GOALS[p.goal]||"–")+". Tagesziel: "+(get("track.goal",0)||"–")+" kcal.");
  const E=get("track.entries",[]),A=get("track.activity",{}),days=[];
  for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=ds(d),xs=E.filter(e=>e.date===k);
    const kc=xs.reduce((s,e)=>s+num(e.kcal),0),pr=xs.reduce((s,e)=>s+num(e.p100)*num(e.grams)/100,0),a=A[k]||{};
    days.push(k.slice(5)+": "+(xs.length?Math.round(kc)+" kcal, "+Math.round(pr)+" g Eiweiß":"nichts eingetragen")+(a.steps?", "+a.steps+" Schritte":"")+(a.active?", "+a.active+" kcal Sport":""))}
  L.push("Letzte 7 Tage:\n"+days.join("\n"));
  const top={};E.slice(-60).forEach(e=>top[e.name]=(top[e.name]||0)+1);
  const t=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0]);if(t.length)L.push("Häufig gegessen: "+t.join(", ")+".");
  const B=get("track.body",[]).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(B.length){const f=B[0],l=B[B.length-1];L.push("Gewichtsverlauf: "+f.date+" "+f.kg+" kg → "+l.date+" "+l.kg+" kg"+(l.waist?", Bauchumfang "+l.waist+" cm":"")+".")}
  try{if(window.TrackHabits&&window.TrackHabits.summary){const h=window.TrackHabits.summary(7);const s=typeof h==="string"?h:JSON.stringify(h);if(s&&s.length<600)L.push("Gewohnheiten (7 Tage): "+s)}}catch(e){}
  try{if(window.TrackToilet){const w=window.TrackToilet.summary(7);if(w.logged)L.push("Toilette (7 Tage): Ø "+w.peeAvg.toFixed(1)+"× klein, "+w.pooAvg.toFixed(1)+"× groß pro Tag"+(w.typed?", Stuhl Ø Bristol-Typ "+w.bsAvg.toFixed(1):"")+".")}}catch(e){}
  try{if(window.TrackCrave){const r=window.TrackCrave.analyze();if(r.enough&&r.windows.length)L.push("Heißhunger meist: "+r.windows.map(w=>w.label+" ab "+w.start).join(", ")+(r.factors.length?"; häufiger "+r.factors.map(f=>f.txt).join(", "):"")+".")}}catch(e){}
  return L.join("\n");
}
function mount(){
  const sec=document.getElementById("v-coach");if(!sec||document.getElementById("askc"))return!!sec;
  const c=document.createElement("div");c.className="card";c.id="askc";
  c.innerHTML=`<h2>Claude fragen</h2>
  <p class="hint" style="margin-top:0">Stell eine Frage. Die App hängt eine kurze Zusammenfassung deiner Daten an und öffnet Claude. Gratis über dein eigenes Claude-Konto.</p>
  <div class="row"><div><label for="askq">Deine Frage</label><input id="askq" placeholder="z. B. Was soll ich heute Abend essen?"></div></div>
  <div class="btns" id="askChips"></div>
  <div class="btns"><button class="pri" id="askGo">Claude fragen</button><button id="askShow">Was wird gesendet?</button></div>
  <pre id="askPrev" hidden style="white-space:pre-wrap;font:13px/1.45 Inter,system-ui,sans-serif;background:var(--soft,#f3eeea);border-radius:10px;padding:10px;margin:12px 0 0"></pre>
  <div class="msg" id="askMsg"></div>`;
  sec.insertBefore(c,sec.children[1]||null);
  const chips=["Bewerte meine letzte Woche","Was soll ich heute noch essen?","Mach mir einen Trainingsplan","Warum nehme ich nicht ab?"];
  const ch=c.querySelector("#askChips");chips.forEach(t=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="min-height:36px;font-size:14px;border-radius:999px";b.onclick=()=>{c.querySelector("#askq").value=t};ch.appendChild(b)});
  const prompt=()=>"Du bist mein persönlicher Fitness- und Ernährungscoach. Antworte auf Deutsch, einfach und konkret.\n\nMeine Frage: "+(c.querySelector("#askq").value.trim()||"Bewerte meine letzte Woche und gib mir 3 konkrete Tipps.")+"\n\nMeine Daten aus Nuvio:\n"+summary();
  c.querySelector("#askShow").onclick=()=>{const p=c.querySelector("#askPrev");p.hidden=!p.hidden;p.textContent=prompt()};
  c.querySelector("#askGo").onclick=async()=>{
    const t=prompt();try{await navigator.clipboard.writeText(t)}catch(e){}
    const url="https://claude.ai/new?q="+encodeURIComponent(t.slice(0,6000));
    const w=window.open(url,"_blank");if(!w)location.href=url;
    c.querySelector("#askMsg").textContent="Claude wird geöffnet. Die Frage ist auch kopiert, falls du sie einfügen musst.";
  };
  return true;
}
if(!mount()){const mo=new MutationObserver(()=>{if(mount())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true});}
})();
