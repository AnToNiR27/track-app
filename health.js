// Track App – Blutwerte, Krankheit/Schmerzen und Gesundheits-Check
// Alles bleibt auf dem Handy. Fotos von Laborberichten werden mit Tesseract (vendor/ocr, Apache-2.0) direkt im Browser gelesen, nichts wird hochgeladen.
// Daten:
//   track.blood  = [{id,date,vals:{key:Wert in Standard-Einheit}}]
//   track.health = {"YYYY-MM-DD":{state:"ok"|"coming"|"sick", sym:[…], pain:[…], painLvl:0–10, temp:Zahl}}
// Wasser kommt aus track.water (extras.js). API: window.TrackHealth.{today(), bloodCheck(date), latestBlood(), waterGoal(date)}
(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:NaN};
const n0=v=>{const n=num(v);return isFinite(n)&&n>0?n:0};
const fmt=(n,d=1)=>(Math.round(n*10**d)/10**d).toLocaleString("de-DE");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const sex=()=>((get("track.profile",{})||{}).sex==="w"?"w":"m");

/* ---------- Blutwerte: Normalbereiche (typische Erwachsenen-Werte; dein Labor kann leicht andere Grenzen haben) ---------- */
// key: [Name, Standard-Einheit, {m:[min,max], w:[min,max]} oder [min,max], weitere Einheiten {Einheit:Faktor zur Standard-Einheit}, Suchbegriffe fürs Foto]
const MK={
  ferritin:["Ferritin","ng/ml",{m:[30,400],w:[15,150]},{"µg/l":1},/ferritin/i],
  eisen:["Eisen","µg/dl",{m:[60,170],w:[50,170]},{"µmol/l":5.585},/^\s*eisen\b|\beisen\s*\(?(fe|serum)/i],
  hb:["Hämoglobin","g/dl",{m:[13.5,17.5],w:[12,16]},{"mmol/l":1.611,"g/l":0.1},/h[äa]moglobin|\bhb\b/i],
  vitd:["Vitamin D (25-OH)","ng/ml",[30,100],{"nmol/l":0.4},/vitamin\s*d|25[\s-]*oh|calcidiol/i],
  b12:["Vitamin B12","pg/ml",[200,900],{"pmol/l":1.355,"ng/l":1},/b\s*12|cobalamin/i],
  folat:["Folsäure","ng/ml",[4,20],{"nmol/l":0.441,"µg/l":1},/fols[äa]ure|folat/i],
  hba1c:["HbA1c","%",[4,5.6],{"mmol/mol":null},/hba1c|hb\s*a1c/i],
  gluc:["Blutzucker nüchtern","mg/dl",[70,99],{"mmol/l":18.016},/glucose|glukose|blutzucker/i],
  chol:["Gesamtcholesterin","mg/dl",[0,200],{"mmol/l":38.67},/gesamt[\s-]*cholesterin|cholesterin\s*gesamt|^\s*cholesterin\b/i],
  ldl:["LDL-Cholesterin","mg/dl",[0,115],{"mmol/l":38.67},/ldl/i],
  hdl:["HDL-Cholesterin","mg/dl",{m:[40,999],w:[50,999]},{"mmol/l":38.67},/hdl/i],
  tg:["Triglyceride","mg/dl",[0,150],{"mmol/l":88.57},/triglycerid/i],
  harns:["Harnsäure","mg/dl",{m:[3.4,7],w:[2.4,5.7]},{"µmol/l":0.0168},/harns[äa]ure|urat/i],
  alt:["GPT (ALT)","U/l",{m:[0,50],w:[0,35]},{},/gpt|alt\b|alat/i],
  ggt:["Gamma-GT","U/l",{m:[0,60],w:[0,40]},{},/gamma|ggt/i],
  krea:["Kreatinin","mg/dl",{m:[0.7,1.2],w:[0.5,0.9]},{"µmol/l":0.0113},/kreatinin|creatinin/i],
  tsh:["TSH","mU/l",[0.4,4],{"µU/ml":1},/\btsh\b/i],
  crp:["CRP","mg/l",[0,5],{"mg/dl":10},/\bcrp\b/i],
  mg:["Magnesium","mmol/l",[0.75,1.05],{"mg/dl":0.411},/magnesium/i],
  zink:["Zink","µg/dl",[70,120],{"µmol/l":6.54},/zink|zinc/i],
  kalium:["Kalium","mmol/l",[3.5,5.1],{},/kalium/i],
  natrium:["Natrium","mmol/l",[135,145],{},/natrium/i]
};
const ORDER=Object.keys(MK);
const range=k=>{const r=MK[k][2];return Array.isArray(r)?r:r[sex()]};
const status=(k,v)=>{const [a,b]=range(k);if(!isFinite(v))return"";if(v<a)return"low";if(v>b)return"high";
  if(k==="vitd"&&v<30)return"low";if(k==="hba1c"&&v>=5.7)return"high";return"ok"};
// Essensempfehlungen je Wert. Keine Diagnose – bei auffälligen Werten immer mit dem Arzt besprechen.
const ADV={
  ferritin:{low:"Eisenspeicher niedrig: 2–3× pro Woche rotes Fleisch, oft Hülsenfrüchte, Haferflocken, Kürbiskerne. Immer etwas mit Vitamin C dazu (Paprika, Orange). Kaffee, Schwarztee und Milch nicht direkt zum Essen.",high:"Ferritin erhöht: das kann viele Ursachen haben (auch Entzündung). Bitte mit dem Arzt klären. Wenig Alkohol, keine Eisenpräparate auf eigene Faust."},
  eisen:{low:"Eisen niedrig: Fleisch, Linsen, Bohnen, Haferflocken, Kürbiskerne mit Vitamin C kombinieren. Tee und Kaffee erst 1 Stunde nach dem Essen.",high:"Eisen erhöht: bitte mit dem Arzt klären, keine Eisenpräparate einnehmen."},
  hb:{low:"Hämoglobin niedrig (Blutarmut möglich): eisenreich essen wie oben und unbedingt die Ursache ärztlich abklären lassen.",high:"Hämoglobin erhöht: genug trinken, Rauchen meiden, mit dem Arzt besprechen."},
  vitd:{low:"Vitamin D niedrig: täglich 15–30 Min. Sonne auf Gesicht und Arme (Frühling bis Herbst), 1–2× pro Woche fetter Fisch (Lachs, Hering, Makrele), Eier, Pilze. Über ein Präparat und die Dosis mit dem Arzt sprechen.",high:"Vitamin D sehr hoch: Präparate pausieren und mit dem Arzt sprechen."},
  b12:{low:"B12 niedrig: Fleisch, Fisch, Eier, Milchprodukte. Wer vegan lebt, braucht ein B12-Präparat. Dosis mit dem Arzt klären.",high:"B12 erhöht: meist durch Präparate. Mit dem Arzt besprechen."},
  folat:{low:"Folsäure niedrig: viel grünes Gemüse (Spinat, Brokkoli, Feldsalat), Hülsenfrüchte, Vollkorn, Orangen.",high:"Folsäure hoch: meist durch Präparate, mit dem Arzt besprechen."},
  hba1c:{high:"Langzeit-Blutzucker erhöht: Zucker, Softdrinks, Säfte und Weißmehl stark reduzieren. Mehr Gemüse, Hülsenfrüchte, Vollkorn und Eiweiß. Nach dem Essen 10–15 Min. gehen. Abnehmen senkt den Wert deutlich. Unbedingt ärztlich begleiten lassen.",low:"HbA1c sehr niedrig: mit dem Arzt besprechen."},
  gluc:{high:"Nüchtern-Blutzucker erhöht: weniger Zucker und Weißmehl, mehr Ballaststoffe und Bewegung, besonders nach den Mahlzeiten. Ärztlich kontrollieren lassen.",low:"Blutzucker niedrig: regelmäßig essen, mit dem Arzt besprechen."},
  chol:{high:"Gesamtcholesterin erhöht: weniger Wurst, Butter, fettes Fleisch, fetter Käse und Frittiertes. Mehr Haferflocken, Nüsse, Olivenöl, Hülsenfrüchte, Fisch und Gemüse."},
  ldl:{high:"LDL erhöht: gesättigte Fette senken (Wurst, Butter, Sahne, fetter Käse, Fast Food). Jeden Tag Haferflocken oder Hülsenfrüchte (lösliche Ballaststoffe), eine Handvoll Nüsse, Olivenöl statt Butter. Bewegung hilft zusätzlich."},
  hdl:{low:"HDL niedrig: regelmäßige Ausdauer-Bewegung, nicht rauchen, gesunde Fette (Nüsse, Olivenöl, Fisch), Übergewicht abbauen."},
  tg:{high:"Triglyceride erhöht: Zucker, Süßgetränke, Weißmehl und vor allem Alkohol reduzieren. 2× pro Woche fetter Fisch. Abnehmen senkt den Wert schnell."},
  harns:{high:"Harnsäure erhöht: Alkohol (besonders Bier) meiden, weniger Fleisch, Wurst und Innereien, keine zuckerhaltigen Getränke. Viel Wasser trinken (2–3 l)."},
  alt:{high:"Leberwert erhöht: Alkohol weglassen, Zucker und Fruchtzucker-Getränke reduzieren, Gewicht senken. Ursache ärztlich klären."},
  ggt:{high:"Gamma-GT erhöht: oft durch Alkohol oder Fettleber. Alkohol weglassen, weniger Zucker, abnehmen und ärztlich kontrollieren."},
  mg:{low:"Magnesium niedrig: Nüsse, Kerne, Haferflocken, Vollkorn, Hülsenfrüchte, Bananen, Mineralwasser mit viel Magnesium.",high:"Magnesium erhöht: Präparate pausieren, mit dem Arzt besprechen."},
  zink:{low:"Zink niedrig: Rindfleisch, Käse, Haferflocken, Kürbiskerne, Linsen.",high:"Zink erhöht: Präparate pausieren."}
};
const DOC="Dieser Wert liegt außerhalb des üblichen Bereichs. Dazu gibt die App keine Ernährungstipps, bitte direkt mit deinem Arzt besprechen.";

/* ---------- Täglicher Blutwerte-Check aus dem Tagebuch ---------- */
const RX={
  iron:/rind|steak|fleisch|hack|lamm|leber|linsen|bohnen|kichererbs|hafer|kürbiskern|spinat|tofu|hirse/i,
  vitc:/paprika|orange|kiwi|zitron|brokkoli|erdbeer|beere|grapefruit|apfel|mandarin|tomate/i,
  fish:/lachs|hering|makrele|thunfisch|sardin|forelle|fisch|ei\b|eier|pilz/i,
  b12:/fleisch|rind|hähnchen|huhn|pute|fisch|lachs|thunfisch|ei\b|eier|milch|joghurt|käse|quark|skyr/i,
  green:/spinat|brokkoli|salat|kohl|rucola|feldsalat|erbsen|bohnen|linsen|vollkorn|orange/i,
  sugar:/cola|limo|fanta|sprite|saft|schoko|kuchen|torte|süß|gummi|bonbon|eis\b|eiscreme|keks|mcflurry|zucker|donut|croissant|nutella|energy/i,
  satfat:/wurst|salami|speck|butter|sahne|burger|pommes|döner|currywurst|pizza|schnitzel|chips|leberkäse|bratwurst/i,
  fiber:/hafer|linsen|bohnen|kichererbs|nüsse|nuss|mandel|vollkorn|chia|leinsamen|erbsen|gemüse|brokkoli|apfel|beere/i,
  meat:/fleisch|wurst|salami|rind|schwein|leber|niere|speck/i,
  mg:/nuss|nüsse|mandel|kern|hafer|vollkorn|bohnen|linsen|banane|kakao|zartbitter/i,
  zinc:/rind|käse|hafer|kürbiskern|linsen|fleisch/i
};
function dayFood(d){
  const E=(get("track.entries",[])||[]).filter(e=>e.date===d),names=E.map(e=>String(e.name||"")).join(" | ");
  const has=re=>E.filter(e=>re.test(String(e.name||""))).length;
  const kc=E.reduce((s,e)=>s+n0(e.kcal),0),fat=E.reduce((s,e)=>s+n0(e.f100)*n0(e.grams)/100,0);
  const alc=E.filter(e=>e.source==="Alkohol"||e.alcVol!=null).length;
  const water=n0((get("track.water",{})||{})[d]);
  return{E,names,has,kc,fatPct:kc?fat*9/kc*100:0,alc,water};
}
function waterGoal(d){
  const w=n0((get("track.profile",{})||{}).wgt)||75;let g=Math.min(3500,Math.max(1500,Math.round(w*35/250)*250));
  const h=(get("track.health",{})||{})[d||today()]||{};
  if(n0(h.temp)>=38||(h.sym||[]).some(s=>/Fieber|Durchfall|Erbrechen/.test(s)))g+=500;
  const B=latestBlood();if(B&&status("harns",B.vals.harns)==="high")g=Math.max(g,2500);
  return g;
}
function latestBlood(){const L=(get("track.blood",[])||[]).filter(b=>b&&b.vals).sort((a,b)=>String(a.date).localeCompare(String(b.date)));return L[L.length-1]||null}
function bloodCheck(d){
  const B=latestBlood();if(!B)return null;
  const F=dayFood(d),items=[],add=(k,txt,ok)=>{if(!items.some(i=>i.txt===txt))items.push({k,txt,ok})};
  const st=k=>status(k,B.vals[k]);
  if(st("ferritin")==="low"||st("eisen")==="low"||st("hb")==="low"){add("iron","2 eisenreiche Lebensmittel (Fleisch, Linsen, Hafer …)",F.has(RX.iron)>=2);add("iron","Vitamin C dazu (Paprika, Orange, Kiwi …)",F.has(RX.vitc)>=1)}
  if(st("vitd")==="low"){add("vitd","Vitamin-D-Lebensmittel (Fisch, Eier, Pilze)",F.has(RX.fish)>=1);add("vitd","15–30 Min. draußen in der Sonne",null)}
  if(st("b12")==="low")add("b12","2× B12-Quellen (Fleisch, Fisch, Eier, Milchprodukte)",F.has(RX.b12)>=2);
  if(st("folat")==="low")add("folat","Grünes Gemüse oder Hülsenfrüchte",F.has(RX.green)>=1);
  if(st("hba1c")==="high"||st("gluc")==="high"||st("tg")==="high")add("sugar","Höchstens 1 süßes Lebensmittel oder Getränk",F.E.length?F.has(RX.sugar)<=1:null);
  if(st("ldl")==="high"||st("chol")==="high"){add("fat","Höchstens 1 Mal Wurst, Butter, Fast Food & Co.",F.E.length?F.has(RX.satfat)<=1:null);add("fiber","Hafer, Hülsenfrüchte oder Nüsse",F.has(RX.fiber)>=1)}
  if(st("hdl")==="low")add("move","30 Min. Bewegung",null);
  if(st("tg")==="high"||st("harns")==="high"||st("alt")==="high"||st("ggt")==="high")add("alc","Kein Alkohol",F.alc===0);
  if(st("harns")==="high"){add("meat","Wenig Fleisch und Wurst (höchstens 1×)",F.E.length?F.has(RX.meat)<=1:null)}
  if(st("mg")==="low")add("mg","Nüsse, Kerne, Hafer oder Vollkorn",F.has(RX.mg)>=1);
  if(st("zink")==="low")add("zink","Zinkquelle (Rind, Käse, Hafer, Kürbiskerne)",F.has(RX.zinc)>=1);
  if(!items.length)return{B,items,score:null};
  add("water","Wasserziel "+fmt(waterGoal(d)/1000)+" l",F.water>=waterGoal(d));
  const rated=items.filter(i=>i.ok!==null);
  return{B,items,score:rated.length?Math.round(rated.filter(i=>i.ok).length/rated.length*100):null};
}

/* ---------- Krankheit & Schmerzen ---------- */
const SYM=["Halsschmerzen","Schnupfen","Husten","Fieber","Kopfschmerzen","Gliederschmerzen","Müde/schlapp","Übelkeit","Erbrechen","Durchfall","Bauchschmerzen"];
const PAIN=["Kopf","Nacken","Schulter","Oberer Rücken","Unterer Rücken","Brust","Bauch","Hüfte","Knie","Sprunggelenk/Fuß","Ellenbogen/Hand","Muskelkater"];
const CARE={
  "Halsschmerzen":"Salbei- oder Kamillentee, Lutschpastillen, viel Warmes trinken, wenig reden.",
  "Schnupfen":"Viel trinken, Dampf inhalieren (heißes Wasser, Handtuch über den Kopf), Nasenspülung mit Salzwasser.",
  "Husten":"Thymian- oder Spitzwegerichtee, Honig (nicht für Babys), Raumluft feucht halten, viel trinken.",
  "Fieber":"Viel trinken (+0,5 l), Bettruhe, leichte Kost. Kein Sport!",
  "Kopfschmerzen":"Ein großes Glas Wasser, frische Luft, Pause vom Bildschirm, Pfefferminzöl auf die Schläfen.",
  "Gliederschmerzen":"Ausruhen, warmes Bad oder Wärmflasche, viel trinken.",
  "Müde/schlapp":"Früh schlafen, viel trinken, leichtes Essen mit Obst und Gemüse.",
  "Übelkeit":"Ingwertee in kleinen Schlucken, Zwieback, kleine Portionen.",
  "Erbrechen":"Schluckweise trinken (Tee, Wasser mit einer Prise Salz und etwas Zucker), erst später leicht essen.",
  "Durchfall":"Viel trinken (+0,5 l), salzige Brühe, Bananen, Reis, Zwieback. Kein Alkohol, kein Fettiges.",
  "Bauchschmerzen":"Fenchel-Anis-Kümmel-Tee, Wärmflasche, kleine leichte Mahlzeiten."
};
const PCARE={
  "Muskelkater":"Normal nach Training. Lockere Bewegung, Wärme, genug Eiweiß und Schlaf. Nach 2–4 Tagen weg.",
  "Unterer Rücken":"In Bewegung bleiben (Spazieren), Wärme, langes Sitzen unterbrechen. Bettruhe macht es meist schlimmer.",
  "Oberer Rücken":"Wärme, Schultern kreisen, Pausen vom Handy und Schreibtisch.",
  "Nacken":"Wärme, sanft dehnen, Bildschirm auf Augenhöhe.",
  "Knie":"Schonen, bei Schwellung 15 Min. kühlen (nicht direkt auf die Haut), Beine hochlegen. Kein Springen oder Laufen.",
  "Sprunggelenk/Fuß":"Schonen, kühlen, hochlegen. Bei starker Schwellung oder wenn du nicht auftreten kannst: zum Arzt.",
  "Schulter":"Überkopf-Übungen pausieren, sanft bewegen, Wärme.",
  "Hüfte":"Sanft bewegen, Wärme, Belastung reduzieren.",
  "Ellenbogen/Hand":"Belastung reduzieren, nicht schwer greifen.",
  "Kopf":"Wasser trinken, frische Luft, Bildschirmpause.",
  "Bauch":"Wärmflasche, leichte Kost, Tee.",
  "Brust":""
};
function redFlags(h){
  const f=[],sym=h.sym||[],pain=h.pain||[],t=n0(h.temp),lvl=n0(h.painLvl);
  if(pain.includes("Brust"))f.push("Brustschmerzen, besonders mit Atemnot, Schweiß oder Ausstrahlung in Arm oder Kiefer: sofort 112 anrufen.");
  if(t>=39.5)f.push("Fieber über 39,5 °C: heute ärztlich abklären lassen.");
  if(sym.includes("Fieber")&&feverDays()>=3)f.push("Fieber seit 3 Tagen oder länger: zum Arzt.");
  if(sym.includes("Durchfall")&&symDays("Durchfall")>=3)f.push("Durchfall seit über 2 Tagen, Blut im Stuhl oder starke Schwäche: zum Arzt.");
  if(sym.includes("Kopfschmerzen")&&lvl>=8)f.push("Plötzliche, extrem starke Kopfschmerzen, Nackensteife oder Verwirrtheit: sofort 112.");
  if(sym.includes("Bauchschmerzen")&&lvl>=8)f.push("Sehr starke oder zunehmende Bauchschmerzen: heute zum Arzt oder 116 117 anrufen.");
  if(lvl>=8&&!f.length)f.push("Sehr starke Schmerzen: bitte ärztlich abklären lassen (Bereitschaftsdienst 116 117).");
  if(pain.length&&symDaysPain()>=7)f.push("Schmerzen seit über einer Woche: lass es beim Arzt oder Physiotherapeuten anschauen.");
  return f;
}
const H=()=>get("track.health",{})||{};
function streak(test){let n=0,d=today();const all=H();while(all[d]&&test(all[d])){n++;d=shift(d,-1)}return n}
const feverDays=()=>streak(h=>(h.sym||[]).includes("Fieber"));
const symDays=s=>streak(h=>(h.sym||[]).includes(s));
const symDaysPain=()=>streak(h=>(h.pain||[]).length>0);
function setH(d,patch){const all=H();all[d]=Object.assign({},all[d]||{},patch);put("track.health",all);window.dispatchEvent(new CustomEvent("track:health"))}

/* ---------- Styles ---------- */
const css=document.createElement("style");
css.textContent=`
.hl-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.hl-chips button{min-height:36px;font-size:14px;font-weight:500;padding:0 12px;border-radius:99px}
.hl-chips button[aria-pressed=true]{background:var(--green);border-color:var(--green);color:#fff}
.hl-sub{margin-top:14px;font-size:14px;color:var(--mute);font-weight:600}
.hl-red{background:rgba(200,30,30,.12);border:1px solid rgba(200,30,30,.35);border-radius:12px;padding:10px 12px;margin-top:12px;font-size:14px}
.hl-red b{display:block;margin-bottom:4px}
.hl-tips{margin:8px 0 0;padding-left:20px;font-size:14px}.hl-tips li{margin:5px 0}
.hl-tbl{width:100%;border-collapse:collapse;margin-top:10px;font-size:14px}
.hl-tbl td{padding:8px 4px;border-top:1px solid var(--line);vertical-align:top}
.hl-tbl td:nth-child(2){white-space:nowrap;text-align:right;font-weight:600}
.hl-tag{display:inline-block;font-size:12px;font-weight:600;border-radius:99px;padding:1px 8px;white-space:nowrap}
.hl-tag.ok{background:rgba(46,139,87,.15);color:#1e6b42}.hl-tag.low,.hl-tag.high{background:rgba(217,130,43,.18);color:#8a4b0f}
@media (prefers-color-scheme:dark){.hl-tag.ok{color:#8fd6ab}.hl-tag.low,.hl-tag.high{color:#f0b77a}}
.hl-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:10px}
.hl-form label{font-size:13px}.hl-form .u{display:flex;gap:4px}.hl-form .u input{flex:1}.hl-form .u select{width:auto;flex:none;padding:8px 4px;font-size:13px}
.hl-check{list-style:none;padding:0;margin:8px 0 0}.hl-check li{display:flex;gap:10px;padding:7px 0;border-top:1px solid var(--line);font-size:15px}
.hl-check li:first-child{border-top:0}.hl-check i{font-style:normal;flex:none;width:22px;text-align:center}
.hl-temp{display:flex;gap:8px;align-items:flex-end;margin-top:8px}.hl-temp input{max-width:120px;margin:0}
`;
document.head.appendChild(css);

/* ---------- Karte im Tagebuch: Wie fühlt sich dein Körper an? ---------- */
const hc=document.createElement("div");hc.className="card";hc.id="hlCard";
const curDay=()=>($("day")&&$("day").value)||today();
function renderHC(){
  if(!hc.isConnected)return;
  const d=curDay(),h=H()[d]||{},state=h.state||"",sym=h.sym||[],pain=h.pain||[];
  const flags=redFlags(h),tips=[];
  sym.forEach(s=>CARE[s]&&tips.push("<b>"+esc(s)+":</b> "+esc(CARE[s])));
  pain.forEach(p=>PCARE[p]&&tips.push("<b>"+esc(p)+":</b> "+esc(PCARE[p])));
  if(state==="coming")tips.unshift("<b>Du wirst krank?</b> Heute früh schlafen, viel trinken (Tee, Wasser), Obst und Gemüse essen, Training ganz locker oder Pause, kein Alkohol.");
  if(state==="sick"){const neck=sym.some(s=>/Fieber|Gliederschmerzen|Husten|Übelkeit|Erbrechen|Durchfall|Bauch/.test(s));
    tips.unshift("<b>Training:</b> "+(neck||n0(h.temp)>=38?"Heute kein Sport. Mit Fieber oder Beschwerden im ganzen Körper kann Training dem Herzen schaden.":"Nur Beschwerden über dem Hals (Schnupfen, Hals)? Dann geht ein lockerer Spaziergang, aber kein hartes Training."))}
  if(state==="sick"||state==="coming"||sym.length)tips.push("<b>Trinken:</b> heute mindestens "+fmt(waterGoal(d)/1000)+" l.");
  hc.innerHTML=`<h2>Wie fühlt sich dein Körper an?</h2>
  <div class="hl-chips" role="group" aria-label="Zustand">${[["ok","😊 Mir geht's gut"],["coming","🤧 Ich werde krank"],["sick","🤒 Ich bin krank"]].map(([k,l])=>`<button data-st="${k}" aria-pressed="${state===k}">${l}</button>`).join("")}</div>
  ${state&&state!=="ok"||sym.length?`<div class="hl-sub">Beschwerden</div><div class="hl-chips">${SYM.map(s=>`<button data-sym="${esc(s)}" aria-pressed="${sym.includes(s)}">${esc(s)}</button>`).join("")}</div>
  <div class="hl-temp"><div><label for="hlT">Temperatur °C (optional)</label><input id="hlT" type="text" inputmode="decimal" placeholder="37,5" value="${h.temp?esc(String(h.temp).replace(".",",")):""}"></div><button data-temp="1">Speichern</button></div>`:""}
  <div class="hl-sub">Schmerzen? (optional)</div>
  <div class="hl-chips">${PAIN.map(p=>`<button data-pain="${esc(p)}" aria-pressed="${pain.includes(p)}">${esc(p)}</button>`).join("")}</div>
  ${pain.length||sym.length?`<div class="row"><div><label for="hlL">Wie stark? ${n0(h.painLvl)?"("+n0(h.painLvl)+" von 10)":""}</label><input id="hlL" type="range" min="0" max="10" step="1" value="${n0(h.painLvl)}" style="padding:0"></div></div>`:""}
  ${flags.length?`<div class="hl-red" role="alert"><b>⚠️ Bitte ernst nehmen</b>${flags.map(f=>esc(f)).join("<br>")}</div>`:""}
  ${tips.length?`<ul class="hl-tips">${tips.map(t=>`<li>${t}</li>`).join("")}</ul>`:""}
  ${state||sym.length||pain.length?`<p class="hint">Allgemeine Hausmittel-Tipps, keine Diagnose. Wenn es dir schlechter geht oder du unsicher bist: Hausarzt oder ärztlicher Bereitschaftsdienst 116 117. Im Notfall 112.</p>`:""}
  ${state||sym.length||pain.length?`<div class="btns"><button data-hclear="1">Eintrag für diesen Tag löschen</button></div>`:""}`;
}
hc.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const d=curDay(),h=H()[d]||{};
  if(b.dataset.st){setH(d,{state:h.state===b.dataset.st?"":b.dataset.st});if(b.dataset.st==="ok")setH(d,{sym:[]})}
  else if(b.dataset.sym){const s=h.sym||[];setH(d,{sym:s.includes(b.dataset.sym)?s.filter(x=>x!==b.dataset.sym):s.concat(b.dataset.sym)})}
  else if(b.dataset.pain){const s=h.pain||[];setH(d,{pain:s.includes(b.dataset.pain)?s.filter(x=>x!==b.dataset.pain):s.concat(b.dataset.pain)})}
  else if(b.dataset.temp){const t=num($("hlT").value);setH(d,{temp:isFinite(t)&&t>30&&t<45?t:null})}
  else if(b.dataset.hclear){const all=H();delete all[d];put("track.health",all);window.dispatchEvent(new CustomEvent("track:health"))}
  else return;
  renderHC();
});
hc.addEventListener("change",e=>{if(e.target.id==="hlL"){setH(curDay(),{painLvl:+e.target.value});renderHC()}});

/* ---------- Karte in „Mein Bedarf“: Meine Blutwerte ---------- */
const bc=document.createElement("div");bc.className="card";bc.id="blCard";
let editing=false,prefill={},ocrMsg="";
function unitSel(k){const units=[MK[k][1]].concat(Object.keys(MK[k][3]).filter(u=>MK[k][3][u]!==null));return units.length>1?`<select data-unit="${k}" aria-label="Einheit ${esc(MK[k][0])}">${units.map(u=>`<option${prefill["_u_"+k]===u?" selected":""}>${esc(u)}</option>`).join("")}</select>`:`<span style="font-size:13px;color:var(--mute);align-self:center">${esc(MK[k][1])}</span>`}
function renderBC(){
  if(!bc.isConnected)return;
  const B=latestBlood(),all=(get("track.blood",[])||[]).length;
  let body="";
  if(editing){
    body=`<p class="hint" style="margin-top:0">Fotografiere deinen Laborbericht, dann liest die App die Werte direkt auf dem Handy aus (nichts wird hochgeladen). Bitte jede Zahl kurz mit dem Bericht vergleichen. Oder trag die Werte von Hand ein, leere Felder sind okay.</p>
    <div class="btns" style="margin-top:0"><label class="pri" style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;background:var(--tom);color:#fff;font:600 16px Figtree,sans-serif;cursor:pointer">📷 Foto vom Bericht<input id="blPhoto" type="file" accept="image/*" style="display:none"></label></div>
    <div class="msg" id="blMsg">${esc(ocrMsg)}</div>
    <div class="row"><div><label for="blDate">Datum der Blutabnahme</label><input id="blDate" type="date" value="${esc(prefill._date||today())}"></div></div>
    <div class="hl-form">${ORDER.map(k=>`<div><label for="bl_${k}">${esc(MK[k][0])}</label><div class="u"><input id="bl_${k}" type="text" inputmode="decimal" value="${prefill[k]!=null?esc(String(prefill[k]).replace(".",",")):""}">${unitSel(k)}</div></div>`).join("")}</div>
    <div class="btns"><button class="pri" data-blsave="1">Werte speichern</button><button data-blcancel="1">Abbrechen</button></div>`;
  }else if(B){
    const rows=ORDER.filter(k=>isFinite(num(B.vals[k])));
    const bad=rows.filter(k=>status(k,B.vals[k])!=="ok");
    body=`<p class="hint" style="margin-top:0">Stand ${parseDay(B.date).toLocaleDateString("de-DE")} · ${bad.length?bad.length+" Wert"+(bad.length>1?"e":"")+" außerhalb des üblichen Bereichs":"alle eingetragenen Werte im üblichen Bereich"}</p>
    <table class="hl-tbl"><tbody>${rows.map(k=>{const v=num(B.vals[k]),s=status(k,v),[a,b2]=range(k);return`<tr><td>${esc(MK[k][0])}<br><small style="color:var(--mute)">üblich ${b2>=999?"über "+fmt(a,2):a<=0?"unter "+fmt(b2,2):fmt(a,2)+"–"+fmt(b2,2)} ${esc(MK[k][1])}</small></td><td>${esc(fmt(v,2))} ${esc(MK[k][1])}<br><span class="hl-tag ${s}">${s==="ok"?"✓ im Bereich":s==="low"?"▼ zu niedrig":"▲ zu hoch"}</span></td></tr>`}).join("")}</tbody></table>
    ${bad.length?`<div class="hl-sub">Was du essen kannst, um die Werte zu verbessern</div><ul class="hl-tips">${bad.map(k=>`<li><b>${esc(MK[k][0])}:</b> ${esc((ADV[k]&&ADV[k][status(k,B.vals[k])])||DOC)}</li>`).join("")}</ul>
    <p class="hint">Der Coach prüft ab jetzt jeden Tag, ob dein Essen dazu passt (Karte „Blutwerte-Check“), bis du neue Werte einträgst. Lass auffällige Werte nach 8–12 Wochen kontrollieren.</p>`:""}
    <p class="hint">Normalbereiche sind typische Werte für Erwachsene. Dein Labor kann leicht andere Grenzen angeben, die gelten dann. Die App stellt keine Diagnose, besprich deine Werte immer mit deinem Arzt.</p>`;
  }else body=`<p class="hint" style="margin-top:0">Hast du Blutwerte vom Arzt? Trag sie ein (Foto oder von Hand). Die App zeigt dir, welche Werte auffällig sind, was du dafür essen kannst, und prüft jeden Tag, ob dein Essen dazu passt.</p>`;
  bc.innerHTML=`<h2>Meine Blutwerte</h2>${body}${editing?"":`<div class="btns"><button class="pri" data-blnew="1">${B?"Neue Werte eintragen":"Blutwerte eintragen"}</button>${B?`<button data-bldel="1">Letzte Werte löschen</button>`:""}</div>${all>1?`<p class="hint">${all} Blutbilder gespeichert.</p>`:""}`}`;
}
function readForm(){
  const vals={};ORDER.forEach(k=>{const v=num(($("bl_"+k)||{}).value);if(!isFinite(v))return;const us=bc.querySelector(`[data-unit="${k}"]`),u=us?us.value:MK[k][1],f=u===MK[k][1]?1:MK[k][3][u];if(f)vals[k]=Math.round(v*f*100)/100});
  return vals;
}
bc.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.blnew){editing=true;prefill={};ocrMsg=""}
  else if(b.dataset.blcancel){editing=false}
  else if(b.dataset.bldel){const L=(get("track.blood",[])||[]).sort((a,b)=>String(a.date).localeCompare(String(b.date)));if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Wirklich löschen?";return}L.pop();put("track.blood",L);window.dispatchEvent(new CustomEvent("track:health"))}
  else if(b.dataset.blsave){const vals=readForm();if(!Object.keys(vals).length){$("blMsg").textContent="Bitte mindestens einen Wert eintragen.";$("blMsg").className="msg err";return}
    const L=get("track.blood",[])||[];L.push({id:"bl"+Date.now().toString(36),date:$("blDate").value||today(),vals,createdAt:Date.now()});put("track.blood",L);editing=false;window.dispatchEvent(new CustomEvent("track:health"))}
  else return;
  renderBC();
});
bc.addEventListener("change",async e=>{
  if(e.target.id!=="blPhoto"||!e.target.files||!e.target.files[0])return;
  const file=e.target.files[0];const keep={};ORDER.forEach(k=>{const v=($("bl_"+k)||{}).value;if(v)keep[k]=v});keep._date=($("blDate")||{}).value;
  prefill=keep;ocrMsg="Lese den Bericht … das dauert beim ersten Mal ca. 20–40 Sekunden.";renderBC();
  try{
    const txt=await ocr(file,p=>{const m=$("blMsg");if(m)m.textContent="Lese den Bericht … "+Math.round(p*100)+" %"});
    const found=parseLab(txt);const n=Object.keys(found).filter(k=>!k.startsWith("_")).length;
    prefill=Object.assign({},keep,found);
    ocrMsg=n?n+" Werte erkannt. Bitte jede Zahl und Einheit mit dem Bericht vergleichen und fehlende ergänzen.":"Keine Werte erkannt. Versuch ein schärferes Foto (gerade, gutes Licht, nur die Tabelle) oder trag die Werte von Hand ein.";
  }catch(err){ocrMsg="Das Foto konnte nicht gelesen werden. Bitte trag die Werte von Hand ein."}
  renderBC();
});

/* ---------- Foto-Erkennung (läuft lokal) ---------- */
let tessP=null;
function loadTess(){if(window.Tesseract)return Promise.resolve();if(tessP)return tessP;
  tessP=new Promise((res,rej)=>{const s=document.createElement("script");s.src="vendor/ocr/tesseract.min.js";s.onload=res;s.onerror=()=>{tessP=null;rej()};document.head.appendChild(s)});return tessP}
async function ocr(file,onP){
  await loadTess();
  const base=new URL("vendor/ocr/",location.href).href;
  const w=await Tesseract.createWorker("deu",1,{workerPath:base+"worker.min.js",corePath:base,langPath:base+"lang",gzip:true,logger:m=>{if(m.status==="recognizing text"&&onP)onP(m.progress)}});
  try{const r=await w.recognize(file);return r.data.text||""}finally{await w.terminate()}
}
function parseLab(txt){
  const out={},lines=String(txt).split(/\n+/),nu=x=>x.toLowerCase().replace(/\s/g,"").replace(/[µμ]/g,"u");
  for(const k of ORDER){
    const re=new RegExp(MK[k][4].source,"gi");
    for(const line of lines){
      re.lastIndex=0;if(!re.test(line))continue;
      if(k==="hb"&&/a1c/i.test(line))continue;
      if(k==="chol"&&/ldl|hdl/i.test(line))continue;
      if(k==="eisen"&&/bindung|kapazit|transferrin/i.test(line))continue;
      let after=line.replace(re,"§").split("§").pop();
      if(k==="vitd")after=after.replace(/^[\s-]*[23]\b/,"");
      const m=after.match(/(\d+(?:[.,]\d+)?)/);if(!m)continue;
      const v=num(m[1]);if(!isFinite(v))continue;
      let unit=MK[k][1];const rest=nu(after.slice(after.indexOf(m[1])+m[1].length,after.indexOf(m[1])+m[1].length+14));
      for(const u of [MK[k][1]].concat(Object.keys(MK[k][3])))if(rest.startsWith(nu(u))){unit=u;break}
      if(MK[k][3][unit]===null)continue;
      out[k]=v;out["_u_"+k]=unit;break;
    }
  }
  const dm=String(txt).match(/(\d{1,2})\.(\d{1,2})\.(20\d\d)/);
  if(dm){const d=dm[3]+"-"+pad(+dm[2])+"-"+pad(+dm[1]);if(d<=today())out._date=d}
  return out;
}

/* ---------- Einhängen ---------- */
function mount(){
  const dia=$("v-diary");
  if(dia&&!hc.isConnected){const a=$("mdCard")||$("hbStats")||dia.querySelector(".card");if(a&&a.nextSibling)dia.insertBefore(hc,a.nextSibling);else dia.appendChild(hc)}
  const need=$("v-need");
  if(need&&!bc.isConnected){const cards=need.querySelectorAll(".card");const last=cards[cards.length-1];if(last&&last.nextSibling)need.insertBefore(bc,last.nextSibling);else need.appendChild(bc)}
  renderHC();renderBC();
}
const dk=()=>$("dayK");
window.addEventListener("track:view",e=>{mount();if(e.detail==="diary")renderHC();if(e.detail==="need")renderBC()});
window.addEventListener("storage",e=>{if(/^track\.(health|blood)/.test(e.key||"")){renderHC();renderBC()}});
document.addEventListener("change",e=>{if(e.target&&e.target.id==="day")setTimeout(renderHC,0)});
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#prev,#next"))setTimeout(renderHC,0)});

window.TrackHealth={today:()=>H()[today()]||{},day:d=>H()[d]||{},bloodCheck,latestBlood,waterGoal,status,MK,parseLab,redFlags};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
