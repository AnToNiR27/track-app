/* 3D-Ich: parametrische 3D-Körperfigur, die sich mit Gewicht, Körperfett und Maßen verändert.
   Liest localStorage "track.body" (Körper-Log), "track.weights" (Coach) und "track.profile" (Mein Bedarf).
   Fotos bleiben in IndexedDB auf dem Gerät. three.js wird erst geladen, wenn der Tab geöffnet wird. */
(() => {
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const r1 = n => Math.round(n * 10) / 10;
const fmt = n => r1(n).toLocaleString("de-DE");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const pad = n => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const dayNum = s => { const [y, m, d] = String(s).split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const deDate = s => { const [y, m, d] = String(s).split("-"); return d + "." + m + "." + y; };
const pos = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) && n > 0 ? n : null; };

/* ---------- Oberfläche einhängen ---------- */
const css = `
#v-body3d .b3-modes{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
#v-body3d .b3-modes button{flex:1 1 auto;padding:8px 10px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
#v-body3d .b3-modes button[aria-pressed=true]{background:var(--green);color:#fff;border-color:var(--green)}
#v-body3d .b3-stage{position:relative;height:min(62vh,480px);border-radius:14px;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,light-dark(#ffffff,#2a2530),light-dark(#ece7e3,#141217));touch-action:pan-y;cursor:grab}
#v-body3d .b3-svg{position:absolute;inset:0;display:flex;justify-content:center;align-items:stretch;gap:4px;padding:10px 6px 56px}
#v-body3d .b3-svg svg{flex:1 1 0;height:100%;max-width:100%}
#v-body3d .b3-stage canvas{display:block;width:100%;height:100%}
#v-body3d .b3-tags{position:absolute;inset:auto 0 10px 0;display:flex;justify-content:space-around;pointer-events:none}
#v-body3d .b3-tags span{background:rgba(0,0,0,.55);color:#fff;border-radius:10px;padding:4px 10px;font-size:13px;text-align:center;line-height:1.3}
#v-body3d .b3-load{position:absolute;inset:0;display:grid;place-items:center;color:var(--mute);font-size:14px;text-align:center;padding:20px}
#v-body3d .b3-hint{position:absolute;top:8px;right:10px;font-size:12px;color:var(--mute);pointer-events:none}
#v-body3d .b3-time{margin-top:12px}
#v-body3d .b3-time input{width:100%;accent-color:var(--green)}
#v-body3d .b3-time div{display:flex;justify-content:space-between;font-size:13px;color:var(--mute)}
#v-body3d .b3-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
#v-body3d .b3-stats div{background:light-dark(#f4f0ed,#2a2530);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)}
#v-body3d .b3-stats b{display:block;color:var(--ink);font-size:16px}
#v-body3d .b3-stats i{font-style:normal;font-size:13px}
#v-body3d .b3-stats .good{color:var(--green)}#v-body3d .b3-stats .bad{color:var(--tom)}
#v-body3d .b3-skin{display:flex;gap:8px;align-items:center;margin-top:12px;font-size:14px;color:var(--mute)}
#v-body3d .b3-skin button{width:28px;height:28px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
#v-body3d .b3-skin button[aria-pressed=true]{border-color:var(--ink)}
#v-body3d .b3-demo{background:#fff3cd;color:#5c4400;border-radius:12px;padding:8px 12px;font-size:14px;margin-bottom:10px;display:flex;gap:10px;align-items:center;justify-content:space-between}
#v-body3d .b3-btn{padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;cursor:pointer}
#v-body3d .b3-btn.pri{background:var(--green);color:#fff;border-color:var(--green)}
#v-body3d .b3-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:10px 0}
#v-body3d .b3-row label{display:block;font-size:13px;color:var(--mute)}
#v-body3d .b3-row input{width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit}
#v-body3d .b3-cmp{position:relative;aspect-ratio:3/4;max-height:70vh;margin:10px auto 0;border-radius:14px;overflow:hidden;background:#000}
#v-body3d .b3-cmp img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#v-body3d .b3-cmp .b3-after{clip-path:inset(0 0 0 50%)}
#v-body3d .b3-cmp .b3-line{position:absolute;top:0;bottom:0;left:50%;width:2px;background:#fff;pointer-events:none}
#v-body3d .b3-cmp input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
#v-body3d .b3-cmp small{position:absolute;top:8px;background:rgba(0,0,0,.55);color:#fff;border-radius:8px;padding:2px 8px;font-size:12px;pointer-events:none}
#v-body3d .b3-thumbs{display:flex;gap:8px;overflow-x:auto;margin-top:10px;padding-bottom:4px}
#v-body3d .b3-thumbs figure{margin:0;flex:0 0 76px;text-align:center;font-size:12px;color:var(--mute)}
#v-body3d .b3-thumbs img{width:76px;height:100px;object-fit:cover;border-radius:10px;display:block}
#v-body3d .b3-thumbs button{border:0;background:none;color:var(--tom);font:inherit;font-size:12px;cursor:pointer;padding:2px}
#v-body3d .b3-sl{display:grid;grid-template-columns:130px 1fr 58px;gap:8px;align-items:center;font-size:14px;margin:6px 0}
#v-body3d .b3-sl input{width:100%;accent-color:var(--green)}
#v-body3d .b3-sl output{font-size:13px;color:var(--mute);text-align:right}
#v-body3d .b3-plan{margin-top:12px;background:light-dark(#f1f3ee,#22322a);border-radius:12px;padding:12px 14px;font-size:14px}
#v-body3d .b3-plan h3{font-size:15px;margin:10px 0 4px}#v-body3d .b3-plan h3:first-child{margin-top:0}
#v-body3d .b3-plan ul{margin:4px 0;padding-left:18px}
#v-body3d .b3-warn{background:#fff3cd;color:#5c4400;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13px}
#v-body3d .b3-note{font-size:13px;color:var(--mute);margin:8px 0 0}
`;
const style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

const sec = document.createElement("section");
sec.id = "v-body3d"; sec.hidden = true;
sec.innerHTML = `
<div class="card">
  <h2>Dein Comic-Ich</h2>
  <div class="b3-demo" id="b3Demo" hidden><span>Beispiel: 125 kg mit Bauch zu 84 kg mit Sixpack. Nicht deine Daten.</span><button class="b3-btn" id="b3DemoEnd">Beenden</button></div>
  <div class="b3-modes" id="b3Mode" role="group" aria-label="Ansicht">
    <button data-m="now" aria-pressed="true">Jetzt</button>
    <button data-m="cmp" aria-pressed="false">Vorher / Nachher</button>
    <button data-m="goal" aria-pressed="false">Zukunfts-Ich</button>
  </div>
  <div class="b3-stage" id="b3Stage"><div class="b3-svg" id="b3Svg"></div><div class="b3-load" id="b3Load">Figur wird geladen …</div><div class="b3-hint" id="b3Hint">Zum Drehen wischen</div><div class="b3-tags" id="b3Tags"></div></div>
  <div class="b3-time" id="b3Time" hidden>
    <label for="b3Range" style="font-size:14px">Zeitreise: zieh den Regler und sieh deine Veränderung</label>
    <input type="range" id="b3Range" min="0" max="1000" value="1000">
    <div><span id="b3T0"></span><b id="b3Tc"></b><span id="b3T1"></span></div>
  </div>
  <div class="b3-stats" id="b3Stats"></div>
  <div class="b3-skin" id="b3Skin"><span>Hautton</span></div>
  <p class="b3-note" id="b3Msg"></p>
  <div id="b3Empty" hidden>
    <p class="b3-note">Noch zu wenig Daten für eine Veränderung. Trag regelmäßig Gewicht und, wenn möglich, Körperfett und Bauchumfang ein. Oder sieh dir ein Beispiel an.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="b3-btn" id="b3DemoBtn">Beispiel ansehen</button></div>
  </div>
  <details style="margin-top:12px"><summary>Wie entsteht die Figur?</summary>
    <p>Die Figur ist eine Comic-Zeichnung, die aus deinen Zahlen geformt wird: Geschlecht, Größe, Gewicht, Körperfett und Umfänge (Bauch, Brust, Hüfte, Arm, Oberschenkel). Fehlt ein Wert, wird er geschätzt (Körperfett nach der Deurenberg-Formel aus BMI und Alter) und mit ≈ markiert. Unter „Figur anpassen“ kannst du jedes Körperteil selbst einstellen, damit die Figur dir ähnlicher wird. Ein Foto wird nicht in 3D umgewandelt: Das bräuchte spezielle KI auf einem Server, und dein Foto müsste dein Handy verlassen. Deshalb bleiben deine Fotos privat und dienen nur dem Vorher/Nachher-Vergleich.</p>
  </details>
</div>
<div class="card" id="b3Fut" hidden>
  <h2>Dein Zukunfts-Ich</h2>
  <p class="b3-note" style="margin-top:0">Stell ein, wie du in Zukunft aussehen willst. Die App rechnet daraus dein Zielgewicht, wie lange es dauert, was du essen solltest und welche Muskeln du trainieren musst.</p>
  <label class="b3-sl"><span>Körperfett-Ziel</span><input type="range" id="b3FBf" min="6" max="45" step="1"><output id="b3FBfO"></output></label>
  <p class="b3-note" style="margin:2px 0 8px">Muskelaufbau pro Muskelgruppe (0 = so lassen wie jetzt)</p>
  <div id="b3FMus"></div>
  <div id="b3Plan"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="b3-btn pri" id="b3FApply">Als mein Ziel übernehmen</button><button class="b3-btn" id="b3FReset">Zurücksetzen</button></div>
  <p class="b3-note" id="b3FMsg"></p>
</div>
<div class="card" id="b3Adj">
  <h2>Figur anpassen</h2>
  <p class="b3-note" style="margin-top:0">Stell die Figur so ein, dass sie aussieht wie du. Deine Einstellungen bleiben bei jeder Veränderung erhalten.</p>
  <div class="b3-modes" id="b3Sex" role="group" aria-label="Geschlecht"><button data-s="m">Mann</button><button data-s="w">Frau</button></div>
  <div class="b3-modes" id="b3Style" role="group" aria-label="Stil"><button data-st="3d">Stil: 3D-Comic</button><button data-st="2d">Stil: Zeichnung</button></div>
  <div class="b3-modes" id="b3Pose" role="group" aria-label="Pose"><button data-p="1">Pose: Bizeps zeigen</button><button data-p="0">Pose: Stehen</button></div>
  <div class="b3-modes" id="b3HairT" role="group" aria-label="Frisur"><button data-h="short">Kurz</button><button data-h="normal">Normal</button><button data-h="curly">Locken</button><button data-h="long">Lang</button><button data-h="none">Glatze</button></div>
  <div class="b3-skin" id="b3HairC"><span>Haarfarbe</span></div>
  <div id="b3Sliders"></div>
  <button class="b3-btn" id="b3Reset" style="margin-top:10px">Alles zurücksetzen</button>
</div>
<div class="card" id="b3Quick" hidden>
  <h2>Werte eintragen</h2>
  <div class="b3-row">
    <div><label for="b3D">Datum</label><input id="b3D" type="date"></div>
    <div><label for="b3Kg">Gewicht (kg)</label><input id="b3Kg" type="number" inputmode="decimal"></div>
    <div><label for="b3Bf">Körperfett % (optional)</label><input id="b3Bf" type="number" inputmode="decimal"></div>
    <div><label for="b3W">Bauchumfang cm (optional)</label><input id="b3W" type="number" inputmode="decimal"></div>
  </div>
  <button class="b3-btn pri" id="b3Save">Speichern</button>
  <p class="b3-note">Größe, Alter und Geschlecht kommen aus „Mein Bedarf“.</p>
</div>
<div class="card">
  <h2>Fortschrittsfotos</h2>
  <p class="b3-note" style="margin-top:0">Mach regelmäßig ein Foto, am besten gleiche Pose, gleiches Licht. Die Fotos bleiben nur auf diesem Gerät. Sie werden nicht hochgeladen und sind nicht in der Sicherung enthalten.</p>
  <div class="b3-row"><div><label for="b3PD">Datum des Fotos</label><input id="b3PD" type="date"></div></div>
  <input type="file" id="b3File" accept="image/*" hidden>
  <button class="b3-btn pri" id="b3Add">Foto hinzufügen</button>
  <div id="b3Cmp"></div>
  <div class="b3-thumbs" id="b3Thumbs"></div>
</div>`;
(document.querySelector("main") || document.body).appendChild(sec);

const nav = document.querySelector("nav");
let navBtn = null;
if (nav) {
  navBtn = document.createElement("button");
  navBtn.dataset.v = "body3d"; navBtn.textContent = "Comic-Ich";
  nav.appendChild(navBtn);
  const n = nav.querySelectorAll("button").length;
  if (!getComputedStyle(nav).gridAutoFlow.includes("column")) nav.style.gridTemplateColumns = `repeat(${n},1fr)`;
  // Fallback, falls index.html noch das alte view() hat: eigenen Tab selbst zeigen/verstecken.
  nav.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    setTimeout(() => {
      const mine = b.dataset.v === "body3d";
      if (mine) document.querySelectorAll("main > section").forEach(s => { if (s !== sec) s.hidden = true; });
      sec.hidden = !mine;
      nav.querySelectorAll("button").forEach(x => x.setAttribute("aria-current", x === b));
      mine ? show() : hide();
    }, 0);
  });
}
addEventListener("track:view", e => { e.detail === "body3d" ? show() : hide(); });

/* ---------- 2D-Comic-Figur (Standard) ---------- */
let USE2D = get("track.body3d.style", "3d") === "2d";
let fig2d = null;
function loadFig2d() {
  if (window.TrackFigure) return Promise.resolve(true);
  if (!fig2d) fig2d = new Promise(res => { const s = document.createElement("script"); s.src = "figure2d.js?v=" + (document.querySelector('script[src*="body3d.js"]')?.src.split("v=")[1] || "1"); s.onload = () => res(true); s.onerror = () => res(false); document.head.appendChild(s); });
  return fig2d;
}
function fig2dParams(p) {
  const m = p.m, bmi = p.kg / (p.h * p.h), ff = p.ffmi - Math.max(0, bmi - 25) * .35;
  const mods = {};
  for (const k in adj) if (typeof adj[k] === "number") mods[k] = adj[k];
  if (p.fx) for (const k in p.fx) mods[k] = (mods[k] || 0) + p.fx[k];
  const dev = k => p.meas && p.meas[k] ? clamp((p.meas[k] / p.base[k] - 1) * 4, -.8, .8) : 0;
  mods.waist = (mods.waist || 0) + dev("waist"); mods.hips = (mods.hips || 0) + dev("hip"); mods.arm = (mods.arm || 0) + dev("arm"); mods.thigh = (mods.thigh || 0) + dev("thigh");
  return { sex: m ? "m" : "w", fat: clamp(m ? (p.bf - 6) / 30 : (p.bf - 14) / 30, 0, 1), mus: clamp((m ? (ff - 17) / 7 : (ff - 14) / 6) + (+adj.muscle || 0) * .4, 0, 1),
    skin: SKINS[skin] || SKINS[1], hair: hairStyle(m), hairColor: hairColor(), mods };
}

window.TrackBody3D = { setView(r) { rotY = r; autoRot = false; } };
/* ---------- Daten ---------- */
let adj = get("track.body3d.adjust", {}) || {};
let showHair = true;
const HAIRC = { braun: "#5b3a24", blond: "#d8b36a", rot: "#a8431d", schwarz: "#1c1917" };
const hairStyle = m => adj.hair || (m ? "short" : "long");
const hairColor = () => HAIRC[adj.hairColor] || HAIRC.braun;
let demo = false, mode = "now", skin = get("track.body3d.skin", 1);
const SKINS = ["#f3d4bd", "#e2b896", "#c69072", "#9a6648", "#6b4430"];

function profile() {
  const p = get("track.profile", {}) || {};
  const sx = adj.sex || p.sex;
  return { sex: sx === "w" ? "w" : "m", hcm: clamp(pos(p.hgt) || 178, 130, 220), age: clamp(pos(p.age) || 30, 14, 90), wgt: pos(p.wgt), bf: pos(p.bf), tw: pos(p.tw) };
}

function series() {
  if (demo) return DEMO;
  const out = [];
  const body = (get("track.body", []) || []).filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.date));
  body.forEach(e => out.push({ date: e.date, kg: pos(e.kg), bf: pos(e.bf), waist: pos(e.waist), chest: pos(e.chest), hip: pos(e.hip), arm: pos(e.arm), thigh: pos(e.thigh) }));
  const have = new Set(out.filter(e => e.kg).map(e => e.date));
  (get("track.weights", []) || []).forEach(w => { if (w && w.date && pos(w.kg) && !have.has(w.date)) { const o = out.find(e => e.date === w.date); o ? (o.kg = pos(w.kg)) : out.push({ date: w.date, kg: pos(w.kg) }); } });
  out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  // Fehlendes Gewicht vom letzten bekannten Wert übernehmen
  let last = null; out.forEach(e => { if (e.kg) last = e.kg; else e.kg = last; });
  const first = out.find(e => e.kg); if (first) out.forEach(e => { if (!e.kg) e.kg = first.kg; });
  const res = out.filter(e => e.kg);
  if (!res.length) { const p = profile(); if (p.wgt) res.push({ date: today(), kg: p.wgt, bf: p.bf }); }
  return res;
}

const DEMO = [
  { date: "2026-01-06", kg: 125, bf: 36, waist: 124 },
  { date: "2026-03-10", kg: 116, bf: 32 },
  { date: "2026-05-20", kg: 105, bf: 27 },
  { date: "2026-08-04", kg: 95, bf: 20 },
  { date: "2026-10-15", kg: 88, bf: 15 },
  { date: "2026-12-08", kg: 84, bf: 11, waist: 80 }
];
const demoProfile = { sex: "m", hcm: 180, age: 32, tw: 82 };

/* Aus Rohwerten eine vollständige Körperbeschreibung machen. est = Felder, die geschätzt sind. */
function complete(e, pr) {
  const m = pr.sex === "m", h = pr.hcm / 100, kg = e.kg, est = {};
  const bmi = kg / (h * h);
  let bf = e.bf;
  if (!bf) { bf = 1.2 * bmi + 0.23 * pr.age - 10.8 * (m ? 1 : 0) - 5.4; est.bf = 1; }
  bf = clamp(bf, m ? 4 : 10, 60);
  const lean = kg * (1 - bf / 100), ffmi = lean / (h * h);
  const M = clamp((ffmi - (m ? 18 : 14.5)) / 7, 0, 1);
  const H = pr.hcm, d = bf - (m ? 15 : 25);
  const base = {
    waist: m ? H * (0.45 + 0.011 * d) : H * (0.43 + 0.009 * d),
    hip: m ? 0.53 * H + 0.55 * d : 0.58 * H + 0.7 * d,
    chest: m ? 0.53 * H + 10 * M + 0.45 * d : 0.52 * H + 0.35 * d,
    arm: m ? 29 + 9 * M + 0.35 * d : 27 + 0.3 * d,
    thigh: m ? 53 + 8 * M + 0.5 * d : 56 + 0.55 * d
  };
  const meas = {}, o = { m, h, kg, bf, M, ffmi, lean, est, date: e.date, base, meas };
  for (const k in base) { if (e[k]) meas[k] = e[k]; else est[k] = 1; o[k] = e[k] || base[k]; }
  return o;
}
function mix(a, b, t) {
  const o = { m: a.m, h: a.h, est: t >= .999 ? b.est : t <= .001 ? a.est : Object.assign({}, a.est, b.est), date: t < .5 ? a.date : b.date };
  ["kg", "bf", "M", "ffmi", "lean", "waist", "hip", "chest", "arm", "thigh"].forEach(k => o[k] = lerp(a[k], b[k], t));
  o.base = {}; o.meas = {};
  for (const k in a.base) { o.base[k] = lerp(a.base[k], b.base[k], t); if (a.meas[k] || b.meas[k]) o.meas[k] = lerp(a.meas[k] || a.base[k], b.meas[k] || b.base[k], t); }
  return o;
}
function goalOf(p, tw) {
  // Annahme: etwa 75 % der Abnahme ist Fett (bei Zunahme mit Training: 70 % Muskeln)
  const fat = p.kg * p.bf / 100, diff = tw - p.kg;
  const nf = diff < 0 ? Math.max(tw * (p.m ? .1 : .18), fat + .75 * diff) : fat + .3 * diff;
  const e = { date: "Ziel", kg: tw, bf: nf / tw * 100 };
  return e;
}

/* ---------- 3D ---------- */
let THREE = null, renderer, scene, camera, root, loading = null, running = false, rotY = 0.35, autoRot = true, drag = null, lastInteract = 0;

async function load() {
  if (THREE) return true;
  if (!loading) loading = Promise.all([import("./vendor/three.module.min.js"), loadModel()]).then(([m]) => { THREE = m; init(); return true; }).catch(err => { $("b3Load").textContent = "3D konnte nicht geladen werden. Dein Gerät oder Browser unterstützt vielleicht kein WebGL."; console.error(err); return false; });
  return loading;
}

function init() {
  const stage = $("b3Stage");
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { $("b3Load").textContent = "Dein Gerät unterstützt kein 3D (WebGL)."; throw e; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.prepend(renderer.domElement);
  $("b3Load").hidden = true;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  scene.add(new THREE.AmbientLight(0xffffff, .85));
  const key = new THREE.DirectionalLight(0xffffff, 2.5); key.position.set(-1.8, 2.4, 2.4); scene.add(key);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .08 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  root = new THREE.Group(); scene.add(root);
  new ResizeObserver(resize).observe(stage); resize();
  const cv = renderer.domElement;
  cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, r: rotY, h: null }; autoRot = false; });
  addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.h == null && Math.abs(dx) + Math.abs(dy) > 6) drag.h = Math.abs(dx) > Math.abs(dy);
    if (drag.h) { rotY = drag.r + dx * 0.012; lastInteract = performance.now(); }
  });
  addEventListener("pointerup", () => { drag = null; lastInteract = performance.now(); });
  addEventListener("pointercancel", () => { drag = null; });
}
function resize() {
  if (!renderer) return;
  const s = $("b3Stage"), w = s.clientWidth, h = s.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; frame(); camera.updateProjectionMatrix();
}
let figCount = 1;
function frame() {
  const two = figCount > 1, aspect = camera.aspect || 1;
  const needW = (two ? 2.2 : 1.05) * (posing ? 1.1 : 1), needH = 2.05;
  const vf = camera.fov * Math.PI / 180;
  const distH = needH / 2 / Math.tan(vf / 2), distW = needW / 2 / Math.tan(vf / 2) / aspect;
  const dist = Math.max(distH, distW) * 1.08;
  camera.position.set(0, 1.0, dist); camera.lookAt(0, 0.93, 0);
}
function loop() {
  if (!running) return;
  if (!autoRot && !drag && performance.now() - lastInteract > 4000) autoRot = true;
  if (autoRot) rotY += 0.006;
  root.children.forEach(g => g.rotation.y = rotY);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

function dispose(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); }

/* ---------- Menschliches Modell (MakeHuman-Basismodell, CC0) ---------- */
let MODEL = null;
async function loadModel() {
  const r = await fetch("body3d-model.bin.gz");
  if (!r.ok) throw new Error("Modell nicht gefunden");
  let buf = await r.arrayBuffer();
  const u8 = new Uint8Array(buf, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const dv = new DataView(buf), hl = dv.getUint32(0, true);
  const hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  let o = 4 + hl;
  const base = new Float32Array(buf, o, hdr.nv * 3); o += hdr.nv * 12;
  let ni = 0; for (const g in hdr.groups) ni += hdr.groups[g][1];
  const index = new Uint16Array(buf, o, ni); o += ni * 2; if (o % 4) o += 2;
  const T = {};
  hdr.targets.forEach(t => {
    const idx = new Uint16Array(buf, o, t.n); o += t.n * 2; if (t.n % 2) o += 2;
    const d = new Int16Array(buf, o, t.n * 3); o += t.n * 6;
    T[t.name] = { idx, d, s: t.s };
  });
  const WG = {}; (hdr.wgroups || []).forEach(g => { WG[g] = new Uint8Array(buf, o, hdr.nv); o += hdr.nv; });
  // Ruhepose-Infos: Höhe, Bereiche für Unterwäsche, Augen
  let minY = 1e9, maxY = -1e9;
  for (let i = 0; i < hdr.nv; i++) { const y = base[i * 3 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const eye = new Set();
  ["helper-l-eye", "helper-r-eye"].forEach(g => { const [s, c] = hdr.groups[g]; for (let i = s; i < s + c; i++) eye.add(index[i]); });
  MODEL = { hdr, base, index, T, minY, maxY, eye, WG, J: hdr.joints || {} };
}

/* Gewichte der MakeHuman-Ziele aus Geschlecht, Muskeln, Gewicht, Größe usw. */
const tri = v => [v < .5 ? 1 - 2 * v : 0, v < .5 ? 2 * v : 2 - 2 * v, v > .5 ? 2 * v - 1 : 0];
const MU = ["minmuscle", "averagemuscle", "maxmuscle"], WE = ["minweight", "averageweight", "maxweight"];
function weights(q) {
  const w = [], add = (n, x) => { if (Math.abs(x) > 1e-4 && MODEL.T[n]) w.push([MODEL.T[n], x]); };
  const G = [["male", q.g], ["female", 1 - q.g]], mw = tri(q.U), ww = tri(q.W);
  G.forEach(([g, gw]) => {
    ["african", "asian", "caucasian"].forEach(r => add(`race-${r}-${g}`, gw / 3));
    MU.forEach((m, i) => WE.forEach((x, j) => add(`u-${g}-${m}-${x}`, gw * mw[i] * ww[j])));
    WE.forEach((x, j) => { add(`h-${g}-${x}-minheight`, gw * ww[j] * Math.max(0, 1 - 2 * q.Hh)); add(`h-${g}-${x}-maxheight`, gw * ww[j] * Math.max(0, 2 * q.Hh - 1)); });
  });
  MU.forEach((m, i) => WE.forEach((x, j) => { const f = (1 - q.g) * mw[i] * ww[j]; add(`b-${m}-${x}-mincup`, f * Math.max(0, 1 - 2 * q.cup)); add(`b-${m}-${x}-maxcup`, f * Math.max(0, 2 * q.cup - 1)); }));
  for (const k in q.d) { const v = clamp(q.d[k], -1.8, 1.8); if (v > 0) add(k + "-incr", v); else if (v < 0) add(k + "-decr", -v); }
  return w;
}

/* Einstellbare Körperteile: Name, Ziel, Beschriftung */
const ADJ = [
  ["muscle", "Muskeln allgemein"], ["belly", "Bauch"], ["waist", "Taille"], ["pecs", "Brustmuskeln"], ["bust", "Brust"],
  ["shoulders", "Schulterbreite"], ["vshape", "V-Form Rücken"], ["delt", "Schultermuskeln"], ["arm", "Oberarme"], ["forearm", "Unterarme"],
  ["hips", "Hüfte"], ["butt", "Po"], ["thigh", "Oberschenkel"], ["calf", "Waden"], ["neck", "Hals"], ["dneck", "Doppelkinn"], ["legs", "Beinlänge"]
];

function morphParams(p) {
  const m = p.m, A = k => clamp(+adj[k] || 0, -1, 1);
  // Starkes Übergewicht erhöht die fettfreie Masse, ohne dass man trainierter aussieht: herausrechnen
  const bmi = p.kg / (p.h * p.h), ff = p.ffmi - Math.max(0, bmi - 25) * .35;
  const U = clamp((m ? (ff - 16) / 8 : (ff - 13) / 7) + A("muscle") * .4, 0, 1);
  const W = clamp(m ? (p.bf < 15 ? (p.bf - 5) / 20 : .5 + (p.bf - 15) / 46) : (p.bf < 25 ? (p.bf - 12) / 26 : .5 + (p.bf - 25) / 40), 0, 1);
  const Hh = clamp(.5 + (p.h * 100 - (m ? 178 : 165)) / 50, 0, 1);
  const lean = clamp(((m ? 14 : 21) - p.bf) / 8, 0, 1);
  const d = {};
  const dev = k => p.meas && p.meas[k] ? clamp((p.meas[k] / p.base[k] - 1) * 4, -.8, .8) : 0;
  d.belly = (m ? clamp((p.bf - 20) / 14, 0, 1) : clamp((p.bf - 32) / 16, 0, 1) * .6) - lean * .5 + A("belly");
  d.waist = dev("waist") + A("waist");
  d.hips = dev("hip") + A("hips");
  d.bust = (m ? 0 : dev("chest")) + A("bust");
  d.pecs = (m ? lean * .5 + U * .4 + dev("chest") * .5 : 0) + A("pecs");
  d.arm = dev("arm") + A("arm");
  d.thigh = dev("thigh") + A("thigh");
  d.armmus = lean * U * .8; d.legmus = lean * U * .6; d.calfmus = lean * .4;
  d.vshape = (m ? U * .3 : 0) + A("vshape");
  ["shoulders", "delt", "calf", "neck", "dneck", "butt", "legs"].forEach(k => d[k] = (d[k] || 0) + A(k));
  d.foremus = A("forearm") * 1.6 + lean * .3;
  // Eichung: 80 % auf allen Muskelreglern = sehr muskulöser Comic-Kämpfer, 100 % geht darüber hinaus
  d.armmus = (d.armmus || 0) + Math.max(0, A("arm")) * 1.6;
  d.delt += Math.max(0, A("delt")) * .8 + Math.max(0, A("shoulders")) * .3;
  d.neck += Math.max(0, A("neck")) * .6;
  d.thigh -= Math.max(0, A("thigh")) * .25;
  d.waist += Math.max(0, A("muscle")) * .35;
  if (posing) { d.armmus = (d.armmus || 0) + .9; d.foremus += .6; }
  // Comic-Muskeln: trainierte Körper deutlich muskulöser zeigen
  const mb = clamp((U - .45) * 2.2, 0, 1.2) * (m ? 1 : .55);
  [["pecs", .7], ["delt", .9], ["armmus", .8], ["foremus", .5], ["legmus", .7], ["calfmus", .6], ["lats", .6], ["vshape", .5], ["neck", .3]].forEach(([k, f]) => d[k] = (d[k] || 0) + mb * f);
  if (p.fx) for (const k in p.fx) d[k] = (d[k] || 0) + p.fx[k];
  // Starkes Übergewicht: mehr Volumen an Rumpf, Taille, Armen und Beinen, als die Grundform allein zeigt
  const ob = clamp((bmi - 27) / 10, 0, 1);
  d.waist += ob * .8; d.torsod = ob * .6; d.torsow = ob * .3; d.hips += ob * .3;
  d.armfat = ob * .7; d.legfat = ob * .6; d.forefat = ob * .4; d.calffat = ob * .3; d.belly += ob * .3;
  d.dneck += m ? clamp((p.bf - 30) / 15, 0, .7) : clamp((p.bf - 38) / 15, 0, .6);
  // Comic-Stil: Unterschiede bewusst übertreiben, damit Fortschritt deutlich sichtbar ist
  const EX = 1.7;
  for (const k in d) d[k] *= EX;
  return { g: m ? 1 : 0, U: .5 + (U - .5) * 1.6, W: clamp(.5 + (W - .5) * EX, -.35, 1.6), Hh, cup: clamp(.5 + ((p.bf - 27) / 28) * 1.5 + A("bust") * .5, -.2, 1.3), d };
}

function blend(q, out) {
  const B = MODEL.base; out.set(B);
  for (const [t, x] of weights(q)) {
    const k = t.s * x, idx = t.idx, d = t.d;
    for (let i = 0; i < idx.length; i++) { const o = idx[i] * 3, j = i * 3; out[o] += d[j] * k; out[o + 1] += d[j + 1] * k; out[o + 2] += d[j + 2] * k; }
  }
  return out;
}

const POOL = [];
let RAMP = null;
function toonRamp() {
  if (RAMP) return RAMP;
  RAMP = new THREE.DataTexture(new Uint8Array([100, 100, 100, 255, 165, 165, 165, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
  return RAMP;
}
function restAttr() {
  const M = MODEL;
  if (M.rest) return M.rest;
  const B = M.base, n = M.hdr.nv, r = new Float32Array(n * 3), H = M.maxY - M.minY;
  for (let i = 0; i < n; i++) { r[i * 3] = (B[i * 3 + 1] - M.minY) / H; r[i * 3 + 1] = Math.abs(B[i * 3]); r[i * 3 + 2] = B[i * 3 + 2]; }
  return M.rest = r;
}
function armAttr() {
  const M = MODEL; if (M.armw) return M.armw;
  const n = M.hdr.nv, a = new Float32Array(n * 2);
  if (M.WG.up) for (let i = 0; i < n; i++) { a[i * 2] = (M.WG.up[i] + M.WG.sh[i] * .3) / 255; a[i * 2 + 1] = (M.WG.fo[i] + M.WG.ha[i]) / 255; }
  return M.armw = a;
}
/* Haar-Schale: Kopfhaut-Dreiecke, entlang der Normalen nach außen geschoben */
function hairBase() {
  const M = MODEL; if (M.hairB) return M.hairB;
  const r = restAttr(), ok = i => { const y = r[i * 3], z = r[i * 3 + 2]; return y > .88 && z < (y - .905) * 30 - .05; };
  const [st, ct] = M.hdr.groups.body, map = new Map(), verts = [], idx = [];
  for (let k = st; k < st + ct; k += 3) {
    const a = M.index[k], b = M.index[k + 1], c = M.index[k + 2];
    if (!(ok(a) && ok(b) && ok(c))) continue;
    [a, b, c].forEach(v => { if (!map.has(v)) { map.set(v, verts.length); verts.push(v); } idx.push(map.get(v)); });
  }
  return M.hairB = { verts, idx };
}
function figure(i) {
  if (POOL[i]) return POOL[i];
  const T = THREE, M = MODEL, g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(M.hdr.nv * 3), 3));
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(M.hdr.nv * 3).fill(1), 3));
  g.setAttribute("rest", new T.BufferAttribute(restAttr(), 3));
  g.setIndex(new T.BufferAttribute(M.index, 1));
  const gr = M.hdr.groups;
  g.addGroup(gr.body[0], gr.body[1], 0);
  g.addGroup(gr["helper-l-eye"][0], gr["helper-l-eye"][1] + gr["helper-r-eye"][1], 1);
  const U = { uCloth: { value: new T.Color() }, uHair: { value: new T.Color(0x2a211b) }, uTop: { value: 0 }, uHairOn: { value: 1 } };
  U.uAbs = { value: 0 }; U.uPec = { value: 0 }; U.uVein = { value: 0 };
  g.setAttribute("armw", new T.BufferAttribute(armAttr(), 2));
  const skinM = new T.MeshToonMaterial({ gradientMap: toonRamp() });
  // Kleidung und Haare werden im Shader aus der Ruhepose-Position gefärbt: saubere Kanten, die sich mit dem Körper mitverformen
  skinM.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = "attribute vec3 rest;attribute vec2 armw;\nvarying vec3 vRest;varying vec2 vArm;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = rest; vArm = armw;");
    sh.fragmentShader = "uniform vec3 uCloth;uniform vec3 uHair;uniform float uTop;uniform float uHairOn;uniform float uAbs;uniform float uPec;uniform float uVein;\nvarying vec3 vRest;varying vec2 vArm;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float y = vRest.x, ax = vRest.y, z = vRest.z;
      float shorts = step(.392, y) * step(y, .553 + .004 * ax) * step(ax, 2.3);
      float top = uTop * step(.668, y) * step(y, .732) * step(ax, 1.75);
      float hair = uHairOn * step(.905, y) * step(z, (y - .905) * 30. - .25);
      diffuseColor.rgb = mix(diffuseColor.rgb, uCloth, max(shorts, top));
      diffuseColor.rgb = mix(diffuseColor.rgb, uHair, hair);
      // Comic-Linien: Sixpack und Brustmuskeln, Stärke je nach Körperfett und Muskeln
      float front = smoothstep(.8, 1.1, z);
      float absBox = step(.575, y) * step(y, .683) * step(ax, .62);
      float lw = .0042, yc = y - .012 * ax * ax;
      float hl = 1. - step(lw, min(min(abs(yc - .608), abs(yc - .638)), abs(yc - .666)));
      float vl = 1. - step(.026, ax);
      float side = (1. - step(.022, abs(ax - .56 - (y - .63) * 1.5))) * step(.59, y) * step(y, .675);
      float absL = absBox * max(max(hl * step(ax, .5), vl), side) * front * uAbs;
      float pecY = .697 + .018 * ax * ax;
      float pecL = (1. - step(.0055, abs(y - pecY))) * step(.08, ax) * step(ax, 1.25) * front * uPec;
      float stern = (1. - step(.03, ax)) * step(.70, y) * step(y, .755) * front * uPec;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .14, .09), .85 * clamp(max(max(absL, pecL), stern), 0., 1.) * (1. - max(shorts, top)));
      // Adern an Unterarmen und Bizeps (Comic), nur bei wenig Körperfett
      vec3 rp = vec3(ax, y * 16.66, z);
      float fa = smoothstep(.35, .7, vArm.y), ua = smoothstep(.55, .85, vArm.x) * step(ax, 2.9);
      float along = dot(rp, normalize(vec3(.72, -.64, 1.)) ), across = dot(rp, normalize(vec3(.66, .75, -.1)));
      float v1 = abs(across - .25 + .18 * sin(along * 3.1) + .06 * sin(along * 9.));
      float v2 = abs(across + .2 + .15 * sin(along * 2.3 + 1.7));
      float v3 = abs(across + .05 + .5 * (along - 3.) * .3 + .1 * sin(along * 5.));
      float vein = (1. - smoothstep(.04, .07, min(min(v1, v2), v3))) * fa;
      float ualong = dot(rp, normalize(vec3(.64, -.77, 0.))), uacross = z - .35 + .12 * sin(ualong * 4.);
      vein = max(vein, (1. - smoothstep(.028, .05, abs(uacross))) * ua * step(.1, z));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .3, .42), .92 * vein * uVein);
      // Oberschenkel-Definition (Comic): Trennlinie außen und „Tropfen“ über dem Knie innen
      float legOnly = 1. - step(.05, vArm.x + vArm.y);
      float lf = smoothstep(.45, .7, z) * legOnly * step(.285, y) * step(y, .392);
      float q1 = 1. - step(.026, abs(ax - (1.64 - (y - .29) * 4.2)));
      vec2 te = vec2((ax - 1.08) / .2, (y - .307) / .028);
      float q2 = (1. - step(.12, abs(length(te) - 1.))) * step(0., -te.x + .3);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .2, .13), .7 * clamp(max(q1, q2) * lf * uAbs * 1.2 - .2, 0., 1.) * (1. - shorts));`);
  };
  const eyeM = new T.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
  const mesh = new T.Mesh(g, [skinM, eyeM]);
  // Comic-Umriss: Rückseite leicht nach außen geschoben, schwarz
  const lineM = new T.MeshBasicMaterial({ color: 0x1a1410, side: T.BackSide });
  lineM.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(normal) * .09;"); };
  const hideM = new T.MeshBasicMaterial({ visible: false });
  const line = new T.Mesh(g, [lineM, hideM]);
  const grp = new T.Group(); grp.add(mesh); grp.add(line);
  // Haare: Schale + (bei langen Haaren) Vorhang nach hinten
  const hb = hairBase(), hg = new T.BufferGeometry();
  hg.setAttribute("position", new T.BufferAttribute(new Float32Array(hb.verts.length * 3), 3));
  hg.setIndex(hb.idx);
  const hairM = new T.MeshToonMaterial({ gradientMap: toonRamp() });
  const hair = new T.Mesh(hg, hairM), hairLine = new T.Mesh(hg, lineM);
  const CK = 14, CA = 22, cg = new T.BufferGeometry(), cidx = [];
  cg.setAttribute("position", new T.BufferAttribute(new Float32Array((CK + 1) * (CA + 1) * 3), 3));
  for (let k = 0; k < CK; k++) for (let a = 0; a < CA; a++) { const p0 = k * (CA + 1) + a, p1 = p0 + 1, p2 = p0 + CA + 1, p3 = p2 + 1; cidx.push(p0, p2, p1, p1, p2, p3); }
  cg.setIndex(cidx);
  const curtain = new T.Mesh(cg, new T.MeshToonMaterial({ gradientMap: toonRamp(), side: T.DoubleSide }));
  curtain.userData = { CK, CA };
  grp.add(hair); grp.add(hairLine); grp.add(curtain);
  POOL[i] = { grp, mesh, line, g, skinM, U, hair, hairLine, hg, hairM, curtain };
  return POOL[i];
}

function paint(F, p) {
  const M = MODEL, col = F.g.attributes.color.array, P = F.g.attributes.position.array;
  F.skinM.color.set(SKINS[skin] || SKINS[1]);
  F.U.uCloth.value.set(p.m ? 0x16306b : 0x6b1530);
  F.U.uTop.value = p.m ? 0 : 1;
  F.U.uHairOn.value = hairStyle(p.m) === "none" ? 0 : 1;
  F.U.uHair.value.set(hairColor());
  const lean = clamp(((p.m ? 17 : 24) - p.bf) / 8, 0, 1), fx = p.fx || {};
  F.U.uVein.value = clamp(((p.m ? 16 : 22) - p.bf) / 5, 0, 1) * clamp(.4 + (p.ffmi - (p.m ? 18 : 15)) / 6 + (fx.armmus || 0) * .4, 0, 1);
  F.U.uAbs.value = clamp(lean * (.7 + .5 * clamp((p.ffmi - (p.m ? 18 : 15)) / 5, 0, 1)) + (fx.belly ? -fx.belly * .8 : 0) * lean, 0, 1);
  F.U.uPec.value = p.m ? clamp((p.ffmi - 19) / 4 + (fx.pecs || 0) * .5 + (+adj.pecs || 0) * .4, 0, 1) * clamp((28 - p.bf) / 10, 0, 1) : 0;
  // Augen: vorderste Punkte dunkel (Iris), Rest weiß
  let ezMax = -1e9; M.eye.forEach(i => { ezMax = Math.max(ezMax, P[i * 3 + 2]); });
  M.eye.forEach(i => { const c = P[i * 3 + 2] > ezMax - .09 ? [.23, .16, .11] : [.95, .94, .92]; col.set(c, i * 3); });
  F.g.attributes.color.needsUpdate = true;
}

/* Pose „Doppel-Bizeps“: Oberarme waagerecht zur Seite, Unterarme nach oben, Fäuste.
   Lineares Skinning mit den Gewichten des MakeHuman-Skeletts (CC0). */
let posing = get("track.body3d.pose", true);
function jpos(P, n) { const v = MODEL.J[n], c = [0, 0, 0]; v.forEach(i => { c[0] += P[i * 3]; c[1] += P[i * 3 + 1]; c[2] += P[i * 3 + 2]; }); return new THREE.Vector3(c[0] / v.length, c[1] / v.length, c[2] / v.length); }
function pose(P) {
  const T = THREE, B = MODEL.base, W = MODEL.WG, n = MODEL.hdr.nv, v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  const sides = ["L", "R"].map((sd, k) => {
    const sg = k ? -1 : 1;
    const S = jpos(P, "upperarm01." + sd + "____head"), E = jpos(P, "lowerarm01." + sd + "____head"), Wr = jpos(P, "wrist." + sd + "____head");
    const qS = new T.Quaternion().setFromUnitVectors(E.clone().sub(S).normalize(), new T.Vector3(sg, .02, .1).normalize());
    const qSh = new T.Quaternion().slerp(qS, .45);
    const E2 = E.clone().sub(S).applyQuaternion(qS).add(S), W2 = Wr.clone().sub(S).applyQuaternion(qS).add(S);
    const qE = new T.Quaternion().setFromUnitVectors(W2.clone().sub(E2).normalize(), new T.Vector3(-sg * .18, 1, .18).normalize());
    const W3 = W2.clone().sub(E2).applyQuaternion(qE).add(E2);
    return { S, E2, qS, qSh, qE, W3 };
  });
  for (let i = 0; i < n; i++) {
    const ws = W.sh[i] / 255, wu = W.up[i] / 255, wf = W.fo[i] / 255, wh = W.ha[i] / 255, sum = ws + wu + wf + wh;
    if (sum < .002) continue;
    const s = sides[B[i * 3] >= 0 ? 0 : 1];
    v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const out = v.clone().multiplyScalar(Math.max(0, 1 - sum));
    if (ws) out.addScaledVector(a.copy(v).sub(s.S).applyQuaternion(s.qSh).add(s.S), ws);
    if (wu) out.addScaledVector(a.copy(v).sub(s.S).applyQuaternion(s.qS).add(s.S), wu);
    if (wf + wh) {
      a.copy(v).sub(s.S).applyQuaternion(s.qS).add(s.S).sub(s.E2).applyQuaternion(s.qE).add(s.E2);
      if (wf) out.addScaledVector(a, wf);
      if (wh) { b.copy(a).sub(s.W3).multiplyScalar(.42).add(s.W3); out.addScaledVector(b, wh); }  // Faust: Hand zusammenziehen
    }
    if (sum > 1) out.multiplyScalar(1 / sum);
    P[i * 3] = out.x; P[i * 3 + 1] = out.y; P[i * 3 + 2] = out.z;
  }
}

function hairUpdate(F, p) {
  const st = hairStyle(p.m), P = F.g.attributes.position.array, N = F.g.attributes.normal.array, r = restAttr();
  const on = st !== "none" && st !== "short";
  F.hair.visible = F.hairLine.visible = on; F.curtain.visible = on && st === "long";
  F.hairM.color.set(hairColor()); F.curtain.material.color.set(hairColor());
  if (!on) return;
  const hb = hairBase(), H = F.hg.attributes.position.array, curly = st === "curly";
  hb.verts.forEach((v, j) => {
    const y = r[v * 3], x = MODEL.base[v * 3], z = r[v * 3 + 2];
    let t = .12 + .22 * clamp((y - .9) / .08, 0, 1);
    if (curly) t = .3 + .25 * clamp((y - .9) / .08, 0, 1) + .12 * (Math.sin(x * 7.1) * Math.sin(y * 210) + Math.sin(z * 6.3 + x * 3));
    H[j * 3] = P[v * 3] + N[v * 3] * t; H[j * 3 + 1] = P[v * 3 + 1] + N[v * 3 + 1] * t; H[j * 3 + 2] = P[v * 3 + 2] + N[v * 3 + 2] * t;
  });
  F.hg.attributes.position.needsUpdate = true; F.hg.computeVertexNormals(); F.hg.computeBoundingSphere();
  if (st !== "long") return;
  // Langer Vorhang: vom Hinterkopf bis zu den Schulterblättern, um Rumpf und Schultern herum
  const { CK, CA } = F.curtain.userData, C = F.curtain.geometry.attributes.position.array;
  const c1 = jpos(P, "head____head"), c2 = jpos(P, "head____tail"), cx = (c1.x + c2.x) / 2, cz = (c1.z + c2.z) / 2 - .15, top = c1.y + (c2.y - c1.y) * .55;
  let R = 0; hb.verts.forEach(v => { R = Math.max(R, Math.hypot(P[v * 3] - cx, P[v * 3 + 2] - cz)); });
  const bot = top - 5.2, A0 = -1.8, A1 = 1.8;
  const ext = new Float32Array((CK + 1) * (CA + 1)), W = MODEL.WG, n = MODEL.hdr.nv;
  for (let i = 0; i < n; i++) {
    if (W.up && (W.up[i] + W.fo[i] + W.ha[i]) > 60) continue;
    const y = P[i * 3 + 1]; if (y > top || y < bot - .3) continue;
    const k = Math.round((top - y) / (top - bot) * CK), dx = P[i * 3] - cx, dz = P[i * 3 + 2] - cz;
    const ang = Math.atan2(dx, -dz); if (ang < A0 - .2 || ang > A1 + .2) continue;
    const a = Math.round((clamp(ang, A0, A1) - A0) / (A1 - A0) * CA), d = Math.hypot(dx, dz);
    for (const kk of [k - 1, k, k + 1]) if (kk >= 0 && kk <= CK) { const q = kk * (CA + 1) + a; if (d > ext[q]) ext[q] = d; }
  }
  for (let k = 0; k <= CK; k++) for (let a = 0; a <= CA; a++) {
    const t = k / CK, ang = A0 + (A1 - A0) * a / CA, q = k * (CA + 1) + a;
    const wave = .08 * Math.sin(a * 1.7 + k * .9);
    const side = Math.abs(ang) / A1, len = 1 - .35 * side * side;            // vorne kürzer, damit das Gesicht frei bleibt
    const yy = top - (top - bot) * t * len;
    let rad = Math.max(R * (1 - .05 * t) + .05, ext[q] + .22) + wave + t * .25;
    if (t < .15) rad = Math.max(rad, R + .06);
    C[q * 3] = cx + Math.sin(ang) * rad; C[q * 3 + 1] = yy; C[q * 3 + 2] = cz - Math.cos(ang) * rad;
  }
  F.curtain.geometry.attributes.position.needsUpdate = true; F.curtain.geometry.computeVertexNormals(); F.curtain.geometry.computeBoundingSphere();
}

function update(F, p) {
  const P = F.g.attributes.position.array;
  blend(morphParams(p), P);
  if (posing && MODEL.J["upperarm01.L____head"]) pose(P);
  let minY = 1e9, maxY = -1e9;
  for (let i = 1; i < P.length; i += 3) { if (P[i] < minY) minY = P[i]; if (P[i] > maxY) maxY = P[i]; }
  F.g.attributes.position.needsUpdate = true;
  F.g.computeVertexNormals(); F.g.computeBoundingSphere();
  paint(F, p);
  const k = p.h / (maxY - minY);
  F.mesh.scale.setScalar(k); F.mesh.position.y = -minY * k;
  F.line.scale.setScalar(k); F.line.position.y = -minY * k;
  hairUpdate(F, p);
  [F.hair, F.hairLine, F.curtain].forEach(o => { o.scale.setScalar(k); o.position.y = -minY * k; });
}

/* ---------- Darstellung ---------- */
let cache = null;
function data() {
  const pr = demo ? Object.assign({}, demoProfile, adj.sex ? { sex: adj.sex } : {}) : profile();
  const raw = series();
  const pts = raw.map(e => complete(e, pr));
  return { pr, raw, pts };
}
function at(pts, raw, v) {
  if (pts.length === 1) return pts[0];
  const d0 = dayNum(raw[0].date), d1 = dayNum(raw[raw.length - 1].date), d = lerp(d0, d1, v / 1000);
  let i = 0; while (i < raw.length - 2 && dayNum(raw[i + 1].date) < d) i++;
  const a = dayNum(raw[i].date), b = dayNum(raw[i + 1].date);
  const p = mix(pts[i], pts[i + 1], b > a ? clamp((d - a) / (b - a), 0, 1) : 1);
  const dt = new Date((d) * 864e5); p.date = dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
  return p;
}

function render() {
  if (sec.hidden) return;
  const { pr, raw, pts } = data();
  $("b3Demo").hidden = !demo;
  $("b3Quick").hidden = demo || !!(window.TrackBody);
  $("b3Fut").hidden = mode !== "goal" || !pts.length;
  $("b3Mode").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode));
  adjUI();
  const msg = [];
  if (!pts.length) {
    $("b3Empty").hidden = false; $("b3Time").hidden = true; $("b3Stats").innerHTML = ""; $("b3Tags").innerHTML = "";
    $("b3Msg").textContent = "Trag dein Gewicht ein (hier oder unter „Mein Bedarf“), dann erscheint deine Figur.";
    if (root) root.children.slice().forEach(c => root.remove(c));
    if (USE2D) { $("b3Svg").innerHTML = ""; $("b3Load").hidden = true; }
    return;
  }
  $("b3Empty").hidden = demo || raw.length >= 2;
  const multi = raw.length >= 2;
  $("b3Time").hidden = !multi || mode === "goal";
  if (multi) { $("b3T0").textContent = deDate(raw[0].date); $("b3T1").textContent = deDate(raw[raw.length - 1].date); }
  const v = +$("b3Range").value;
  const cur = multi ? at(pts, raw, v) : pts[0];
  if (multi) $("b3Tc").textContent = deDate(cur.date);
  let figs;
  if (mode === "cmp" && multi) figs = [[pts[0], "Start"], [cur, v >= 1000 ? "Jetzt" : "Dann"]];
  else if (mode === "goal") { const last = pts[pts.length - 1], fp = futurePoint(last, pr); figs = [[last, "Jetzt"], [fp, "Zukunft"]]; renderPlan(last, fp, pr); }
  else figs = [[cur, multi && v < 1000 ? "Dann" : "Jetzt"]];
  if (mode === "cmp" && !multi) msg.push("Für Vorher/Nachher brauchst du mindestens zwei Einträge an verschiedenen Tagen.");
  if (figs.some(f => f[0].est.bf)) msg.push("≈ Körperfett geschätzt. Mit einer Messung (Waage mit Körperfett, Maßband) wird die Figur genauer.");
  $("b3Msg").textContent = msg.join(" ");

  // Kennzahlen
  const A = figs[0][0], B = figs[figs.length - 1][0], two = figs.length > 1;
  const cell = (label, k, unit, lowerIsGood) => {
    const a = A[k], b = B[k], e = B.est[k] ? "≈ " : "";
    if (!two) return `<div>${label}<b>${e}${fmt(b)} ${unit}</b></div>`;
    const d = b - a, cls = Math.abs(d) < .05 ? "" : (d < 0) === lowerIsGood ? "good" : "bad";
    const txt = mode === "goal" ? "bis dahin" : "seit Start";
    return `<div>${label}<b>${e}${fmt(b)} ${unit}</b><i class="${cls}">${d > 0 ? "+" : ""}${fmt(d)} ${unit} ${txt}</i></div>`;
  };
  $("b3Stats").innerHTML = mode === "goal"
    ? cell("Gewicht", "kg", "kg", B.bf <= A.bf) + cell("Körperfett", "bf", "%", true) + cell("Muskeln", "lean", "kg", false)
    : cell("Gewicht", "kg", "kg", true) + cell("Körperfett", "bf", "%", true) + cell("Bauch", "waist", "cm", true);
  $("b3Tags").innerHTML = figs.map(([p, l]) => `<span><b>${esc(l)}</b><br>${p.date && p.date !== "Ziel" ? esc(deDate(p.date)) + " · " : ""}${fmt(p.kg)} kg</span>`).join("");

  if (USE2D) {
    $("b3Load").hidden = !!window.TrackFigure; $("b3Hint").hidden = true;
    $("b3Svg").innerHTML = window.TrackFigure ? figs.map(([p, l]) => window.TrackFigure.svg(Object.assign(fig2dParams(p), { label: l }))).join("") : "";
    return;
  }
  if (!THREE) return;
  root.children.slice().forEach(c => root.remove(c));
  figCount = figs.length;
  const maxH = Math.max(...figs.map(f => f[0].h));
  figs.forEach(([p], i) => {
    const F = figure(i); update(F, p);
    F.grp.scale.setScalar(1.8 / maxH);
    F.grp.position.x = figs.length > 1 ? (i ? 1 : -1) * (posing ? .58 : .5) : 0;
    F.grp.rotation.y = rotY;
    root.add(F.grp);
  });
  frame(); camera.updateProjectionMatrix();
}

async function show() {
  if (USE2D) { sec.hidden = false; running = false; if (renderer) renderer.domElement.hidden = true; $("b3Svg").hidden = false; $("b3Pose").hidden = true; render(); renderPhotos(); if (await loadFig2d()) render(); else $("b3Load").textContent = "Figur konnte nicht geladen werden."; return; }
  $("b3Svg").hidden = true; $("b3Pose").hidden = false; $("b3Hint").hidden = false; if (renderer) renderer.domElement.hidden = false;
  if (running) { render(); return; }
  sec.hidden = false;
  render(); renderPhotos();
  if (await load() && !sec.hidden && !running) { running = true; resize(); render(); loop(); }
}
function hide() { running = false; }
// Wenn index.html ein generisches view() hat, übernimmt das Event "track:view" das Umschalten.

$("b3Mode").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; mode = b.dataset.m; if (mode === "goal") setTimeout(futUI); if (mode === "cmp") autoRot = true; render(); });
$("b3Range").addEventListener("input", render);
$("b3DemoBtn").onclick = () => { demo = true; mode = "cmp"; $("b3Range").value = 1000; render(); };
$("b3DemoEnd").onclick = () => { demo = false; mode = "now"; render(); };
SKINS.forEach((c, i) => { const b = document.createElement("button"); b.style.background = c; b.setAttribute("aria-label", "Hautton " + (i + 1)); b.setAttribute("aria-pressed", i === skin); b.onclick = () => { skin = i; set("track.body3d.skin", i); $("b3Skin").querySelectorAll("button").forEach((x, j) => x.setAttribute("aria-pressed", j === i)); render(); }; $("b3Skin").appendChild(b); });
addEventListener("track:body", () => { if (!sec.hidden) render(); });
addEventListener("storage", e => { if (!sec.hidden && /^track\./.test(e.key || "")) render(); });

/* Schnelleintrag (nur sichtbar, wenn der Körper-Tab nicht geladen ist), Format wie track.body */
$("b3D").value = today(); $("b3PD").value = today();
$("b3Save").onclick = () => {
  const date = $("b3D").value || today(), kg = pos($("b3Kg").value), bf = pos($("b3Bf").value), waist = pos($("b3W").value);
  if (!kg && !bf && !waist) { $("b3Msg").textContent = "Bitte mindestens einen Wert eintragen."; return; }
  const list = get("track.body", []) || [], now = new Date().toISOString();
  let e = list.find(x => x.date === date);
  if (!e) { e = { id: "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, createdAt: now }; list.push(e); }
  if (kg) e.kg = kg; if (bf) e.bf = bf; if (waist) e.waist = waist; e.updatedAt = now;
  list.sort((a, b) => a.date < b.date ? -1 : 1); set("track.body", list);
  dispatchEvent(new CustomEvent("track:body"));
  $("b3Kg").value = $("b3Bf").value = $("b3W").value = "";
  $("b3Range").value = 1000; render();
};


/* ---------- Figur anpassen ---------- */
let rq = 0;
const rerender = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); };
const pctTxt = v => v === 0 ? "normal" : (v > 0 ? "+" : "") + v + " %";
function adjUI() {
  const pr = profile(), sx = demo ? (adj.sex || "m") : pr.sex;
  $("b3Sex").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === sx));
  $("b3HairT").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.h === hairStyle(sx === "m")));
  $("b3HairC").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === (adj.hairColor || "braun")));
  $("b3Pose").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.p === "1") === !!posing));
  $("b3Style").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.st === "2d") === USE2D));
  $("b3Sliders").querySelectorAll("input").forEach(i => { const v = Math.round((+adj[i.name] || 0) * 100); i.value = v; i.nextElementSibling.textContent = pctTxt(v); });
}
$("b3Sliders").innerHTML = ADJ.map(([k, l]) => `<label class="b3-sl"><span>${esc(l)}</span><input type="range" name="${k}" min="-100" max="100" step="5" value="0"><output>normal</output></label>`).join("");
$("b3Sliders").addEventListener("input", e => {
  const i = e.target; if (!i.name) return;
  adj[i.name] = +i.value / 100; set("track.body3d.adjust", adj);
  i.nextElementSibling.textContent = pctTxt(+i.value); rerender();
});
$("b3Sex").onclick = e => { const b = e.target.closest("button"); if (!b) return; adj.sex = b.dataset.s; set("track.body3d.adjust", adj); adjUI(); render(); };
$("b3HairT").onclick = e => { const b = e.target.closest("button"); if (!b) return; adj.hair = b.dataset.h; set("track.body3d.adjust", adj); adjUI(); render(); };
Object.keys(HAIRC).forEach(c => { const b = document.createElement("button"); b.style.background = HAIRC[c]; b.dataset.c = c; b.title = b.ariaLabel = "Haarfarbe " + c; $("b3HairC").appendChild(b); });
$("b3HairC").onclick = e => { const b = e.target.closest("button"); if (!b) return; adj.hairColor = b.dataset.c; set("track.body3d.adjust", adj); adjUI(); render(); };
$("b3Style").onclick = e => { const b = e.target.closest("button"); if (!b) return; USE2D = b.dataset.st === "2d"; set("track.body3d.style", USE2D ? "2d" : "3d"); $("b3Load").hidden = USE2D ? !!window.TrackFigure : !!THREE; adjUI(); show(); };
$("b3Pose").onclick = e => { const b = e.target.closest("button"); if (!b) return; posing = b.dataset.p === "1"; set("track.body3d.pose", posing); adjUI(); render(); };
$("b3Reset").onclick = () => { adj = {}; set("track.body3d.adjust", adj); adjUI(); render(); };
adjUI();

/* ---------- Zukunfts-Ich ---------- */
// Muskelgruppen: Schlüssel, Name, max. Zuwachs in kg (natürlich, mehrere Jahre), Formziele, Übungen
const MUS = [
  ["chest", "Brust", 1.5, { pecs: .9 }, "Bankdrücken, Liegestütze, Schrägbankdrücken"],
  ["shoulders", "Schultern", 1.5, { delt: .9, shoulders: .25 }, "Schulterdrücken, Seitheben, Face Pulls"],
  ["back", "Rücken", 2.5, { lats: .8, vshape: .5 }, "Klimmzüge, Latziehen, Rudern"],
  ["arms", "Oberarme", 1.5, { armmus: .9 }, "Bizepscurls, Trizepsdrücken, Dips"],
  ["forearms", "Unterarme", .5, { foremus: .8 }, "Hammercurls, Farmer's Walk"],
  ["abs", "Bauchmuskeln", .5, { belly: -.25 }, "Crunches, Plank, Beinheben (sichtbar erst bei wenig Körperfett)"],
  ["glutes", "Po", 1.5, { butt: .7 }, "Hip Thrusts, Kniebeugen, Ausfallschritte"],
  ["thighs", "Oberschenkel", 3, { legmus: .9, thigh: .2 }, "Kniebeugen, Beinpresse, Rumänisches Kreuzheben"],
  ["calves", "Waden", .7, { calfmus: .9 }, "Wadenheben stehend und sitzend"],
  ["neck", "Nacken", .3, { neck: .4 }, "Shrugs, Nackenübungen"]
];
let fut = get("track.future", null);
function futDefault(cur) {
  const m = cur.m, bf = Math.round(Math.max(m ? 12 : 20, Math.min(cur.bf, cur.bf - 8)));
  const mus = {}; MUS.forEach(x => mus[x[0]] = 30);
  return { bf, mus };
}
function futurePoint(cur, pr) {
  if (!fut || !fut.mus) fut = futDefault(cur);
  const k = cur.m ? 1 : .6;
  let gain = 0; const fx = {};
  MUS.forEach(([key, , kg, shape]) => {
    const v = clamp(+fut.mus[key] || 0, 0, 100) / 100;
    gain += kg * k * v;
    for (const t in shape) fx[t] = (fx[t] || 0) + shape[t] * v;
  });
  const bf = clamp(+fut.bf || cur.bf, 5, 50);
  const lean = cur.kg * (1 - cur.bf / 100) + gain;
  const kgF = lean / (1 - bf / 100);
  const p = complete({ date: "Ziel", kg: kgF, bf }, pr);
  p.fx = fx; p.gain = gain; p.est = {};
  return p;
}
const RND = n => Math.round(n / 10) * 10;
function renderPlan(cur, fp, pr) {
  const prof = get("track.profile", {}) || {}, pal = parseFloat(prof.pal) || 1.55, m = cur.m;
  const bmr = 10 * cur.kg + 6.25 * pr.hcm - 5 * pr.age + (m ? 5 : -161), tdee = bmr * pal;
  const fatNow = cur.kg * cur.bf / 100, fatF = fp.kg * fp.bf / 100, dFat = fatF - fatNow, gain = fp.gain;
  const wCut = dFat < -1 ? Math.ceil(-dFat / (cur.kg * .006)) : 0;           // ca. 0,6 % Körpergewicht pro Woche
  const mBuild = gain > .3 ? Math.ceil(gain / (m ? .5 : .25)) : 0;            // realistischer natürlicher Zuwachs pro Monat
  const total = wCut + Math.round(mBuild * 4.35 * (wCut ? .7 : 1));         // teilweise gleichzeitig möglich
  const end = new Date(); end.setDate(end.getDate() + total * 7);
  const phases = [];
  if (wCut) phases.push({ goal: "cut", t: `Phase 1: Fett abbauen (ca. ${wCut} Wochen)`, kcal: RND(Math.max(m ? 1500 : 1200, tdee * .8)), prot: 0, tw: r1(cur.kg + dFat), wk: wCut,
    food: ["Etwa 20 % weniger essen, als du verbrauchst", "Viel Eiweiß hält die Muskeln: Quark, Skyr, Hähnchen, Fisch, Eier, Linsen", "Viel Gemüse und Vollkorn machen satt", "Zucker, Säfte und Alkohol stark reduzieren"] });
  if (mBuild) phases.push({ goal: "lean", t: `${wCut ? "Phase 2" : "Phase 1"}: Muskeln aufbauen (ca. ${mBuild} Monate)`, kcal: RND(tdee * 1.1), prot: Math.round(1.8 * fp.kg), tw: r1(fp.kg), wk: Math.round(mBuild * 4.35),
    food: ["Etwa 10 % mehr essen, als du verbrauchst", "Eiweiß auf 3–5 Mahlzeiten verteilen, je 25–40 g", "Kohlenhydrate rund ums Training (Reis, Haferflocken, Kartoffeln)", "Langsam zunehmen: etwa 0,25–0,5 kg pro Monat"] });
  if (!phases.length) phases.push({ goal: dFat > 1 ? "gain" : "hold", t: "Halten", kcal: RND(tdee), prot: Math.round(1.6 * cur.kg), tw: r1(fp.kg), wk: 0, food: ["So viel essen, wie du verbrauchst", "Genug Eiweiß: etwa 1,6 g pro kg Körpergewicht"] });
  phases.forEach(ph => { if (ph.goal === "cut") ph.prot = Math.round(2.2 * cur.kg * (1 - cur.bf / 100)); });
  const groups = MUS.filter(x => (+fut.mus[x[0]] || 0) > 0).sort((a, b) => fut.mus[b[0]] - fut.mus[a[0]]);
  const warns = [];
  if (fp.bf < (m ? 8 : 16)) warns.push(`${fmt(fp.bf)} % Körperfett ist sehr niedrig. Das hält man nur kurz (z. B. für einen Wettkampf). Gesund und dauerhaft ist eher ${m ? "10–20" : "18–28"} %.`);
  const bmiF = fp.kg / (fp.h * fp.h); if (bmiF < 18.5) warns.push("Dein Zielgewicht wäre Untergewicht (BMI unter 18,5). Bitte wähle ein anderes Ziel.");
  if (total > 156) warns.push("Das ist ein Ziel für mehr als 3 Jahre. Setz dir Zwischenziele, das motiviert mehr.");
  if (m && gain > 8 || !m && gain > 5) warns.push("So viel Muskelaufbau dauert natürlich mehrere Jahre konsequentes Training.");
  if (fp.bf > (m ? 25 : 32)) warns.push("Mit diesem Körperfett bleibt das Gesundheitsrisiko erhöht. Weniger Körperfett wäre besser.");
  const absOk = fp.bf <= (m ? 13 : 20);
  $("b3Plan").innerHTML = `<div class="b3-plan">
    <h3>Dein Ziel</h3>
    <div>${fmt(fp.kg)} kg bei ${fmt(fp.bf)} % Körperfett · Fett ${dFat < 0 ? "−" + fmt(-dFat) : "+" + fmt(dFat)} kg · Muskeln +${fmt(gain)} kg</div>
    <div>Dauer: etwa <b>${total} Wochen</b>${total ? ", also ungefähr bis " + end.toLocaleDateString("de-DE", { month: "long", year: "numeric" }) : ""}.${absOk ? " Bei diesem Körperfett werden Bauchmuskeln sichtbar." : (fut.mus.abs > 0 ? ` Bauchmuskeln werden erst unter etwa ${m ? 13 : 20} % Körperfett sichtbar.` : "")}</div>
    ${phases.map(ph => `<h3>${esc(ph.t)}</h3><div><b>${ph.kcal.toLocaleString("de-DE")} kcal</b> am Tag, davon <b>${ph.prot} g Eiweiß</b></div><ul>${ph.food.map(f => `<li>${esc(f)}</li>`).join("")}</ul>`).join("")}
    ${groups.length ? `<h3>Training (3–4× pro Woche Krafttraining)</h3><ul>${groups.map(([k, n, , , ex]) => `<li><b>${esc(n)}</b>: ${Math.round(6 + 14 * fut.mus[k] / 100)} Sätze pro Woche. ${esc(ex)}</li>`).join("")}</ul>` : ""}
    ${wCut ? "<div>Dazu täglich 8.000–10.000 Schritte, das hilft beim Fettabbau.</div>" : ""}
    <div class="b3-note">Schätzung nach üblichen Werten (Fettabbau ca. 0,6 % des Körpergewichts pro Woche, natürlicher Muskelaufbau ${m ? "ca. 0,5" : "ca. 0,25"} kg pro Monat). Dein Körper kann schneller oder langsamer sein.</div>
  </div>${warns.map(w => `<div class="b3-warn">${esc(w)}</div>`).join("")}`;
  renderPlan.last = phases[0];
}
function futUI() {
  const { pts } = data(); if (!pts.length) return;
  const cur = pts[pts.length - 1];
  if (!fut || !fut.mus) fut = futDefault(cur);
  $("b3FBf").value = Math.round(fut.bf); $("b3FBfO").textContent = Math.round(fut.bf) + " %";
  $("b3FMus").querySelectorAll("input").forEach(i => { i.value = fut.mus[i.name] || 0; i.nextElementSibling.textContent = (fut.mus[i.name] || 0) + " %"; });
}
$("b3FMus").innerHTML = MUS.map(([k, n]) => `<label class="b3-sl"><span>${esc(n)}</span><input type="range" name="${k}" min="0" max="100" step="5" value="0"><output>0 %</output></label>`).join("");
const saveFut = () => { if (!demo) set("track.future", fut); rerender(); };
$("b3FBf").addEventListener("input", e => { fut.bf = +e.target.value; $("b3FBfO").textContent = fut.bf + " %"; saveFut(); });
$("b3FMus").addEventListener("input", e => { const i = e.target; if (!i.name) return; fut.mus[i.name] = +i.value; i.nextElementSibling.textContent = i.value + " %"; saveFut(); });
$("b3FReset").onclick = () => { fut = null; if (!demo) localStorage.removeItem("track.future"); render(); futUI(); };
$("b3FApply").onclick = () => {
  const ph = renderPlan.last; if (!ph) return;
  if (demo) { $("b3FMsg").textContent = "Im Beispiel wird nichts übernommen. Beende zuerst das Beispiel."; return; }
  fut.appliedAt = new Date().toISOString(); fut.phase = ph; set("track.future", fut);
  const setV = (id, v) => { const el = $(id); if (el) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } };
  if ($("tw")) {
    setV("tw", ph.wk ? ph.tw : ""); setV("wk", ph.wk || "");
    const r = document.querySelector(`input[name=goal][value="${ph.goal}"]`); if (r) { r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); }
    if ($("useGoal")) $("useGoal").click();
  } else {
    const p = get("track.profile", {}) || {}; p.tw = ph.tw; p.wk = ph.wk; p.goal = ph.goal; set("track.profile", p); set("track.goal", ph.kcal);
  }
  dispatchEvent(new CustomEvent("track:future", { detail: fut }));
  $("b3FMsg").textContent = `Übernommen: Zielgewicht ${fmt(ph.tw)} kg${ph.wk ? " in " + ph.wk + " Wochen" : ""}. Dein Tagesziel steht jetzt in „Mein Bedarf“, der Coach richtet sich danach.`;
};

/* ---------- Fotos (IndexedDB, bleiben auf dem Gerät) ---------- */
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => { const r = indexedDB.open("track-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return dbP;
}
async function tx(fn, rw) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction("photos", rw ? "readwrite" : "readonly"); const s = t.objectStore("photos"); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); }
const urls = [];
async function renderPhotos() {
  let list = [];
  try { list = (await tx(s => s.getAll())) || []; } catch (e) { $("b3Thumbs").innerHTML = `<p class="b3-note">Fotos können in diesem Browser nicht gespeichert werden.</p>`; return; }
  list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1);
  urls.splice(0).forEach(u => URL.revokeObjectURL(u));
  const u = p => { const x = URL.createObjectURL(p.blob); urls.push(x); return x; };
  $("b3Thumbs").innerHTML = list.map(p => `<figure><img src="${u(p)}" alt="Foto vom ${esc(deDate(p.date))}"><figcaption>${esc(deDate(p.date))}</figcaption><button data-del="${esc(p.id)}">Löschen</button></figure>`).join("");
  if (list.length >= 2) {
    const a = list[0], b = list[list.length - 1];
    $("b3Cmp").innerHTML = `<p class="b3-note">Vorher/Nachher: Regler über dem Bild ziehen.</p><div class="b3-cmp"><img src="${u(a)}" alt="Vorher"><img class="b3-after" src="${u(b)}" alt="Nachher"><div class="b3-line"></div><small style="left:8px">${esc(deDate(a.date))}</small><small style="right:8px">${esc(deDate(b.date))}</small><input type="range" min="0" max="100" value="50" aria-label="Vorher/Nachher-Regler"></div>`;
    const box = $("b3Cmp").querySelector(".b3-cmp");
    box.querySelector("input").oninput = e => { const v = e.target.value; box.querySelector(".b3-after").style.clipPath = `inset(0 0 0 ${v}%)`; box.querySelector(".b3-line").style.left = v + "%"; };
  } else $("b3Cmp").innerHTML = list.length ? `<p class="b3-note">Ab dem zweiten Foto siehst du hier den Vorher/Nachher-Vergleich.</p>` : "";
}
$("b3Thumbs").addEventListener("click", async e => { const id = e.target.dataset && e.target.dataset.del; if (!id) return; await tx(s => s.delete(id), true); renderPhotos(); });
$("b3Add").onclick = () => $("b3File").click();
$("b3File").onchange = async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => createImageBitmap(f));
    const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .82));
    await tx(s => s.put({ id: "p" + Date.now().toString(36), date: $("b3PD").value || today(), blob }), true);
    renderPhotos();
  } catch (err) { console.error(err); $("b3Cmp").innerHTML = `<p class="b3-note">Das Foto konnte nicht gespeichert werden.</p>`; }
};
})();

