// Nuvio – Navigation: Seitenleiste links auf allen Geräten (Handy: schmale Leiste mit Symbolen), Zoomen gesperrt.
(function(){
"use strict";
const I={
level:'<path d="M5 21V4M5 4h11l-2 3.5L16 11H5"/>',
home:'<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
scan:'<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>',
diary:'<path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h6M8 12h6M8 16h4"/>',
body:'<path d="M4 19h16M6 15l4-5 3 3 5-7"/><circle cx="18" cy="6" r="1.2"/>',
need:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
coach:'<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9.5h8M8 12.5h5"/>',
body3d:'<circle cx="12" cy="5" r="2.2"/><path d="M5 8.5c2 1 4.5 1.5 7 1.5s5-.5 7-1.5M12 10v5M12 15l-3 6M12 15l3 6"/>',
more:'<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'
};
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const css=document.createElement("style");css.textContent=`
nav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
nav button svg{width:22px;height:22px;flex:none}
nav .brand,nav .navfoot{display:none}nav .ls{display:none}@media(max-width:899px){nav .lf{display:none}nav .ls{display:inline}}
@media(max-width:899px){
 body{padding-bottom:env(safe-area-inset-bottom);padding-left:calc(64px + env(safe-area-inset-left))}
 nav{top:0;bottom:0;right:auto;width:calc(64px + env(safe-area-inset-left));display:flex;flex-direction:column;gap:2px;padding:calc(8px + env(safe-area-inset-top)) 4px calc(8px + env(safe-area-inset-bottom)) calc(4px + env(safe-area-inset-left));border-top:0;border-right:1px solid var(--line);background:var(--card);backdrop-filter:none;-webkit-backdrop-filter:none;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
 nav::-webkit-scrollbar{display:none}
 nav button{flex:none;width:100%;min-height:58px;margin:0;padding:4px 1px;border-top:0;border-radius:10px;font-size:10px;letter-spacing:-.02em}
 nav button[aria-current=true]{background:color-mix(in srgb,var(--wine) 12%,transparent)}
 nav button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #syncBanner{bottom:calc(16px + env(safe-area-inset-bottom))!important;left:calc(50% + 32px)!important}
}
@media(pointer:coarse){input,select,textarea{font-size:16px!important}}
@media(min-width:900px){
 body{padding-bottom:0;padding-left:232px}
 nav{top:0;bottom:0;right:auto;width:232px;display:flex;flex-direction:column;gap:2px;padding:20px 12px calc(16px + env(safe-area-inset-bottom));border-top:0;border-right:1px solid var(--line);background:var(--card);backdrop-filter:none;-webkit-backdrop-filter:none;overflow-y:auto}
 nav .brand{display:block;font:600 22px Inter,system-ui,sans-serif;color:var(--wine);padding:4px 12px 18px;letter-spacing:-.01em}
 nav .brand small{display:block;font:400 12.5px Inter,system-ui,sans-serif;color:var(--mute);margin-top:2px;letter-spacing:0}
 nav button{flex-direction:row;justify-content:flex-start;gap:12px;min-height:44px;padding:0 12px;border-radius:10px;border-top:0;margin:0;font-size:15px;text-align:left;width:100%;color:var(--ink)}
 nav button:hover{background:var(--soft)}
 nav button[aria-current=true]{background:color-mix(in srgb,var(--wine) 10%,transparent);color:var(--wine);border-top:0}
 nav button svg{width:20px;height:20px;opacity:.85}
 nav .navfoot{display:block;margin-top:auto;padding:12px;font-size:12px;color:var(--mute);border-top:1px solid var(--line)}
 .top{padding-left:max(3vw,24px)}.top .topbtn{display:none}
 .top{display:none}.wrap{padding-top:28px}nav{border-top:4px solid var(--wine)}
}`;document.head.appendChild(css);
// Zoomen sperren (auch iPhone Safari, das user-scalable=no ignoriert)
const stop=e=>e.preventDefault();
["gesturestart","gesturechange","gestureend"].forEach(t=>document.addEventListener(t,stop,{passive:false}));
document.addEventListener("touchmove",e=>{if(e.touches&&e.touches.length>1)e.preventDefault()},{passive:false});
document.addEventListener("wheel",e=>{if(e.ctrlKey||e.metaKey)e.preventDefault()},{passive:false});
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&["+","-","=","0"].includes(e.key))e.preventDefault()});
const nav=document.querySelector("nav");if(!nav)return;
if(!nav.querySelector(".brand")){const b=document.createElement("div");b.className="brand";b.innerHTML="Nuvio<small>Essen, Training, Fortschritt</small>";nav.prepend(b)}
function more(){if(nav.querySelector('[data-v=more]'))return;const b=document.createElement("button");b.dataset.v="more";b.textContent="Mehr";b.onclick=()=>window.TrackApp&&TrackApp.view("more");nav.appendChild(b)}
function foot(){let f=nav.querySelector(".navfoot");if(!f){f=document.createElement("div");f.className="navfoot";f.textContent="Kostenlos. Deine Daten bleiben auf deinem Gerät."}nav.appendChild(f)}
function deco(){nav.querySelectorAll("button[data-v]").forEach(b=>{if(b.querySelector("svg"))return;const p=I[b.dataset.v];if(!p)return;const t=b.textContent.trim();const S={"Mein Bedarf":"Bedarf"},c=t.replace(/[&<>]/g,"");b.innerHTML=svg(p)+(S[c]?"<span class=\"lf\">"+c+"</span><span class=\"ls\">"+S[c]+"</span>":"<span>"+c+"</span>")});const m=nav.querySelector('[data-v=more]'),f=nav.querySelector(".navfoot");if(m&&f&&m.nextSibling!==f)nav.insertBefore(m,f)}
let busy=false;function run(){if(busy)return;busy=true;more();foot();deco();busy=false}
run();new MutationObserver(()=>{if(!busy)requestAnimationFrame(run)}).observe(nav,{childList:true,subtree:true});
/* „Heute“ und „Tagebuch“ in einem Bereich: ein Eintrag in der Leiste, oben Umschalter Übersicht / Tagebuch */
const dcss=document.createElement("style");dcss.textContent=`nav button[data-v=diary]{display:none!important}
.daytabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:var(--soft);border-radius:12px;padding:4px;margin:0 0 14px;max-width:420px}
.daytabs button{min-height:40px;border:0;border-radius:9px;background:transparent;color:var(--mute);font:500 15px Inter,system-ui,sans-serif;cursor:pointer}
.daytabs button[aria-pressed=true]{background:var(--card);color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(40,20,30,.12)}
#v-diary>.daytabs{order:-3;grid-column:1/-1;width:100%}`;document.head.appendChild(dcss);
function dayTabs(){[["v-home","home"],["v-diary","diary"]].forEach(([id,v])=>{const sec=document.getElementById(id);if(!sec||sec.querySelector(":scope>.daytabs"))return;
  const d=document.createElement("div");d.className="daytabs";d.setAttribute("role","tablist");d.innerHTML=`<button data-dt="home" aria-pressed="${v==="home"}">Übersicht</button><button data-dt="diary" aria-pressed="${v==="diary"}">Tagebuch</button>`;
  d.onclick=e=>{const b=e.target.closest("[data-dt]");if(b&&b.dataset.dt!==v&&window.TrackApp)TrackApp.view(b.dataset.dt)};sec.prepend(d)})}
dayTabs();setTimeout(dayTabs,0);window.addEventListener("load",dayTabs);
window.addEventListener("track:view",e=>{dayTabs();const v=e.detail==="diary"?"home":e.detail;nav.querySelectorAll("button[data-v]").forEach(b=>b.setAttribute("aria-current",b.dataset.v===v))});
})();
