// Nuvio – Karte „Bewegung heute“ auf der Startseite: gelaufene Strecke, verbrannte kcal, Schritte und heutige Trainings.
// Liest "track.activity" (Apple Health oder selbst eingetragen) und "track.workouts". Fehlt km oder kcal, wird aus den Schritten geschätzt.
(function(){
"use strict";
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const int=n=>Math.round(n).toLocaleString("de-DE"),fmt1=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const pad=n=>String(n).padStart(2,"0"),today=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ic=p=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const RUN='<circle cx="14.5" cy="4.5" r="1.8"/><path d="M8 21l3-6 3 2.5V22M6 12.5l3-3.5 4 1 2.5 3.5 3 1M11 15l1.5-5"/>',
      FIRE='<path d="M12 21a6 6 0 0 0 6-6c0-3.5-2.5-5.5-3.5-8-1 2-2.5 3-3.5 3 0-2-.5-4-2-6.5C8.5 7 6 9.5 6 15a6 6 0 0 0 6 6z"/>',
      MAP='<path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14"/>';
const css=document.createElement("style");css.textContent=`
#hMove .mvg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#hMove .mvg div{background:var(--soft);border-radius:12px;padding:10px 12px}
#hMove .mvg small{display:flex;align-items:center;gap:5px;color:var(--mute);font-size:12.5px}#hMove .mvg small svg{width:15px;height:15px}
#hMove .mvg b{display:block;font-size:20px;font-weight:600;letter-spacing:-.01em;margin-top:2px;white-space:nowrap}
#hMove .mvg b span{font-size:13px;font-weight:500;color:var(--mute);margin-left:2px}
#hMove .mvw{margin:10px 0 0;padding:0;list-style:none;font-size:14px}#hMove .mvw li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--line)}
#hMove .mvw li span{color:var(--mute);white-space:nowrap}
#hMove h2{display:flex;justify-content:space-between;align-items:baseline}#hMove h2 small{font:400 12.5px Inter,system-ui,sans-serif;color:var(--mute)}`;
document.head.appendChild(css);

function render(){
  const home=document.getElementById("v-home");if(!home)return false;
  let c=document.getElementById("hMove");
  if(!c){const tiles=home.querySelector(".htiles");if(!tiles)return false;c=document.createElement("div");c.className="card";c.id="hMove";tiles.after(c);
    c.addEventListener("click",e=>{if(e.target.closest("[data-mv]")){e.preventDefault();window.TrackApp&&TrackApp.view("need")}})}
  const d=today(),a=(get("track.activity",{})||{})[d]||{},p=get("track.profile",{})||{};
  const B=(get("track.body",[])||[]).filter(x=>num(x.kg)>0).sort((x,y)=>String(x.date).localeCompare(String(y.date)));
  const w=num(B.length&&B[B.length-1].kg)||num(p.wgt)||75,h=num(p.hgt)||175,st=num(a.steps);
  const km=num(a.km)||(st?Math.round(st*h*(p.sex==="w"?.413:.415)/1000)/100:0),kc=num(a.active)||(st?Math.round(st*.035*w/70):0);
  const estKm=!num(a.km)&&st>0,estKc=!num(a.active)&&st>0;
  const W=(get("track.workouts",[])||[]).filter(x=>x.date===d);
  const src=a.src==="Apple Health"?"aus Apple Health":(st||kc)?"selbst eingetragen":"";
  if(!st&&!kc&&!W.length){c.innerHTML=`<h2>Bewegung heute</h2><p class="hint" style="margin:0">Noch keine Schritte oder Sport für heute. In der iPhone-App kommen sie automatisch aus Apple Health. <a href="#" data-mv style="color:var(--blue)">Selbst eintragen</a></p>`;return true}
  c.innerHTML=`<h2>Bewegung heute <small>${esc(src)}</small></h2>
  <div class="mvg"><div><small>${ic(MAP)}Gelaufen</small><b>${fmt1(km)}<span>km</span></b></div>
  <div><small>${ic(FIRE)}Verbrannt</small><b>${int(kc)}<span>kcal</span></b></div>
  <div><small>${ic(RUN)}Trainings</small><b>${W.length}<span>heute</span></b></div></div>
  ${W.length?`<ul class="mvw">${W.map(x=>`<li>${esc(x.type||"Training")}<span>${[x.min?Math.round(x.min)+" min":"",num(x.km)?fmt1(x.km)+" km":"",num(x.kcal)?int(x.kcal)+" kcal":""].filter(Boolean).join(" · ")}</span></li>`).join("")}</ul>`:""}
  ${estKm||estKc?`<p class="hint" style="font-size:12.5px">Strecke und kcal sind aus deinen Schritten, deiner Größe und deinem Gewicht geschätzt.</p>`:""}`;
  return true;
}
if(!render()){const mo=new MutationObserver(()=>{if(render())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true})}
window.addEventListener("track:view",e=>{if(e.detail==="home")setTimeout(render,0)});
["track:activity","track:body","storage"].forEach(n=>window.addEventListener(n,()=>render()));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});
})();
