/* Comic-Figur (2D, SVG): Doppel-Bizeps von vorne.
   Eigene, parametrische Zeichnung: Form folgt Körperfett, Muskeln und den Reglern unter „Figur anpassen“.
   window.TrackFigure.svg({sex, fat 0..1, mus 0..1, skin, hair, hairColor, mods}) liefert einen SVG-String. */
(() => {
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const f1 = n => Math.round(n * 10) / 10;

// Catmull-Rom → kubische Bézier; Punkte mit c=true sind Ecken (Kurve wird dort getrennt)
function spline(pts, closed) {
  const runs = [];let run = [pts[0]];
  for (let i = 1; i < pts.length; i++) { run.push(pts[i]); if (pts[i][2] === "c" && i < pts.length - 1) { runs.push(run); run = [pts[i]]; } }
  runs.push(run);
  let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
  runs.forEach(r => {
    for (let i = 0; i < r.length - 1; i++) {
      const p0 = r[i - 1] || r[i], p1 = r[i], p2 = r[i + 1], p3 = r[i + 2] || r[i + 1], t = .5 / 3 * 2;
      const c1 = [p1[0] + (p2[0] - p0[0]) * t / 2, p1[1] + (p2[1] - p0[1]) * t / 2];
      const c2 = [p2[0] - (p3[0] - p1[0]) * t / 2, p2[1] - (p3[1] - p1[1]) * t / 2];
      d += `C${f1(c1[0])},${f1(c1[1])} ${f1(c2[0])},${f1(c2[1])} ${f1(p2[0])},${f1(p2[1])}`;
    }
  });
  return d + (closed ? "Z" : "");
}
const CX = 200;
const R = ([x, y, c]) => [CX + x, y, c], L = ([x, y, c]) => [CX - x, y, c];
const both = (pts, fn) => fn(pts.map(R)) + fn(pts.map(L));
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, n >> 8 & 255, n & 255].map(v => clamp(Math.round(v * k), 0, 255)); return "#" + c.map(v => v.toString(16).padStart(2, "0")).join(""); }

function svg(o) {
  const m = o.sex !== "w", f = clamp(o.fat ?? .3, 0, 1), u = clamp(o.mus ?? .4, 0, 1), md = o.mods || {}, A = k => clamp(+md[k] || 0, -1.5, 1.5);
  const skin = o.skin || "#e2b896", sk2 = shade(skin, .8), sk3 = shade(skin, .62), ink = "#2b1d16";
  const lean = clamp(1 - f * 2.3, 0, 1), def = clamp(lean * (.3 + .7 * u) + A("abs") * .3, 0, 1);
  const veins = clamp((lean - .45) * 2, 0, 1) * clamp(.3 + u, 0, 1);
  const fatv = clamp((f - .3) * 2, 0, 1);
  // Maße (halbe Breiten, viewBox 400 × 600)
  const S = (m ? 90 + 24 * u + 12 * f : 74 + 14 * u + 10 * f) + A("shoulders") * 10 + A("delt") * 5;
  const Nw = (m ? 17 + 6 * u + 7 * f : 13 + 3 * u + 6 * f) + A("neck") * 4;
  const W = (m ? 56 + 58 * f + 6 * u : 46 + 50 * f + 4 * u) + A("waist") * 9;
  const belly = (m ? 30 * f * f : 18 * f * f) + A("belly") * 10;
  const lat = (m ? 6 + 24 * u * (1 - f) : 3 + 10 * u * (1 - f)) + A("vshape") * 8 + A("lats") * 6;
  const Hh = (m ? W + 8 + 6 * f : W + 26 + 12 * f) + A("hips") * 8 + A("butt") * 4;
  const pk = (m ? 10 + 36 * u + 2 * f : 4 + 16 * u + 4 * f) + (A("arm") + A("armmus")) * 8;
  const ta = (m ? 30 + 12 * u + 22 * f : 20 + 6 * u + 20 * f) + A("arm") * 5 + A("armfat") * 6;
  const Fw = (m ? 24 + 10 * u + 9 * f : 18 + 7 * u + 8 * f) + (A("forearm") + A("foremus")) * 6;
  const legW = (m ? 0 : 6) + 10 * f + 6 * u + (A("thigh") + A("legmus")) * 6;
  // Silhouette rechte Seite (dx, y), Ecken mit "c"
  const torso = [
    [Nw - 2, 112, "c"], [Nw, 138], [Nw + 14, 151], [S * .6, 152], [S - 4, 144 - 10 * u],
    [S + 12, 142 - pk * .5], [S + 30, 134 - pk * .95], [S + 48, 134 - pk * .95], [S + 62, 142 - pk * .6], [S + 66, 150 - pk * .3, "c"],
    [S + 60, 110], [S + 56, 66, "c"], [S + 56 + Fw * .9, 64, "c"],
    [S + 66 + Fw * 1.15, 100], [S + 74 + Fw * .9, 150], [S + 76 + Fw * .6, 186], [S + 62 + Fw * .3, 202 + ta * .15],
    [S + 34, 200 + ta * .55], [S + 4, 202 + ta * .35], [S - 14, 208, "c"],
    [S - 16 + lat * .25, 228], [(S - 18 + W) / 2 + lat * .1 + belly * .25, 280], [W + belly * .65, 326], [W + belly * .45 + (m ? 2 : -6), 360], [Hh, 400, "c"]];
  const AP = torso.findIndex(q => q[0] === S - 14);
  const sil = torso.map(R).concat(torso.slice().reverse().map(L));
  const silD = spline(sil, true);
  // Beine
  const hem = m ? 566 : 468;
  const leg = [[Hh + 4 + legW * .3, hem - 20], [Hh + 6 + legW * .5 - (m ? 0 : 8), hem + 10], [Hh - 6 + legW * .4 - (m ? 0 : 16), 560], [Hh - 16 + legW * .2 - (m ? 0 : 18), 604]];
  const legIn = [[10, 604], [12 - legW * .1, 560], [8, hem + 10], [4, hem - 20]];
  const legD = side => spline(leg.concat(legIn).map(side), true);
  // Hose
  const sh = m ? [[0, 372, "c"], [Hh + 4, 372, "c"], [Hh + 18 + legW * .3, 470], [Hh + 28 + legW * .4, hem, "c"], [10, hem + 2, "c"], [0, 476, "c"]]
               : [[0, 376, "c"], [W + 16 + 10 * f, 376, "c"], [Hh + 6 + legW * .4, 430], [Hh + 6 + legW * .5, hem, "c"], [10, hem + 2, "c"], [0, 440, "c"]];
  const shortsD = side => spline(sh.map(side), true);
  const cloth = o.cloth || (m ? "#1f2a44" : "#6b1530");
  // Kopf
  const jw = (m ? 25 : 21) + f * 7, chin = 122 + f * 4;
  const headD = spline([[CX, 34], [CX + 31, 52], [CX + 32, 84], [CX + jw, 108], [CX + 9, chin], [CX - 9, chin], [CX - jw, 108], [CX - 32, 84], [CX - 31, 52], [CX, 34]].map(([x, y]) => [x, y]), true);
  const hc = o.hairColor || "#5b3a24", hc2 = shade(hc, .72), hs = o.hair || (m ? "short" : "long");
  let hairBack = "", hairFront = "";
  if (hs === "long") {
    hairBack = `<path d="${spline([[CX - 34, 60], [CX - 44, 120], [CX - 50, 190], [CX - 40, 238, "c"], [CX - 12, 226], [CX + 12, 226], [CX + 40, 238, "c"], [CX + 50, 190], [CX + 44, 120], [CX + 34, 60]], true)}" fill="${hc}" stroke="${ink}" stroke-width="3"/>`;
  }
  if (hs === "short") hairFront = `<path d="M${CX - 32},80 C${CX - 36},48 ${CX - 20},30 ${CX},30 C${CX + 22},30 ${CX + 37},46 ${CX + 32},80 L${CX + 28},64 C${CX + 18},54 ${CX - 2},58 ${CX - 14},52 C${CX - 20},58 ${CX - 26},62 ${CX - 28},70 Z" fill="${hc}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
  if (hs === "normal" || hs === "long") hairFront = `<path d="M${CX - 33},92 C${CX - 42},50 ${CX - 22},22 ${CX + 2},24 C${CX + 30},24 ${CX + 44},48 ${CX + 33},92 C${CX + 30},76 ${CX + 28},64 ${CX + 22},56 C${CX + 6},66 ${CX - 12},56 ${CX - 18},48 C${CX - 22},60 ${CX - 28},70 ${CX - 33},92 Z" fill="${hc}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M${CX - 6},30 C${CX + 6},36 ${CX + 14},44 ${CX + 20},54" fill="none" stroke="${hc2}" stroke-width="2.5" stroke-linecap="round"/>`;
  if (hs === "curly") {
    let c = "";for (let a = 0; a <= 16; a++) { const t = Math.PI * (1.05 + a / 16 * .9), r = 34, x = CX + Math.cos(t) * r * 1.05, y = 66 + Math.sin(t) * r * 1.05; c += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${a % 2 ? 11 : 12.5}"/>`; }
    hairFront = `<g fill="${hc}" stroke="${ink}" stroke-width="3">${c}</g><g fill="${hc}">${c}</g><path d="M${CX - 30},62 C${CX - 20},44 ${CX + 20},44 ${CX + 30},62 L${CX + 24},56 C${CX + 10},50 ${CX - 10},50 ${CX - 24},56Z" fill="${hc}"/>` + [[-18, 44], [0, 38], [18, 44], [-28, 58], [28, 58]].map(([x, y]) => `<path d="M${CX + x - 5},${y} q5,-6 10,0" fill="none" stroke="${hc2}" stroke-width="2"/>`).join("");
  }
  // Gesicht
  const face = `
    <path d="M${CX - 31},80 c-8,-2 -9,14 1,18" fill="${skin}" stroke="${ink}" stroke-width="2.5"/><path d="M${CX + 31},80 c8,-2 9,14 -1,18" fill="${skin}" stroke="${ink}" stroke-width="2.5"/>
    <path d="${headD}" fill="${skin}" stroke="${ink}" stroke-width="3.2"/>
    ${f > .5 ? `<path d="M${CX - 16},${chin + 2} Q${CX},${chin + 12 + f * 6} ${CX + 16},${chin + 2}" fill="none" stroke="${sk3}" stroke-width="2.4" stroke-linecap="round"/>` : ""}
    <g fill="#fff" stroke="${ink}" stroke-width="1.6"><ellipse cx="${CX - 12}" cy="84" rx="6" ry="4"/><ellipse cx="${CX + 12}" cy="84" rx="6" ry="4"/></g>
    <g fill="#3a2a20"><circle cx="${CX - 11}" cy="84.5" r="2.7"/><circle cx="${CX + 13}" cy="84.5" r="2.7"/></g>
    <g fill="none" stroke="${shade(hc, .8)}" stroke-width="${m ? 3.6 : 2.4}" stroke-linecap="round"><path d="M${CX - 19},75 Q${CX - 12},${m ? 70 : 71} ${CX - 5},74"/><path d="M${CX + 5},74 Q${CX + 12},${m ? 70 : 71} ${CX + 19},75"/></g>
    <path d="M${CX + 1},86 L${CX - 3},99 Q${CX},102 ${CX + 4},100" fill="none" stroke="${sk3}" stroke-width="2" stroke-linecap="round"/>
    <path d="M${CX - 10},108 Q${CX + 1},116 ${CX + 12},107" fill="${m ? "none" : "#b4505a"}" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
    ${m && u > .5 ? `<path d="M${CX - jw + 6},106 Q${CX - jw + 10},114 ${CX - 12},119" fill="none" stroke="${sk2}" stroke-width="1.6" opacity=".6"/><path d="M${CX + jw - 6},106 Q${CX + jw - 10},114 ${CX + 12},119" fill="none" stroke="${sk2}" stroke-width="1.6" opacity=".6"/>` : ""}
    ${m ? "" : `<g fill="#e9939a" opacity=".35"><ellipse cx="${CX - 18}" cy="97" rx="6" ry="3.5"/><ellipse cx="${CX + 18}" cy="97" rx="6" ry="3.5"/></g>`}`;
  // Fäuste
  const fist = side => { const w = Fw * .9 + 18, cx0 = S + 56 + Fw * .45, y0 = 18, y1 = 68;
    const xa = (side === R ? CX + cx0 : CX - cx0) - w / 2;
    return `<path d="M${f1(xa + 6)},${y1} C${f1(xa - 4)},${y1 - 14} ${f1(xa - 3)},${y0 + 8} ${f1(xa + 8)},${y0 + 2} C${f1(xa + w * .4)},${y0 - 5} ${f1(xa + w * .7)},${y0 - 4} ${f1(xa + w - 4)},${y0 + 4} C${f1(xa + w + 4)},${y0 + 14} ${f1(xa + w + 2)},${y1 - 12} ${f1(xa + w - 6)},${y1} Z" fill="${skin}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <g fill="none" stroke="${sk3}" stroke-width="2.2" stroke-linecap="round">${[0, 1, 2].map(k => `<path d="M${f1(xa + 5)},${y0 + 14 + k * 11} Q${f1(xa + w * .5)},${y0 + 10 + k * 11} ${f1(xa + w - 5)},${y0 + 14 + k * 11}"/>`).join("")}
      <path d="M${f1(side === R ? xa + 6 : xa + w - 6)},${y1 - 8} Q${f1(xa + w / 2)},${y1 - 2} ${f1(side === R ? xa + w - 4 : xa + 4)},${y1 - 14}" stroke="${ink}" stroke-width="2.4"/></g>`; };
  // Muskel- und Fettlinien (rechte Seite, gespiegelt)
  const line = (d, w, col, op) => op > .02 ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${f1(op * 100) / 100}"/>` : "";
  const mir = s => s;
  const pecY = 206 + 10 * u + 16 * f;
  let det = "";
  const sides = [R, L];
  sides.forEach(sd => {
    const P = pts => spline(pts.map(sd), false);
    det += line(P([[8, 151], [S * .35, 146], [S * .62, 154]]), 2, sk3, .45 + .2 * lean);                                     // Schlüsselbein
    if (m) {
      det += `<path d="${spline([[3, pecY - 6], [S * .4, pecY + 6], [S * .75, pecY - 5], [S - 12, 194], [S * .72, pecY + 4], [S * .4, pecY + 16], [4, pecY + 4]].map(sd), true)}" fill="${sk2}" opacity="${f1((.15 + .35 * def) * 100) / 100}"/>`;
      det += line(P([[2, 176], [3, pecY - 6], [S * .4, pecY + 6], [S * .75, pecY - 5], [S - 12, 194]]), 2.6, ink, clamp(.35 + .6 * u - .2 * f, .25, .95));
      det += line(P([[S * .62, 157], [S * .86, 176], [S - 6, 190]]), 2, sk3, .25 + .55 * def);                                   // Brust/Schulter
    } else {
      det += `<path d="${P([[0, 192], [S * .28, 180], [S * .58, 184], [S - 16, 200], [S * .66, 230], [S * .3, 234], [0, 222]])}Z" fill="${cloth}" stroke="${ink}" stroke-width="2.8"/>`;
      det += line(P([[0, 190], [S * .3, 186]]), 2, shade(cloth, .7), .7);
    }
    det += line(P([[S + 2, 160], [S + 14, 182], [S + 28, 188]]), 2.2, ink, .3 + .5 * def);                                     // Schultermuskel
    det += line(P([[S + 24, 190 + ta * .1], [S + 46, 190 + ta * .05], [S + 64, 168]]), 2.2, ink, .35 + .4 * u - .2 * f);       // Bizeps unten
    det += `<path d="${P([[S + 6, 200 + ta * .3], [S + 32, 194 + ta * .5], [S + 60 + Fw * .3, 198 + ta * .15], [S + 34, 200 + ta * .55], [S + 4, 202 + ta * .35]])}Z" fill="${sk2}" opacity=".5"/>`;
    det += `<ellipse cx="${sd([S + 38, 0])[0]}" cy="${f1(150 - pk * .7)}" rx="${f1(10 + pk * .2)}" ry="${f1(4 + pk * .1)}" fill="#fff" opacity="${f1((.12 + .2 * u) * 100) / 100}"/>`;
    det += line(P([[S + 60 + Fw * .4, 74], [S + 66 + Fw * .6, 120], [S + 70 + Fw * .6, 172]]), 2, sk3, .3 + .5 * def);   // Unterarm
    det += line(P([[S - 20, 214], [S - 18 + lat * .2, 228]]), 2, sk3, .2 + .4 * def);
    // Bauchmuskeln
    if (def > .04) {
      const aw = m ? 30 : 24;
      [252, 280, 308].forEach((y, i) => { det += line(P([[3, y], [aw * .5, y - 3 + i], [aw, y + 2]]), 2.4, ink, def * (i === 2 ? .7 : .9) * (m ? 1 : .6)); });
      det += line(P([[aw + 6, 232], [aw + 10, 280], [aw + 8, 326]]), 2.2, ink, def * .65);                                      // seitlich
      det += line(P([[aw + 22, 312], [aw + 10, 348], [12, 372]]), 2.2, ink, def * .75);                                          // V-Linie
      for (let k = 0; k < 3; k++) det += line(P([[S - 24 - k * 3, 222 + k * 14], [S - 34 - k * 3, 230 + k * 14]]), 2, ink, def * .6); // Sägemuskel
    }
    // Adern
    if (veins > .02) {
      det += line(P([[S + 58 + Fw * .45, 72], [S + 62 + Fw * .2, 100], [S + 60 + Fw * .55, 130], [S + 68 + Fw * .4, 172]]), 2.6, "#4f7896", veins * .9);
      det += line(P([[S + 62 + Fw * .2, 100], [S + 66 + Fw * .8, 116]]), 2.2, "#4f7896", veins * .8);
      det += line(P([[S + 14, 172], [S + 28, 160 - pk * .35], [S + 44, 162 - pk * .55], [S + 60, 152 - pk * .3]]), 2.6, "#4f7896", veins * .85);
      det += line(P([[S * .6, 162], [S * .75, 176], [S * .8, 190]]), 2, "#4f7896", veins * .45);
    }
    // Fett: Rollen an der Seite
    if (fatv > .02) {
      det += line(P([[W + belly * .55 - 18, 300], [W + belly * .6 - 6, 312]]), 2.2, sk3, fatv * .8);
      det += line(P([[S * .5, pecY + 10], [S * .7, pecY + 6]]), 2, sk3, fatv * .5);
    }
  });
  if (m || true) det += line(`M${CX},${m ? 172 : 240} L${CX},${m ? pecY + 4 : 240}`, 2.2, ink, m ? .5 + .3 * u : 0);
  if (def > .04) det += line(`M${CX},230 L${CX},336`, 2.4, ink, def * .8);
  // Bauchnabel und Bauch über der Hose
  const id = "f" + Math.random().toString(36).slice(2, 7);
  const navY = 334 + f * 10;
  const navel = `<path d="M${CX - 3},${navY} q3,${4 + f * 4} 6,0" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
  const bTop = m ? 372 : 382;
  const over = fatv > .02 ? `<path d="M${CX - W - belly * .4},${bTop - 8} C${CX - W - belly * .2},${bTop + 12 * fatv} ${CX - 40},${bTop + 26 * fatv} ${CX},${bTop + 28 * fatv} C${CX + 40},${bTop + 26 * fatv} ${CX + W + belly * .2},${bTop + 12 * fatv} ${CX + W + belly * .4},${bTop - 8}Z" fill="${skin}"/><path d="M${CX - W * .9},${bTop - 4 + 8 * fatv} C${CX - 40},${bTop + 24 * fatv} ${CX + 40},${bTop + 24 * fatv} ${CX + W * .9},${bTop - 4 + 8 * fatv}" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>` : "";
  const quads = !m && def > .1 ? sides.map(sd => line(spline([[Hh - 4, hem + 18], [Hh - 16, 560], [Hh - 30, 600]].map(sd), false), 2, ink, def * .55) + line(spline([[24, 568], [34, 588], [44, 590]].map(sd), false), 2, ink, def * .5)).join("") : "";
  const band = m ? `<path d="M${CX - Hh - 4},372 L${CX + Hh + 4},372 L${CX + Hh + 5},384 L${CX - Hh - 5},384Z" fill="${shade(cloth, .75)}" stroke="${ink}" stroke-width="2.4"/>` : "";
  return `<svg viewBox="-50 0 500 600" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${o.label || "Comic-Figur"}">
  <defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
  <clipPath id="${id}c"><path d="${spline(torso.slice(0, 3).concat([[S * .6, 156], [S - 10, 178]], torso.slice(AP)).map(R).concat(torso.slice(0, 3).concat([[S * .6, 156], [S - 10, 178]], torso.slice(AP)).reverse().map(L)), true)}"/></clipPath></defs>
  <ellipse cx="200" cy="598" rx="${f1(Hh + 70)}" ry="10" fill="#000" opacity=".08"/>
  <g transform="translate(200 128) scale(.84) translate(-200 -128)">${hairBack}</g>
  <g stroke="${ink}" stroke-width="3.2" stroke-linejoin="round">
    <path d="${legD(R)}" fill="${skin}"/><path d="${legD(L)}" fill="${skin}"/>
    <path d="${silD}" fill="${skin}"/>
  </g>
  <rect x="${f1(CX - Math.max(S - 10, W + belly) - 6)}" y="120" width="${f1(2 * (Math.max(S - 10, W + belly) + 6))}" height="420" fill="url(#${id})" clip-path="url(#${id}c)"/>
  ${quads}
  ${det}${navel}
  <g stroke="${ink}" stroke-width="3" stroke-linejoin="round"><path d="${shortsD(R)}" fill="${cloth}"/><path d="${shortsD(L)}" fill="${cloth}"/></g>
  ${band}
  <path d="M${CX},${(m ? 384 : 386)} L${CX},${m ? 476 : 440}" stroke="${shade(cloth, .6)}" stroke-width="2"/>
  ${over}
  ${fist(R)}${fist(L)}
  <g transform="translate(200 128) scale(.84) translate(-200 -128)">${face}
  ${hairFront}</g>
</svg>`;
}
window.TrackFigure = { svg };
})();
