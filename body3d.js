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
#v-body3d .b3-stage{position:relative;height:min(62vh,480px);border-radius:14px;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,light-dark(#ffffff,#24372d),light-dark(#e6ebe2,#0d1611));touch-action:pan-y;cursor:grab}
#v-body3d .b3-stage canvas{display:block;width:100%;height:100%}
#v-body3d .b3-tags{position:absolute;inset:auto 0 10px 0;display:flex;justify-content:space-around;pointer-events:none}
#v-body3d .b3-tags span{background:rgba(0,0,0,.55);color:#fff;border-radius:10px;padding:4px 10px;font-size:13px;text-align:center;line-height:1.3}
#v-body3d .b3-load{position:absolute;inset:0;display:grid;place-items:center;color:var(--mute);font-size:14px;text-align:center;padding:20px}
#v-body3d .b3-hint{position:absolute;top:8px;right:10px;font-size:12px;color:var(--mute);pointer-events:none}
#v-body3d .b3-time{margin-top:12px}
#v-body3d .b3-time input{width:100%;accent-color:var(--green)}
#v-body3d .b3-time div{display:flex;justify-content:space-between;font-size:13px;color:var(--mute)}
#v-body3d .b3-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
#v-body3d .b3-stats div{background:light-dark(#f1f3ee,#22322a);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)}
#v-body3d .b3-stats b{display:block;color:var(--ink);font-size:16px}
#v-body3d .b3-stats i{font-style:normal;font-size:13px}
#v-body3d .b3-stats .good{color:#2f8a5c}#v-body3d .b3-stats .bad{color:var(--tom)}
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
#v-body3d .b3-note{font-size:13px;color:var(--mute);margin:8px 0 0}
`;
const style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

const sec = document.createElement("section");
sec.id = "v-body3d"; sec.hidden = true;
sec.innerHTML = `
<div class="card">
  <h2>Dein 3D-Ich</h2>
  <div class="b3-demo" id="b3Demo" hidden><span>Beispiel: 125 kg mit Bauch zu 84 kg mit Sixpack. Nicht deine Daten.</span><button class="b3-btn" id="b3DemoEnd">Beenden</button></div>
  <div class="b3-modes" role="group" aria-label="Ansicht">
    <button data-m="now" aria-pressed="true">Jetzt</button>
    <button data-m="cmp" aria-pressed="false">Vorher / Nachher</button>
    <button data-m="goal" aria-pressed="false">Mein Ziel</button>
  </div>
  <div class="b3-stage" id="b3Stage"><div class="b3-load" id="b3Load">3D wird geladen …</div><div class="b3-hint">Zum Drehen wischen</div><div class="b3-tags" id="b3Tags"></div></div>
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
    <p>Die Figur wird aus deinen Zahlen berechnet: Größe und Geschlecht aus „Mein Bedarf“, dazu Gewicht, Körperfett und Umfänge (Bauch, Brust, Hüfte, Arm, Oberschenkel). Fehlt etwas, wird es geschätzt (Körperfett nach der Deurenberg-Formel aus BMI und Alter), das ist dann mit ≈ markiert. Je mehr du misst, desto genauer passt die Figur. Bauchmuskeln werden sichtbar, wenn dein Körperfett niedrig genug ist (Männer etwa unter 15 %, Frauen unter 22 %). Ein Foto wird nicht in 3D umgewandelt: Das braucht spezielle KI-Programme auf einem Server, und dein Foto würde dein Handy verlassen. Deshalb bleiben deine Fotos privat und dienen nur dem Vorher/Nachher-Vergleich.</p>
  </details>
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
  navBtn.dataset.v = "body3d"; navBtn.textContent = "3D-Ich";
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

/* ---------- Daten ---------- */
let demo = false, mode = "now", skin = get("track.body3d.skin", 1);
const SKINS = ["#f3d4bd", "#e2b896", "#c69072", "#9a6648", "#6b4430"];

function profile() {
  const p = get("track.profile", {}) || {};
  return { sex: p.sex === "w" ? "w" : "m", hcm: clamp(pos(p.hgt) || 178, 130, 220), age: clamp(pos(p.age) || 30, 14, 90), wgt: pos(p.wgt), bf: pos(p.bf), tw: pos(p.tw) };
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
  const g = (k, f) => { if (e[k]) return e[k]; est[k] = 1; return f; };
  const waist = g("waist", m ? H * (0.45 + 0.011 * d) : H * (0.43 + 0.009 * d));
  const hip = g("hip", m ? 0.53 * H + 0.55 * d : 0.58 * H + 0.7 * d);
  const chest = g("chest", m ? 0.53 * H + 10 * M + 0.45 * d : 0.52 * H + 0.35 * d);
  const arm = g("arm", m ? 29 + 9 * M + 0.35 * d : 27 + 0.3 * d);
  const thigh = g("thigh", m ? 53 + 8 * M + 0.5 * d : 56 + 0.55 * d);
  return { m, h, kg, bf, M, waist: clamp(waist, 50, 200), hip: clamp(hip, 60, 200), chest: clamp(chest, 60, 200), arm: clamp(arm, 18, 70), thigh: clamp(thigh, 35, 110), est, date: e.date };
}
function mix(a, b, t) {
  const o = { m: a.m, h: a.h, est: t >= .999 ? b.est : t <= .001 ? a.est : Object.assign({}, a.est, b.est), date: t < .5 ? a.date : b.date };
  ["kg", "bf", "M", "waist", "hip", "chest", "arm", "thigh"].forEach(k => o[k] = lerp(a[k], b[k], t));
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
  if (!loading) loading = import("./vendor/three.module.min.js").then(m => { THREE = m; init(); return true; }).catch(err => { $("b3Load").textContent = "3D konnte nicht geladen werden. Dein Gerät oder Browser unterstützt vielleicht kein WebGL."; console.error(err); return false; });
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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.5, 2.5, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe3ff, 1.4); rim.position.set(-2, 1.5, -2); scene.add(rim);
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
  const needW = two ? 2.0 : 1.0, needH = 2.05;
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

function dispose(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }); }

/* Hermite-Interpolation über ungleichmäßig verteilte Stützstellen */
function interp(keys, y, idx) {
  const n = keys.length;
  if (y <= keys[0][0]) return keys[0][idx];
  if (y >= keys[n - 1][0]) return keys[n - 1][idx];
  let i = 0; while (keys[i + 1][0] < y) i++;
  const k0 = keys[i], k1 = keys[i + 1], dy = k1[0] - k0[0], t = (y - k0[0]) / dy;
  const tan = j => { const a = keys[Math.max(0, j - 1)], b = keys[Math.min(n - 1, j + 1)]; return (b[idx] - a[idx]) / (b[0] - a[0]); };
  const m0 = tan(i) * dy, m1 = tan(i + 1) * dy, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * k0[idx] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * k1[idx] + (t3 - t2) * m1;
}
const ell = (C, r) => { const a = C / 100 / (Math.PI * (1 + r)); return [a, a * r]; };

function buildFigure(p) {
  const T = THREE, H = p.h, s = H / 1.8, m = p.m;
  const F = clamp((p.bf - (m ? 10 : 18)) / 28, 0, 1.4), M = p.M;
  const skinC = new T.Color(SKINS[skin] || SKINS[1]), cloth = new T.Color(m ? 0x1f4d3a : 0x2f3d5a);
  const skinMat = new T.MeshStandardMaterial({ color: skinC, roughness: .62, metalness: 0 });
  const clothMat = new T.MeshStandardMaterial({ color: cloth, roughness: .85 });
  const g = new T.Group();

  // Rumpf: Querschnitte aus Umfängen
  const [hipA, hipB] = ell(p.hip, m ? .70 : .74);
  const [waA, waB] = ell(p.waist, (m ? .70 : .68) + .28 * F);
  const [chA, chB] = ell(p.chest, m ? .66 + .05 * M : .70);
  const sw = (m ? .205 : .182) * s * (1 + .13 * M) + .025 * F * s;
  const belly = waB * (.38 * Math.max(0, F - .25) + (m ? .04 : .03));
  const pecs = m ? .01 * s * (.3 + M) * (1 - .5 * clamp(F, 0, 1)) : 0;
  // [y, halbe Breite, Tiefe hinten, Tiefe vorne]
  const keys = [
    [.465, hipA * .80, hipB * .82, hipB * .78],
    [.52, hipA, hipB * 1.04, hipB * .96],
    [.565, lerp(hipA, waA, .55), lerp(hipB, waB, .5) * .95, lerp(hipB, waB, .5) + belly * 1.15],
    [.61, waA, waB * .92, waB + belly],
    [.665, lerp(waA, chA, .5), lerp(waB, chB, .55) * .95, lerp(waB + belly * .6, chB, .5)],
    [.725, chA, chB * .98, chB + pecs],
    [.78, Math.max(chA * .98, sw * .95), chB * .9, chB * .85 + pecs * .6],
    [.81, sw * .93, chB * .68, chB * .58],
    [.832, sw * .6, .065 * s + .01 * F * s, .06 * s + .01 * F * s],
    [.848, .062 * s + .01 * F * s, .055 * s + .01 * F * s, .052 * s + .01 * F * s]
  ];
  const RINGS = 44, SEG = 40, pos = [], col = [], idx = [];
  const shortsTop = m ? .55 : .545, braLo = .69, braHi = .765;
  for (let i = 0; i <= RINGS; i++) {
    const y = lerp(keys[0][0], keys[keys.length - 1][0], i / RINGS);
    const a = interp(keys, y, 1), bb = interp(keys, y, 2), bf = interp(keys, y, 3);
    const c = y < shortsTop || (!m && y > braLo && y < braHi) ? cloth : skinC;
    for (let j = 0; j < SEG; j++) {
      const th = j / SEG * Math.PI * 2, sx = Math.sin(th), cz = Math.cos(th);
      const ex = Math.sign(sx) * Math.pow(Math.abs(sx), .85), ez = Math.sign(cz) * Math.pow(Math.abs(cz), .85);
      pos.push(a * ex, y * H, (cz >= 0 ? bf : bb) * ez);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG;
    idx.push(a, c, b, b, c, d);
  }
  // Deckel oben und unten
  const top = pos.length / 3; pos.push(0, keys[keys.length - 1][0] * H, 0); col.push(skinC.r, skinC.g, skinC.b);
  const bot = pos.length / 3; pos.push(0, keys[0][0] * H, 0); col.push(cloth.r, cloth.g, cloth.b);
  for (let j = 0; j < SEG; j++) { const n = (j + 1) % SEG; idx.push(top, RINGS * SEG + j, RINGS * SEG + n); idx.push(bot, n, j); }
  const tg = new T.BufferGeometry();
  tg.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  tg.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  tg.setIndex(idx); tg.computeVertexNormals();
  g.add(new T.Mesh(tg, new T.MeshStandardMaterial({ vertexColors: true, roughness: .65 })));
  const frontZ = y => interp(keys, y, 3), halfW = y => interp(keys, y, 1);

  // Bauchmuskeln (Sixpack), Brust
  const absV = clamp(((m ? 16 : 23) - p.bf) / 8, 0, 1) * (.6 + .4 * M);
  if (absV > .02) {
    [.585, .628, .672].forEach((y, r) => [-1, 1].forEach(sd => {
      const b = new T.Mesh(new T.SphereGeometry(1, 16, 12), skinMat);
      const w = halfW(y) * .3;
      b.scale.set(w, .021 * s, (.004 + .006 * absV) * s);
      b.position.set(sd * w * 1.08, y * H, frontZ(y) - .003 * s);
      g.add(b);
    }));
  }
  if (m && M > .05 && F < .75) {
    [-1, 1].forEach(sd => {
      const b = new T.Mesh(new T.SphereGeometry(1, 20, 14), skinMat);
      b.scale.set(chA * .4, .042 * s, (.006 + .01 * M) * s * (1 - .5 * clamp(F, 0, 1)));
      b.position.set(sd * chA * .44, .735 * H, frontZ(.735) - .006 * s);
      g.add(b);
    });
  }
  if (!m) {
    const r = (.047 + .001 * clamp(p.bf - 20, -8, 25)) * s;
    [-1, 1].forEach(sd => {
      const b = new T.Mesh(new T.SphereGeometry(r, 20, 16), clothMat);
      b.scale.set(1, .9, .75); b.position.set(sd * chA * .4, .728 * H, frontZ(.728) - r * .4);
      g.add(b);
    });
  }

  // Beine
  const thR = p.thigh / 100 / (2 * Math.PI), calfR = (m ? .058 : .054) * s + .0007 * (p.bf - 15) * s + .006 * M * s;
  const legPts = [[0, 0], [.03, .006], [.035, .03], [.033, .055], [calfR * .7 / s, .1], [calfR / s, .19], [calfR * .82 / s, .25], [(thR * .62) / s, .285], [(thR * .85) / s, .37], [thR / s, .45], [thR * .98 / s, .5], [0, .52]]
    .map(([r, y]) => new T.Vector2(r * s, y * H));
  const shortPts = [[0, .38], [thR * 1.08 / s, .38], [thR * 1.1 / s, .45], [thR * 1.08 / s, .52], [0, .53]]
    .map(([r, y]) => new T.Vector2(r * s, y * H));
  const legX = Math.max(hipA * .5, thR * 1.02);
  [-1, 1].forEach(sd => {
    const leg = new T.Mesh(new T.LatheGeometry(legPts, 28), skinMat); leg.position.x = sd * legX; g.add(leg);
    const sh = new T.Mesh(new T.LatheGeometry(shortPts, 28), clothMat); sh.position.x = sd * legX; g.add(sh);
    const foot = new T.Mesh(new T.SphereGeometry(1, 16, 10), skinMat);
    foot.scale.set(.04 * s, .025 * s, .11 * s); foot.position.set(sd * legX, .02 * s, .05 * s); g.add(foot);
  });

  // Arme
  const upR = p.arm / 100 / (2 * Math.PI), foreR = upR * (.78 - .06 * F);
  const L = .345;
  const armPts = [[0, 0], [.022, .006], [.028, .03], [.026, .075], [.02, .095], [foreR * .75 / s, .11], [foreR / s, .165], [foreR * .82 / s, .2], [upR * .85 / s, .215], [upR / s, .27], [(upR * 1.08 + .006 * M) / s, .32], [(upR * .9) / s, L - .005], [0, L]]
    .map(([r, y]) => new T.Vector2(r * s, y * H));
  [-1, 1].forEach(sd => {
    const arm = new T.Group(); arm.position.set(sd * (sw * .9 + upR * .25), .8 * H, 0);
    const mesh = new T.Mesh(new T.LatheGeometry(armPts, 24), skinMat); mesh.position.y = -L * H; arm.add(mesh);
    arm.rotation.z = sd * (.1 + .12 * F + .05 * M); g.add(arm);
    const delt = new T.Mesh(new T.SphereGeometry(1, 18, 14), skinMat);
    const dr = upR * 1.02 + .006 * M * s;
    delt.scale.set(dr, dr * 1.15, dr * 1.05); delt.position.set(sd * (sw * .88), .79 * H, 0); g.add(delt);
  });

  // Hals und Kopf
  const neckR = (.054 + .008 * M + .012 * F) * s;
  const neck = new T.Mesh(new T.CylinderGeometry(neckR * .92, neckR, .055 * H, 20), skinMat); neck.position.y = .858 * H; g.add(neck);
  const head = new T.Mesh(new T.SphereGeometry(.112 * s, 32, 24), skinMat);
  head.scale.set(.84 + .05 * F, 1.08, .96 + .03 * F); head.position.set(0, .932 * H, .008 * s); g.add(head);
  const hair = new T.Mesh(new T.SphereGeometry(.114 * s, 32, 16, 0, Math.PI * 2, 0, Math.PI * .48), new T.MeshStandardMaterial({ color: 0x2a211b, roughness: .9 }));
  hair.scale.copy(head.scale); hair.position.copy(head.position); hair.position.y += .006 * s; hair.position.z -= .006 * s; hair.rotation.x = -.25; g.add(hair);
  const nose = new T.Mesh(new T.SphereGeometry(.014 * s, 10, 8), skinMat); nose.scale.set(.8, 1.2, 1); nose.position.set(0, .925 * H, .113 * s); g.add(nose);

  return g;
}

/* ---------- Darstellung ---------- */
let cache = null;
function data() {
  const pr = demo ? demoProfile : profile();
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
  const goalBtn = sec.querySelector('[data-m=goal]');
  goalBtn.hidden = !pr.tw;
  if (mode === "goal" && !pr.tw) mode = "now";
  sec.querySelectorAll(".b3-modes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode));
  const msg = [];
  if (!pts.length) {
    $("b3Empty").hidden = false; $("b3Time").hidden = true; $("b3Stats").innerHTML = ""; $("b3Tags").innerHTML = "";
    $("b3Msg").textContent = "Trag dein Gewicht ein (hier oder unter „Mein Bedarf“), dann erscheint deine Figur.";
    if (root) { root.children.slice().forEach(c => { root.remove(c); dispose(c); }); }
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
  else if (mode === "goal") { const last = pts[pts.length - 1]; figs = [[last, "Jetzt"], [complete(goalOf(last, pr.tw), pr), "Ziel"]]; }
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
    const txt = mode === "goal" ? "bis zum Ziel" : "seit Start";
    return `<div>${label}<b>${e}${fmt(b)} ${unit}</b><i class="${cls}">${d > 0 ? "+" : ""}${fmt(d)} ${unit} ${txt}</i></div>`;
  };
  $("b3Stats").innerHTML = cell("Gewicht", "kg", "kg", true) + cell("Körperfett", "bf", "%", true) + cell("Bauch", "waist", "cm", true);
  $("b3Tags").innerHTML = figs.map(([p, l]) => `<span><b>${esc(l)}</b><br>${p.date && p.date !== "Ziel" ? esc(deDate(p.date)) + " · " : ""}${fmt(p.kg)} kg</span>`).join("");

  if (!THREE) return;
  root.children.slice().forEach(c => { root.remove(c); dispose(c); });
  figCount = figs.length;
  const maxH = Math.max(...figs.map(f => f[0].h));
  figs.forEach(([p], i) => {
    const f = buildFigure(p);
    f.scale.setScalar(1.8 / maxH);
    f.position.x = figs.length > 1 ? (i ? .5 : -.5) : 0;
    f.rotation.y = rotY;
    root.add(f);
  });
  frame(); camera.updateProjectionMatrix();
}

async function show() {
  if (running) { render(); return; }
  sec.hidden = false;
  render(); renderPhotos();
  if (await load() && !sec.hidden && !running) { running = true; resize(); render(); loop(); }
}
function hide() { running = false; }
// Wenn index.html ein generisches view() hat, übernimmt das Event "track:view" das Umschalten.

sec.querySelector(".b3-modes").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; mode = b.dataset.m; if (mode === "cmp") autoRot = true; render(); });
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
