/* Level-Spiel: Deine Ziele als Jump-'n'-Run-Level. Ziel erreicht = Level geschafft, danach neues Ziel ab diesem Tag.
   Die Spielfigur läuft je nach Gewicht vor oder zurück. Fotos pro Level bleiben auf dem Gerät (IndexedDB "track-photos").
   Daten: localStorage "track.goals" = [{id, start, startKg, target, reached}] */
(() => {
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = n => Math.round(n * 10) / 10, fmt = n => r1(n).toLocaleString("de-DE");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const pad = n => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const de = s => { const [y, m, d] = String(s).split("-"); return d + "." + m + "." + y; };
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) && n > 0 ? n : null; };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/* ---------- Oberfläche ---------- */
const css = `
#v-level .lv-stage{position:relative;border-radius:16px;overflow:hidden;background:#8fd3f7;box-shadow:inset 0 0 0 1px rgba(0,0,0,.06)}
#v-level .lv-stage svg{display:block;width:100%;height:auto}
#v-level .lv-hud{position:absolute;inset:8px 10px auto 10px;display:flex;justify-content:space-between;gap:8px;pointer-events:none;font:700 14px/1.2 system-ui,sans-serif;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35)}
#v-level .lv-hud span{background:rgba(0,0,0,.28);border-radius:10px;padding:4px 9px}
#v-level .lv-say{margin:10px 0 0;font-size:15px;min-height:1.4em}
#v-level .lv-over{margin-top:12px}
#v-level .lv-over>div{background:var(--bg);color:var(--ink);border:2px solid #f2b51d;border-radius:16px;padding:16px;text-align:center}
#v-level .lv-over h3{margin:0 0 6px;font-size:20px}
#v-level .lv-over p{margin:0 0 10px;font-size:14px;color:var(--mute)}
#v-level .lv-over input{text-align:center;font-size:20px;font-weight:700}
#v-level .lv-over .btns{justify-content:center}
#v-level .lv-map{display:flex;gap:6px;align-items:center;overflow-x:auto;padding:12px 2px 4px}
#v-level .lv-map i{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font:700 13px system-ui,sans-serif;font-style:normal;background:var(--line);color:var(--mute)}
#v-level .lv-map i.done{background:#3aa655;color:#fff}#v-level .lv-map i.cur{background:#f2b51d;color:#3b2a00;box-shadow:0 0 0 3px rgba(242,181,29,.35)}
#v-level .lv-map b{flex:none;width:14px;height:3px;background:var(--line);border-radius:2px}
#v-level .lv-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
#v-level .lv-stats div{background:var(--bg);border-radius:12px;padding:8px 10px;font-size:13px;color:var(--mute)}
#v-level .lv-stats b{display:block;font-size:17px;color:var(--ink)}
#v-level .lv-lvl{border-top:1px solid var(--line);padding:12px 0}
#v-level .lv-lvl:first-of-type{border-top:0}
#v-level .lv-lvl h3{margin:0;font-size:16px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}
#v-level .lv-lvl h3 small{font-weight:400;color:var(--mute);font-size:13px}
#v-level .lv-ph{display:flex;gap:8px;overflow-x:auto;margin-top:8px;padding-bottom:4px}
#v-level .lv-ph figure{margin:0;flex:0 0 84px;text-align:center;font-size:12px;color:var(--mute);position:relative}
#v-level .lv-ph img{width:84px;height:112px;object-fit:cover;border-radius:10px;display:block;cursor:zoom-in}
#v-level .lv-ph .add{flex:0 0 84px;height:112px;border:2px dashed var(--line);border-radius:10px;display:grid;place-items:center;color:var(--mute);font-size:13px;background:none;cursor:pointer;min-height:0;padding:4px}
#v-level .lv-ph .x{position:absolute;top:3px;right:3px;width:24px;height:24px;min-height:0;padding:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;border:0;font-size:14px;line-height:1}
#v-level .lv-big{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.85);display:grid;place-items:center;padding:16px}
#v-level .lv-big img{max-width:100%;max-height:85vh;border-radius:12px}
@keyframes lvBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes lvSpin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.2)}}
@keyframes lvJump{0%,100%{transform:translateY(0)}40%{transform:translateY(-34px)}}
#v-level .walk .lv-legs{animation:lvBob .28s infinite}
#v-level .coin{transform-box:fill-box;transform-origin:center;animation:lvSpin 1.6s infinite}
#v-level .jump{animation:lvJump .6s 3}
`;
const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

const sec = document.createElement("section");
sec.id = "v-level"; sec.hidden = true;
sec.innerHTML = `
<div class="card">
  <h2>Dein Level</h2>
  <div class="lv-stage" id="lvStage"><div id="lvScene"></div><div class="lv-hud" id="lvHud"></div></div>
  <div class="lv-over" id="lvOver" hidden></div>
  <p class="lv-say" id="lvSay"></p>
  <div class="lv-map" id="lvMap" aria-label="Levelkarte"></div>
  <div class="lv-stats" id="lvStats"></div>
  <div class="btns"><button id="lvEdit">Ziel ändern</button></div>
  <details style="margin-top:10px"><summary>So funktioniert das Spiel</summary>
    <p>Jedes Ziel ist ein Level. Deine Figur steht am Start mit deinem Gewicht vom Tag, an dem du das Ziel gesetzt hast, und die Fahne ist dein Zielgewicht. Mit jedem Eintrag läuft sie vor, wenn du dich in Richtung Ziel bewegst, und zurück, wenn es in die andere Richtung geht. Unterwegs liegen Münzen bei 25, 50 und 75 %. Erreichst du die Fahne, ist das Level geschafft, und du setzt ab diesem Tag ein neues Ziel.</p>
  </details>
</div>
<div class="card">
  <h2>Fotos pro Level</h2>
  <p class="hint" style="margin-top:0">Leg in jedes Level deine Fotos, am besten immer gleiche Pose und gleiches Licht. Die Fotos bleiben nur auf diesem Handy und werden nicht hochgeladen.</p>
  <input type="file" id="lvFile" accept="image/*" hidden>
  <div id="lvPhotos"></div>
</div>`;
(document.querySelector("main") || document.body).appendChild(sec);

const nav = document.querySelector("nav");
if (nav) {
  const b = document.createElement("button"); b.dataset.v = "level";
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M6 20v-5h4v5M14 20v-9h4v9M16 11V4l4 2-4 2"/></svg><span>Level</span>`;
  const before = nav.querySelector('[data-v="more"]') || nav.querySelector(".navfoot");
  nav.insertBefore(b, before || null);
  b.addEventListener("click", () => { if (!window.TrackApp) { document.querySelectorAll("main > section").forEach(s => s.hidden = s !== sec); nav.querySelectorAll("button").forEach(x => x.setAttribute("aria-current", x === b)); show(); } });
}
addEventListener("track:view", e => { if (e.detail === "level") show(); });
addEventListener("track:body", () => { if (!sec.hidden) show(); });

/* ---------- Daten ---------- */
let goals = get("track.goals", []) || [];
const saveGoals = () => set("track.goals", goals);
function weights() {
  let list = [];
  if (window.TrackBody && TrackBody.all) list = TrackBody.all().filter(e => num(e.kg)).map(e => ({ date: e.date, kg: num(e.kg) }));
  else list = (get("track.body", []) || []).filter(e => e && num(e.kg)).map(e => ({ date: e.date, kg: num(e.kg) })).sort((a, b) => a.date < b.date ? -1 : 1);
  if (!list.length) { const p = get("track.profile", {}) || {}; if (num(p.wgt)) list.push({ date: today(), kg: num(p.wgt) }); }
  return list;
}
const current = () => { const w = weights(); return w.length ? w[w.length - 1] : null; };
const active = () => goals.find(g => !g.reached) || null;
const prog = (g, kg) => (kg - g.startKg) / (g.target - g.startKg);
function newGoal(target, start) {
  const c = current(); if (!c) return;
  goals.push({ id: "g" + Date.now().toString(36), start: start || today(), startKg: c.kg, target, reached: null });
  saveGoals(); set("track.game.lastP", 0);
}
// Ziel erreicht? Erster Eintrag ab Start, der das Ziel erreicht
function checkReached() {
  const g = active(); if (!g) return null;
  const c = current();
  if (c && prog(g, c.kg) >= 1) { g.reached = c.date > g.start ? c.date : g.start; g.endKg = c.kg; saveGoals(); return g; }
  return null;
}

/* ---------- Szene ---------- */
const THEMES = [
  { n: "Wiese", sky: ["#5ec4f5", "#c9eefc"], far: "#9fd88f", hill: "#56b45a", top: "#4fbf3f", dirt: "#b8743a", dirt2: "#9a5f2c", sun: "#ffe066" },
  { n: "Wüste", sky: ["#f7a95c", "#fde3b0"], far: "#f0c98a", hill: "#e0a85c", top: "#e8c066", dirt: "#c98a46", dirt2: "#a96f36", sun: "#fff1a8" },
  { n: "Schnee", sky: ["#8fb7e8", "#e6f1fb"], far: "#d7e6f5", hill: "#b9d0ea", top: "#ffffff", dirt: "#7d8fa8", dirt2: "#65768e", sun: "#fff8d6" },
  { n: "Nacht", sky: ["#1b2550", "#4b3a7a"], far: "#3a3f78", hill: "#2f6a5a", top: "#3fae6a", dirt: "#6a4a3a", dirt2: "#55392c", sun: "#f3f0d8" },
  { n: "Vulkan", sky: ["#5a1f2b", "#e0703c"], far: "#7a3a3a", hill: "#5a2a2a", top: "#8a8a8a", dirt: "#4a3a3a", dirt2: "#3a2c2c", sun: "#ffcf6a" }
];
const X0 = 80, X1 = 712, W = 800, H = 330;
function rng(seed) { let s = seed * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function terrain(level) {
  const r = rng(level * 7 + 3), pts = [];
  for (let i = 0; i <= 10; i++) pts.push([i * 80, i === 0 || i === 10 ? 252 : 236 + Math.round(r() * 3) * 10]);
  pts[1][1] = 252; pts[9][1] = 246;
  return pts;
}
const groundY = (T, x) => { const i = clamp(Math.floor(x / 80), 0, 9); return T[i][1]; };
function hero(face) {
  // Eigene Figur „Fitti“: rundes Kerlchen mit Stirnband und Turnschuhen
  const mouth = face === "sad" ? `<path d="M-6,4 q6,-5 12,0" fill="none" stroke="#2b1d16" stroke-width="2.4" stroke-linecap="round"/>` : face === "yay" ? `<path d="M-7,1 q7,10 14,0 z" fill="#2b1d16"/>` : `<path d="M-6,2 q6,6 12,0" fill="none" stroke="#2b1d16" stroke-width="2.4" stroke-linecap="round"/>`;
  return `<g class="lv-legs"><rect x="-13" y="14" width="10" height="10" rx="3" fill="#2b5fd9" stroke="#1b1b2b" stroke-width="2"/><rect x="3" y="14" width="10" height="10" rx="3" fill="#2b5fd9" stroke="#1b1b2b" stroke-width="2"/>
    <path d="M-16,26 h14 v-5 h-10 q-4,0 -4,5z M2,26 h14 q0,-5 -4,-5 h-10z" fill="#fff" stroke="#1b1b2b" stroke-width="2" stroke-linejoin="round"/></g>
    <circle cx="0" cy="0" r="18" fill="#ff8a3d" stroke="#1b1b2b" stroke-width="2.6"/>
    <path d="M-17,-7 q17,-7 34,0 v6 q-17,-6 -34,0z" fill="#e8304a" stroke="#1b1b2b" stroke-width="2" stroke-linejoin="round"/>
    <path d="M16,-6 l9,-4 l-2,7z" fill="#e8304a" stroke="#1b1b2b" stroke-width="1.8" stroke-linejoin="round"/>
    <ellipse cx="-6" cy="-1" rx="3.6" ry="4.4" fill="#fff"/><ellipse cx="7" cy="-1" rx="3.6" ry="4.4" fill="#fff"/>
    <circle cx="-5" cy="0" r="2" fill="#1b1b2b"/><circle cx="8" cy="0" r="2" fill="#1b1b2b"/>
    <ellipse cx="-12" cy="6" rx="3.4" ry="2" fill="#ff5f6d" opacity=".6"/><ellipse cx="13" cy="6" rx="3.4" ry="2" fill="#ff5f6d" opacity=".6"/>
    <g transform="translate(0 8)">${mouth}</g>
    <path d="M-17,6 q-8,2 -9,9 M17,6 q8,2 9,9" fill="none" stroke="#1b1b2b" stroke-width="2.6" stroke-linecap="round"/>`;
}
function scene(level, g, p, face, coinsGot) {
  const th = THEMES[(level - 1) % THEMES.length], T = terrain(level), id = "lv" + level;
  const night = th.n === "Nacht";
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Level ${level}, ${Math.round(clamp(p, 0, 1) * 100)} Prozent geschafft">
  <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.sky[0]}"/><stop offset="1" stop-color="${th.sky[1]}"/></linearGradient>
  <pattern id="${id}d" width="32" height="32" patternUnits="userSpaceOnUse"><rect width="32" height="32" fill="${th.dirt}"/><path d="M0 16h32M16 0v16M8 16v16M24 16v16" stroke="${th.dirt2}" stroke-width="2"/></pattern></defs>
  <rect width="${W}" height="${H}" fill="url(#${id}s)"/>
  <circle cx="${night ? 660 : 690}" cy="62" r="${night ? 22 : 30}" fill="${th.sun}" opacity=".95"/>`;
  if (night) { const r = rng(5); for (let i = 0; i < 26; i++) s += `<circle cx="${Math.round(r() * W)}" cy="${Math.round(r() * 150)}" r="${(r() * 1.4 + .6).toFixed(1)}" fill="#fff" opacity="${(r() * .6 + .3).toFixed(2)}"/>`; }
  else { const r = rng(level); for (let i = 0; i < 4; i++) { const x = 60 + i * 190 + r() * 60, y = 40 + r() * 50; s += `<g fill="#fff" opacity=".92"><ellipse cx="${x}" cy="${y}" rx="34" ry="14"/><ellipse cx="${x + 22}" cy="${y - 9}" rx="22" ry="14"/><ellipse cx="${x - 20}" cy="${y - 4}" rx="18" ry="11"/></g>`; } }
  s += `<path d="M0 210 Q90 120 190 200 T390 190 T590 175 T800 200 V${H} H0Z" fill="${th.far}"/>
  <path d="M0 235 Q120 170 250 228 T520 215 T800 230 V${H} H0Z" fill="${th.hill}" opacity=".9"/>`;
  // Boden in Stufen
  for (let i = 0; i < 10; i++) { const x = T[i][0], y = T[i][1]; s += `<rect x="${x}" y="${y}" width="81" height="${H - y}" fill="url(#${id}d)"/><rect x="${x}" y="${y}" width="81" height="10" fill="${th.top}"/><path d="M${x} ${y + 10}h81" stroke="rgba(0,0,0,.18)" stroke-width="2"/>`; }
  // Büsche
  [[150, 0], [430, 1], [610, 0]].forEach(([x, k]) => { const y = groundY(T, x); s += `<g fill="${k ? th.hill : th.top}" stroke="rgba(0,0,0,.25)" stroke-width="2"><ellipse cx="${x}" cy="${y}" rx="22" ry="13"/><ellipse cx="${x + 18}" cy="${y - 4}" rx="16" ry="12"/></g>`; });
  // Startschild
  const ys = groundY(T, X0 - 30);
  s += `<g transform="translate(${X0 - 30} ${ys})"><rect x="-3" y="-44" width="6" height="44" fill="#7a4b26"/><rect x="-34" y="-70" width="68" height="30" rx="6" fill="#f7e2b5" stroke="#7a4b26" stroke-width="3"/><text x="0" y="-50" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="13" fill="#5a3516">${esc(fmt(g.startKg))} kg</text></g>`;
  // Münzen bei 25/50/75 %
  [.25, .5, .75].forEach((k, i) => {
    const x = X0 + (X1 - X0) * k, y = groundY(T, x) - 62, got = coinsGot > i;
    s += got ? `<g opacity=".35"><circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/></g>`
             : `<g class="coin"><circle cx="${x}" cy="${y}" r="12" fill="#ffd23f" stroke="#b07a00" stroke-width="3"/><path d="M${x} ${y - 6}v12" stroke="#b07a00" stroke-width="3" stroke-linecap="round"/></g>`;
  });
  // Zielfahne
  const yf = groundY(T, X1 + 10);
  s += `<g transform="translate(${X1 + 10} ${yf})"><rect x="-6" y="-10" width="16" height="10" fill="#555"/><rect x="0" y="-150" width="4" height="142" fill="#ddd" stroke="#888"/><circle cx="2" cy="-153" r="6" fill="#ffd23f" stroke="#b07a00" stroke-width="2"/>
    <path d="M4 -146 L52 -132 L4 -118Z" fill="#e8304a" stroke="#8a1020" stroke-width="2"/><text x="20" y="-128" font-family="system-ui,sans-serif" font-weight="800" font-size="9" fill="#fff">ZIEL</text>
    <rect x="-28" y="-196" width="62" height="26" rx="6" fill="#fff" stroke="#1b1b2b" stroke-width="2.4"/><text x="3" y="-178" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="13" fill="#1b1b2b">${esc(fmt(g.target))} kg</text></g>`;
  // Figur
  s += `<g id="lvHero"><g id="lvHeroIn" style="transform-box:fill-box;transform-origin:center bottom">${hero(face)}</g></g></svg>`;
  return { svg: s, T };
}
const heroX = p => X0 + (X1 - X0) * clamp(p, -.09, 1);

/* ---------- Darstellung ---------- */
let anim = 0;
function placeHero(T, x, walking) {
  const h = $("lvHero"); if (!h) return;
  h.setAttribute("transform", `translate(${x.toFixed(1)} ${groundY(T, x) - 26})`);
  // Auf schmalen Bildschirmen folgt die Kamera der Figur (Seitenansicht wie in einem Jump-'n'-Run)
  const sv = h.ownerSVGElement, narrow = (sv && sv.parentElement.clientWidth || 800) < 600;
  if (sv) sv.setAttribute("viewBox", narrow ? `${clamp(x - 190, 0, W - 470).toFixed(1)} 20 470 ${H - 20}` : `0 0 ${W} ${H}`);
  h.classList.toggle("walk", !!walking);
}
function show() {
  goals = get("track.goals", []) || [];
  const reachedNow = checkReached();
  const cur = current(), g = active();
  const done = goals.filter(x => x.reached), level = done.length + 1;
  renderMap(level);
  if (!cur) { $("lvScene").innerHTML = scene(1, { startKg: 0, target: 0 }, 0, "", 0).svg; $("lvHud").innerHTML = ""; overlayNeedWeight(); $("lvStats").innerHTML = ""; $("lvSay").textContent = ""; renderPhotos(); return; }
  if (!g) {
    const last = done[done.length - 1];
    $("lvScene").innerHTML = scene(Math.max(1, level - (last ? 1 : 0)), last || { startKg: cur.kg, target: cur.kg }, last ? 1 : 0, last ? "yay" : "", 3).svg;
    const T = terrain(Math.max(1, level - (last ? 1 : 0))); placeHero(T, heroX(last ? 1 : 0));
    if (reachedNow || true) { const h = $("lvHeroIn"); if (h) h.classList.add("jump"); }
    $("lvHud").innerHTML = last ? `<span>Level ${level - 1} geschafft!</span>` : `<span>Level 1</span>`;
    overlayNewGoal(last, cur);
    $("lvStats").innerHTML = ""; $("lvSay").textContent = last ? `Stark! Du hast ${fmt(Math.abs(last.endKg - last.startKg))} kg in ${days(last.start, last.reached)} Tagen geschafft.` : "";
    $("lvEdit").hidden = true; renderPhotos(); return;
  }
  $("lvOver").hidden = true; $("lvEdit").hidden = false;
  const p = prog(g, cur.kg), coins = [.25, .5, .75].filter(k => p >= k).length;
  const lastP = get("track.game.lastP", 0), lastLvl = get("track.game.lastLvl", level);
  const from = lastLvl === level ? lastP : 0, back = p < from - .005, fwd = p > from + .005;
  const face = back ? "sad" : p >= .75 || fwd ? "yay" : "";
  const sc = scene(level, g, p, face, coins);
  $("lvScene").innerHTML = sc.svg;
  const rest = Math.abs(g.target - cur.kg), down = g.target < g.startKg;
  $("lvHud").innerHTML = `<span>Level ${level} · ${THEMES[(level - 1) % THEMES.length].n} · ● ${coins}/3</span>`;
  const moved = Math.abs(cur.kg - (g.startKg + from * (g.target - g.startKg)));
  $("lvSay").textContent = back ? `Ups, ${fmt(moved)} kg zurück. Kein Problem, morgen geht's wieder nach vorne!`
    : fwd ? `Super, ${fmt(moved)} kg weiter! Noch ${fmt(rest)} kg bis zur Fahne.`
    : p <= 0 ? `Los geht's! Bis zur Fahne sind es ${fmt(rest)} kg ${down ? "weniger" : "mehr"}.` : `Noch ${fmt(rest)} kg bis zur Fahne. Weiter so!`;
  $("lvStats").innerHTML = `<div>Start<b>${esc(fmt(g.startKg))} kg</b>${esc(de(g.start))}</div><div>Jetzt<b>${esc(fmt(cur.kg))} kg</b>${esc(de(cur.date))}</div><div>Geschafft<b>${Math.round(clamp(p, 0, 1) * 100)} %</b>seit ${days(g.start, today())} Tagen</div>`;
  // Laufen von der letzten Position zur neuen
  cancelAnimationFrame(anim);
  const x0 = heroX(from), x1 = heroX(p), t0 = performance.now(), dur = clamp(Math.abs(x1 - x0) * 4, 0, 2200);
  const step = t => { const k = dur ? clamp((t - t0) / dur, 0, 1) : 1, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; placeHero(sc.T, x0 + (x1 - x0) * e, k < 1); if (k < 1) anim = requestAnimationFrame(step); };
  placeHero(sc.T, x0, true); anim = requestAnimationFrame(step);
  set("track.game.lastP", p); set("track.game.lastLvl", level);
  renderPhotos();
}
function renderMap(level) {
  const n = Math.max(level + 2, 5);
  let h = "";
  for (let i = 1; i <= n; i++) { if (i > 1) h += "<b></b>"; h += `<i class="${i < level ? "done" : i === level ? "cur" : ""}" title="Level ${i}">${i < level ? "✓" : i}</i>`; }
  $("lvMap").innerHTML = h;
  const c = $("lvMap").querySelector(".cur"); if (c) $("lvMap").scrollLeft = c.offsetLeft - 60;
}
function overlayNeedWeight() {
  $("lvOver").hidden = false;
  $("lvOver").innerHTML = `<div><h3>Bereit?</h3><p>Trag zuerst dein Gewicht ein, dann kannst du dein erstes Ziel setzen.</p><div class="btns"><button class="pri" id="lvGoW">Gewicht eintragen</button></div></div>`;
  $("lvGoW").onclick = () => window.TrackApp && TrackApp.view("body");
}
function overlayNewGoal(last, cur, edit) {
  const p = get("track.profile", {}) || {}, tw = num(p.tw);
  const sugg = edit ? edit.target : tw && Math.abs(tw - cur.kg) >= 1 && !last ? tw : r1(cur.kg + (last && last.target > last.startKg ? 3 : -5));
  $("lvOver").hidden = false;
  $("lvOver").innerHTML = `<div>
    <h3>${edit ? "Ziel ändern" : last ? `Level ${goals.filter(x => x.reached).length} geschafft! 🏁` : "Dein erstes Level"}</h3>
    <p>${edit ? "Neues Zielgewicht für dieses Level." : last ? `Setz jetzt dein nächstes Ziel. Es gilt ab heute, Start ist dein aktuelles Gewicht von ${esc(fmt(cur.kg))} kg.` : `Start ist dein aktuelles Gewicht von ${esc(fmt(cur.kg))} kg. Wohin willst du?`}</p>
    <label for="lvT">Zielgewicht (kg)</label><input id="lvT" type="number" inputmode="decimal" step="0.5" value="${esc(sugg)}">
    <p id="lvTMsg" style="margin:8px 0 0"></p>
    <div class="btns"><button class="pri" id="lvGo">${edit ? "Speichern" : "Los geht's"}</button>${edit ? `<button id="lvCancel">Abbrechen</button>` : ""}</div></div>`;
  const hint = () => { const t = num($("lvT").value); $("lvTMsg").textContent = !t ? "" : Math.abs(t - cur.kg) < .5 ? "Das Ziel ist zu nah an deinem Gewicht." : (t < cur.kg ? "Abnehmen: " + fmt(cur.kg - t) + " kg" : "Zunehmen: " + fmt(t - cur.kg) + " kg") + (Math.abs(t - cur.kg) > 10 ? ". Tipp: Kleinere Level (3–8 kg) machen mehr Spaß." : ""); };
  $("lvT").oninput = hint; hint();
  $("lvGo").onclick = () => {
    const t = num($("lvT").value), base = edit ? edit.startKg : cur.kg;
    if (!t || t < 30 || t > 300) { $("lvTMsg").textContent = "Bitte ein Zielgewicht in kg eintragen."; return; }
    if (Math.abs(t - base) < .5) { $("lvTMsg").textContent = "Das Ziel ist zu nah an deinem Startgewicht."; return; }
    if (edit) { edit.target = t; saveGoals(); } else newGoal(t);
    if (window.TrackApp && !edit) { const pr = get("track.profile", {}) || {}; pr.tw = t; set("track.profile", pr); }
    show();
  };
  if (edit) $("lvCancel").onclick = () => show();
}
$("lvEdit").onclick = () => { const g = active(), c = current(); if (g && c) overlayNewGoal(null, c, g); };

/* ---------- Fotos pro Level ---------- */
let dbP = null;
function db() { if (!dbP) dbP = new Promise((res, rej) => { const r = indexedDB.open("track-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); return dbP; }
async function tx(fn, rw) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction("photos", rw ? "readwrite" : "readonly"); const s = t.objectStore("photos"); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); }
const urls = [];
function levelOf(date) {
  // Foto gehört zum Level, in dessen Zeitraum es liegt (vor dem ersten Ziel: Level 1)
  for (let i = 0; i < goals.length; i++) { const g = goals[i]; if (!g.reached || date <= g.reached) return i + 1; }
  return goals.length + 1;
}
let addTo = null;
async function renderPhotos() {
  let list = [];
  try { list = (await tx(s => s.getAll())) || []; } catch (e) { $("lvPhotos").innerHTML = `<p class="hint">Fotos können in diesem Browser nicht gespeichert werden.</p>`; return; }
  urls.splice(0).forEach(u => URL.revokeObjectURL(u));
  const u = p => { const x = URL.createObjectURL(p.blob); urls.push(x); return x; };
  const n = Math.max(1, goals.length + (active() ? 0 : 1));
  const cur = goals.filter(x => x.reached).length + 1;
  let h = "";
  for (let lv = n; lv >= 1; lv--) {
    const g = goals[lv - 1], ph = list.filter(p => (p.level || levelOf(p.date)) === lv).sort((a, b) => a.date < b.date ? -1 : 1);
    const info = g ? `${fmt(g.startKg)} → ${fmt(g.target)} kg${g.reached ? " · geschafft am " + de(g.reached) : ""}` : "noch kein Ziel";
    h += `<div class="lv-lvl"><h3>Level ${lv}${lv === cur ? " (jetzt)" : ""} <small>${esc(info)}</small></h3><div class="lv-ph">
      <button class="add" data-add="${lv}">+ Foto</button>
      ${ph.map(p => `<figure><img src="${u(p)}" data-big="1" alt="Foto vom ${esc(de(p.date))}"><figcaption>${esc(de(p.date))}</figcaption><button class="x" data-del="${esc(p.id)}" aria-label="Foto löschen">×</button></figure>`).join("")}
    </div></div>`;
  }
  $("lvPhotos").innerHTML = h;
}
$("lvPhotos").addEventListener("click", async e => {
  const t = e.target;
  if (t.dataset.add) { addTo = +t.dataset.add; $("lvFile").click(); return; }
  if (t.dataset.del) { if (t.dataset.sure) { await tx(s => s.delete(t.dataset.del), true); renderPhotos(); } else { t.dataset.sure = 1; t.textContent = "?"; t.style.background = "#c0392b"; } return; }
  if (t.dataset.big) { const d = document.createElement("div"); d.className = "lv-big"; d.innerHTML = `<img src="${t.src}" alt="">`; d.onclick = () => d.remove(); sec.appendChild(d); }
});
$("lvFile").onchange = async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => createImageBitmap(f));
    const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .84));
    const g = goals[(addTo || 1) - 1], date = g && g.reached && (addTo || 1) < goals.filter(x => x.reached).length + 1 ? g.reached : today();
    await tx(s => s.put({ id: "p" + Date.now().toString(36), date, level: addTo || 1, blob }), true);
    renderPhotos();
  } catch (err) { console.error(err); $("lvPhotos").insertAdjacentHTML("afterbegin", `<p class="msg err">Das Foto konnte nicht gespeichert werden.</p>`); }
};
window.TrackGame = { goals: () => goals.slice(), active };
})();
