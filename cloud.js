// Nuvio – Konto und Abgleich zwischen Geräten (optional).
// Anmeldung mit E-Mail und Passwort, Google oder Apple über Supabase (cloud-config.js).
// Alle Daten der App liegen in localStorage unter "track.*". Dieses Skript merkt sich, wann sich ein Schlüssel
// zuletzt geändert hat ("nuviosync.meta"), und gleicht mit der Tabelle "nuvio_data" ab: pro Schlüssel gewinnt der neuere Stand.
// Beim ersten Anmelden auf einem Gerät werden lokale Daten und Kontodaten zusammengeführt (Listen nach id vereint).
// Muss VOR allen anderen App-Skripten geladen werden, damit jede Änderung erfasst wird.
(function(){
"use strict";
const CFG=window.NUVIO_CLOUD||{};
const ON=!!(CFG.url&&CFG.key);
const LS=window.localStorage;
const P="track.";
const SKIP=new Set(["track.healthAsked","track.healthSync","track.recipeDraft","track.lastExport","track.getCapabilities","track.applyConstraints"]);
const META="nuviosync.meta",USER="nuviosync.user",LAST="nuviosync.last",BAK="nuviosync.backup";
const rawSet=Storage.prototype.setItem,rawGet=Storage.prototype.getItem,rawDel=Storage.prototype.removeItem;
const synced=k=>typeof k==="string"&&k.startsWith(P)&&!SKIP.has(k);
const jget=(k,d)=>{try{const v=rawGet.call(LS,k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const jset=(k,v)=>{try{rawSet.call(LS,k,JSON.stringify(v))}catch(e){}};
let meta=jget(META,{});
let applying=false,pushTimer=null;

/* ---------- Änderungen mitschreiben ---------- */
function mark(k){meta[k]=Date.now();jset(META,meta);if(ON&&!applying)schedulePush()}
Storage.prototype.setItem=function(k,v){
  if(this===LS&&synced(k)&&!applying){const old=rawGet.call(this,k);rawSet.call(this,k,v);if(old!==String(v))mark(k);return}
  return rawSet.call(this,k,v);
};
Storage.prototype.removeItem=function(k){
  if(this===LS&&synced(k)&&!applying){const had=rawGet.call(this,k)!=null;rawDel.call(this,k);if(had)mark(k);return}
  return rawDel.call(this,k);
};
const localKeys=()=>Object.keys(LS).filter(synced);

if(!ON){document.addEventListener("DOMContentLoaded",()=>render());}

/* ---------- Supabase laden (nur wenn eingerichtet) ---------- */
let sb=null,user=null,syncing=null,recovery=false,lastErr="";
function loadLib(){return new Promise((res,rej)=>{if(window.supabase&&window.supabase.createClient)return res();const s=document.createElement("script");s.src="vendor/supabase.min.js?v=2120";s.onload=res;s.onerror=()=>rej(new Error("lib"));document.head.appendChild(s)})}
const native=()=>!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const back=()=>location.origin+location.pathname;

async function init(){
  try{await loadLib()}catch(e){lastErr="Die Anmeldung konnte nicht geladen werden (offline?).";render();return}
  sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"nuviosync.auth"}});
  sb.auth.onAuthStateChange((ev,session)=>{
    const nu=session&&session.user||null;const was=user&&user.id;user=nu;
    if(ev==="PASSWORD_RECOVERY")recovery=true;
    setTimeout(()=>{
      render();window.dispatchEvent(new CustomEvent("nuvio:auth",{detail:{user:!!user,ev}}));
      if(user&&(ev==="SIGNED_IN"||ev==="INITIAL_SESSION")&&was!==user.id)sync("start");
    },0);
  });
}
if(ON)init();

/* ---------- Abgleich ---------- */
const isIdList=a=>Array.isArray(a)&&a.length>0&&a.every(x=>x&&typeof x==="object"&&!Array.isArray(x)&&x.id!=null);
function mergeValues(lv,rv){
  // lv/rv: gespeicherte Strings. Ergebnis: String. Listen mit id werden vereint, Objekte flach gemischt, sonst gewinnt das Konto.
  let l,r;try{l=JSON.parse(lv);r=JSON.parse(rv)}catch(e){return rv}
  if((isIdList(l)||Array.isArray(l)&&!l.length)&&(isIdList(r)||Array.isArray(r)&&!r.length)){
    const m=new Map();r.forEach(x=>m.set(String(x.id),x));
    l.forEach(x=>{const o=m.get(String(x.id));if(!o||(x.updatedAt||0)>(o.updatedAt||0))m.set(String(x.id),x)});
    return JSON.stringify([...m.values()]);
  }
  if(l&&r&&typeof l==="object"&&typeof r==="object"&&!Array.isArray(l)&&!Array.isArray(r))return JSON.stringify(Object.assign({},l,r));
  return rv;
}
function applyLocal(k,v){applying=true;try{if(v==null)rawDel.call(LS,k);else rawSet.call(LS,k,v)}finally{applying=false}}

async function pull(){
  const {data,error}=await sb.from("nuvio_data").select("data").eq("user_id",user.id).maybeSingle();
  if(error)throw error;return data&&data.data||null;
}
async function push(remote){
  const {error}=await sb.from("nuvio_data").upsert({user_id:user.id,data:remote,updated_at:new Date().toISOString()});
  if(error)throw error;
}
function snapshotLocal(){const o={};localKeys().forEach(k=>o[k]=rawGet.call(LS,k));return o}

function sync(why){
  if(!sb||!user)return Promise.resolve(false);
  if(syncing)return syncing.then(()=>sync(why));
  syncing=(async()=>{
    let changedLocal=false;
    try{
      const remote=(await pull())||{};let changedRemote=false;
      const first=rawGet.call(LS,USER)!==user.id;
      const now=Date.now();
      if(first){
        const loc=localKeys();
        if(loc.length)jset(BAK,{at:new Date().toISOString(),data:snapshotLocal()});
        const keys=new Set([...loc,...Object.keys(remote)]);
        keys.forEach(k=>{
          const lv=rawGet.call(LS,k),r=remote[k],rv=r?r.v:null;
          if(lv!=null&&rv!=null){const mv=lv===rv?rv:mergeValues(lv,rv);if(mv!==lv){applyLocal(k,mv);changedLocal=true}if(mv!==rv){remote[k]={v:mv,t:now};changedRemote=true}meta[k]=Math.max(now,r.t||0)}
          else if(lv!=null){remote[k]={v:lv,t:meta[k]||now};meta[k]=remote[k].t;changedRemote=true}
          else if(r){if(rv!=null){applyLocal(k,rv);changedLocal=true}meta[k]=r.t||now}
        });
        rawSet.call(LS,USER,user.id);
      }else{
        const keys=new Set([...Object.keys(meta).filter(synced),...Object.keys(remote)]);
        keys.forEach(k=>{
          const r=remote[k],rt=r&&r.t||0,lt=meta[k]||0;
          if(rt>lt){const cur=rawGet.call(LS,k);if(cur!==r.v){applyLocal(k,r.v);changedLocal=true}meta[k]=rt}
          else if(lt>rt){remote[k]={v:rawGet.call(LS,k),t:lt};changedRemote=true}
        });
      }
      jset(META,meta);
      if(changedRemote)await push(remote);
      rawSet.call(LS,LAST,new Date().toISOString());lastErr="";
    }catch(e){lastErr=navigator.onLine===false?"Offline. Der Abgleich läuft, sobald du wieder Internet hast.":"Abgleich fehlgeschlagen. Die App versucht es später noch einmal.";console.warn("Nuvio Sync",e)}
    syncing=null;render();
    window.dispatchEvent(new CustomEvent("nuvio:synced",{detail:{changedLocal,why,ok:!lastErr}}));
    if(changedLocal)afterRemote(why);
    return changedLocal;
  })();
  return syncing;
}
function schedulePush(){clearTimeout(pushTimer);pushTimer=setTimeout(()=>sync("push"),2500)}
function afterRemote(why){
  // Andere Teile der App haben ihre Daten schon geladen. Darum neu laden, wenn neue Daten vom anderen Gerät kommen.
  if(why==="start"||why==="visible"){if(!sessionStorage.getItem("nuviosync.reloaded")){sessionStorage.setItem("nuviosync.reloaded","1");location.reload();return}}
  banner();
}
window.addEventListener("load",()=>setTimeout(()=>sessionStorage.removeItem("nuviosync.reloaded"),4000));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")sync("visible");else if(pushTimer){clearTimeout(pushTimer);sync("push")}});
window.addEventListener("online",()=>sync("visible"));
setInterval(()=>{if(document.visibilityState==="visible")sync("tick")},120000);

function banner(){
  if(document.getElementById("syncBanner"))return;
  const d=document.createElement("div");d.id="syncBanner";
  d.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:95;background:var(--ink,#14231b);color:#fff;padding:10px 14px;border-radius:12px;display:flex;gap:10px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.25);width:max-content;max-width:92vw;font-size:14.5px";
  d.innerHTML='<span>Neue Daten von deinem anderen Gerät.</span>';const b=document.createElement("button");b.textContent="Anzeigen";b.className="pri";b.style.cssText="min-height:36px;flex:none;width:auto;padding:0 14px;white-space:nowrap";b.onclick=()=>location.reload();d.appendChild(b);document.body.appendChild(d);
}

/* ---------- Oberfläche (Karte auf der Seite „Mehr“) ---------- */
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let mode="login",msg="";
const G='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';
const A='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 1.9.8 3.3.8 1.4 0 2.2-1.3 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.6-4.3zM14 5.3A4.3 4.3 0 0 0 15 2a4.4 4.4 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3.1A3.6 3.6 0 0 0 14 5.3z"/></svg>';
function css(){if(document.getElementById("cloudCss"))return;const s=document.createElement("style");s.id="cloudCss";s.textContent=`
.nvauth .oauth{display:grid;gap:8px;margin:10px 0 4px}.nvauth .oauth button{display:flex;align-items:center;justify-content:center;gap:10px;min-height:46px}
.nvauth .apple{background:#000;color:#fff;border-color:#000}
.nvauth .or{display:flex;align-items:center;gap:10px;color:var(--mute);font-size:13px;margin:12px 0 8px}.nvauth .or:before,.nvauth .or:after{content:"";flex:1;height:1px;background:var(--line)}
.nvauth form{display:grid;gap:8px}.nvauth input{margin:0}
.nvauth .lnk,#cloudCard .lnk{background:none;border:0;color:var(--blue);padding:0;min-height:32px;text-decoration:underline;font-size:14px}
#cloudCard .who{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;margin:8px 0}
#cloudCard .dot{width:10px;height:10px;border-radius:50%;background:#2f9e5b;flex:none}#cloudCard .dot.off{background:#c98a1a}
#cloudCard .danger{color:#b3261e;border-color:color-mix(in srgb,#b3261e 40%,var(--line))}`;document.head.appendChild(s)}

function render(){
  const c=document.getElementById("cloudCard");if(!c)return;css();
  let h='<h2>Konto und Geräte</h2>';
  if(!ON){
    h+='<p class="hint" style="margin-top:0">Bald kannst du dich hier mit E-Mail, Google oder Apple anmelden. Dann sind deine Daten auf allen Geräten gleich. Bis dahin: Sicherung als Datei speichern und auf dem anderen Gerät laden.</p>';
    c.innerHTML=h;return;
  }
  if(!sb){c.innerHTML=h+`<p class="hint" style="margin-top:0">${esc(lastErr||"Wird geladen …")}</p>`;return}
  if(user&&recovery){
    h+=`<p class="hint" style="margin-top:0">Lege ein neues Passwort fest.</p><form id="cfPw"><input type="password" id="cfNew" autocomplete="new-password" placeholder="Neues Passwort (mind. 8 Zeichen)" minlength="8" required><button class="pri">Passwort speichern</button></form><div class="msg">${esc(msg)}</div>`;
    c.innerHTML=h;
    c.querySelector("#cfPw").onsubmit=async e=>{e.preventDefault();const {error}=await sb.auth.updateUser({password:c.querySelector("#cfNew").value});msg=error?"Das hat nicht geklappt: "+error.message:"Neues Passwort gespeichert.";if(!error)recovery=false;render()};
    return;
  }
  if(user){
    const last=rawGet.call(LS,LAST);const prov=(user.app_metadata&&user.app_metadata.provider)||"email";
    const pn={google:"Google",apple:"Apple",email:"E-Mail"}[prov]||prov;
    h+=`<div class="who"><span class="dot${lastErr?" off":""}"></span><div><b>${esc(user.email||"Angemeldet")}</b><br><span class="hint" style="margin:0">Angemeldet mit ${esc(pn)}. ${lastErr?esc(lastErr):last?"Zuletzt abgeglichen: "+esc(new Date(last).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"})):"Abgleich läuft …"}</span></div></div>
    <p class="hint" style="margin-top:0">Deine Daten werden automatisch gesichert und auf allen Geräten abgeglichen, auf denen du mit diesem Konto angemeldet bist. Fortschrittsfotos bleiben nur auf dem Gerät.</p>
    <div class="btns"><button class="pri" id="cfSync">Jetzt abgleichen</button><button id="cfOut">Abmelden</button></div>
    <details style="margin-top:12px"><summary class="hint" style="cursor:pointer">Weitere Optionen</summary>
      <div class="btns" style="margin-top:8px"><button id="cfOutWipe">Abmelden und Daten von diesem Gerät entfernen</button><button class="danger" id="cfDel">Konto und Cloud-Daten löschen</button></div>
    </details><div class="msg" id="cfMsg">${esc(msg)}</div>`;
    c.innerHTML=h;
    c.querySelector("#cfSync").onclick=async()=>{msg="";const ch=await sync("manual");msg=lastErr?"":(ch?"Neue Daten geholt.":"Alles ist auf dem neuesten Stand.");render()};
    c.querySelector("#cfOut").onclick=()=>signOut(false);
    c.querySelector("#cfOutWipe").onclick=e=>{const b=e.target;if(b.dataset.sure)signOut(true);else{b.dataset.sure=1;b.textContent="Wirklich? Daten sind dann nur noch im Konto";b.classList.add("pri")}};
    c.querySelector("#cfDel").onclick=e=>{const b=e.target;if(b.dataset.sure)delAccount();else{b.dataset.sure=1;b.textContent="Wirklich? Konto und Cloud-Daten werden endgültig gelöscht";b.classList.add("pri")}};
    return;
  }
  h+=`<p class="hint" style="margin-top:0">Melde dich an, damit deine Daten sicher gespeichert und auf all deinen Geräten gleich sind. Freiwillig und kostenlos. Ohne Konto funktioniert die App wie bisher. Was schon auf diesem Gerät ist, wird übernommen.</p>${msg?`<div class="msg">${esc(msg)}</div>`:""}<div class="nvauth" id="cfAuth"></div>`;
  c.innerHTML=h;authForm(c.querySelector("#cfAuth"));
}
/* Anmeldeformular, auch für den ersten Start (extras.js). o.mode: "login" oder "signup" */
function authForm(c,o){
  o=o||{};css();c.classList.add("nvauth");
  const st=c._st||(c._st={mode:o.mode||"login",msg:""});
  const again=()=>authForm(c,o);
  if(!ON){c.innerHTML="";return}
  if(!sb){c.innerHTML=`<p class="hint">${esc(lastErr||"Anmeldung wird geladen …")}</p>`;if(!lastErr)setTimeout(again,400);return}
  const mode=st.mode,oauth=!native()&&(CFG.google||CFG.apple);let h="";
  if(oauth)h+=`<div class="oauth">${CFG.apple?`<button class="apple" data-p="apple">${A}Mit Apple anmelden</button>`:""}${CFG.google?`<button data-p="google">${G}Mit Google anmelden</button>`:""}</div><div class="or">oder mit E-Mail</div>`;
  if(mode==="reset")h+=`<form class="cfForm"><input type="email" class="cfMail" autocomplete="email" placeholder="E-Mail-Adresse" required><button class="pri">Link zum Zurücksetzen schicken</button></form><button class="lnk" data-m="login">Zurück zur Anmeldung</button>`;
  else h+=`<form class="cfForm"><input type="email" class="cfMail" autocomplete="email" placeholder="E-Mail-Adresse" required><input type="password" class="cfPass" autocomplete="${mode==="signup"?"new-password":"current-password"}" placeholder="${mode==="signup"?"Passwort (mind. 8 Zeichen)":"Passwort"}" minlength="${mode==="signup"?8:1}" required><button class="pri">${mode==="signup"?"Konto erstellen":"Anmelden"}</button></form>
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">${o.noToggle?"<span></span>":`<button class="lnk" data-m="${mode==="signup"?"login":"signup"}">${mode==="signup"?"Schon ein Konto? Anmelden":"Noch kein Konto? Registrieren"}</button>`}${mode==="login"?'<button class="lnk" data-m="reset">Passwort vergessen?</button>':""}</div>`;
  h+=`<div class="msg cfMsg" id="${c.id==="cfAuth"?"cfMsg":""}">${esc(st.msg||lastErr)}</div><p class="hint">Mit der Anmeldung werden deine App-Daten verschlüsselt übertragen und auf einem Server in der EU gespeichert. Mehr dazu unter Datenschutz.</p>`;
  c.innerHTML=h;
  c.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{st.mode=b.dataset.m;st.msg="";again()});
  c.querySelectorAll("[data-p]").forEach(b=>b.onclick=async()=>{const {error}=await sb.auth.signInWithOAuth({provider:b.dataset.p,options:{redirectTo:back()}});if(error){st.msg="Das hat nicht geklappt: "+error.message;again()}});
  c.querySelector(".cfForm").onsubmit=async e=>{
    e.preventDefault();const mail=c.querySelector(".cfMail").value.trim(),pw=c.querySelector(".cfPass")&&c.querySelector(".cfPass").value;
    const btn=c.querySelector(".cfForm button");btn.disabled=true;btn.textContent="Einen Moment …";let r;
    try{
      if(mode==="reset"){r=await sb.auth.resetPasswordForEmail(mail,{redirectTo:back()});st.msg=r.error?fmt(r.error):"Wenn es ein Konto mit dieser E-Mail gibt, kommt gleich eine Mail mit einem Link.";}
      else if(mode==="signup"){r=await sb.auth.signUp({email:mail,password:pw,options:{emailRedirectTo:back()}});st.msg=r.error?fmt(r.error):(r.data.session?"":"Fast fertig: Wir haben dir eine Mail geschickt. Tipp auf den Link darin, dann bist du angemeldet.");}
      else{r=await sb.auth.signInWithPassword({email:mail,password:pw});st.msg=r.error?fmt(r.error):"";}
    }catch(err){st.msg="Keine Verbindung. Bitte später nochmal versuchen."}
    if(!user||st.msg)again();
  };
}
function fmt(e){const m=String(e&&e.message||"");
  if(/Invalid login/i.test(m))return"E-Mail oder Passwort stimmt nicht.";
  if(/not confirmed/i.test(m))return"Bitte bestätige zuerst deine E-Mail (Link in der Mail).";
  if(/already registered/i.test(m))return"Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.";
  if(/rate limit|security purposes/i.test(m))return"Zu viele Versuche. Bitte warte ein paar Minuten.";
  if(/not authorized/i.test(m))return"Für diese E-Mail kann gerade keine Bestätigungs-Mail verschickt werden. Bitte später nochmal versuchen.";
  if(/Password should/i.test(m))return"Das Passwort ist zu kurz oder zu einfach.";
  return"Das hat nicht geklappt: "+m}
async function signOut(wipe){
  if(pushTimer){clearTimeout(pushTimer);await sync("push")}
  await sb.auth.signOut().catch(()=>{});
  rawDel.call(LS,USER);rawDel.call(LS,LAST);msg="";
  if(wipe){applying=true;localKeys().forEach(k=>rawDel.call(LS,k));Object.keys(LS).filter(k=>k.startsWith("trackbak.")).forEach(k=>rawDel.call(LS,k));rawDel.call(LS,BAK);applying=false;meta={};jset(META,meta);location.reload();return}
  render();
}
async function delAccount(){
  const {error}=await sb.rpc("delete_my_account");
  if(error){msg="Löschen hat nicht geklappt: "+error.message;render();return}
  await sb.auth.signOut().catch(()=>{});rawDel.call(LS,USER);rawDel.call(LS,LAST);
  msg="Dein Konto und deine Cloud-Daten sind gelöscht. Die Daten auf diesem Gerät sind noch da.";render();
}
document.addEventListener("DOMContentLoaded",()=>render());
window.NuvioCloud={enabled:ON,sync:()=>sync("manual"),authForm,get user(){return user},get ready(){return !!sb},
  // Beim Start schon angemeldet (gespeicherte Sitzung oder Rückkehr von Google/Apple)?
  maybeSignedIn:()=>ON&&(!!rawGet.call(LS,"nuviosync.auth")||/access_token=|[?&]code=/.test(location.hash+location.search))};
})();
