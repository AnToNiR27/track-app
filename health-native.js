/* Apple Health und Apple Watch in der echten iPhone-App (Capacitor + @capgo/capacitor-health).
   Im Browser passiert hier nichts. In der App holt es bei jedem Öffnen die letzten 14 Tage aus Apple Health.
   Die Apple Watch schreibt ihre Daten automatisch in Apple Health, deshalb kommen sie so mit an.
   Speichert:
   localStorage "track.activity" = { "YYYY-MM-DD": {steps, active, km, exMin, src:"Apple Health", at} }
   localStorage "track.workouts" = [{ id, date, type, min, kcal, km, source, hk:true }]  (eigene Einträge bleiben erhalten)
   localStorage "track.heart"    = { "YYYY-MM-DD": {avg, min, max, rest} }  (Puls in Schlägen pro Minute)
   Danach feuert es das Event "track:activity". API: window.TrackHealthKit.sync() */
(() => {
const Cap = window.Capacitor;
if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
const Health = Cap.Plugins && Cap.Plugins.Health;
if (!Health) return;

const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const pad = n => String(n).padStart(2, "0");
const ds = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const DAYS = 14;
const TYPES = { running: "Laufen", walking: "Gehen", cycling: "Radfahren", swimming: "Schwimmen", hiking: "Wandern", yoga: "Yoga",
  traditionalStrengthTraining: "Krafttraining", functionalStrengthTraining: "Funktionelles Training", highIntensityIntervalTraining: "HIIT",
  elliptical: "Crosstrainer", rowing: "Rudern", soccer: "Fußball", basketball: "Basketball", tennis: "Tennis", dance: "Tanzen",
  coreTraining: "Core-Training", pilates: "Pilates", boxing: "Boxen", stairClimbing: "Treppensteigen", mixedCardio: "Cardio", other: "Training" };

let busy = false;
async function sync(ask) {
  if (busy) return; busy = true;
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
    // Puls (Apple Watch)
    const heart = get("track.heart", {}) || {};
    hr.forEach(s => { const v = s.values || {}; if (!(v.average || s.value)) return; const h = heart[day(s)] = heart[day(s)] || {};
      h.avg = Math.round(v.average || s.value); if (v.min) h.min = Math.round(v.min); if (v.max) h.max = Math.round(v.max); });
    rest.forEach(s => { if (!s.value) return; (heart[day(s)] = heart[day(s)] || {}).rest = Math.round(s.value); });
    set("track.heart", heart);
    // Workouts: Einträge aus Apple Health ersetzen, eigene Einträge behalten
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
    renderHeart();
  } catch (e) { console.warn("Apple Health", e); }
  finally { busy = false; }
}

/* Kleine Karte „Puls heute“ unter „Bewegung heute“ (nur in der App, nur wenn Puls-Daten da sind) */
function renderHeart() {
  const h = (get("track.heart", {}) || {})[ds(new Date())], mv = document.getElementById("hMove") || document.querySelector("#v-home .htiles");
  let c = document.getElementById("hHeart");
  if (!h || !mv) { if (c) c.remove(); return; }
  if (!c) { c = document.createElement("div"); c.className = "card"; c.id = "hHeart"; }
  if (c.previousElementSibling !== mv) mv.after(c);
  const t = Math.round((Date.now() - (get("track.healthSync", 0) || 0)) / 60000);
  c.innerHTML = `<h2 style="display:flex;justify-content:space-between;align-items:baseline">Puls heute <small style="font:400 12.5px Inter,system-ui,sans-serif;color:var(--mute)">Apple Watch · vor ${t < 1 ? "weniger als 1" : t} Min.</small></h2>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:13px;color:var(--mute)">
    <div>Ruhepuls<b style="display:block;font-size:20px;color:var(--ink)">${h.rest || "–"}</b></div>
    <div>Durchschnitt<b style="display:block;font-size:20px;color:var(--ink)">${h.avg || "–"}</b></div>
    <div>Höchster<b style="display:block;font-size:20px;color:var(--ink)">${h.max || "–"}</b></div></div>`;
}
addEventListener("track:activity", () => setTimeout(renderHeart, 0));
addEventListener("track:view", e => { if (e.detail === "home") setTimeout(renderHeart, 0); });

window.TrackHealthKit = { sync: () => sync(true), native: true };
sync(false);
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(false); });
})();
