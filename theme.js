// Nuvio – Design „Black & Orange“: kleine Helfer für den neuen Look (Farbverlauf im Kalorien-Ring).
(function(){
"use strict";
function ring(){
  if(document.getElementById("nvRingGrad"))return;
  const s=document.querySelector("#v-home .ring svg");if(!s)return;
  const ns="http://www.w3.org/2000/svg",d=document.createElementNS(ns,"defs");
  d.innerHTML='<linearGradient id="nvRingGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb26b"/><stop offset=".5" stop-color="#ff6b1a"/><stop offset="1" stop-color="#ff3d00"/></linearGradient>';
  s.prepend(d);
}
/* Hinweise farbig markieren: „Stopp:“ rot, „Achtung:“ orange */
function marks(root){(root||document).querySelectorAll(".warn").forEach(w=>{const t=(w.textContent||"").trim();w.classList.toggle("nv-stop",/^Stopp:/.test(t));w.classList.toggle("nv-att",/^Achtung:/.test(t))})}
const oN=document.getElementById("oNote");if(oN){marks(oN);new MutationObserver(()=>marks(oN)).observe(oN,{childList:true})}
ring();window.addEventListener("load",ring);window.addEventListener("track:view",()=>requestAnimationFrame(ring));
})();
