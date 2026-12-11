/* Level-Spiel: Deine Ziele als Jump-'n'-Run-Level. Ziel erreicht = Level geschafft, danach neues Ziel ab diesem Tag.
   Die Spielfigur läuft nach deiner Kalorien-Bilanz: Abnehmen = Defizit sammeln, Zunehmen = Überschuss sammeln
   (1 kg Körperfett ≈ 7.700 kcal = 1 Level). Jeder fertige Tag mit Tagebuch-Einträgen zählt: Verbrauch (Bedarf) minus Gegessenes.
   Fortschrittsfotos sind ein eigener Bereich und bleiben auf dem Gerät (IndexedDB "track-photos").
   Daten: localStorage "track.goals" = [{id, start, startKg, target, reached, endKg, kcal}] */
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
const int = n => Math.round(n).toLocaleString("de-DE");
const KG = 7700, LV = 7700; // 7.700 kcal ≈ 1 kg Körperfett = 1 Level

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
#v-level .lv-av{margin-top:12px;border:1px solid var(--line);border-radius:14px;padding:10px 12px}
#v-level .lv-av summary{font-weight:700;cursor:pointer}
#v-level .lv-avbox{display:flex;gap:14px;align-items:center;margin-top:10px;flex-wrap:wrap}
#v-level .lv-avbox svg{width:96px;height:96px;flex:none;background:linear-gradient(#8fd3f7,#c9eefc);border-radius:14px}
#v-level #lvAvOpts{flex:1 1 200px;display:grid;gap:10px}
#v-level .lv-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:13px;color:var(--mute)}
#v-level .lv-row>span{flex:0 0 100%;font-weight:600}
#v-level .lv-row button{min-height:34px;padding:4px 12px;border-radius:999px;font-size:14px}
#v-level .lv-row button[aria-pressed="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
#v-level .lv-row .sw{width:32px;height:32px;min-height:0;padding:0;border-radius:50%;border:2px solid rgba(0,0,0,.2)}
#v-level .lv-row .sw[aria-pressed="true"]{box-shadow:0 0 0 3px var(--bg),0 0 0 5px var(--ink);background:inherit}
#v-level .lv-today{margin:6px 0 0;font-size:13px;color:var(--mute)}
#v-level .lv-addrow{display:flex;gap:8px;align-items:end;flex-wrap:wrap}
#v-level .lv-addrow>div{flex:1 1 140px}
#v-level .lv-vs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0 4px}
#v-level .lv-vs figure{margin:0;text-align:center;font-size:13px;color:var(--mute)}
#v-level .lv-vs img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px;display:block;cursor:zoom-in}
#v-level .lv-vs b{display:block;color:var(--ink)}
#v-level .lv-ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;margin-top:10px}
#v-level .lv-ph figure{margin:0;text-align:center;font-size:12px;color:var(--mute);position:relative}
#v-level .lv-ph img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:10px;display:block;cursor:zoom-in}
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
  <p class="lv-today" id="lvToday"></p>
  <div class="lv-map" id="lvMap" aria-label="Levelkarte"></div>
  <div class="lv-stats" id="lvStats"></div>
  <div class="btns"><button id="lvEdit">Ziel ändern</button></div>
  <details class="lv-av" id="lvAv"><summary>Deine Spielfigur anpassen</summary><div class="lv-avbox"><svg id="lvAvPrev" viewBox="-34 -36 68 66" aria-hidden="true"></svg><div id="lvAvOpts"></div></div></details>
  <details style="margin-top:10px"><summary>So funktioniert das Spiel</summary>
    <p>Jedes Level sind 7.700 kcal, das entspricht ungefähr 1 kg Körperfett. Du gibst ein Zielgewicht ein, und die App rechnet aus, wie viele Level das sind (5 kg = 5 Level = 38.500 kcal). Willst du abnehmen, sammelst du Defizit: jeder Tag, an dem du weniger isst als du verbrauchst, bringt deine Figur nach vorne. Willst du zunehmen, sammelst du Überschuss: jeder Tag, an dem du mehr isst als du verbrauchst, bringt sie nach vorne. Isst du in die falsche Richtung, läuft sie zurück.</p>
    <p>Gezählt werden fertige Tage mit Einträgen im Tagebuch, der heutige Tag also erst ab morgen. Tage ohne Einträge zählen nicht. Deinen Verbrauch nimmt die App aus „Mein Bedarf“. Unterwegs liegen Münzen bei 25, 50 und 75 %. An jeder Fahne ist ein Level geschafft. Hast du alle Level bis zu deinem Ziel geschafft, setzt du ab diesem Tag ein neues Ziel.</p>
  </details>
</div>
<div class="card">
  <h2>Fortschrittsfotos</h2>
  <p class="hint" style="margin-top:0">Mach regelmäßig ein Foto, am besten immer gleiche Pose und gleiches Licht. Die Fotos bleiben nur auf diesem Handy und werden nicht hochgeladen.</p>
  <div class="lv-addrow"><div><label for="lvPDate">Datum</label><input id="lvPDate" type="date"></div><button class="pri" id="lvPAdd">+ Foto hinzufügen</button></div>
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
addEventListener("storage", e => { if (!sec.hidden && /^track\.(entries|profile|activity)/.test(e.key || "")) show(); });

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
// Tagesverbrauch wie in „Mein Bedarf“ (Mifflin-St-Jeor bzw. Katch-McArdle mit KFA × Aktivität, mit Sport-Modus + aktive kcal)
function burnFn() {
  const p = get("track.profile", {}) || {}, c = current();
  const w = (c && c.kg) || num(p.wgt), h = num(p.hgt), a = num(p.age), bf = num(p.bf);
  if (!w || !h || !a) return null;
  const sport = !!get("track.sportMode", false), pal = sport ? 1.2 : (num(p.pal) || 1.2);
  const bmr = bf > 0 && bf < 60 ? 370 + 21.6 * w * (1 - bf / 100) : 10 * w + 6.25 * h - 5 * a + (p.sex === "w" ? -161 : 5);
  const act = sport ? (get("track.activity", {}) || {}) : {};
  return d => bmr * pal + (sport && act[d] ? num(act[d].active) || 0 : 0);
}
const down = g => g.target < g.startKg;
const need = g => Math.abs(g.target - g.startKg) * KG;
const addDay = (s, n) => { const [y, m, d] = s.split("-").map(Number), x = new Date(y, m - 1, d + n); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
// Bilanz seit Zielstart: jeder fertige Tag mit Einträgen zählt (Defizit beim Abnehmen, Überschuss beim Zunehmen)
function balance(g, burn) {
  const eat = {};
  (get("track.entries", []) || []).forEach(e => { if (e && e.date >= g.start) eat[e.date] = (eat[e.date] || 0) + (+e.kcal || 0); });
  const sign = down(g) ? 1 : -1, t = today(), end = g.reached || t;
  let sum = 0, counted = 0, missing = 0;
  for (let d = g.start; d < end; d = addDay(d, 1)) {
    if (eat[d] > 0) { sum += sign * (burn(d) - eat[d]); counted++; } else missing++;
  }
  const todayEat = eat[t] || 0, todayVal = sign * (burn(t) - todayEat);
  return { sum, counted, missing, todayEat, todayVal, burnToday: burn(t) };
}
function newGoal(target, start) {
  const c = current(); if (!c) return;
  goals.push({ id: "g" + Date.now().toString(36), start: start || today(), startKg: c.kg, target, reached: null });
  saveGoals();
}
// Ziel erreicht, sobald die gesammelte Bilanz die nötigen kcal erreicht
function checkReached(burn) {
  const g = active(); if (!g || !burn) return null;
  const b = balance(g, burn);
  if (b.sum >= need(g)) { const c = current(); g.reached = today(); g.endKg = c ? c.kg : g.target; g.kcal = Math.round(b.sum); saveGoals(); return g; }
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
const SKIN = [["#ffe0c4", "hell"], ["#f5c69a", "hell-mittel"], ["#d9a06b", "mittel"], ["#a8693d", "dunkel-mittel"], ["#6b4024", "dunkel"]];
const HAIR = [["#1f1a17", "schwarz"], ["#5a3519", "braun"], ["#e2b84f", "blond"], ["#b8441e", "rot"], ["#c9c9c9", "grau"]];
function avatar() {
  const a = get("track.avatar", null) || {}, sex = a.sex || ((get("track.profile", {}) || {}).sex === "w" ? "w" : "m");
  return { sex, skin: a.skin ?? 1, hair: a.hair ?? 1, style: a.style || (sex === "w" ? "lang" : "kurz") };
}
const shade = (hex, k) => "#" + [1, 3, 5].map(i => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, "0")).join("");
function hero(face, av) {
  // Eigene Figur: kleine Sportfigur, Junge oder Mädchen, mit Hautfarbe, Haarfarbe und Frisur nach Wahl
  av = av || avatar();
  const sk = SKIN[av.skin][0], hr = HAIR[av.hair][0], hd = shade(hr, .72), O = `stroke="#1b1b2b" stroke-width="2.2" stroke-linejoin="round"`;
  const w = av.sex === "w", shirt = w ? "#e8306f" : "#2b7fd9", pants = w ? "#3b2a6b" : "#1f3b73";
  const mouth = face === "sad" ? `<path d="M-4,-3 q4,-4 8,0" fill="none" stroke="#2b1d16" stroke-width="2" stroke-linecap="round"/>` : face === "yay" ? `<path d="M-5,-5 q5,8 10,0 z" fill="#2b1d16"/>` : `<path d="M-4,-4 q4,4 8,0" fill="none" stroke="#2b1d16" stroke-width="2" stroke-linecap="round"/>`;
  const back = av.style === "lang" ? `<path d="M-15,-14 q-3,18 -1,30 q15,4 32,0 q2,-12 -1,-30z" fill="${hr}" ${O}/>` : "";
  const top = av.style === "lang"
    ? `<path d="M-15,-12 q0,-17 15,-17 q15,0 15,17 q-6,-9 -15,-9 q-4,6 -15,9z" fill="${hr}" ${O}/><path d="M-6,-24 q6,-3 12,0" stroke="${hd}" stroke-width="1.6" fill="none"/>`
    : `<path d="M-14.5,-11 q-1,-18 14.5,-18 q15,0 14.5,18 q-4,-8 -9,-8 l-2,4 l-3,-5 q-8,0 -15,9z" fill="${hr}" ${O}/>`;
  return `${back}<g class="lv-legs"><rect x="-9" y="14" width="7" height="8" fill="${pants}" ${O}/><rect x="2" y="14" width="7" height="8" fill="${pants}" ${O}/>
    <path d="M-13,26 h11 v-5 h-8 q-3,0 -3,5z M2,26 h11 q0,-5 -3,-5 h-8z" fill="#fff" ${O}/></g>
    <path d="M-10,2 q10,-4 20,0 l1,${w ? 14 : 13} h-22z" fill="${shirt}" ${O}/>${w ? `<path d="M-11,13 h22 l2,4 h-26z" fill="${shirt}" ${O}/>` : ""}
    <path d="M-10,4 q-8,3 -9,11 M10,4 q8,3 9,11" fill="none" stroke="#1b1b2b" stroke-width="7.5" stroke-linecap="round"/><path d="M-10,4 q-8,3 -9,11 M10,4 q8,3 9,11" fill="none" stroke="${sk}" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="-19" cy="15" r="3.4" fill="${sk}" ${O}/><circle cx="19" cy="15" r="3.4" fill="${sk}" ${O}/>
    <circle cx="0" cy="-12" r="15" fill="${sk}" ${O}/>
    <circle cx="-15" cy="-11" r="3" fill="${sk}" ${O}/><circle cx="15" cy="-11" r="3" fill="${sk}" ${O}/>
    ${top}
    <path d="M-14.5,-15 q14.5,-6 29,0 v4.5 q-14.5,-5 -29,0z" fill="#e8304a" stroke="#1b1b2b" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M14,-14 l8,-4 l-1.5,6.5z" fill="#e8304a" stroke="#1b1b2b" stroke-width="1.6" stroke-linejoin="round"/>
    <ellipse cx="-5.5" cy="-8" rx="3" ry="3.8" fill="#fff"/><ellipse cx="5.5" cy="-8" rx="3" ry="3.8" fill="#fff"/>
    <circle cx="-5" cy="-7.4" r="1.8" fill="#1b1b2b"/><circle cx="6" cy="-7.4" r="1.8" fill="#1b1b2b"/>
    ${w ? `<path d="M-8.5,-12 l-2,-2 M8.5,-12 l2,-2" stroke="#1b1b2b" stroke-width="1.4" stroke-linecap="round"/>` : ""}
    <ellipse cx="-10" cy="-3" rx="2.8" ry="1.6" fill="#ff5f6d" opacity=".55"/><ellipse cx="10" cy="-3" rx="2.8" ry="1.6" fill="#ff5f6d" opacity=".55"/>
    <g transform="translate(0 2)">${mouth}</g>`;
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
  s += `<g transform="translate(${X0 - 30} ${ys})"><rect x="-3" y="-44" width="6" height="44" fill="#7a4b26"/><rect x="-34" y="-70" width="68" height="30" rx="6" fill="#f7e2b5" stroke="#7a4b26" stroke-width="3"/><text x="0" y="-50" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="13" fill="#5a3516">START</text></g>`;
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
    ${g.top||g.sub?`<rect x="-44" y="-206" width="92" height="38" rx="7" fill="#fff" stroke="#1b1b2b" stroke-width="2.4"/>`:""}<text x="2" y="-189" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="13" fill="#1b1b2b">${esc(g.top)}</text><text x="2" y="-175" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="10" fill="#555">${esc(g.sub)}</text></g>`;
  // Figur
  s += `<g id="lvHero"><g id="lvHeroIn" data-face="${face || ""}" style="transform-box:fill-box;transform-origin:center bottom">${hero(face)}</g></g></svg>`;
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
  const burn = burnFn();
  checkReached(burn);
  const cur = current(), g = active();
  const done = goals.filter(x => x.reached), doneK = done.reduce((s, x) => s + need(x), 0);
  renderPhotos(); $("lvToday").textContent = "";
  const lvOf = t => Math.floor(Math.max(0, t) / LV + 1e-9) + 1;
  if (!cur) { renderMap(1, 3); $("lvScene").innerHTML = scene(1, { top: "", sub: "" }, 0, "", 0).svg; $("lvHud").innerHTML = ""; overlayNeed("Trag zuerst dein Gewicht ein, dann kannst du dein erstes Ziel setzen.", "Gewicht eintragen", "body"); $("lvStats").innerHTML = ""; $("lvSay").textContent = ""; $("lvEdit").hidden = true; return; }
  if (!g) {
    const last = done[done.length - 1], lv = last ? Math.max(1, Math.ceil(doneK / LV - 1e-9)) : 1;
    renderMap(last ? lv + 1 : 1, last ? lv + 1 : 3);
    $("lvScene").innerHTML = scene(lv, { top: last ? `${fmt(last.target)} kg` : "", sub: last ? "Ziel!" : "" }, last ? 1 : 0, last ? "yay" : "", last ? 3 : 0).svg;
    placeHero(terrain(lv), heroX(last ? 1 : 0));
    if (last) { const h = $("lvHeroIn"); if (h) h.classList.add("jump"); }
    $("lvHud").innerHTML = last ? `<span>Ziel erreicht!</span>` : `<span>Level 1</span>`;
    overlayNewGoal(last, cur);
    $("lvStats").innerHTML = "";
    $("lvSay").textContent = last ? `Stark! Du hast ${fmt(Math.abs(last.target - last.startKg))} kg Ziel geschafft: ${int(last.kcal || need(last))} kcal ${down(last) ? "Defizit" : "Überschuss"} in ${Math.max(1, days(last.start, last.reached))} Tagen.` : "";
    $("lvEdit").hidden = true; set("track.game.lastT", doneK); return;
  }
  $("lvEdit").hidden = false;
  const goalEnd = Math.ceil((doneK + need(g)) / LV - 1e-9);
  if (!burn) {
    const lv = lvOf(doneK); renderMap(lv, goalEnd);
    $("lvScene").innerHTML = scene(lv, { top: `Level ${lv}`, sub: `${int(LV)} kcal` }, 0, "", 0).svg; placeHero(terrain(lv), heroX(0));
    $("lvHud").innerHTML = `<span>Level ${lv}</span>`; $("lvStats").innerHTML = ""; $("lvSay").textContent = "";
    overlayNeed("Für die Kalorien-Bilanz braucht die App deinen Verbrauch. Füll dafür Alter, Größe und Gewicht in „Mein Bedarf“ aus.", "Bedarf ausfüllen", "need");
    return;
  }
  $("lvOver").hidden = true;
  const b = balance(g, burn), lose = down(g), word = lose ? "Defizit" : "Überschuss";
  const total = Math.max(doneK, doneK + b.sum), level = Math.min(lvOf(total), goalEnd);
  const lvStart = (level - 1) * LV, lvLen = Math.min(LV, doneK + need(g) - lvStart);
  const p = (total - lvStart) / lvLen, coins = [.25, .5, .75].filter(k => p >= k).length;
  renderMap(level, goalEnd);
  const lastT = get("track.game.lastT", total);
  const from = lastT < lvStart ? 0 : lastT > lvStart + lvLen ? 1 : (lastT - lvStart) / lvLen;
  const back = total < lastT - 5, fwd = total > lastT + 5, moved = Math.abs(total - lastT);
  const face = back ? "sad" : p >= .75 || fwd ? "yay" : "";
  const sc = scene(level, { top: level === goalEnd ? `${fmt(g.target)} kg` : `Level ${level}`, sub: level === goalEnd ? "Ziel" : `${int(lvLen)} kcal` }, p, face, coins);
  $("lvScene").innerHTML = sc.svg;
  const rest = Math.max(0, lvStart + lvLen - total), left = goalEnd - level;
  $("lvHud").innerHTML = `<span>Level ${level} · ${THEMES[(level - 1) % THEMES.length].n} · ● ${coins}/3</span>`;
  const tail = left > 0 ? ` Danach noch ${left} ${left === 1 ? "Level" : "Level"} bis zu deinem Ziel von ${fmt(g.target)} kg.` : ` Das ist das letzte Level bis zu deinem Ziel von ${fmt(g.target)} kg.`;
  $("lvSay").textContent = (back ? `Ups, ${int(moved)} kcal zurück, weil du ${lose ? "mehr" : "weniger"} gegessen als verbraucht hast. Kein Problem, morgen geht's wieder nach vorne!`
    : fwd ? `Super, ${int(moved)} kcal weiter! Noch ${int(rest)} kcal ${word} bis zur Fahne.`
    : b.counted === 0 && total === doneK ? `Los geht's! Ein Level sind ${int(LV)} kcal ${word} (1 kg). Trag dein Essen im Tagebuch ein.`
    : `Noch ${int(rest)} kcal ${word} bis zur Fahne. Weiter so!`) + (back ? "" : tail);
  const tv = Math.round(b.todayVal);
  $("lvToday").textContent = (b.todayEat ? `Heute bisher: ${int(b.todayEat)} von ${int(b.burnToday)} kcal gegessen, das wären ${tv >= 0 ? "+" : "−"}${int(Math.abs(tv))} kcal. Zählt ab morgen.` : `Heute noch nichts eingetragen. Der Tag zählt ab morgen, wenn du dein Essen einträgst.`)
    + (b.missing ? ` ${b.missing} ${b.missing === 1 ? "Tag" : "Tage"} ohne Einträge ${b.missing === 1 ? "zählt" : "zählen"} nicht.` : "");
  $("lvStats").innerHTML = `<div>Dieses Level<b>${int(Math.max(0, total - lvStart))}</b>von ${int(lvLen)} kcal</div><div>Ziel ${esc(fmt(g.target))} kg<b>${b.sum < 0 ? "−" : ""}${int(Math.abs(b.sum))}</b>von ${int(need(g))} kcal</div><div>Bis zum Ziel<b>${left + 1} ${left ? "Level" : "Level"}</b>${b.counted} ${b.counted === 1 ? "Tag" : "Tage"} gezählt</div>`;
  // Laufen von der letzten Position zur neuen
  cancelAnimationFrame(anim);
  const x0 = heroX(from), x1 = heroX(p), t0 = performance.now(), dur = clamp(Math.abs(x1 - x0) * 4, 0, 2200);
  const step = t => { const k = dur ? clamp((t - t0) / dur, 0, 1) : 1, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; placeHero(sc.T, x0 + (x1 - x0) * e, k < 1); if (k < 1) anim = requestAnimationFrame(step); };
  placeHero(sc.T, x0, true); anim = requestAnimationFrame(step);
  if (fwd && lvOf(lastT) < level) { const h = $("lvHeroIn"); if (h) h.classList.add("jump"); }
  set("track.game.lastT", total);
}
function renderMap(level, goalEnd) {
  const n = Math.max(level + 1, goalEnd || 0, 3);
  let h = "";
  for (let i = 1; i <= n; i++) { if (i > 1) h += "<b></b>"; h += `<i class="${i < level ? "done" : i === level ? "cur" : ""}" title="Level ${i}${i === goalEnd ? " (Ziel)" : ""}">${i < level ? "✓" : i === goalEnd && i !== level ? "🏁" : i}</i>`; }
  $("lvMap").innerHTML = h;
  const c = $("lvMap").querySelector(".cur"); if (c) $("lvMap").scrollLeft = c.offsetLeft - 60;
}
function overlayNeed(text, btn, view) {
  $("lvOver").hidden = false;
  $("lvOver").innerHTML = `<div><h3>Bereit?</h3><p>${esc(text)}</p><div class="btns"><button class="pri" id="lvGoW">${esc(btn)}</button></div></div>`;
  $("lvGoW").onclick = () => window.TrackApp && TrackApp.view(view);
}
function overlayNewGoal(last, cur, edit) {
  const p = get("track.profile", {}) || {}, tw = num(p.tw);
  const sugg = edit ? edit.target : tw && Math.abs(tw - cur.kg) >= 1 && !last ? tw : r1(cur.kg + (last && last.target > last.startKg ? 3 : -5));
  $("lvOver").hidden = false;
  $("lvOver").innerHTML = `<div>
    <h3>${edit ? "Ziel ändern" : last ? "Ziel geschafft! 🏁" : "Dein erstes Ziel"}</h3>
    <p>${edit ? "Neues Zielgewicht." : last ? `Setz jetzt dein nächstes Ziel. Es gilt ab heute, Start ist dein aktuelles Gewicht von ${esc(fmt(cur.kg))} kg.` : `Start ist dein aktuelles Gewicht von ${esc(fmt(cur.kg))} kg. Wohin willst du?`}</p>
    <label for="lvT">Zielgewicht (kg)</label><input id="lvT" type="number" inputmode="decimal" step="0.5" value="${esc(sugg)}">
    <p id="lvTMsg" style="margin:8px 0 0"></p>
    <div class="btns"><button class="pri" id="lvGo">${edit ? "Speichern" : "Los geht's"}</button>${edit ? `<button id="lvCancel">Abbrechen</button>` : ""}</div></div>`;
  const hint = () => { const t = num($("lvT").value), b0 = edit ? edit.startKg : cur.kg, d = t ? Math.abs(t - b0) : 0; $("lvTMsg").textContent = !t ? "" : d < .5 ? "Das Ziel ist zu nah an deinem Gewicht." : (t < b0 ? "Abnehmen: " + fmt(d) + " kg = " + Math.ceil(d - 1e-9) + " Level = " + int(d * KG) + " kcal Defizit" : "Zunehmen: " + fmt(d) + " kg = " + Math.ceil(d - 1e-9) + " Level = " + int(d * KG) + " kcal Überschuss") + (d > 10 ? ". Tipp: Kleinere Ziele (3–8 kg) machen mehr Spaß." : "."); };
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
function renderAvatar() {
  const a = avatar(), b = (k, v, label, pressed, sw) => `<button type="button" class="${sw ? "sw" : ""}" data-k="${k}" data-v="${v}" aria-pressed="${pressed}" aria-label="${esc(label)}"${sw ? ` style="background:${sw}"` : ""}>${sw ? "" : esc(label)}</button>`;
  $("lvAvPrev").innerHTML = hero("yay", a);
  $("lvAvOpts").innerHTML = `<div class="lv-row"><span>Figur</span>${b("sex", "m", "Junge", a.sex === "m")}${b("sex", "w", "Mädchen", a.sex === "w")}</div>
    <div class="lv-row"><span>Haut</span>${SKIN.map((c, i) => b("skin", i, "Hautfarbe " + c[1], a.skin === i, c[0])).join("")}</div>
    <div class="lv-row"><span>Haare</span>${HAIR.map((c, i) => b("hair", i, "Haarfarbe " + c[1], a.hair === i, c[0])).join("")}</div>
    <div class="lv-row"><span>Frisur</span>${b("style", "kurz", "Kurz", a.style === "kurz")}${b("style", "lang", "Lang", a.style === "lang")}</div>`;
}
$("lvAvOpts").addEventListener("click", e => {
  const t = e.target.closest("button[data-k]"); if (!t) return;
  const a = avatar(), k = t.dataset.k, v = t.dataset.v;
  if (k === "sex") { a.sex = v; a.style = v === "w" ? "lang" : "kurz"; } else a[k] = k === "style" ? v : +v;
  set("track.avatar", a); renderAvatar();
  const h = $("lvHeroIn"); if (h) h.innerHTML = hero(h.dataset.face || "", a);
});
$("lvAv").addEventListener("toggle", () => { if ($("lvAv").open) renderAvatar(); });
$("lvEdit").onclick = () => { const g = active(), c = current(); if (g && c) overlayNewGoal(null, c, g); };

/* ---------- Fortschrittsfotos (eigener Bereich, unabhängig vom Spiel) ---------- */
let dbP = null;
function db() { if (!dbP) dbP = new Promise((res, rej) => { const r = indexedDB.open("track-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); return dbP; }
async function tx(fn, rw) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction("photos", rw ? "readwrite" : "readonly"); const s = t.objectStore("photos"); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); }
const urls = [];
async function renderPhotos() {
  if (!$("lvPDate").value) $("lvPDate").value = today();
  $("lvPDate").max = today();
  let list = [];
  try { list = (await tx(s => s.getAll())) || []; } catch (e) { $("lvPhotos").innerHTML = `<p class="hint">Fotos können in diesem Browser nicht gespeichert werden.</p>`; return; }
  urls.splice(0).forEach(u => URL.revokeObjectURL(u));
  const u = p => { const x = URL.createObjectURL(p.blob); urls.push(x); return x; };
  list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1);
  if (!list.length) { $("lvPhotos").innerHTML = `<p class="hint">Noch keine Fotos.</p>`; return; }
  let h = "";
  if (list.length >= 2) {
    const a = list[0], z = list[list.length - 1];
    h += `<div class="lv-vs"><figure><img src="${u(a)}" data-big="1" alt="Erstes Foto"><b>Vorher</b>${esc(de(a.date))}</figure><figure><img src="${u(z)}" data-big="1" alt="Neuestes Foto"><b>Jetzt</b>${esc(de(z.date))} · ${Math.max(0, days(a.date, z.date))} Tage später</figure></div>`;
  }
  h += `<div class="lv-ph">${list.slice().reverse().map(p => `<figure><img src="${u(p)}" data-big="1" alt="Foto vom ${esc(de(p.date))}"><figcaption>${esc(de(p.date))}</figcaption><button class="x" data-del="${esc(p.id)}" aria-label="Foto löschen">×</button></figure>`).join("")}</div>`;
  $("lvPhotos").innerHTML = h;
}
$("lvPAdd").onclick = () => $("lvFile").click();
$("lvPhotos").addEventListener("click", async e => {
  const t = e.target;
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
    const d = $("lvPDate").value && $("lvPDate").value <= today() ? $("lvPDate").value : today();
    await tx(s => s.put({ id: "p" + Date.now().toString(36), date: d, blob }), true);
    renderPhotos();
  } catch (err) { console.error(err); $("lvPhotos").insertAdjacentHTML("afterbegin", `<p class="msg err">Das Foto konnte nicht gespeichert werden.</p>`); }
};
window.TrackGame = { goals: () => goals.slice(), active };
})();
