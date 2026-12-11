// Nuvio – Startseite „Heute“: Ringe für Kalorien, Nährwerte, Wasser, Schritte, Gewicht. Dazu eine ruhigere Gesamtoptik.
(function(){
"use strict";
const $=id=>document.getElementById(id);
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const pad=n=>String(n).padStart(2,"0"),today=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const int=n=>Math.round(n).toLocaleString("de-DE"),fmt1=n=>(Math.round(n*10)/10).toLocaleString("de-DE");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ic=p=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const IC={
scan:'<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>',
cam:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
drop:'<path d="M12 3.5c3 3.6 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 3-6.9 6-10.5z"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
steps:'<path d="M8 3c1.7 0 2.6 2 2.6 4.6S9.7 12 8.2 12 5.5 10 5.5 7.6 6.3 3 8 3zM6 14.5h4.3v2a2.2 2.2 0 0 1-4.3 0zM16 7c1.7 0 2.5 2 2.5 4.6S17.6 16 16.2 16s-2.7-2-2.7-4.4S14.3 7 16 7zM13.8 18.5h4.3v.5a2.2 2.2 0 0 1-4.3 0z"/>',
scale:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 9.5a5 5 0 0 1 7 0l-2.3 2.3"/>',
fire:'<path d="M12 21a6 6 0 0 0 6-6c0-3.5-2.5-5.5-3.5-8-1 2-2.5 3-3.5 3 0-2-.5-4-2-6.5C8.5 7 6 9.5 6 15a6 6 0 0 0 6 6z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
bowl:'<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0zM8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5"/>',
moon:'<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
apple:'<path d="M12 7.5c-1.5-1-5.5-1.3-6.5 2.5-1 4 1.5 9.5 4 9.5 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c2.5 0 5-5.5 4-9.5-1-3.8-5-3.5-6.5-2.5zM12 7.5c0-2 1-3.5 3-4"/>',
chev:'<path d="M9 6l6 6-6 6"/>'
};
const MEALI={"Frühstück":"sun","Mittagessen":"bowl","Abendessen":"moon","Snack":"apple"};

/* ---------- Gesamtoptik ---------- */
const css=document.createElement("style");css.textContent=`
:root{--r-lg:18px;
h1,h2,h3,.big,.lcd b{font-family:Inter,system-ui,sans-serif!important;letter-spacing:-.02em}h2{font-size:17px;font-weight:600}
.top{background:var(--bg)!important;color:var(--ink)!important;border-bottom:1px solid var(--line)!important;padding-top:calc(12px + env(safe-area-inset-top))!important;padding-bottom:12px!important}
.top h1{font-size:19px;font-weight:700;color:var(--ink)}.top h1::first-letter{color:var(--wine)}.top p{display:none}
.top .topbtn{top:calc(7px + env(safe-area-inset-top))!important;min-height:36px!important;background:transparent!important;color:var(--ink)!important;border:1px solid var(--line)!important}
nav .brand{font-family:Inter,system-ui,sans-serif!important;font-weight:700!important;letter-spacing:-.02em!important;color:var(--ink)!important;font-size:19px!important}
nav .brand::first-letter{color:var(--wine)}
--r-md:14px;--sh:0 1px 2px rgba(40,20,30,.04),0 6px 20px rgba(40,20,30,.05)}
.card,.scale{border-radius:var(--r-lg);box-shadow:var(--sh);border-color:color-mix(in srgb,var(--line) 70%,transparent)}
.card{padding:20px}
main>section:not([hidden]){animation:tkIn .28s ease both}
@keyframes tkIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
button{transition:background-color .15s,border-color .15s,color .15s,transform .1s}button:active{transform:scale(.98)}
@media (prefers-reduced-motion:reduce){main>section:not([hidden]){animation:none}button:active{transform:none}}
#v-home .hd{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:4px 2px 16px}
#v-home .hd h1{font-size:32px;font-weight:700;letter-spacing:-.035em;color:var(--ink)}#v-home .hd span{color:var(--mute);font-size:14px}
#v-home .hero{display:grid;grid-template-columns:auto 1fr;gap:24px;align-items:center}
#v-home .ring{position:relative;width:176px;height:176px;flex:none}
#v-home .ring svg{width:100%;height:100%;transform:rotate(-90deg)}
#v-home .ring circle{fill:none;stroke-width:12;stroke-linecap:round}
#v-home .ring .tr{stroke:var(--soft)}#v-home .ring .pr{transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)}
#v-home .ring .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
#v-home .ring .c b{font:700 38px/1 Inter,system-ui,sans-serif;letter-spacing:-.035em}
#v-home .ring .c small{color:var(--mute);font-size:13px;margin-top:4px}
#v-home .kv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#v-home .kv div{background:var(--soft);border-radius:var(--r-md);padding:10px 12px}
#v-home .kv small{display:flex;align-items:center;gap:5px;color:var(--mute);font-size:12.5px}
#v-home .kv small svg{width:14px;height:14px}
#v-home .kv b{display:block;font-size:18px;font-weight:600;margin-top:2px;font-variant-numeric:tabular-nums}
#v-home .mac{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:16px}
#v-home .mac small{display:flex;flex-direction:column;font-size:13px;color:var(--mute);gap:1px}#v-home .mac small b{color:var(--ink);font-weight:600;font-size:15px;font-variant-numeric:tabular-nums;white-space:nowrap}
#v-home .hb{display:block;padding:0!important;height:7px;border-radius:99px;background:var(--soft);overflow:hidden;margin-top:6px}
#v-home .hb i{display:block;height:100%;border-radius:99px;transition:width .6s cubic-bezier(.2,.8,.2,1)}
#v-home .htiles{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:14px}
#v-home .tile{margin:0;display:flex;flex-direction:column;gap:10px;cursor:pointer;text-align:left;font:inherit;color:var(--ink)}
#v-home .tile:hover{border-color:var(--blue)}
#v-home .tile .t{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--mute)}
#v-home .tile .t svg{width:18px;height:18px;color:var(--blue)}
#v-home .tile b{font:650 24px/1.1 Inter,system-ui,sans-serif;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
#v-home .tile b small{font:400 13px Inter,system-ui,sans-serif;color:var(--mute);margin-left:4px}
#v-home .tile .act{display:flex;gap:6px;margin-top:auto}
#v-home .tile .act button{flex:1;min-height:38px;font-size:14px;border-radius:10px;padding:0 8px}
#v-home .spark{width:100%;height:36px}
#v-home .qa{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#v-home .qa button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:84px;border-radius:var(--r-md);font-size:14px;font-weight:500}
#v-home .qa button svg{width:24px;height:24px}
#v-home .qa .pri{background:var(--wine);border-color:var(--wine);color:#fff}
#v-home .meals button{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;border:0;border-top:1px solid var(--line);border-radius:0;background:none;padding:0 2px;font:inherit;color:var(--ink);text-align:left}
#v-home .meals button:first-of-type{border-top:0}
#v-home .meals .mi{width:36px;height:36px;border-radius:10px;background:var(--soft);display:grid;place-items:center;color:var(--wine);flex:none}
#v-home .meals .mi svg{width:19px;height:19px}
#v-home .meals .mn{flex:1}#v-home .meals .mn small{display:block;color:var(--mute);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#v-home .meals .mk{font-weight:600;font-variant-numeric:tabular-nums}#v-home .meals .mk.z{color:var(--mute);font-weight:400}
#v-home .meals .ch{width:16px;height:16px;color:var(--mute)}
#v-home h2{display:flex;justify-content:space-between;align-items:baseline}
@media(max-width:620px){#v-home .hero{grid-template-columns:1fr;justify-items:center;gap:18px}#v-home .hero>div:last-child{width:100%}
 #v-home .htiles{grid-template-columns:1fr 1fr}#v-home .htiles .tile:last-child{grid-column:1/-1}#v-home .ring{width:164px;height:164px}
 #v-home .mac{gap:10px}#v-home .hd h1{font-size:26px}}
@media(min-width:900px){.wrap:has(#v-home:not([hidden])){max-width:980px}
 #v-home .two{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}#v-home .two>.card{margin:0}}
`;document.head.appendChild(css);

/* ---------- Bereich ---------- */
const main=document.querySelector("main");if(!main)return;
const sec=document.createElement("section");sec.id="v-home";sec.hidden=true;main.prepend(sec);
sec.innerHTML=`<div class="hd"><h1>Heute</h1><span id="hDate"></span></div>
<div class="card"><div class="hero">
 <div class="ring"><svg viewBox="0 0 176 176"><circle class="tr" cx="88" cy="88" r="78"/><circle class="pr" id="hRing" cx="88" cy="88" r="78" stroke="var(--wine)"/></svg>
  <div class="c"><b id="hLeft">0</b><small id="hLeftL">kcal übrig</small></div></div>
 <div><div class="kv"><div><small>${ic(IC.bowl)}Gegessen</small><b id="hEat">0</b></div><div><small>${ic(IC.fire)}Sport</small><b id="hSport">0</b></div><div><small>${ic(IC.scale)}Ziel</small><b id="hGoal">0</b></div></div>
 <div class="mac" id="hMac"></div></div>
</div></div>
<div class="htiles">
 <div class="card tile" data-go="diary" data-scroll="water"><div class="t">${ic(IC.drop)}Wasser</div><b id="hW">0</b><span class="hb"><i id="hWb" style="background:var(--blue)"></i></span>
  <div class="act"><button data-w="250">${"+ 250 ml"}</button></div></div>
 <div class="card tile" data-go="need"><div class="t">${ic(IC.steps)}Schritte</div><b id="hS">0</b><span class="hb"><i id="hSb" style="background:var(--blue)"></i></span><small id="hSk" style="color:var(--mute);font-size:13px"></small></div>
 <div class="card tile" data-go="body"><div class="t">${ic(IC.scale)}Gewicht</div><b id="hKg">–</b><svg class="spark" id="hSpark" viewBox="0 0 200 36" preserveAspectRatio="none"></svg></div>
</div>
<div class="two">
 <div class="card"><h2>Eintragen</h2><div class="qa">
  <button class="pri" data-qa="scan">${ic(IC.scan)}Barcode</button><button data-qa="photo">${ic(IC.cam)}Foto</button><button data-qa="search">${ic(IC.search)}Suchen</button></div></div>
 <div class="card"><h2>Mahlzeiten <a href="#" id="hAll" style="font:500 14px Inter,system-ui,sans-serif;color:var(--blue);text-decoration:none">Tagebuch</a></h2><div class="meals" id="hMeals"></div></div>
</div>
<p class="hint" style="text-align:center;margin:18px 0 0;font-size:12.5px">Alle Werte sind Schätzungen und keine medizinische Beratung. <a href="#" id="hHn" style="color:inherit">Gesundheitshinweis</a></p>`;

const C=2*Math.PI*78;$("hRing").style.strokeDasharray=C;$("hRing").style.strokeDashoffset=C;

function waterGoal(d){const w=num((get("track.profile",{})||{}).wgt)||75;let g=Math.min(3500,Math.max(1500,Math.round(w*35/250)*250));
 try{if(window.TrackHealth&&TrackHealth.waterGoal){const x=num(TrackHealth.waterGoal(d));if(x>0)g=x<20?x*1000:x}}catch(e){}return g}
function bonus(d){if(!get("track.sportMode",false))return 0;const a=get("track.activity",{})[d];if(!a)return 0;const g=(get("track.profile",{})||{}).goal;return Math.round(num(a.active)*(g==="lose"||g==="cut"?.75:1))}

function render(){
 const d=today(),E=(get("track.entries",[])||[]).filter(e=>e.date===d);
 $("hDate").textContent=new Date().toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"});
 const eat=E.reduce((s,e)=>s+num(e.kcal),0),b=bonus(d),goal=num(get("track.goal",2200))+b,left=goal-eat;
 const a=get("track.activity",{})[d]||{};
 $("hLeft").textContent=int(Math.abs(left));$("hLeftL").textContent=left>=0?"kcal übrig":"kcal drüber";
 if(get("track.goal",null)==null){$("hLeft").textContent="–";$("hLeftL").innerHTML='<a href="#" data-go="need" style="color:var(--blue)">Ziel festlegen</a>';$("hGoal").textContent="–"}
 const pr=goal?Math.min(1,eat/goal):0;$("hRing").style.strokeDashoffset=C*(1-pr);$("hRing").setAttribute("stroke",left<0?"var(--tom)":"var(--wine)");
 $("hEat").textContent=int(eat);$("hSport").textContent=int(num(a.active));$("hGoal").textContent=get("track.goal",null)==null?"–":int(goal);
 const pr0=get("track.profile",{})||{},lat=window.TrackBody&&TrackBody.latest&&TrackBody.latest(),w=num(lat&&lat.kg)||num(pr0.wgt)||75;
 const tP=Math.min(Math.round(w*1.8),Math.round(goal*.35/4)),tF=Math.round(goal*.28/9),tC=Math.max(0,Math.round((goal-tP*4-tF*9)/4));
 const g=k=>E.reduce((s,e)=>s+num(e[k])*num(e.grams)/100,0);
 $("hMac").innerHTML=[["Eiweiß",g("p100"),tP,"var(--wine)"],["Kohlenh.",g("c100"),tC,"var(--blue)"],["Fett",g("f100"),tF,"#b08a3e"]].map(([n,v,t,c])=>
  `<div><small>${n}<b>${int(v)}<span style="color:var(--mute);font-weight:400"> ${get("track.goal",null)==null?"g":"/ "+int(t)+" g"}</span></b></small><span class="hb"><i style="width:${t?Math.min(100,v/t*100):0}%;background:${c}"></i></span></div>`).join("");
 const ml=num((get("track.water",{})||{})[d]),wg=waterGoal(d);
 $("hW").innerHTML=fmt1(ml/1000)+`<small>/ ${fmt1(wg/1000)} l</small>`;$("hWb").style.width=Math.min(100,ml/wg*100)+"%";
 const st=num(a.steps);$("hS").innerHTML=int(st)+`<small>/ 10.000</small>`;$("hSb").style.width=Math.min(100,st/100)+"%";
 $("hSk").textContent=a.km?fmt1(a.km)+" km":st?"":"Aus Apple Health oder selbst eintragen";
 const B=(window.TrackBody&&TrackBody.all?TrackBody.all():get("track.body",[])).filter(x=>num(x.kg)>0).slice(-12);
 if(B.length){const L=B[B.length-1],F=B[0],diff=num(L.kg)-num(F.kg);
  $("hKg").innerHTML=fmt1(L.kg)+`<small>kg${B.length>1&&Math.abs(diff)>=.05?" · "+(diff>0?"+":"−")+fmt1(Math.abs(diff)):""}</small>`;
  const ks=B.map(x=>num(x.kg)),mn=Math.min(...ks),mx=Math.max(...ks),r=mx-mn||1;
  $("hSpark").innerHTML=B.length>1?`<polyline fill="none" stroke="var(--wine)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" points="${ks.map((k,i)=>(i/(ks.length-1)*200).toFixed(1)+","+(32-(k-mn)/r*28).toFixed(1)).join(" ")}"/>`:"";
 }else{$("hKg").innerHTML=`–<small>kg</small>`;$("hSpark").innerHTML=`<text x="0" y="24" font-size="13" fill="currentColor" style="color:var(--mute)">Erstes Gewicht eintragen</text>`}
 $("hMeals").innerHTML=["Frühstück","Mittagessen","Abendessen","Snack"].map(m=>{const xs=E.filter(e=>e.meal===m),k=xs.reduce((s,e)=>s+num(e.kcal),0);
  return `<button data-meal="${m}"><span class="mi">${ic(IC[MEALI[m]])}</span><span class="mn">${m}<small>${xs.length?esc(xs.map(e=>e.name).join(", ")):"Noch nichts eingetragen"}</small></span><span class="mk${k?"":" z"}">${k?int(k)+" kcal":""}</span>${ic(IC.chev).replace("<svg","<svg class=\"ch\"")}</button>`}).join("");
}

const go=v=>window.TrackApp&&TrackApp.view(v);
sec.addEventListener("click",e=>{
 const w=e.target.closest("[data-w]");if(w){e.stopPropagation();const d=today(),W=get("track.water",{})||{};W[d]=num(W[d])+num(w.dataset.w);put("track.water",W);window.dispatchEvent(new CustomEvent("track:water"));render();return}
 const q=e.target.closest("[data-qa]");if(q){go("scan");setTimeout(()=>{const t=q.dataset.qa;if(t==="scan")$("scanBtn")&&$("scanBtn").click();else if(t==="photo")$("mealPhoto")&&$("mealPhoto").click();else $("q")&&$("q").focus()},60);return}
 const m=e.target.closest("[data-meal]");if(m){go("diary");return}
 if(e.target.closest("#hHn")){e.preventDefault();go("more");setTimeout(()=>{const d=$("healthNote");if(d){d.open=true;d.scrollIntoView({behavior:"smooth"})}},120);return}
 if(e.target.closest("#hAll")){e.preventDefault();go("diary");return}
 const t=e.target.closest("[data-go]");if(t){e.preventDefault();go(t.dataset.go);if(t.dataset.scroll)setTimeout(()=>{const el=$(t.dataset.scroll);el&&el.scrollIntoView({behavior:"smooth",block:"center"})},120)}
});
window.addEventListener("track:view",e=>{if(e.detail==="home")render()});
["track:water","track:body","storage"].forEach(n=>window.addEventListener(n,()=>{if(!sec.hidden)render()}));
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!sec.hidden)render()});

/* Navigation: „Heute“ als erster Punkt, beim Öffnen anzeigen */
const nav=document.querySelector("nav");
if(nav&&!nav.querySelector('[data-v=home]')){const b=document.createElement("button");b.dataset.v="home";b.textContent="Heute";b.onclick=()=>go("home");
 const first=nav.querySelector("button[data-v]");nav.insertBefore(b,first)}
if(!location.hash||location.hash==="#home")setTimeout(()=>go("home"),0);
window.TrackHome={render};
})();
