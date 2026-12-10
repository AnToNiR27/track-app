/* Comic-Figur (2D, SVG): ganzer Körper, Doppel-Bizeps von vorne, Proportionen nach 8-Kopf-Raster.
   Eigene, parametrische Zeichnung: Form folgt Körperfett, Muskeln und den Reglern unter „Figur anpassen“.
   window.TrackFigure.svg({sex, fat 0..1, mus 0..1, skin, hair, hairColor, mods}) liefert einen SVG-String. */
(() => {
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const f1 = n => Math.round(n * 10) / 10;
const CX = 200;

// Catmull-Rom → kubische Bézier; Punkte mit "c" sind Ecken
function spline(P, closed) {
  const runs = []; let run = [P[0]];
  for (let i = 1; i < P.length; i++) { run.push(P[i]); if (P[i][2] === "c" && i < P.length - 1) { runs.push(run); run = [P[i]]; } }
  if (closed) run.push(P[0]);
  runs.push(run);
  let d = `M${f1(P[0][0])},${f1(P[0][1])}`;
  runs.forEach(r => {
    for (let i = 0; i < r.length - 1; i++) {
      const p0 = r[i - 1] || r[i], p1 = r[i], p2 = r[i + 1], p3 = r[i + 2] || r[i + 1], t = 1 / 6;
      d += `C${f1(p1[0] + (p2[0] - p0[0]) * t)},${f1(p1[1] + (p2[1] - p0[1]) * t)} ${f1(p2[0] - (p3[0] - p1[0]) * t)},${f1(p2[1] - (p3[1] - p1[1]) * t)} ${f1(p2[0])},${f1(p2[1])}`;
    }
  });
  return d + (closed ? "Z" : "");
}
// geschlossene glatte Kurve (für Ellipsen): ohne Ecken, Anfang = Ende glatt
function loop(P) {
  const n = P.length; let d = `M${f1(P[0][0])},${f1(P[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n], t = 1 / 6;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) * t)},${f1(p1[1] + (p2[1] - p0[1]) * t)} ${f1(p2[0] - (p3[0] - p1[0]) * t)},${f1(p2[1] - (p3[1] - p1[1]) * t)} ${f1(p2[0])},${f1(p2[1])}`;
  }
  return d + "Z";
}
const R = ([x, y, c]) => [CX + x, y, c], L = ([x, y, c]) => [CX - x, y, c];
const ell = (cx, cy, rx, ry, rot) => { const n = 12, p = [], a = (rot || 0) * Math.PI / 180; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, x = Math.cos(t) * rx, y = Math.sin(t) * ry; p.push([cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]); } p.smooth = 1; return p; };
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, n >> 8 & 255, n & 255].map(v => clamp(Math.round(v * k), 0, 255)); return "#" + c.map(v => v.toString(16).padStart(2, "0")).join(""); }

function svg(o) {
  const m = o.sex !== "w", f = clamp(o.fat ?? .3, 0, 1), u = clamp(o.mus ?? .4, 0, 1), md = o.mods || {}, A = k => clamp(+md[k] || 0, -1.5, 1.5);
  const skin = o.skin || "#e2b896", sk2 = shade(skin, .8), sk3 = shade(skin, .62), ink = "#2b1d16";
  const lean = clamp(1 - f * 2.2, 0, 1);
  const def = clamp(lean * (.25 + .75 * u) + A("abs") * .3, 0, 1);         // wie stark Muskeln sichtbar sind
  const xtr = clamp((def - .7) / .3, 0, 1) * clamp((u - .6) / .4, 0, 1);  // Endstufe: Adern, Striationen
  const veins = clamp((lean - .5) * 2, 0, 1) * clamp(.2 + u, 0, 1);
  const fatv = clamp((f - .3) * 1.8, 0, 1);
  const uid = "f" + Math.random().toString(36).slice(2, 7); let cid = 0;
  // Maße (halbe Breiten). Raster: Kopfhöhe 72, Scheitel 20, Kinn 92, Brustwarzen 164, Nabel 236, Schritt 308, Knie 432, Sohle 598.
  const S = (m ? 64 + 20 * u + 8 * f : 54 + 12 * u + 7 * f) + A("shoulders") * 8 + A("delt") * 4;
  const Nw = (m ? 14 + 6 * u + 5 * f : 11 + 3 * u + 4 * f) + A("neck") * 3;
  const W = (m ? 40 + 36 * f + 4 * u : 33 + 32 * f + 3 * u) + A("waist") * 7;
  const belly = (m ? 24 : 16) * f * f + A("belly") * 8;
  const lat = (m ? 4 + 10 * u * (1 - f) : 2 + 6 * u * (1 - f)) + A("vshape") * 6 + A("lats") * 5;
  const Hh = (m ? 48 + 18 * f : 56 + 20 * f) + A("hips") * 6 + A("butt") * 3;
  const pk = (m ? 6 + 16 * u + 2 * f : 3 + 8 * u + 2 * f) + (A("arm") + A("armmus")) * 6;
  const ta = (m ? 6 + 8 * u + 14 * f : 4 + 4 * u + 13 * f) + A("arm") * 4 + A("armfat") * 5;
  const Fw = (m ? 16 + 8 * u + 6 * f : 13 + 5 * u + 5 * f) + (A("forearm") + A("foremus")) * 5;
  const q = (m ? 6 + 16 * u + 10 * f : 10 + 6 * u + 12 * f) + (A("thigh") + A("legmus")) * 6;
  const cf = (m ? 4 + 9 * u + 5 * f : 3 + 4 * u + 5 * f) + (A("calf") + A("calfmus")) * 4;
  const cloth = o.cloth || (m ? "#1f2a44" : "#6b1530");

  const D = pts => pts.smooth ? loop(pts) : spline(pts, true);
  // Muskel mit Cel-Schatten: Form in Schattenfarbe, darüber verschobene Form in Hautfarbe (geclippt), dann Kontur
  const defs = [];
  function mus(pts, dx, dy, op, lw) {
    if (op <= .02) return "";
    const d = D(pts), id = uid + "m" + (cid++);
    defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
    return `<g opacity="${f1(clamp(op, 0, 1) * 100) / 100}"><path d="${d}" fill="${sk2}"/><g clip-path="url(#${id})"><path d="${d}" transform="translate(${-dx} ${-dy})" fill="${skin}"/></g>${lw ? `<path d="${d}" fill="none" stroke="${sk3}" stroke-width="${f1(lw * .7)}" stroke-linejoin="round" opacity=".75"/>` : ""}</g>`;
  }
  const clipOf = pts => { const id = uid + "p" + (cid++); defs.push(`<clipPath id="${id}"><path d="${D(pts)}"/></clipPath>`); return id; };
  const inside = (id, s) => s ? `<g clip-path="url(#${id})">${s}</g>` : "";
  const part = (pts, fill) => `<path d="${D(pts)}" fill="${fill || skin}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
  const line = (pts, w, col, op) => op > .02 ? `<path d="${spline(pts, false)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${f1(clamp(op, 0, 1) * 100) / 100}"/>` : "";
  const sides = [R, L], mapS = (sd, pts) => { const r = pts.map(sd); r.smooth = pts.smooth; return r; };

  /* ---- Beine ---- */
  const hem = m ? 352 : 330;
  let legs = "";
  sides.forEach(sd => {
    const leg = [[Hh - 4, 288], [Hh + 4 + q * .6, 330], [Hh + 2 + q * .5, 376], [Hh - 6 + q * .3, 410], [44 + q * .2, 436], [48 + cf, 470], [44 + cf * .5, 506], [36, 552], [36, 574, "c"],
      [46, 590], [40, 600], [14, 600], [12, 588], [18, 574, "c"], [16, 552], [10, 506], [6 - cf * .3, 470], [10, 436], [6 + q * .05, 404], [3, 350], [2, 312, "c"]];
    legs += part(mapS(sd, leg));
    const lc = clipOf(mapS(sd, leg)); let lm = "";
    const vis = clamp(def * 1.2, 0, 1) * (m ? 1 : .6);
    lm += mus(mapS(sd, ell(Hh - 6 + q * .4, 392, 13 + q * .3, 34, 4)), -4, 4, vis, 0);                    // äußerer Oberschenkel
    lm += mus(mapS(sd, ell(32 + q * .15, 384, 11 + q * .15, 36, 2)), 3, 4, vis * .9, 0);                  // gerader Oberschenkel
    lm += mus(mapS(sd, ell(18 + q * .05, 416, 10 + q * .2, 15, -25)), 3, 3, vis, 0);                      // Tropfen über dem Knie
    lm += mus(mapS(sd, ell(29, 438, 8, 7, 0)), 0, 2, .3 + .3 * vis, 1.2);                                 // Kniescheibe
    lm += mus(mapS(sd, ell(42 + cf * .5, 478, 8 + cf * .5, 26, -6)), -3, 4, vis, 0);                       // Wade außen
    lm += mus(mapS(sd, ell(14 - cf * .2, 482, 7 + cf * .4, 24, 6)), 3, 4, vis * .9, 0);                    // Wade innen
    legs += inside(lc, lm);
    if (xtr) for (let k = 0; k < 4; k++) legs += line(mapS(sd, [[Hh - 14 + k * 5 + q * .3, 368 + k * 6], [Hh - 10 + k * 5 + q * .3, 382 + k * 6]]), 1.6, sk3, xtr * .8);
  });

  /* ---- Rumpf ---- */
  const torsoR = [[Nw, 90, "c"], [Nw + 1, 106], [Nw + 14, 118], [S - 14, 124], [S - 2, 136], [S - 6, 162], [S - 12 + lat, 182], [(S - 12 + W) / 2 + lat * .3 + belly * .2, 205], [W + belly * .5, 228], [W + belly * .85 + 2, 252], [Hh, 286], [Hh - 4, 314, "c"]];
  const torso = torsoR.map(R).concat(torsoR.slice().reverse().map(L));
  let tor = part(torso); const tc = clipOf(torso); let tm = "";
  sides.forEach(sd => { tor += line(mapS(sd, [[Nw - 2, 96], [Nw - 6, 110], [4, 124]]), 2, sk3, .25 + .45 * def); tor += line(mapS(sd, [[8, 126], [S * .35, 122], [S * .62, 126]]), 2, sk3, .4 + .2 * lean); });
  const pecB = 160 + 4 * u + 12 * f;
  if (m) sides.forEach(sd => {
    tm += mus(mapS(sd, [[3, 128], [S * .5, 122], [S - 10, 130], [S - 12, 150], [S * .62, pecB + 2], [S * .3, pecB + 6 + f * 6], [3, pecB]]), 0, 6 + 3 * u, .45 + .55 * clamp(u + f * .5, 0, 1), 2.4);
  });
  const bw = m ? 16 + 3 * u : 13 + 2 * u, absOp = def * (m ? 1 : .55);
  sides.forEach(sd => {
    if (absOp > .03) {
      [[176, 196], [199, 219], [222, 244]].forEach(([a, b], i) => { tm += mus(mapS(sd, [[3, a + 1], [bw * .6, a - 1 + i], [bw + 2, a + 3], [bw + 1, b - 3], [bw * .5, b + 1], [3, b]]), -1, 4, absOp, 2); });
      tm += mus(mapS(sd, [[3, 248], [bw - 2, 250], [bw - 6, 278], [3, 284]]), -1, 4, absOp * .9, 2);
      tm += mus(mapS(sd, [[bw + 8, 180], [W - 4 + lat * .3, 200], [W + belly * .5 - 2, 236], [W + 2, 262], [bw + 6, 270], [bw + 6, 230]]), -3, 2, absOp * .7, 1.8);
      for (let k = 0; k < 3; k++) tm += mus(mapS(sd, ell(S - 20 - k * 3 + lat * .4, 170 + k * 11, 8, 3.6, -28)), 0, 2, absOp * .8, 1.6);
      tor += line(mapS(sd, [[W - 6, 258], [bw + 6, 290], [6, 302]]), 2, ink, absOp * .5);
    }
  });
  tor += inside(tc, tm);
  if (!m) sides.forEach(sd => { tor += part(mapS(sd, [[0, 138, "c"], [S * .35, 126], [S * .7, 132], [S - 10, 150], [S * .72, 178 + f * 6], [S * .35, 182 + f * 6], [0, 172, "c"]]), cloth); });
  tor += `<path d="M${CX - 3},${236 + f * 8} q3,${4 + f * 5} 6,0" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`;
  if (fatv > .05) sides.forEach(sd => { tor += line(mapS(sd, [[W + belly * .6 - 16, 214], [W + belly * .7 - 4, 226]]), 2, sk3, fatv * .8); });

  /* ---- Hose ---- */
  const bTop = m ? 266 : 276;
  let shorts = "";
  sides.forEach(sd => { shorts += part(mapS(sd, m ? [[0, bTop, "c"], [Hh + 2, bTop, "c"], [Hh + 12 + q * .4, 316], [Hh + 18 + q * .5 + f * 4, hem, "c"], [6, hem + 4, "c"], [0, 318, "c"]]
                                                 : [[0, bTop, "c"], [Hh - 6, bTop, "c"], [Hh + 4 + q * .4, 304], [Hh + 8 + q * .5, hem, "c"], [6, hem + 2, "c"], [0, 312, "c"]]), cloth); });
  if (m) shorts += `<path d="M${CX - Hh - 3},${bTop} L${CX + Hh + 3},${bTop} L${CX + Hh + 4},${bTop + 10} L${CX - Hh - 4},${bTop + 10}Z" fill="${shade(cloth, .75)}" stroke="${ink}" stroke-width="2.4"/>`;
  if (fatv > .02) {
    const bx = W + belly * .8, by = bTop + 20 * fatv;
    shorts += `<path d="M${CX - bx},${bTop - 22} C${CX - bx + 2},${by} ${CX - 30},${by + 6} ${CX},${by + 6} C${CX + 30},${by + 6} ${CX + bx - 2},${by} ${CX + bx},${bTop - 22}Z" fill="${skin}"/><path d="M${CX - bx + 4},${bTop - 8} C${CX - bx + 6},${by} ${CX - 30},${by + 6} ${CX},${by + 6} C${CX + 30},${by + 6} ${CX + bx - 6},${by} ${CX + bx - 4},${bTop - 8}" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`;
  }

  /* ---- Arme (Doppel-Bizeps) ---- */
  let arms = "";
  sides.forEach(sd => {
    const fa = [[S + 84, 128], [S + 78, 92], [S + 74, 56, "c"], [S + 74 + Fw, 54, "c"], [S + 82 + Fw * 1.15, 88], [S + 98 + Fw * .4, 128], [S + 104, 150], [S + 90, 158]];
    arms += part(mapS(sd, fa));
    arms += inside(clipOf(mapS(sd, fa)), mus(mapS(sd, ell(S + 84 + Fw * .7, 96, 9 + Fw * .2, 30, -14)), -3, 0, .3 + .6 * def, 0));
    const ua = [[S - 8, 122], [S + 24, 124 - pk * .8], [S + 50, 120 - pk * 1.25], [S + 74, 122 - pk * .85], [S + 88, 132, "c"], [S + 102, 150], [S + 88, 158 + ta * .5], [S + 56, 160 + ta * .7], [S + 20, 162 + ta * .6], [S - 14, 160]];
    arms += part(mapS(sd, ua)); const uc = clipOf(mapS(sd, ua));
    arms += inside(uc, mus(mapS(sd, ell(S + 50, 134 - pk * .6, 30 + 4 * u, 8 + pk * .7, -4)), 0, 5, .35 + .65 * clamp(u + .3 * def, 0, 1), 2));
    arms += inside(uc, mus(mapS(sd, ell(S + 46, 156 + ta * .6, 34, 7 + ta * .4, 2)), 0, -3, .3 + .5 * def, 1.8));
    arms += `<ellipse cx="${sd([S + 46, 0])[0]}" cy="${f1(128 - pk * 1.05)}" rx="${f1(12 + pk * .3)}" ry="${f1(3.5 + pk * .12)}" fill="#fff" opacity="${f1((.15 + .2 * u) * 100) / 100}"/>`;
    { const id = uid + "d" + (cid++); defs.push(`<clipPath id="${id}"><path d="${D(mapS(sd, ua))}"/><path d="${D(torso)}"/></clipPath>`);
      arms += inside(id, mus(mapS(sd, ell(S + 2, 134, 16 + 9 * u + 3 * f, 19 + 8 * u + 3 * f, 18)), -4, 5, .5 + .5 * u, 2.4)); }
    if (xtr) for (let k = 0; k < 3; k++) arms += line(mapS(sd, [[S - 6 + k * 6, 124 + k * 2], [S + 2 + k * 6, 146 + k * 2]]), 1.5, sk3, xtr * .8);
    if (veins > .02) {
      const vc = "#4f7896";
      arms += line(mapS(sd, [[S + 78 + Fw * .5, 60], [S + 82 + Fw * .2, 86], [S + 80 + Fw * .6, 112], [S + 92 + Fw * .3, 146]]), 2.4, vc, veins * .9);
      arms += line(mapS(sd, [[S + 82 + Fw * .2, 86], [S + 86 + Fw * .9, 100]]), 2, vc, veins * .8);
      arms += line(mapS(sd, [[S + 16, 150 - pk * .2], [S + 34, 134 - pk * .6], [S + 56, 132 - pk * .8], [S + 80, 126 - pk * .5]]), 2.4, vc, veins * .85);
      arms += line(mapS(sd, [[S * .55, 132], [S * .75, 146], [S - 8, 164]]), 1.8, vc, veins * .5 * xtr);
    }
    const w = Fw + 16, x0 = S + 74 + Fw * .5, y0 = 12, y1 = 58, xa = Math.min(sd([x0 - w / 2, 0])[0], sd([x0 + w / 2, 0])[0]);
    arms += `<path d="M${f1(xa + 6)},${y1} C${f1(xa - 4)},${y1 - 14} ${f1(xa - 3)},${y0 + 8} ${f1(xa + 8)},${y0 + 2} C${f1(xa + w * .4)},${y0 - 5} ${f1(xa + w * .7)},${y0 - 4} ${f1(xa + w - 4)},${y0 + 4} C${f1(xa + w + 4)},${y0 + 14} ${f1(xa + w + 2)},${y1 - 12} ${f1(xa + w - 6)},${y1} Z" fill="${skin}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <g fill="none" stroke="${sk3}" stroke-width="2" stroke-linecap="round">${[0, 1, 2].map(k => `<path d="M${f1(xa + 5)},${y0 + 12 + k * 10} Q${f1(xa + w * .5)},${y0 + 8 + k * 10} ${f1(xa + w - 5)},${y0 + 12 + k * 10}"/>`).join("")}</g>`;
  });

  /* ---- Kopf (eigenes Raster, auf 8-Kopf-Maß skaliert) ---- */
  const jw = (m ? 25 : 21) + f * 7, chin = 122 + f * 4;
  const headD = spline([[CX, 34], [CX + 31, 52], [CX + 32, 84], [CX + jw, 108], [CX + 9, chin], [CX - 9, chin], [CX - jw, 108], [CX - 32, 84], [CX - 31, 52]], true);
  const hc = o.hairColor || "#5b3a24", hc2 = shade(hc, .72), hs = o.hair || (m ? "short" : "long");
  let hairBack = "", hairFront = "";
  if (hs === "long") hairBack = `<path d="${spline([[CX - 34, 60], [CX - 44, 120], [CX - 50, 190], [CX - 40, 238, "c"], [CX - 12, 226], [CX + 12, 226], [CX + 40, 238, "c"], [CX + 50, 190], [CX + 44, 120], [CX + 34, 60]], true)}" fill="${hc}" stroke="${ink}" stroke-width="3"/>`;
  if (hs === "short") hairFront = `<path d="M${CX - 32},80 C${CX - 36},48 ${CX - 20},30 ${CX},30 C${CX + 22},30 ${CX + 37},46 ${CX + 32},80 L${CX + 28},64 C${CX + 18},54 ${CX - 2},58 ${CX - 14},52 C${CX - 20},58 ${CX - 26},62 ${CX - 28},70 Z" fill="${hc}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
  if (hs === "normal" || hs === "long") hairFront = `<path d="M${CX - 33},92 C${CX - 42},50 ${CX - 22},22 ${CX + 2},24 C${CX + 30},24 ${CX + 44},48 ${CX + 33},92 C${CX + 30},76 ${CX + 28},64 ${CX + 22},56 C${CX + 6},66 ${CX - 12},56 ${CX - 18},48 C${CX - 22},60 ${CX - 28},70 ${CX - 33},92 Z" fill="${hc}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M${CX - 6},30 C${CX + 6},36 ${CX + 14},44 ${CX + 20},54" fill="none" stroke="${hc2}" stroke-width="2.5" stroke-linecap="round"/>`;
  if (hs === "curly") {
    let c = ""; for (let a = 0; a <= 16; a++) { const t = Math.PI * (1.05 + a / 16 * .9), r = 34, x = CX + Math.cos(t) * r * 1.05, y = 66 + Math.sin(t) * r * 1.05; c += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${a % 2 ? 11 : 12.5}"/>`; }
    hairFront = `<g fill="${hc}" stroke="${ink}" stroke-width="3">${c}</g><g fill="${hc}">${c}</g><path d="M${CX - 30},62 C${CX - 20},44 ${CX + 20},44 ${CX + 30},62 L${CX + 24},56 C${CX + 10},50 ${CX - 10},50 ${CX - 24},56Z" fill="${hc}"/>` + [[-18, 44], [0, 38], [18, 44], [-28, 58], [28, 58]].map(([x, y]) => `<path d="M${CX + x - 5},${y} q5,-6 10,0" fill="none" stroke="${hc2}" stroke-width="2"/>`).join("");
  }
  const face = `
    <path d="M${CX - 31},80 c-8,-2 -9,14 1,18" fill="${skin}" stroke="${ink}" stroke-width="2.5"/><path d="M${CX + 31},80 c8,-2 9,14 -1,18" fill="${skin}" stroke="${ink}" stroke-width="2.5"/>
    <path d="${headD}" fill="${skin}" stroke="${ink}" stroke-width="3.4"/>
    ${f > .5 ? `<path d="M${CX - 16},${chin + 2} Q${CX},${chin + 12 + f * 6} ${CX + 16},${chin + 2}" fill="none" stroke="${sk3}" stroke-width="2.4" stroke-linecap="round"/>` : ""}
    <g fill="#fff" stroke="${ink}" stroke-width="1.6"><ellipse cx="${CX - 12}" cy="84" rx="6" ry="4"/><ellipse cx="${CX + 12}" cy="84" rx="6" ry="4"/></g>
    <g fill="#3a2a20"><circle cx="${CX - 11}" cy="84.5" r="2.7"/><circle cx="${CX + 13}" cy="84.5" r="2.7"/></g>
    <g fill="none" stroke="${shade(hc, .8)}" stroke-width="${m ? 3.6 : 2.4}" stroke-linecap="round"><path d="M${CX - 19},75 Q${CX - 12},${m ? 70 : 71} ${CX - 5},74"/><path d="M${CX + 5},74 Q${CX + 12},${m ? 70 : 71} ${CX + 19},75"/></g>
    <path d="M${CX + 1},86 L${CX - 3},99 Q${CX},102 ${CX + 4},100" fill="none" stroke="${sk3}" stroke-width="2" stroke-linecap="round"/>
    <path d="M${CX - 10},108 Q${CX + 1},116 ${CX + 12},107" fill="${m ? "none" : "#b4505a"}" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
    ${m && u > .5 ? `<path d="M${CX - jw + 6},106 Q${CX - jw + 10},114 ${CX - 12},119" fill="none" stroke="${sk2}" stroke-width="1.6" opacity=".6"/><path d="M${CX + jw - 6},106 Q${CX + jw - 10},114 ${CX + 12},119" fill="none" stroke="${sk2}" stroke-width="1.6" opacity=".6"/>` : ""}
    ${m ? "" : `<g fill="#e9939a" opacity=".35"><ellipse cx="${CX - 18}" cy="97" rx="6" ry="3.5"/><ellipse cx="${CX + 18}" cy="97" rx="6" ry="3.5"/></g>`}`;
  const HT = `translate(${CX} 57) scale(.8) translate(${-CX} -78)`;

  return `<svg viewBox="-30 0 460 612" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${o.label || "Comic-Figur"}">
  <defs>${"%DEFS%"}</defs>
  <ellipse cx="200" cy="600" rx="70" ry="7" fill="#000" opacity=".1"/>
  <g transform="${HT}">${hairBack}</g>
  ${legs}${tor}${shorts}${arms}
  <g transform="${HT}">${face}${hairFront}</g>
</svg>`.replace("%DEFS%", defs.join(""));
}
window.TrackFigure = { svg };
})();
