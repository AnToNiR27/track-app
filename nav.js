// Track App – Navigation: Seitenleiste links ab 900 px, Leiste unten auf dem Handy, Symbole für jeden Bereich.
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
@media(max-width:899px){nav button[data-v=more]{display:none}nav button{font-size:10px;letter-spacing:-.02em;padding:0 1px;min-height:58px}nav button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}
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
const nav=document.querySelector("nav");if(!nav)return;
if(!nav.querySelector(".brand")){const b=document.createElement("div");b.className="brand";b.innerHTML="Track App<small>Essen, Training, Fortschritt</small>";nav.prepend(b)}
function more(){if(nav.querySelector('[data-v=more]'))return;const b=document.createElement("button");b.dataset.v="more";b.textContent="Mehr";b.onclick=()=>window.TrackApp&&TrackApp.view("more");nav.appendChild(b)}
function foot(){let f=nav.querySelector(".navfoot");if(!f){f=document.createElement("div");f.className="navfoot";f.textContent="Kostenlos. Deine Daten bleiben auf deinem Gerät."}nav.appendChild(f)}
function deco(){nav.querySelectorAll("button[data-v]").forEach(b=>{if(b.querySelector("svg"))return;const p=I[b.dataset.v];if(!p)return;const t=b.textContent.trim();const S={"Mein Bedarf":"Bedarf"},c=t.replace(/[&<>]/g,"");b.innerHTML=svg(p)+(S[c]?"<span class=\"lf\">"+c+"</span><span class=\"ls\">"+S[c]+"</span>":"<span>"+c+"</span>")});const m=nav.querySelector('[data-v=more]'),f=nav.querySelector(".navfoot");if(m&&f&&m.nextSibling!==f)nav.insertBefore(m,f)}
let busy=false;function run(){if(busy)return;busy=true;more();foot();deco();busy=false}
run();new MutationObserver(()=>{if(!busy)requestAnimationFrame(run)}).observe(nav,{childList:true,subtree:true});
window.addEventListener("track:view",e=>nav.querySelectorAll("button[data-v]").forEach(b=>b.setAttribute("aria-current",b.dataset.v===e.detail)));
})();
