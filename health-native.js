/* Apple Health in der echten iPhone-App (Capacitor + @capgo/capacitor-health).
   Im Browser passiert hier nichts. In der App holt es automatisch Schritte, aktive Kalorien,
   Strecke und Workouts der letzten 14 Tage und speichert sie wie die übrigen Bewegungsdaten:
   localStorage "track.activity" = { "YYYY-MM-DD": {steps, active, km, src:"Apple Health", at} }
   localStorage "track.workouts" = [{ id, date, type, min, kcal, km, source }]
   Danach feuert es das Event "track:activity". */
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
  elliptical: "Crosstrainer", rowing: "Rudern", soccer: "Fußball", basketball: "Basketball", tennis: "Tennis", dance: "Tanzen", other: "Training" };

let busy = false;
async function sync(ask) {
  if (busy) return; busy = true;
  try {
    const av = await Health.isAvailable();
    if (!av.available) return;
    const read = ["steps", "calories", "distance", "workouts"];
    if (ask || !get("track.healthAsked", false)) { await Health.requestAuthorization({ read, write: [] }); set("track.healthAsked", true); }
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (DAYS - 1));
    const end = new Date();
    const range = { startDate: start.toISOString(), endDate: end.toISOString(), bucket: "day", aggregation: "sum" };
    const q = t => Health.queryAggregated(Object.assign({ dataType: t }, range)).then(r => r.samples || []).catch(() => []);
    const [steps, kcal, dist] = await Promise.all([q("steps"), q("calories"), q("distance")]);
    const days = {};
    const put = (arr, key, f) => arr.forEach(s => { const d = ds(new Date(s.startDate)); (days[d] = days[d] || {})[key] = f(s.value || 0); });
    put(steps, "steps", v => Math.round(v)); put(kcal, "active", v => Math.round(v)); put(dist, "km", v => Math.round(v / 10) / 100);
    const all = get("track.activity", {}) || {};
    for (const d in days) {
      const a = days[d], old = all[d];
      if (!a.steps && !a.active && !a.km) continue;
      if (old && old.src === "manuell" && old.at > Date.now() - 864e5 * 2 && d !== ds(new Date())) continue; // frische Handeinträge vergangener Tage nicht überschreiben
      all[d] = { steps: a.steps || 0, active: a.active || 0, km: a.km || 0, src: "Apple Health", at: Date.now() };
    }
    set("track.activity", all);
    try {
      const r = await Health.queryWorkouts({ startDate: start.toISOString(), endDate: end.toISOString(), limit: 100 });
      const ws = (r.workouts || []).map(w => ({ id: w.platformId || w.startDate, date: ds(new Date(w.startDate)), type: TYPES[w.workoutType] || w.workoutType || "Training",
        min: Math.round((w.duration || 0) / 60), kcal: Math.round(w.totalEnergyBurned || 0), km: Math.round((w.totalDistance || 0) / 10) / 100, source: w.sourceName || "" }));
      const keep = (get("track.workouts", []) || []).filter(w => w.date < ds(start));
      set("track.workouts", keep.concat(ws).sort((a, b) => a.date < b.date ? -1 : 1));
    } catch (e) {}
    set("track.healthSync", Date.now());
    dispatchEvent(new CustomEvent("track:activity", { detail: { source: "Apple Health" } }));
  } catch (e) { console.warn("Apple Health", e); }
  finally { busy = false; }
}
window.TrackHealth = { sync: () => sync(true), native: true };
sync(false);
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(false); });
})();
