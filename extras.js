// Nuvio – Extras: Einrichtungs-Assistent, Wasser, Datensicherung, Erinnerungen (Kalender), Datenschutz/Impressum.
// Daten: "track.water" = {"YYYY-MM-DD": ml}, "track.onboarded" = 1, "track.reminders" = {...}. Automatische Sicherungen: "trackbak.YYYY-MM-DD".
(function(){
"use strict";
const $=id=>document.getElementById(id);
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const pad=n=>String(n).padStart(2,"0"),ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()),today=()=>ds(new Date());
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const int=n=>Math.round(n).toLocaleString("de-DE");
const css=document.createElement("style");css.textContent=`
.topbtn{position:absolute;right:max(4vw,12px);top:calc(14px + env(safe-area-inset-top));background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.3);min-height:40px;font-size:14px}
.top{position:relative}
#ob{position:fixed;inset:0;z-index:90;background:var(--bg);overflow:auto;padding:calc(24px + env(safe-area-inset-top)) max(5vw,18px) 40px}
#ob .in{max-width:520px;margin:0 auto}#ob h1{color:var(--wine);font-size:30px;margin:6px 0 6px}#ob p{color:var(--mute);margin:0 0 16px}
#ob .dots{display:flex;gap:6px;margin-bottom:18px}#ob .dots i{flex:1;height:4px;border-radius:4px;background:var(--line)}#ob .dots i.on{background:var(--wine)}
#ob .opt{display:grid;gap:8px}#ob .opt button{text-align:left;min-height:56px;padding:10px 14px;border-radius:12px}#ob .opt button[aria-pressed=true]{border-color:var(--blue);background:color-mix(in srgb,var(--blue) 10%,var(--card));box-shadow:inset 0 0 0 1px var(--blue)}
#ob .opt small{display:block;color:var(--mute);font-weight:400}
#ob .nav2{display:flex;justify-content:space-between;gap:10px;margin-top:22px}#ob .nav2 .pri{flex:1}
.water{margin-top:12px;border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}
.water h3{margin:0;font-size:15px}.water .g{display:flex;gap:3px;flex-wrap:wrap;margin-top:6px}.water .g i{width:14px;height:20px;border-radius:3px 3px 5px 5px;border:1.5px solid var(--blue);opacity:.35}.water .g i.f{background:var(--blue);opacity:1}
.water small{color:var(--mute);font-size:13px;display:block;margin-top:4px}.water .wb{display:flex;gap:6px;align-items:center}.water .wb button{width:44px;padding:0;font-size:20px}
#v-more .item{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}#v-more .item:first-of-type{border-top:0}
#v-more .legal{font-size:14.5px;line-height:1.6}#v-more .legal h3{font-size:16px;margin:18px 0 4px}#v-more .legal p,#v-more .legal li{color:var(--ink)}
.chkrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line)}.chkrow:first-of-type{border-top:0}.chkrow label{color:var(--ink);font-size:15px;display:flex;gap:8px;align-items:center;flex:1;min-width:180px}
.chkrow input[type=checkbox]{width:22px;min-height:22px;margin:0}.chkrow input[type=time]{width:auto;min-height:40px;margin:0}
.days{display:flex;gap:4px}.days button{min-height:34px;width:38px;padding:0;font-size:13px;border-radius:8px}.days button[aria-pressed=true]{background:var(--blue);border-color:var(--blue);color:#fff}
`;document.head.appendChild(css);

/* ---------- Mehr-Seite ---------- */
const head=document.querySelector("header.top");
if(head){const b=document.createElement("button");b.className="topbtn";b.textContent="Mehr";b.setAttribute("aria-label","Einstellungen, Sicherung, Datenschutz");b.onclick=()=>window.TrackApp&&TrackApp.view("more");head.appendChild(b)}
const sec=document.createElement("section");sec.id="v-more";sec.hidden=true;
sec.innerHTML=`
<div class="card" id="cloudCard"></div>
<div class="card"><h2>Mein Profil</h2><p class="hint" style="margin-top:0">Größe, Gewicht, Alter und Ziel Schritt für Schritt neu eingeben.</p><div class="btns"><button id="obAgain">Einrichtung neu starten</button></div></div>
<div class="card"><h2>Datensicherung</h2>
  <p class="hint" style="margin-top:0">Ohne Konto liegen deine Daten nur auf diesem Gerät. Speichere ab und zu eine Sicherung als Datei, z. B. in iCloud Drive oder per Mail an dich selbst. Damit kannst du alles auch auf ein neues Handy holen.</p>
  <div class="btns"><button class="pri" id="bkSave">Sicherung als Datei speichern</button><label class="photo" style="display:inline-block"><span class="btnlike" style="border:1px solid var(--line);background:var(--card);min-height:44px">Sicherung laden</span><input type="file" id="bkLoad" accept=".json,application/json"></label></div>
  <div class="msg" id="bkMsg"></div>
  <h3 style="font-size:15px;margin:18px 0 4px">Automatische Sicherungen</h3>
  <p class="hint" style="margin-top:0">Die App merkt sich jeden Tag einen Stand (die letzten 7 Tage). Falls etwas schiefgeht, kannst du zurückspringen.</p>
  <div id="bkList"></div>
  <p class="hint" id="bkPersist"></p>
</div>
<div class="card"><h2>Erinnerungen</h2>
  <p class="hint" style="margin-top:0">Eine Web-App kann dich nicht zuverlässig im Hintergrund erinnern. Darum trägt die App die Erinnerungen in deinen Kalender ein, mit Hinweiston. Das funktioniert immer und kostet nichts.</p>
  <div id="remList"></div>
  <div class="btns"><button class="pri" id="remIcs">Zum Kalender hinzufügen</button></div>
  <div class="msg" id="remMsg"></div>
</div>

<details class="card" id="privacy"><summary><h2>Datenschutz</h2></summary><div class="legal" id="privText"></div></details>
<details class="card" id="install"><summary><h2>App installieren</h2></summary><div class="legal" id="instText"></div></details>
<details class="card" id="healthNote"><summary><h2>Gesundheitshinweis</h2></summary><div class="legal" id="hnText"></div></details>
<details class="card" id="terms"><summary><h2>Nutzungsbedingungen</h2></summary><div class="legal" id="tosText"></div></details>
<details class="card" id="imprint"><summary><h2>Impressum</h2></summary><div class="legal" id="impText"></div></details>
<p class="hint" id="moreVer"></p>`;
document.querySelector("main.wrap").appendChild(sec);

/* ---------- Datensicherung ---------- */
const keys=()=>Object.keys(localStorage).filter(k=>k.startsWith("track."));
const snapshot=()=>{const o={};keys().forEach(k=>o[k]=localStorage.getItem(k));return{app:"track-app",v:2,at:new Date().toISOString(),data:o}};
function restore(snap){
  if(!snap||typeof snap!=="object")throw 0;
  let data=snap.data;
  if(!data&&Array.isArray(snap.entries)){data={"track.entries":JSON.stringify(snap.entries)};if(snap.goal)data["track.goal"]=JSON.stringify(snap.goal);if(snap.profile)data["track.profile"]=JSON.stringify(snap.profile);if(snap.body)data["track.body"]=JSON.stringify(snap.body)}
  if(!data||typeof data!=="object")throw 0;
  autoBackup(true);
  keys().forEach(k=>localStorage.removeItem(k));
  Object.entries(data).forEach(([k,v])=>{if(k.startsWith("track.")&&typeof v==="string")localStorage.setItem(k,v)});
  location.reload();
}
function autoBackup(force){
  const k="trackbak."+today();if(!force&&localStorage.getItem(k))return;
  if(!keys().length)return;
  try{localStorage.setItem(k,JSON.stringify(snapshot()))}catch(e){}
  Object.keys(localStorage).filter(x=>x.startsWith("trackbak.")).sort().reverse().slice(7).forEach(x=>localStorage.removeItem(x));
}
function renderBk(){
  const list=Object.keys(localStorage).filter(x=>x.startsWith("trackbak.")).sort().reverse();
  $("bkList").innerHTML=list.length?list.map(k=>{let n=0;try{n=JSON.parse(JSON.parse(localStorage.getItem(k)).data["track.entries"]||"[]").length}catch(e){}
    const d=k.slice(9).split("-");return `<div class="item"><span>${esc(d[2]+"."+d[1]+"."+d[0])} · ${esc(n)} Einträge</span><button data-bk="${esc(k)}">Wiederherstellen</button></div>`}).join(""):`<p class="hint">Noch keine.</p>`;
}
$("bkList").onclick=e=>{const b=e.target.closest("[data-bk]");if(!b)return;
  if(b.dataset.sure){try{restore(JSON.parse(localStorage.getItem(b.dataset.bk)))}catch(err){$("bkMsg").textContent="Diese Sicherung ist beschädigt."}}
  else{b.dataset.sure=1;b.textContent="Wirklich? Aktueller Stand wird ersetzt";b.classList.add("pri")}};
$("bkSave").onclick=()=>{
  const blob=new Blob([JSON.stringify(snapshot(),null,1)],{type:"application/json"}),a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download="track-app-sicherung-"+today()+".json";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  put("track.lastExport",today());$("bkMsg").textContent="Sicherung erstellt. Am iPhone: „In Dateien sichern“ wählen, z. B. in iCloud Drive.";
};
$("bkLoad").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const snap=JSON.parse(await f.text());$("bkMsg").innerHTML="";const b=document.createElement("button");b.className="pri";b.textContent="Jetzt laden (ersetzt die Daten auf diesem Gerät)";b.onclick=()=>{try{restore(snap)}catch(err){$("bkMsg").textContent="Das ist keine gültige Sicherung."}};
    $("bkMsg").textContent="Sicherung vom "+(snap.at?new Date(snap.at).toLocaleDateString("de-DE"):"?")+" gefunden. ";$("bkMsg").appendChild(b)}
  catch(err){$("bkMsg").textContent="Das ist keine gültige Sicherung."}});
autoBackup(false);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().then(ok=>{$("bkPersist").textContent=ok?"Dein Browser hält die Daten dauerhaft fest.":"Tipp: Leg die App auf den Home-Bildschirm, dann löscht Safari die Daten nicht nach längerer Pause."}).catch(()=>{});

/* ---------- Erinnerungen als Kalender-Datei ---------- */
const DAYN=["MO","TU","WE","TH","FR","SA","SU"],DAYL=["Mo","Di","Mi","Do","Fr","Sa","So"];
const REM=Object.assign({weigh:{on:true,t:"07:30"},water:{on:true,t:"10:00"},train:{on:true,t:"18:00",d:[0,2,4]},log:{on:true,t:"20:00"}},get("track.reminders",{}));
const RL=[["weigh","Wiegen (jeden Morgen)"],["water","Wasser trinken (10, 13 und 16 Uhr)"],["train","Training"],["log","Essen eintragen (abends)"]];
function renderRem(){
  $("remList").innerHTML=RL.map(([k,l])=>`<div class="chkrow"><label><input type="checkbox" data-k="${k}" ${REM[k].on?"checked":""}> ${esc(l)}</label>${k==="water"?"":`<input type="time" data-t="${k}" value="${esc(REM[k].t)}" aria-label="Uhrzeit">`}${k==="train"?`<div class="days">${DAYL.map((d,i)=>`<button data-d="${i}" aria-pressed="${REM.train.d.includes(i)}">${d}</button>`).join("")}</div>`:""}</div>`).join("");
}
$("remList").addEventListener("change",e=>{const c=e.target.closest("[data-k]"),t=e.target.closest("[data-t]");if(c)REM[c.dataset.k].on=c.checked;if(t)REM[t.dataset.t].t=t.value||REM[t.dataset.t].t;put("track.reminders",REM)});
$("remList").addEventListener("click",e=>{const b=e.target.closest("[data-d]");if(!b)return;const i=+b.dataset.d,a=REM.train.d;REM.train.d=a.includes(i)?a.filter(x=>x!==i):a.concat(i).sort();put("track.reminders",REM);renderRem()});
function ics(){
  const now=new Date(),stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d+/,""),d0=ds(now).replace(/-/g,""),url=location.origin+location.pathname;
  const ev=(id,title,time,rule,desc)=>["BEGIN:VEVENT","UID:track-"+id+"-"+d0+"@track-app","DTSTAMP:"+stamp,"DTSTART:"+d0+"T"+time.replace(":","")+"00","DURATION:PT10M","RRULE:"+rule,"SUMMARY:"+title,"DESCRIPTION:"+desc+"\\n"+url,"URL:"+url,"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+title,"TRIGGER:PT0M","END:VALARM","END:VEVENT"];
  let L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Nuvio//DE","CALSCALE:GREGORIAN","X-WR-CALNAME:Nuvio"];
  if(REM.weigh.on)L=L.concat(ev("weigh","Nuvio: Wiegen",REM.weigh.t,"FREQ=DAILY","Morgens nach dem Klo, vor dem Frühstück wiegen und eintragen."));
  if(REM.water.on)["10:00","13:00","16:00"].forEach((t,i)=>L=L.concat(ev("water"+i,"Nuvio: Ein Glas Wasser",t,"FREQ=DAILY","Trink ein Glas Wasser und tipp in der App auf +.")));
  if(REM.train.on&&REM.train.d.length)L=L.concat(ev("train","Nuvio: Training",REM.train.t,"FREQ=WEEKLY;BYDAY="+REM.train.d.map(i=>DAYN[i]).join(","),"Zeit fürs Training. Den Plan findest du im Coach."));
  if(REM.log.on)L=L.concat(ev("log","Nuvio: Essen eintragen",REM.log.t,"FREQ=DAILY","Hast du alles eingetragen, was du heute gegessen hast?"));
  L.push("END:VCALENDAR");return L.join("\r\n");
}
$("remIcs").onclick=()=>{
  if(!RL.some(([k])=>REM[k].on)){$("remMsg").textContent="Wähle mindestens eine Erinnerung.";return}
  const blob=new Blob([ics()],{type:"text/calendar"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="nuvio-erinnerungen.ics";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  $("remMsg").textContent="Am iPhone: Datei öffnen und „Alle hinzufügen“ tippen. Ändern oder löschen kannst du sie später in der Kalender-App.";
};

/* ---------- Datenschutz und Impressum ---------- */
$("privText").innerHTML=`
<p><b>Kurz gesagt:</b> Ohne Konto bleibt alles, was du einträgst, auf deinem Gerät im Speicher deines Browsers. Wenn du dich freiwillig anmeldest, werden deine App-Daten zusätzlich verschlüsselt übertragen und in deinem Konto auf einem Server in der EU gespeichert, damit sie auf all deinen Geräten gleich sind. Wir verkaufen keine Daten, es gibt keine Werbung und kein Tracking.</p>
<h3>1. Verantwortlich</h3><p>Siehe Impressum.</p>
<h3>2. Welche Daten die App speichert</h3><p>Auf deinem Gerät (im Browser-Speicher „localStorage“): Tagebuch-Einträge, Profil (Alter, Geschlecht, Größe, Gewicht, Ziel), Körperdaten, Schritte und Sport, Wasser, Gewohnheiten (Alkohol, Rauchen, Schlaf), Stimmung und Zyklus, eigene Produkte, Gerichte und Favoriten sowie Einstellungen. Darunter sind Gesundheitsdaten. Ohne Konto verlassen sie dein Gerät nicht, außer du speicherst selbst eine Sicherung als Datei oder nutzt „Claude fragen“. Mit Konto siehe Punkt 3a. Du kannst alles löschen, indem du die Website-Daten in deinem Browser löschst.</p>
<h3>3. Hosting</h3><p>Die App wird über GitHub Pages (GitHub Inc., USA) ausgeliefert. Beim Aufruf verarbeitet GitHub technisch nötige Daten wie deine IP-Adresse und Browser-Angaben in Server-Protokollen. Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO). Mehr: <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">Datenschutzerklärung von GitHub</a>.</p>
<h3>3a. Konto und Abgleich zwischen Geräten (freiwillig)</h3><p>Du kannst dich mit E-Mail und Passwort, mit Google oder mit Apple anmelden. Dann speichert die App deine E-Mail-Adresse und alle App-Daten aus Punkt 2 (auch Gesundheitsdaten) in deinem Konto, damit du sie auf mehreren Geräten nutzen kannst. Fortschrittsfotos werden nicht hochgeladen. Anbieter ist Supabase Inc. (USA); die Daten liegen auf Servern in der EU (Frankfurt), werden verschlüsselt übertragen und nur dir angezeigt. Supabase ist unser Auftragsverarbeiter, mit EU-Standardvertragsklauseln. Rechtsgrundlage ist deine ausdrückliche Einwilligung, die du mit der Anmeldung gibst (Art. 6 Abs. 1 lit. a und Art. 9 Abs. 2 lit. a DSGVO). Bei Google oder Apple erfahren diese Anbieter, dass du dich bei Nuvio anmeldest; von ihnen bekommen wir nur deine E-Mail-Adresse und ggf. deinen Namen. Du kannst dich jederzeit abmelden und unter „Mehr“, „Konto und Geräte“, „Konto und Cloud-Daten löschen“ dein Konto mit allen Cloud-Daten sofort endgültig löschen. Damit widerrufst du auch deine Einwilligung. Mehr: <a href="https://supabase.com/privacy" target="_blank" rel="noopener">Datenschutz Supabase</a>.</p>
<h3>4. Produktsuche (Open Food Facts)</h3><p>Wenn du einen Barcode scannst oder ein Produkt suchst, schickt die App den Barcode bzw. Suchbegriff an Open Food Facts (gemeinnütziger Verein, Frankreich), und Produktbilder werden von dort geladen. Dabei wird deine IP-Adresse übertragen. Es werden keine Tagebuch- oder Gesundheitsdaten gesendet. Mehr: <a href="https://world.openfoodfacts.org/privacy" target="_blank" rel="noopener">Datenschutz Open Food Facts</a>.</p>
<h3>5. Kamera und Fotos</h3><p>Kamera und Fotos werden nur auf deinem Gerät ausgewertet (Barcode lesen, Essensfoto anzeigen, Laborberichte lesen). Nichts wird hochgeladen. Blutwerte und Gesundheitseinträge (z. B. Krankheit, Schmerzen) bleiben ebenfalls nur auf deinem Gerät; Fotos von Laborberichten werden mit einer Texterkennung direkt auf dem Gerät gelesen. Nur wenn du selbst „Claude schätzen lassen“ wählst, teilst du das Foto über das Teilen-Menü deines Handys an die App, die du auswählst.</p>
<h3>6. Claude fragen</h3><p>Wenn du auf „Claude fragen“ oder „Claude schätzen lassen“ tippst, öffnet die App claude.ai bzw. die Claude-App (Anthropic). Dabei wird eine Zusammenfassung deiner Daten bzw. deine Frage übergeben, die du vorher unter „Was wird gesendet?“ ansehen kannst. Dafür gilt die <a href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noopener">Datenschutzerklärung von Anthropic</a>. Das passiert nur, wenn du es selbst auslöst.</p>
<h3>7. Schriften und Bibliotheken</h3><p>Schriften und Programm-Bibliotheken liegen auf demselben Server wie die App. Es gibt keine Verbindung zu Google Fonts, keine Werbung, keine Analyse- oder Tracking-Dienste und keine Cookies.</p>
<h3>8. Speicher auf deinem Gerät, kein Cookie-Banner</h3><p>Die App speichert deine Einträge im Browser-Speicher deines Geräts, weil sie sonst nicht funktionieren würde. Das ist technisch unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Deshalb fragt die App nicht nach einer Einwilligung. Es werden keine Cookies gesetzt und nichts zu Werbe- oder Analysezwecken gespeichert.</p>
<h3>9. Gesundheitsdaten</h3><p>Angaben wie Gewicht, Körperfett, Blutwerte, Krankheit, Zyklus oder Stimmung sind besonders geschützte Gesundheitsdaten (Art. 9 DSGVO). Ohne Konto werden sie ausschließlich auf deinem Gerät verarbeitet. Mit Konto werden sie nur mit deiner Einwilligung in deinem Konto gespeichert (siehe 3a). Du entscheidest selbst, ob du sie einträgst, und kannst sie jederzeit löschen.</p>
<h3>10. Apple Health (nur iPhone-App)</h3><p>In der iPhone-App kann Nuvio mit deiner Erlaubnis Schritte, aktive Kalorien, Strecke und Workouts aus Apple Health lesen. Ohne Konto bleiben die Daten auf deinem iPhone. Mit Konto werden die Tageswerte und Workouts in deinem Konto gespeichert, damit du sie auf deinen anderen Geräten siehst. Sie werden nie für Werbung genutzt oder an Dritte weitergegeben. Die Erlaubnis kannst du jederzeit in der Health-App unter Profil, Apps, Nuvio widerrufen.</p>
<h3>11. Kinder</h3><p>Nuvio richtet sich an Menschen ab 16 Jahren. Jüngere nutzen die App bitte nur zusammen mit ihren Eltern.</p>
<h3>12. Deine Rechte</h3><p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren. Die meisten Rechte kannst du direkt selbst in der App ausüben: Daten ansehen, ändern, als Datei exportieren und das Konto löschen.</p>
<p class="hint">Stand: Dezember 2026</p>`;
$("hnText").innerHTML=`<p><b>Nuvio ist kein Medizinprodukt und ersetzt keine ärztliche Beratung.</b> Alle Werte (Kalorienbedarf, Körperfett, Wasser, Blutwert-Hinweise, Coach-Tipps, Foto-Schätzungen) sind Schätzungen auf Basis allgemeiner Formeln und Studien. Sie können für dich falsch sein.</p>
<ul><li>Sprich mit deiner Ärztin oder deinem Arzt, bevor du stark abnimmst, eine Diät beginnst oder neu mit Sport anfängst, besonders bei Vorerkrankungen, in der Schwangerschaft oder Stillzeit, bei Diabetes oder Herzproblemen.</li>
<li>Iss nicht dauerhaft unter etwa 1.200 kcal (Frauen) bzw. 1.500 kcal (Männer) am Tag, außer unter ärztlicher Begleitung.</li>
<li>Wenn du merkst, dass Essen, Kalorienzählen oder Wiegen dich belastet, hol dir Hilfe, zum Beispiel bei der <a href="https://essstoerungen.bioeg.de" target="_blank" rel="noopener">Beratung zu Essstörungen des Bundesinstituts für Öffentliche Gesundheit</a>.</li>
<li>Bei Brustschmerzen, Atemnot, Ohnmacht oder anderen Notfällen: sofort 112 anrufen.</li></ul>`;
$("tosText").innerHTML=`<p>Nuvio ist kostenlos und ohne Konto nutzbar. Mit der Nutzung akzeptierst du diese Bedingungen.</p>
<h3>1. Leistung</h3><p>Die App hilft dir, Essen, Gewicht, Bewegung und Gewohnheiten festzuhalten. Es gibt keinen Anspruch darauf, dass die App jederzeit verfügbar ist oder bestimmte Funktionen behält. Funktionen können sich ändern oder wegfallen.</p>
<h3>2. Produktdaten</h3><p>Nährwerte kommen von Open Food Facts (freie Datenbank, Lizenz ODbL) oder sind Schätzungen. Sie können fehlerhaft oder veraltet sein. Prüfe im Zweifel die Angaben auf der Verpackung.</p>
<h3>3. Deine Daten</h3><p>Deine Daten liegen nur auf deinem Gerät. Für Sicherungen bist du selbst verantwortlich (unter „Mehr“ kannst du eine Sicherungsdatei speichern). Wenn du den Browser-Speicher löschst oder das Gerät verlierst, sind die Daten ohne Sicherung weg.</p>
<h3>4. Haftung</h3><p>Die App ist keine medizinische Beratung (siehe Gesundheitshinweis). Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Im Übrigen ist die Haftung für eine kostenlose Leistung auf Vorsatz und grobe Fahrlässigkeit beschränkt (§§ 521, 599 BGB entsprechend).</p>
<h3>5. Faire Nutzung</h3><p>Du darfst die App nicht so nutzen, dass Server von Dritten (z. B. Open Food Facts) überlastet werden, etwa durch automatisierte Massenabfragen.</p>
<h3>6. Recht</h3><p>Es gilt deutsches Recht. Zwingende Verbraucherschutzvorschriften deines Wohnsitzlandes bleiben unberührt.</p>
<p class="hint">Stand: Dezember 2026</p>`;
$("instText").innerHTML=`<p>Nuvio läuft im Browser auf jedem Handy und Computer. Als App auf dem Startbildschirm startet sie schneller, im Vollbild, und Safari löscht deine Daten nicht nach längerer Pause.</p>
<h3>iPhone und iPad (Safari)</h3><ol><li>Seite in Safari öffnen.</li><li>Unten auf das Teilen-Symbol tippen (Quadrat mit Pfeil nach oben).</li><li>„Zum Home-Bildschirm“ wählen und „Hinzufügen“ tippen.</li></ol>
<h3>Android (Chrome)</h3><ol><li>Seite in Chrome öffnen.</li><li>Oben rechts auf die drei Punkte tippen.</li><li>„App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.</li></ol>
<h3>Computer (Chrome oder Edge)</h3><ol><li>In der Adressleiste rechts auf das Installieren-Symbol klicken.</li><li>„Installieren“ bestätigen.</li></ol>
<p>Link zum Teilen: <a href="https://antonir27.github.io/track-app/">antonir27.github.io/track-app</a></p>`;
const IMP=get("track.imprint",null)||window.TRACK_IMPRINT||null;
$("impText").innerHTML=IMP?`<p>Angaben gemäß § 5 DDG</p><p>${esc(IMP.name)}<br>${esc(IMP.street)}<br>${esc(IMP.city)}</p><p>E-Mail: ${esc(IMP.mail)}</p>`:`<p>Die Angaben werden gerade ergänzt.</p>`;
$("moreVer").textContent=($("ver")&&$("ver").textContent)||"";

/* ---------- Wasser im Tagebuch ---------- */
function waterRender(){
  const diary=$("diaryCard");if(!diary)return;let box=$("water");
  if(!box){box=document.createElement("div");box.className="water";box.id="water";const mv=$("move");(mv&&mv.parentNode===diary)?mv.after(box):diary.appendChild(box)}
  const d=($("day")&&$("day").value)||today(),W=get("track.water",{}),ml=num(W[d]),w=num((get("track.profile",{})||{}).wgt)||75,base=Math.min(3500,Math.max(1500,Math.round(w*35/250)*250));let goal=base;try{if(window.TrackHealth&&TrackHealth.waterGoal){const g=num(TrackHealth.waterGoal(d));if(g>0)goal=g<20?Math.round(g*1000):Math.round(g)}}catch(e){}const gl=Math.round(goal/250),have=Math.round(ml/250);
  box.innerHTML=`<div><h3>Wasser</h3><div class="g">${Array.from({length:Math.max(gl,have)},(_,i)=>`<i class="${i<have?"f":""}"></i>`).join("")}</div><small>${(ml/1000).toLocaleString("de-DE")} von ${(goal/1000).toLocaleString("de-DE")} l · 1 Glas = 250 ml</small>
  <label style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:13px">Liter heute<input id="wLit" type="text" inputmode="decimal" value="${ml?(ml/1000).toLocaleString("de-DE"):""}" placeholder="z. B. 1,5" style="width:90px;min-height:38px;margin:0"></label></div>
  <div class="wb"><button data-w="-250" aria-label="Ein Glas weniger">−</button><button data-w="250" class="pri" aria-label="Ein Glas mehr">+</button></div>`;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("#water [data-w]");
  if(b){const d=($("day")&&$("day").value)||today(),W=get("track.water",{});W[d]=Math.max(0,num(W[d])+num(b.dataset.w));put("track.water",W);waterRender();window.dispatchEvent(new CustomEvent("track:water"));return}
  if(e.target.closest("#prev,#next,#addHere"))setTimeout(waterRender,0);
});
document.addEventListener("change",e=>{if(e.target&&e.target.id==="day")setTimeout(waterRender,0);
  if(e.target&&e.target.id==="wLit"){const d=($("day")&&$("day").value)||today(),W=get("track.water",{});W[d]=Math.max(0,Math.round(num(e.target.value)*1000));put("track.water",W);waterRender();window.dispatchEvent(new CustomEvent("track:water"))}});
window.addEventListener("track:view",e=>{if(e.detail==="diary")setTimeout(waterRender,0);if(e.detail==="more"){renderBk();renderRem()}});
waterRender();

/* ---------- Einrichtungs-Assistent ---------- */
const STEPS=[
 {t:"Willkommen!",p:"Ein paar Fragen, dann rechnet die App deinen Kalorienbedarf aus. Dauert eine Minute.",f:[["sex","Geschlecht",[["m","Mann"],["w","Frau"]]],["age","Alter (Jahre)",null,"number","z. B. 30"]]},
 {t:"Größe und Gewicht",p:"Das brauchen wir für deinen Grundumsatz.",f:[["hgt","Größe (cm)",null,"number","z. B. 180"],["wgt","Gewicht (kg)",null,"number","z. B. 85"]]},
 {t:"Wie aktiv bist du?",p:"Ehrlich schätzen. Lieber etwas weniger als zu viel.",f:[["pal","",[["1.2","Kaum Bewegung","Büro, kein Sport"],["1.375","Leicht aktiv","1–3× Sport pro Woche"],["1.55","Mäßig aktiv","3–5× Sport pro Woche"],["1.725","Sehr aktiv","6–7× Sport pro Woche"],["1.9","Extrem aktiv","Körperliche Arbeit und Training"]]]]},
 {t:"Was ist dein Ziel?",p:"Du kannst es jederzeit unter „Mein Bedarf“ ändern.",f:[["goal","",[["lose","Abnehmen","Tempo wählst du selbst"],["cut","Fett verlieren, Muskeln halten","mit Krafttraining"],["hold","Gewicht halten",""],["lean","Muskeln aufbauen","mit Krafttraining"],["gain","Zunehmen",""]]]]},
 {t:"Wie schnell?",p:"Langsam hält länger. 0,4 kg pro Woche ist für die meisten gut durchzuhalten.",only:["lose","gain"],f:[["pace","",[["0.25","0,25 kg pro Woche","sanft"],["0.4","0,4 kg pro Woche","empfohlen"],["0.5","0,5 kg pro Woche",""],["0.75","0,75 kg pro Woche","nur zum Abnehmen, sportlich"],["1","1 kg pro Woche","nur zum Abnehmen, sehr schnell"]]]]},
 {t:"Zielgewicht",p:"Optional. Wenn du willst, rechnet die App aus, wie lange es dauert oder was du für deinen Zeitraum brauchst.",f:[["tw","Zielgewicht (kg)",null,"number","optional"],["wk","In wie vielen Wochen?",null,"number","optional"]]}];
let st=0;const ans={pace:"0.4"};
function obShow(){
  const ov=obOverlay();
  const S=STEPS[st];
  ov.innerHTML=`<div class="in"><div class="dots">${STEPS.map((_,i)=>`<i class="${i<=st?"on":""}"></i>`).join("")}</div><h1>${esc(S.t)}</h1><p>${esc(S.p)}</p>
  ${S.f.map(([k,l,opts,type,ph])=>opts?`${l?`<label style="margin-top:12px">${esc(l)}</label>`:""}<div class="opt" data-k="${k}">${opts.map(o=>`<button data-v="${esc(o[0])}" aria-pressed="${String(ans[k])===o[0]}"><b>${esc(o[1])}</b>${o[2]?`<small>${esc(o[2])}</small>`:""}</button>`).join("")}</div>`
     :`<label for="ob_${k}" style="margin-top:12px">${esc(l)}</label><input id="ob_${k}" data-k="${k}" type="number" inputmode="decimal" placeholder="${esc(ph)}" value="${esc(ans[k]??"")}">`).join("")}
  <div class="msg err" id="obErr"></div>
  <div class="nav2">${st?`<button id="obBack">Zurück</button>`:`<button id="obSkip">Später</button>`}<button class="pri" id="obNext">${st===STEPS.length-1?"Fertig":"Weiter"}</button></div>${st===0?`<p style="font-size:12.5px;color:var(--mute);margin:16px 0 0;line-height:1.5">Mit der Nutzung akzeptierst du die Nutzungsbedingungen und den Datenschutz (unter „Mehr“). Nuvio gibt Schätzungen und ersetzt keine ärztliche Beratung.</p>`:""}</div>`;
  ov.querySelectorAll(".opt").forEach(g=>g.onclick=e=>{const b=e.target.closest("button");if(!b)return;ans[g.dataset.k]=b.dataset.v;g.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  ov.querySelectorAll("input[data-k]").forEach(i=>i.oninput=()=>ans[i.dataset.k]=i.value);
  const f=ov.querySelector("input[data-k]");if(f&&!f.value)setTimeout(()=>f.focus(),100);
  if($("obBack"))$("obBack").onclick=()=>{st--;if(STEPS[st].only&&!STEPS[st].only.includes(ans.goal))st--;obShow()};
  if($("obSkip"))$("obSkip").onclick=obClose;
  $("obNext").onclick=()=>{
    const miss=S.f.filter(([k,,,,ph])=>ph!=="optional"&&!(ans[k]!=null&&String(ans[k]).trim()!==""));
    if(miss.length){$("obErr").textContent="Bitte ausfüllen bzw. auswählen.";return}
    if(st<STEPS.length-1){st++;if(STEPS[st].only&&!STEPS[st].only.includes(ans.goal))st++;obShow();ov.scrollTop=0}else obFinish();
  };
}
function setVal(id,v){const el=$(id);if(!el||v==null)return;el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
function obFinish(){
  ["sex","age","hgt","wgt","pal","tw","wk"].forEach(k=>setVal(k,ans[k]??""));setVal("pace",ans.goal==="gain"&&num(ans.pace)>.5?"0.4":(ans.pace||"0.4"));
  const r=document.querySelector(`input[name=goal][value="${ans.goal}"]`);if(r){r.checked=true;r.dispatchEvent(new Event("change",{bubbles:true}))}
  put("track.goalMode","auto");put("track.onboarded",1);
  const k=($("oK")&&$("oK").textContent)||"";obClose();
  if(window.TrackApp)TrackApp.view("need");
}
function obClose(){obStage="";put("track.onboarded",1);const ov=$("ob");if(ov)ov.remove()}
$("obAgain").onclick=()=>{const p=get("track.profile",{})||{};Object.assign(ans,p);st=0;obShow()};
/* Erster Start: zuerst Anmelden (wer schon ein Konto hat, bekommt seine Daten und überspringt die Einrichtung) */
const NC=()=>window.NuvioCloud&&window.NuvioCloud.enabled?window.NuvioCloud:null;
function obOverlay(){let ov=$("ob");if(!ov){ov=document.createElement("div");ov.id="ob";ov.setAttribute("role","dialog");ov.setAttribute("aria-label","Einrichtung");document.body.appendChild(ov)}return ov}
function obDone(){return !!get("track.onboarded",0)||!!num((get("track.profile",{})||{}).wgt)}
let obStage="";
function obLoading(){
  obStage="loading";const ov=obOverlay();
  ov.innerHTML=`<div class="in"><h1>Willkommen zurück!</h1><p>Deine Daten werden geladen …</p><div class="nav2"><button id="obNoAcc">Ohne Konto weiter</button></div></div>`;
  $("obNoAcc").onclick=obStart;
}
function obLogin(mode){
  obStage="login";const ov=obOverlay(),cl=NC();
  ov.innerHTML=`<div class="in"><h1>Willkommen bei Nuvio</h1><p>Mit einem Konto sind deine Daten gesichert und auf all deinen Geräten gleich. Hast du schon eins, melde dich an, dann ist alles sofort da.</p>
  <div class="opt" style="grid-template-columns:1fr 1fr;margin-bottom:6px"><button data-am="login" aria-pressed="${mode==="login"}"><b>Ich habe ein Konto</b></button><button data-am="signup" aria-pressed="${mode==="signup"}"><b>Ich bin neu</b></button></div>
  <div id="obAuth"></div>
  <div class="nav2" style="margin-top:14px"><button id="obNoAcc" style="flex:1">Ohne Konto weiter</button></div>
  <p style="font-size:12.5px;color:var(--mute);margin:12px 0 0;line-height:1.5">Ohne Konto bleiben deine Daten nur auf diesem Gerät. Anmelden kannst du dich auch später unter „Mehr“.</p></div>`;
  const box=$("obAuth");box._st={mode,msg:""};cl.authForm(box,{noToggle:true});
  ov.querySelectorAll("[data-am]").forEach(b=>b.onclick=()=>obLogin(b.dataset.am));
  $("obNoAcc").onclick=obStart;
}
function obStart(){obStage="setup";st=0;obShow()}
function obAfterAuth(){
  // Konto hat schon Daten: Einrichtung überspringen. Neues Konto: weiter mit der Einrichtung.
  if(obStage!=="login"&&obStage!=="loading")return;
  if(obDone()){put("track.onboarded",1);obStage="";const ov=$("ob");if(ov)ov.remove();if(window.TrackApp)TrackApp.view("home");}
  else obStart();
}
window.addEventListener("nuvio:synced",e=>{if(e.detail&&e.detail.changedLocal&&(e.detail.why==="start"||e.detail.why==="visible"))return;obAfterAuth()});
window.addEventListener("nuvio:auth",e=>{if(obStage==="loading"&&e.detail&&!e.detail.user)obLogin("login")});
if(!obDone()){
  if((get("track.entries",[])||[]).length)put("track.onboarded",1);
  else if(NC()&&!NC().user){if(NC().maybeSignedIn())obLoading();else obLogin("login")}
  else obShow();
}
if("serviceWorker" in navigator&&location.protocol==="https:"){
  // Neue Version automatisch holen: Service Worker ohne HTTP-Cache prüfen, beim Zurückkehren in die App aktualisieren, nach Wechsel einmal neu laden.
  const had=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(reg=>{reg.update();document.addEventListener("visibilitychange",()=>{if(!document.hidden)reg.update().catch(()=>{})})}).catch(()=>{}));
}
})();
