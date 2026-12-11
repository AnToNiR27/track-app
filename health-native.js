/* Apple Health und Apple Watch.
   1) Gratis, ohne App Store: Ein iPhone-Kurzbefehl liest die Werte aus Apple Health und kopiert sie
      (oder öffnet den Link …/#health?steps=…). In der App tippt man „Aus Kurzbefehl einfügen“.
      Format: steps=8234&kcal=420&km=5,2&ex=35&hr=78&max=151&rest=58  (alle Felder optional, date=YYYY-MM-DD optional)
   2) In der echten iPhone-App (Capacitor + @capgo/capacitor-health) automatisch bei jedem Öffnen (letzte 14 Tage).
   Die Apple Watch speichert ihre Daten in Apple Health, deshalb kommen Training und Puls auf beiden Wegen mit.
   Speichert:
   localStorage "track.activity" = { "YYYY-MM-DD": {steps, active, km, exMin, src:"Apple Health", at} }
   localStorage "track.workouts" = [{ id, date, type, min, kcal, km, source, hk:true }]  (nur App; eigene Einträge bleiben)
   localStorage "track.heart"    = { "YYYY-MM-DD": {avg, min, max, rest} }  (Puls in Schlägen pro Minute)
   Danach feuert es das Event "track:activity". API: window.TrackHealthKit.{sync(), apply(text), paste()} */
(() => {
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const pad = n => String(n).padStart(2, "0");
const ds = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const int = n => Math.round(n).toLocaleString("de-DE"), fmt1 = n => (Math.round(n * 10) / 10).toLocaleString("de-DE");
// iCloud-Link des fertigen Kurzbefehls „Nuvio“ (in Kurzbefehle: Teilen → iCloud-Link kopieren). Leer = nur Anleitung zum Selbstbauen.
const SHORTCUT_URL = window.NUVIO_SHORTCUT_URL || "";
const Cap = window.Capacitor;
const NATIVE = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.Health);
let lastMsg = "";

/* ---------- Zahlen aus dem Kurzbefehl lesen (deutsch oder englisch formatiert) ---------- */
const whole = v => { const s = String(v ?? "").trim().split(/[,]/)[0].replace(/[^\d]/g, ""); return s ? +s : 0; };   // „8.234“ → 8234
const dec = v => { let s = String(v ?? "").trim().replace(/\s/g, "").replace(/[^\d.,]/g, ""); if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); return parseFloat(s) || 0; };                       // „5,23“ → 5.23

function apply(text, how) {
  let s = String(text || "").trim();
  const i = s.indexOf("?"); if (/^https?:|#health/.test(s) && i >= 0) s = s.slice(i + 1);
  s = s.replace(/^nuvio[:|]?/i, "").replace(/[|;\n]/g, "&");
  const q = new URLSearchParams(s);
  const steps = whole(q.get("steps")), kcal = whole(q.get("kcal")), km = dec(q.get("km")), ex = whole(q.get("ex")),
    hr = whole(q.get("hr")), max = whole(q.get("max")), rest = whole(q.get("rest"));
  if (!steps && !kcal && !km && !ex && !hr && !rest) return false;
  const d = /^\d{4}-\d\d-\d\d$/.test(q.get("date") || "") ? q.get("date") : ds(new Date());
  if (steps || kcal || km || ex) {
    const all = get("track.activity", {}) || {}, old = all[d] || {};
    all[d] = { steps: steps || old.steps || 0, active: kcal || old.active || 0, km: Math.round((km || old.km || 0) * 100) / 100, exMin: ex || old.exMin || 0, src: "Apple Health", at: Date.now() };
    set("track.activity", all);
  }
  if (hr || rest || max) {
    const heart = get("track.heart", {}) || {}, h = heart[d] = heart[d] || {};
    if (hr) h.avg = hr; if (max) h.max = max; if (rest) h.rest = rest;
    set("track.heart", heart);
  }
  set("track.healthSync", Date.now());
  lastMsg = "Übernommen: " + [steps && int(steps) + " Schritte", kcal && int(kcal) + " kcal", km && fmt1(km) + " km", ex && ex + " Min. Training", hr && "Puls " + hr, rest && "Ruhepuls " + rest].filter(Boolean).join(", ") + ".";
  dispatchEvent(new CustomEvent("track:activity", { detail: { source: "Apple Health", how } }));
  render();
  return true;
}

async function paste() {
  let t = "";
  try { t = await navigator.clipboard.readText(); } catch (e) { t = ""; }
  if (!t) t = prompt("Füge hier den Text aus dem Kurzbefehl ein:") || "";
  if (!apply(t, "paste")) { lastMsg = "In der Zwischenablage waren keine Apple-Health-Werte. Starte zuerst deinen Kurzbefehl „Nuvio“."; render(); return false; }
  return true;
}

/* ---------- Karte auf der Startseite ---------- */
function render() {
  const anchor = document.getElementById("hMove") || document.querySelector("#v-home .htiles");
  let c = document.getElementById("hHeart");
  const d = ds(new Date()), h = (get("track.heart", {}) || {})[d], a = (get("track.activity", {}) || {})[d] || {};
  const fromHealth = a.src === "Apple Health";
  if (!anchor || (NATIVE && !h)) { if (c) c.remove(); return !!anchor; }
  if (!c) { c = document.createElement("div"); c.className = "card"; c.id = "hHeart"; c.addEventListener("click", onClick); }
  if (c.previousElementSibling !== anchor) anchor.after(c);
  const t = Math.round((Date.now() - (get("track.healthSync", 0) || 0)) / 60000);
  const ago = get("track.healthSync", 0) ? (t < 1 ? "gerade eben" : t < 120 ? "vor " + t + " Min." : "vor " + Math.round(t / 60) + " Std.") : "";
  const cell = (l, v) => `<div>${l}<b style="display:block;font-size:20px;color:var(--ink)">${v || "–"}</b></div>`;
  c.innerHTML = `<h2 style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">Apple Watch &amp; Health <small style="font:400 12.5px Inter,system-ui,sans-serif;color:var(--mute)">${esc(ago)}</small></h2>
    ${h || fromHealth ? `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:13px;color:var(--mute)">
      ${cell("Schritte", a.steps ? int(a.steps) : "")}${cell("Verbrannt", a.active ? int(a.active) + " kcal" : "")}
      ${cell("Training", a.exMin ? a.exMin + " min" : "")}${cell("Puls Ø / Ruhe", h ? (h.avg || "–") + " / " + (h.rest || "–") : "")}</div>` :
      `<p class="hint" style="margin:0">Hol dir Schritte, Kalorien, Training und Puls deiner Apple Watch mit einem kostenlosen Kurzbefehl.</p>`}
    ${NATIVE ? "" : `<div class="btns" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="pri" data-hk="paste">Aus Kurzbefehl einfügen</button>${SHORTCUT_URL && !get("track.hkInstalled", false) ? `<a class="btnlike" style="border:1px solid var(--line);text-decoration:none;color:var(--ink)" data-hk="install" href="${esc(SHORTCUT_URL)}" target="_blank" rel="noopener">Kurzbefehl installieren</a>` : ""}<button data-hk="help">Anleitung</button></div>`}
    ${lastMsg ? `<p class="hint" style="margin:8px 0 0">${esc(lastMsg)}</p>` : ""}`;
  return true;
}
function onClick(e) {
  const b = e.target.closest("[data-hk]"); if (!b) return;
  if (b.dataset.hk === "paste") paste().then(ok => { if (ok) set("track.hkInstalled", true); });
  if (b.dataset.hk === "install") set("track.hkInstalled", true);
  if (b.dataset.hk === "help") { window.TrackApp && TrackApp.view("need"); setTimeout(() => { const g = document.getElementById("hkGuide"); if (g) { g.open = true; g.closest("details:not(#hkGuide)") && (g.closest("details:not(#hkGuide)").open = true); g.scrollIntoView({ behavior: "smooth", block: "start" }); } }, 50); }
}
addEventListener("track:activity", () => setTimeout(render, 0));
addEventListener("track:view", e => { if (e.detail === "home") setTimeout(render, 0); });
if (!render()) { const mo = new MutationObserver(() => { if (document.querySelector("#v-home .htiles")) { mo.disconnect(); render(); } }); mo.observe(document.body, { childList: true, subtree: true }); }

/* Anleitung (Mein Bedarf): mit iCloud-Link zuerst „Installieren“ zeigen, Selbstbau-Anleitung einklappen */
function guide() {
  const g = document.getElementById("hkGuide"); if (!g || !SHORTCUT_URL || g.dataset.done) return;
  g.dataset.done = 1;
  const ol = g.querySelector("ol"); if (!ol) return;
  const box = document.createElement("div");
  box.innerHTML = `<p><b>Am einfachsten:</b> Fertigen Kurzbefehl mit einem Tipp übernehmen. Er liest nur deine eigenen Daten aus Apple Health.</p>
    <ol><li>Auf <b>„Kurzbefehl installieren“</b> tippen → in Kurzbefehle <b>„Kurzbefehl hinzufügen“</b>.</li>
    <li>Einmal ausführen und Apple Health den Zugriff <b>erlauben</b>.</li></ol>
    <div class="btns"><a class="btnlike pri" style="text-decoration:none" href="${esc(SHORTCUT_URL)}" target="_blank" rel="noopener">Kurzbefehl installieren</a></div>`;
  ol.before(box);
  const det = document.createElement("details"); det.innerHTML = "<summary>Lieber selbst bauen</summary>"; ol.before(det); det.appendChild(ol);
}
guide(); addEventListener("track:view", e => { if (e.detail === "need") guide(); });

/* Knopf in der Anleitung (Mein Bedarf) */
document.addEventListener("click", e => { if (e.target.closest("#hkPaste")) { paste().then(ok => { const m = document.getElementById("hkMsg"); if (m) m.textContent = lastMsg; }); } });

/* Link aus dem Kurzbefehl (…/#health?…), den index.html beim Start schon abgefangen hat */
if (window.__healthQ) { const s = window.__healthQ; window.__healthQ = null; if (apply(s, "link")) setTimeout(() => window.TrackApp && TrackApp.view("home"), 0); }

/* ---------- Echte iPhone-App: automatisch aus Apple Health ---------- */
const TYPES = { running: "Laufen", walking: "Gehen", cycling: "Radfahren", swimming: "Schwimmen", hiking: "Wandern", yoga: "Yoga",
  traditionalStrengthTraining: "Krafttraining", functionalStrengthTraining: "Funktionelles Training", highIntensityIntervalTraining: "HIIT",
  elliptical: "Crosstrainer", rowing: "Rudern", soccer: "Fußball", basketball: "Basketball", tennis: "Tennis", dance: "Tanzen",
  coreTraining: "Core-Training", pilates: "Pilates", boxing: "Boxen", stairClimbing: "Treppensteigen", mixedCardio: "Cardio", other: "Training" };
let busy = false;
async function sync(ask) {
  if (!NATIVE || busy) return; busy = true;
  const Health = Cap.Plugins.Health, DAYS = 14;
  try {
    const av = await Health.isAvailable();
    if (!av.available) return;
    const read = ["steps", "calories", "distance", "workouts", "heartRate", "restingHeartRate", "exerciseTime"];
    if (ask || get("track.healthAsked", 0) !== 2) { await Health.requestAuthorization({ read, write: [] }); set("track.healthAsked", 2); }
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (DAYS - 1));
    const end = new Date();
    const range = { startDate: start.toISOString(), endDate: end.toISOString(), bucket: "day" };
    const q = (t, agg) => Health.queryAggregated(Object.assign({ dataType: t, aggregation: agg }, range)).then(r => r.samples || []).catch(() => []);
    const [steps, kcal, dist, ex, hr, rest] = await Promise.all([q("steps", "sum"), q("calories", "sum"), q("distance", "sum"), q("exerciseTime", "sum"),
      q("heartRate", ["average", "min", "max"]), q("restingHeartRate", "average")]);
    const days = {}, day = s => ds(new Date(s.startDate));
    const put = (arr, key, f) => arr.forEach(s => { if (s.value == null) return; (days[day(s)] = days[day(s)] || {})[key] = f(s.value || 0); });
    put(steps, "steps", v => Math.round(v)); put(kcal, "active", v => Math.round(v)); put(dist, "km", v => Math.round(v / 10) / 100); put(ex, "exMin", v => Math.round(v));
    const all = get("track.activity", {}) || {};
    for (const d in days) {
      const a = days[d], old = all[d];
      if (!a.steps && !a.active && !a.km) continue;
      if (old && old.src === "manuell" && d !== ds(new Date())) continue; // eigene Einträge vergangener Tage nicht überschreiben
      all[d] = { steps: a.steps || 0, active: a.active || 0, km: a.km || 0, exMin: a.exMin || 0, src: "Apple Health", at: Date.now() };
    }
    set("track.activity", all);
    const heart = get("track.heart", {}) || {};
    hr.forEach(s => { const v = s.values || {}; if (!(v.average || s.value)) return; const h = heart[day(s)] = heart[day(s)] || {};
      h.avg = Math.round(v.average || s.value); if (v.min) h.min = Math.round(v.min); if (v.max) h.max = Math.round(v.max); });
    rest.forEach(s => { if (!s.value) return; (heart[day(s)] = heart[day(s)] || {}).rest = Math.round(s.value); });
    set("track.heart", heart);
    try {
      const r = await Health.queryWorkouts({ startDate: start.toISOString(), endDate: end.toISOString(), limit: 200 });
      const ws = (r.workouts || []).map(w => ({ id: "hk-" + (w.platformId || w.startDate), date: ds(new Date(w.startDate)), type: TYPES[w.workoutType] || w.workoutType || "Training",
        min: Math.round((w.duration || 0) / 60), kcal: Math.round(w.totalEnergyBurned || 0), km: Math.round((w.totalDistance || 0) / 10) / 100,
        source: w.sourceName || "Apple Health", hk: true, inHealth: true }));
      const from = ds(start);
      const keep = (get("track.workouts", []) || []).filter(w => !(w.hk && w.date >= from));
      set("track.workouts", keep.concat(ws).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    } catch (e) {}
    set("track.healthSync", Date.now());
    dispatchEvent(new CustomEvent("track:activity", { detail: { source: "Apple Health" } }));
  } catch (e) { console.warn("Apple Health", e); }
  finally { busy = false; }
}

window.TrackHealthKit = { sync: () => sync(true), apply, paste, native: NATIVE };
if (NATIVE) { sync(false); document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(false); }); }
})();
