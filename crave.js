// Nuvio – Heißhunger-Vorhersage mit Benachrichtigung.
// Sucht in den letzten 6 Wochen nach Mustern: Uhrzeiten mit Snacks, Fastfood, Süßem oder eingetragenem Heißhunger,
// getrennt nach Werktag und Wochenende, dazu Auslöser wie wenig Schlaf, Alkohol am Vortag, schlechte Stimmung, kein Frühstück.
// Kurz vor der typischen Zeit kommt eine Benachrichtigung mit Tipp.
//   Im Browser: nur solange die App offen ist oder im Hintergrund noch läuft (ohne eigenen Push-Server geht es nicht anders).
//   Zuverlässig: als Kalender-Erinnerung (.ics) oder in der iPhone-App (Capacitor LocalNotifications, falls eingebaut).
// Einstellungen: localStorage "track.crave" = {on:true/false, lead:Minuten}. Schon gesendet (nur dieses Gerät): "nuvio.craveSent".
// API: window.TrackCrave.analyze(), .next(), .open()
(function(){
"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ds(new Date());
const parseDay=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return ds(d)};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)&&n>=0?n:0};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const hrs=t=>{const m=String(t||"").match(/^(\d{1,2}):(\d{2})/);return m?+m[1]+ +m[2]/60:null};
const hhmm=h=>{h=((h%24)+24)%24;const m=Math.round(h*60/5)*5;return pad(Math.floor(m/60)%24)+":"+pad(m%60)};

const SPAN=42,MIN_DAYS=14,MIN_EVENTS=6;
const SWEET=/schoko|chocolate|chips|crisps|flips|\beis\b|eiscreme|ice ?cream|kuchen|torte|keks|cookie|gummi|haribo|bonbon|s[üu]ßigkeit|donut|berliner|croissant|muffin|brownie|waffel|pizza|burger|pommes|fries|d[öo]ner|nuggets|nutella|riegel|snickers|twix|mars\b|bounty|kinder|popcorn|cola|fanta|sprite|energy|red ?bull|milchschnitte|pudding|lakritz|marshmallow|croissant|currywurst|kebab|lahmacun|hot ?dog/i;
const FF=()=>(window.FASTFOOD||[]).map(x=>String(x[0]).toLowerCase());
const isAlc=e=>e&&(e.source==="Alkohol"||e.alcVol!=null);
function isCrave(e,ff){
  if(!e||isAlc(e))return false;
  const n=String(e.name||"").toLowerCase();
  return e.meal==="Snack"||SWEET.test(n)||ff.some(f=>n.startsWith(f))||/fast ?food/i.test(String(e.source||""));
}
const cfg=()=>Object.assign({on:false,lead:20},get("track.crave",{})||{});

/* ---------- Muster finden ---------- */
let cache=null,cacheAt=0;
function analyze(force){
  if(!force&&cache&&Date.now()-cacheAt<60000)return cache;
  const t=today(),from=shift(t,-(SPAN-1)),ff=FF();
  const E=(get("track.entries",[])||[]).filter(e=>e&&e.date>=from&&e.date<=t);
  const M=(get("track.mood",[])||[]).filter(m=>m&&m.date>=from&&m.date<=t);
  const logged=new Set();E.forEach(e=>logged.add(e.date));M.forEach(m=>logged.add(m.date));
  const ev=[]; // {date,h}
  const guessed=e=>e.time==="12:00"&&e.createdAt&&ds(new Date(e.createdAt))!==e.date; // nachträglich ohne echte Uhrzeit
  E.forEach(e=>{if(!isCrave(e,ff)||guessed(e))return;const h=hrs(e.time);if(h!=null)ev.push({date:e.date,h})});
  M.forEach(m=>{if(num(m.crave)>0){const h=hrs(m.time);if(h!=null)ev.push({date:m.date,h,mood:1})}});
  const evDays=new Set(ev.map(x=>x.date));
  const days=[...logged].sort();
  const enough=days.length>=MIN_DAYS&&evDays.size>=MIN_EVENTS;
  const R={days:days.length,evDays:evDays.size,need:Math.max(0,MIN_DAYS-days.length),needEv:Math.max(0,MIN_EVENTS-evDays.size),enough,windows:[],factors:[],split:false};
  if(!enough){cache=R;cacheAt=Date.now();return R}

  const we=d=>{const w=parseDay(d).getDay();return w===0||w===6};
  const wkDays=days.filter(d=>!we(d)),weDays=days.filter(we);
  const groups=(wkDays.length>=8&&weDays.length>=4)?[["wk","Mo–Fr",wkDays],["we","Sa und So",weDays]]:[["all","Jeden Tag",days]];
  R.split=groups.length>1;
  groups.forEach(([g,label,gd])=>{
    const set=new Set(gd),gev=ev.filter(x=>set.has(x.date));
    const found=[];
    for(let pass=0;pass<2;pass++){
      let best=null;
      for(let h=6;h<=23;h++){
        if(found.some(f=>Math.abs(f.h-h)<3))continue;
        const inW=gev.filter(x=>{const y=x.h<4?x.h+24:x.h;return y>=h&&y<h+2});
        const dd=new Set(inW.map(x=>x.date)).size,rate=dd/gd.length;
        if(dd>=4&&rate>=0.25&&(!best||dd>best.n||(dd===best.n&&inW.length>best.ev.length)))best={h,n:dd,rate,ev:inW};
      }
      if(!best)break;
      const ts=best.ev.map(x=>x.h<4?x.h+24:x.h).sort((a,b)=>a-b),q1=ts[Math.floor((ts.length-1)/4)];
      const alert=Math.max(best.h,q1)-cfg().lead/60;
      found.push({h:best.h,group:g,label,days:best.n,of:gd.length,rate:best.rate,start:hhmm(Math.max(best.h,q1)),alert:hhmm(alert),alertH:((alert%24)+24)%24,typ:hhmm(ts[Math.floor(ts.length/2)])});
    }
    R.windows.push(...found);
  });
  R.windows.sort((a,b)=>a.alertH-b.alertH);

  // Auslöser: Anteil Tage mit Heißhunger, wenn Bedingung erfüllt vs. nicht
  const rateOf=fn=>{let a=0,an=0,b=0,bn=0;days.forEach(d=>{const c=fn(d);if(c==null)return;const hit=evDays.has(d)?1:0;if(c){a+=hit;an++}else{b+=hit;bn++}});return an>=3&&bn>=3?{yes:a/an,no:b/bn,n:an}:null};
  const F=[];
  if(window.TrackHabits){const H=TrackHabits.habits();
    const r=rateOf(d=>{const s=TrackHabits.sleepHours(H[d]);return s?s<6.5:null});if(r)F.push({k:"sleep",txt:"nach Nächten unter 6,5 h Schlaf",...r});}
  if(window.TrackHabits&&TrackHabits.alcByDay){const A=TrackHabits.alcByDay();
    const r=rateOf(d=>{const y=A[shift(d,-1)];return(y&&y.g>=10)?true:false});if(r)F.push({k:"alc",txt:"am Tag nach Alkohol",...r});}
  {const fd={};M.forEach(m=>{if(num(m.feel))(fd[m.date]=fd[m.date]||[]).push(num(m.feel))});
    const r=rateOf(d=>fd[d]?fd[d].reduce((a,b)=>a+b)/fd[d].length<=2.5:null);if(r)F.push({k:"mood",txt:"an Tagen mit schlechter Stimmung",...r});}
  {const first={};E.forEach(e=>{const h=hrs(e.time);if(h==null)return;if(first[e.date]==null||h<first[e.date])first[e.date]=h});
    const r=rateOf(d=>first[d]==null?null:first[d]>=11);if(r)F.push({k:"breakfast",txt:"wenn du vor 11 Uhr nichts gegessen hast",...r});}
  if(window.TrackMood&&TrackMood.cycleOn&&TrackMood.cycleOn()){const r=rateOf(d=>{const p=TrackMood.phase(d);return p?p.ph==="pms":null});if(r)F.push({k:"pms",txt:"in den Tagen vor der Periode",...r});}
  R.factors=F.filter(f=>f.yes>=f.no*1.3&&f.yes-f.no>=0.1).sort((a,b)=>b.yes/Math.max(b.no,0.01)-a.yes/Math.max(a.no,0.01));
  cache=R;cacheAt=Date.now();return R;
}

// Gilt heute ein Auslöser?
function todayRisk(R){
  const t=today(),out=[];
  R.factors.forEach(f=>{
    if(f.k==="sleep"&&window.TrackHabits){const s=TrackHabits.sleepHours(TrackHabits.habits()[t]);if(s&&s<6.5)out.push("Du hast heute Nacht wenig geschlafen")}
    if(f.k==="alc"&&window.TrackHabits){const y=TrackHabits.alcByDay()[shift(t,-1)];if(y&&y.g>=10)out.push("Du hast gestern Alkohol getrunken")}
    if(f.k==="mood"){const m=(get("track.mood",[])||[]).filter(x=>x.date===t&&num(x.feel));if(m.length&&m.reduce((a,x)=>a+num(x.feel),0)/m.length<=2.5)out.push("Deine Stimmung ist heute eher schlecht")}
    if(f.k==="breakfast"){const h=new Date().getHours();if(h>=11&&!(get("track.entries",[])||[]).some(e=>e.date===t&&hrs(e.time)!=null&&hrs(e.time)<11))out.push("Du hast heute noch nicht gefrühstückt")}
    if(f.k==="pms"&&window.TrackMood){const p=TrackMood.phase(t);if(p&&p.ph==="pms")out.push("Die Tage vor deiner Periode")}
  });
  return out;
}

const TIPS={
  morning:["Iss ein Frühstück mit Eiweiß (Joghurt, Eier, Quark). Das hält bis mittags satt.","Ein großes Glas Wasser zuerst. Durst fühlt sich oft wie Hunger an."],
  noon:["Plane dein Mittagessen jetzt, bevor der große Hunger kommt. Gemüse + Eiweiß machen lange satt.","Trink jetzt ein Glas Wasser und warte 10 Minuten. Oft ist der Hunger dann kleiner."],
  afternoon:["Leg dir jetzt einen geplanten Snack bereit: Obst mit Nüssen, Skyr oder ein Eiweißriegel.","Kurz raus an die frische Luft oder 5 Minuten gehen. Das senkt Heißhunger messbar.","Ein Tee oder Kaffee (ohne Zucker) überbrückt das Nachmittagstief."],
  evening:["Iss ein Abendessen mit viel Eiweiß und Gemüse. Dann bleibt am Abend weniger Platz für Snacks.","Putz dir nach dem Abendessen die Zähne. Das ist ein gutes Signal: Küche zu.","Wenn Snack, dann bewusst: eine kleine Portion auf einen Teller, Packung zurück in den Schrank."],
  night:["Geh heute 30 Minuten früher ins Bett. Müdigkeit macht Heißhunger stärker.","Trink einen Kräutertee. Und: Hunger nach 22 Uhr ist oft Müdigkeit, nicht Hunger."]
};
const part=h=>h<10?"morning":h<14?"noon":h<18?"afternoon":h<22?"evening":"night";
function tipFor(w,i){const L=TIPS[part(hrs(w.start))];return L[(i!=null?i:parseDay(today()).getDate())%L.length]}

// Nächster Hinweis (heute oder morgen)
function next(){
  const R=analyze();if(!R.enough||!R.windows.length)return null;
  const now=new Date(),nowH=now.getHours()+now.getMinutes()/60;
  for(let add=0;add<2;add++){
    const d=new Date();d.setDate(d.getDate()+add);const w=d.getDay(),isWe=w===0||w===6;
    const list=R.windows.filter(x=>x.group==="all"||(x.group==="we")===isWe);
    const hit=list.find(x=>add>0||x.alertH>nowH-0.5);
    if(hit)return Object.assign({when:add?"morgen":"heute",date:ds(d)},hit);
  }
  return null;
}

/* ---------- Benachrichtigungen ---------- */
const canNotify=()=>"Notification" in window;
const sentKey="nuvio.craveSent";
function wasSent(id){const s=get(sentKey,{})||{};return!!s[id]}
function markSent(id){const s=get(sentKey,{})||{},t=today();Object.keys(s).forEach(k=>{if(!k.startsWith(t)&&!k.startsWith(shift(t,1)))delete s[k]});s[id]=1;put(sentKey,s)}
async function notify(title,body){
  try{
    if(canNotify()&&Notification.permission==="granted"){
      const opt={body,icon:"icon-192.png",badge:"icon-192.png",tag:"nuvio-crave",renotify:true,data:{url:location.origin+location.pathname+"#coach"}};
      if("serviceWorker" in navigator){const r=await navigator.serviceWorker.getRegistration();if(r&&r.showNotification){await r.showNotification(title,opt);return true}}
      new Notification(title,opt);return true;
    }
  }catch(e){}
  return false;
}
function banner(title,body){
  if(document.hidden||$("cvBanner"))return;
  const b=document.createElement("div");b.id="cvBanner";b.setAttribute("role","status");
  b.innerHTML=`<b>${esc(title)}</b><span>${esc(body)}</span><button aria-label="Schließen">✕</button>`;
  b.querySelector("button").onclick=()=>b.remove();document.body.appendChild(b);setTimeout(()=>b.remove(),20000);
}
function check(){
  const C=cfg();if(!C.on)return;
  const R=analyze();if(!R.enough)return;
  const now=new Date(),nowH=now.getHours()+now.getMinutes()/60,isWe=now.getDay()===0||now.getDay()===6,t=today();
  R.windows.filter(x=>x.group==="all"||(x.group==="we")===isWe).forEach((w,i)=>{
    const id=t+"|"+w.group+"|"+w.h;if(wasSent(id))return;
    const startH=hrs(w.start);
    if(nowH>=w.alertH&&nowH<startH+1){
      const risk=todayRisk(R);
      const title="Gleich kommt oft Heißhunger";
      const body="Um "+w.typ+" Uhr hattest du in letzter Zeit oft Lust auf Snacks."+(risk.length?" Heute eher noch mehr: "+risk[0]+".":"")+" Tipp: "+tipFor(w,i);
      markSent(id);
      notify(title,body).then(ok=>{if(!ok||!document.hidden)banner(title,body)});
    }
  });
}

// iPhone-App (Capacitor): echte Hinweise, auch wenn die App zu ist
async function scheduleNative(){
  const Cap=window.Capacitor,LN=Cap&&Cap.isNativePlatform&&Cap.isNativePlatform()&&Cap.Plugins&&Cap.Plugins.LocalNotifications;
  if(!LN)return false;
  try{
    const ids=[];for(let i=0;i<40;i++)ids.push({id:7100+i});
    await LN.cancel({notifications:ids}).catch(()=>{});
    const C=cfg(),R=analyze(true);if(!C.on||!R.enough)return true;
    const p=await LN.requestPermissions();if(p&&p.display&&p.display!=="granted")return true;
    const list=[];let n=0;
    for(let add=0;add<7&&n<40;add++){const d=new Date();d.setDate(d.getDate()+add);const isWe=d.getDay()===0||d.getDay()===6;
      R.windows.filter(x=>x.group==="all"||(x.group==="we")===isWe).forEach((w,i)=>{const at=new Date(d);at.setHours(0,0,0,0);at.setMinutes(Math.round(w.alertH*60));if(at>new Date()&&n<40)list.push({id:7100+n++,title:"Gleich kommt oft Heißhunger",body:"Um "+w.typ+" Uhr hattest du oft Lust auf Snacks. Tipp: "+tipFor(w,i+add),schedule:{at}})})}
    if(list.length)await LN.schedule({notifications:list});
    return true;
  }catch(e){return false}
}
const isNative=()=>{const Cap=window.Capacitor;return!!(Cap&&Cap.isNativePlatform&&Cap.isNativePlatform()&&Cap.Plugins&&Cap.Plugins.LocalNotifications)};

// Kalender-Datei: funktioniert immer, auch wenn die App geschlossen ist
function ics(){
  const R=analyze(true),now=new Date(),stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d+/,""),d0=ds(now).replace(/-/g,""),url=location.origin+location.pathname;
  const BY={all:"MO,TU,WE,TH,FR,SA,SU",wk:"MO,TU,WE,TH,FR",we:"SA,SU"};
  let L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Nuvio//DE","CALSCALE:GREGORIAN","X-WR-CALNAME:Nuvio Heißhunger"];
  R.windows.forEach((w,i)=>{const t=hhmm(w.alertH).replace(":","");
    L=L.concat(["BEGIN:VEVENT","UID:nuvio-crave-"+w.group+"-"+w.h+"-"+d0+"@track-app","DTSTAMP:"+stamp,"DTSTART:"+d0+"T"+t+"00","DURATION:PT10M","RRULE:FREQ=WEEKLY;BYDAY="+BY[w.group],
      "SUMMARY:Nuvio: Gleich kommt oft Heißhunger","DESCRIPTION:Um "+w.typ+" Uhr hast du oft Lust auf Snacks. Tipp: "+tipFor(w,i).replace(/[,;]/g,m=>"\\"+m)+"\\n"+url,"URL:"+url,
      "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:Nuvio: Heißhunger-Zeit","TRIGGER:PT0M","END:VALARM","END:VEVENT"])});
  L.push("END:VCALENDAR");return L.join("\r\n");
}

/* ---------- Karte im Coach ---------- */
const css=document.createElement("style");
css.textContent=`
#cvCard .cv-prog{height:10px;border-radius:99px;background:var(--soft);overflow:hidden;margin:8px 0 4px}
#cvCard .cv-prog i{display:block;height:100%;background:var(--green);border-radius:99px}
#cvCard .cv-win{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:10px}
#cvCard .cv-win b{font:600 18px Inter,system-ui,sans-serif}
#cvCard .cv-win small{display:block;color:var(--mute);font-size:13px;margin-top:2px}
#cvCard .cv-risk{background:color-mix(in srgb,var(--wine) 9%,transparent);border-radius:12px;padding:10px 12px;margin-top:10px;font-size:14px}
#cvCard .cv-state{font-size:13.5px;color:var(--mute);margin-top:6px}
#cvBanner{position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:9999;max-width:520px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-left:5px solid var(--wine);border-radius:14px;padding:12px 44px 12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.18);font-size:14px}
#cvBanner b{display:block;margin-bottom:3px}
#cvBanner button{position:absolute;top:6px;right:6px;width:36px;min-height:36px;padding:0;border:0;background:none;font-size:16px}
`;document.head.appendChild(css);

const card=document.createElement("div");card.className="card";card.id="cvCard";
function permText(){
  if(isNative())return"Die Hinweise kommen als echte Mitteilung, auch wenn die App geschlossen ist.";
  if(!canNotify())return"Dieser Browser kann keine Mitteilungen zeigen. Am iPhone: Nuvio erst zum Home-Bildschirm hinzufügen. Oder nutze die Kalender-Erinnerung.";
  if(Notification.permission==="denied")return"Mitteilungen sind für Nuvio blockiert. Du kannst sie in den Einstellungen deines Browsers bzw. iPhones erlauben. Oder nutze die Kalender-Erinnerung.";
  return"Wichtig: Im Browser kommen die Hinweise nur, solange Nuvio offen ist oder im Hintergrund noch läuft. Damit sie sicher kommen, auch wenn die App zu ist, trag sie in deinen Kalender ein.";
}
function render(){
  if(!card.isConnected)return;
  const R=analyze(true),C=cfg();
  if(!R.enough){
    const p=Math.min(100,Math.round((Math.min(R.days,MIN_DAYS)/MIN_DAYS*0.7+Math.min(R.evDays,MIN_EVENTS)/MIN_EVENTS*0.3)*100));
    card.innerHTML=`<h2>🍫 Heißhunger-Warnung</h2>
    <p class="hint" style="margin-top:0">Nuvio lernt, wann du meistens Heißhunger bekommst, und warnt dich kurz vorher mit einem Tipp.</p>
    <div class="cv-prog" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>
    <p style="margin:4px 0 0;font-size:14px">${R.need?`Noch <b>${R.need} Tage</b> eintragen (${R.days} von ${MIN_DAYS}).`:`${R.days} Tage eingetragen, genug.`} ${R.needEv?`Dazu fehlen noch <b>${R.needEv} Tage</b> mit Snacks oder Heißhunger (bisher ${R.evDays}).`:""}</p>
    <p class="hint">Was zählt: Einträge als „Snack“, Süßes, Fastfood und Heißhunger, den du unter „Gefühl“ im Tagebuch einträgst. Je genauer die Uhrzeiten, desto besser.</p>
    ${C.on?`<p class="cv-state">✓ Warnung ist eingeschaltet. Sie startet automatisch, sobald genug Daten da sind.</p>`:`<div class="btns"><button data-cvon="1">Schon jetzt einschalten</button></div>`}`;
    return;
  }
  const risk=todayRisk(R),nx=next();
  card.innerHTML=`<h2>🍫 Heißhunger-Warnung</h2>
  <p class="hint" style="margin-top:0">Aus ${R.days} Tagen der letzten 6 Wochen. Wird jeden Tag neu berechnet.</p>
  ${R.windows.length?R.windows.map((w,i)=>`<div class="cv-win"><b>${esc(w.label)}: ab ca. ${esc(w.start)} Uhr</b><small>An ${w.days} von ${w.of} Tagen hattest du zwischen ${pad(w.h%24)}:00 und ${pad((w.h+2)%24)}:00 Lust auf Snacks (meist um ${esc(w.typ)}). Hinweis kommt um ${esc(hhmm(w.alertH))}.</small><p style="margin:8px 0 0;font-size:14px">💡 ${esc(tipFor(w,i))}</p></div>`).join("")
   :`<p style="font-size:14px">Bisher kein klares Zeit-Muster. Dein Heißhunger kommt zu unterschiedlichen Zeiten. Das ist eher gut.</p>`}
  ${R.factors.length?`<div class="wc-sub" style="margin-top:14px;font-size:14px;color:var(--mute);font-weight:600">Was bei dir Heißhunger auslöst</div><ul class="hb-facts">${R.factors.map(f=>`<li>${esc(f.txt[0].toUpperCase()+f.txt.slice(1))}: an ${Math.round(f.yes*100)} % der Tage Heißhunger, sonst ${Math.round(f.no*100)} %.</li>`).join("")}</ul>`:""}
  ${risk.length?`<div class="cv-risk">⚠️ <b>Heute eher mehr Risiko:</b> ${esc(risk.join(", "))}. Plan einen gesunden Snack ein, dann bist du vorbereitet.</div>`:""}
  ${R.windows.length?`<div class="row" style="margin-top:12px"><div><label for="cvLead">Wie früh warnen?</label><select id="cvLead">${[10,20,30,45,60].map(m=>`<option value="${m}"${C.lead===m?" selected":""}>${m} Minuten vorher</option>`).join("")}</select></div></div>
  <div class="btns">${C.on?`<button data-cvoff="1">Warnung ausschalten</button>`:`<button class="pri" data-cvon="1">Warnung einschalten</button>`}<button data-cvics="1">In den Kalender eintragen</button>${C.on?`<button data-cvtest="1">Test-Hinweis</button>`:""}</div>
  <p class="cv-state">${C.on?"✓ Eingeschaltet. "+(nx?"Nächster Hinweis "+esc(nx.when)+" um "+esc(hhmm(nx.alertH))+" Uhr. ":""):""}${esc(permText())}</p>
  <div class="msg" id="cvMsg"></div>`:""}`;
}
async function turnOn(){
  const C=cfg();C.on=true;put("track.crave",C);
  if(isNative()){await scheduleNative()}
  else if(canNotify()&&Notification.permission==="default"){try{await Notification.requestPermission()}catch(e){}}
  render();check();
}
card.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.cvon){await turnOn();return}
  if(b.dataset.cvoff){const C=cfg();C.on=false;put("track.crave",C);scheduleNative();render();return}
  if(b.dataset.cvtest){const ok=await notify("Gleich kommt oft Heißhunger","So sieht der Hinweis aus. Tipp: "+TIPS.afternoon[0]);if(!ok)banner("So sieht der Hinweis aus","Mitteilungen sind hier nicht erlaubt, darum zeigt Nuvio den Hinweis in der App.");return}
  if(b.dataset.cvics){
    const blob=new Blob([ics()],{type:"text/calendar"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="nuvio-heisshunger.ics";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
    const m=$("cvMsg");if(m)m.textContent="Am iPhone: Datei öffnen und „Alle hinzufügen“ tippen. Wenn sich dein Muster ändert, trag die Datei einfach neu ein und lösch die alte im Kalender.";
  }
});
card.addEventListener("change",e=>{if(e.target.id!=="cvLead")return;const C=cfg();C.lead=+e.target.value||20;put("track.crave",C);cache=null;scheduleNative();render()});

function mount(){
  const co=$("v-coach");if(!co||card.isConnected)return;
  const after=$("mdAnalysis")||$("cxWeek");
  if(after&&after.nextSibling)co.insertBefore(card,after.nextSibling);else co.appendChild(card);
  render();
}
window.addEventListener("track:view",e=>{if(e.detail==="coach"){mount();render()}});
["track:mood","track:habits"].forEach(n=>window.addEventListener(n,()=>{cache=null;render()}));
window.addEventListener("storage",e=>{if(/^track\.(entries|mood|crave)/.test(e.key||"")){cache=null;render()}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){cache=null;check()}});
setInterval(check,60000);
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{mount();check();scheduleNative()});else{mount();setTimeout(()=>{check();scheduleNative()},1500)}

window.TrackCrave={analyze,next,todayRisk:()=>todayRisk(analyze()),tipFor,open(){if(window.TrackApp)TrackApp.view("coach");setTimeout(()=>{mount();render();card.scrollIntoView({behavior:"smooth"})},60)}};
})();
