// ---------- save / sync ----------
let ref=null,writing=false,again=false,rtimer=null,undo=[],lastUndoAt=0,pendingRemote=null;
function status(kind,txt){const s=$('#status');s.className='status '+kind;$('#stxt').textContent=txt}
const hhmm=()=>new Date().toLocaleTimeString('fr-CH',{hour:'2-digit',minute:'2-digit'});
function pushUndo(){const now=Date.now();if(now-lastUndoAt>1500){undo.push(JSON.stringify(state));if(undo.length>40)undo.shift()}lastUndoAt=now}
function commit(){try{HOST&&HOST.save(state)}catch(e){}try{if(gReady){clearTimeout(window.__gnT);window.__gnT=setTimeout(preloadNotes,900)}}catch(e){}state.rev=Date.now();LS.set('state',state);status('warn','Enregistrement…');clearTimeout(rtimer);rtimer=setTimeout(pushRemote,1000)}
async function pushRemote(){if(HOSTED){if(room&&!viewer){try{room.emit('data',{json:JSON.stringify(state),rev:state.rev},true);status('ok',`Enregistré et envoyé à l'équipe · ${hhmm()}`)}catch(e){status('warn','Enregistré sur cet appareil (relais indisponible)')}}else status('ok',`Enregistré sur cet appareil · ${hhmm()}`);return}if(!ref){status('ok',inApp?`Enregistré sur cet appareil · ${hhmm()}`:`Enregistré dans ce navigateur · ${hhmm()} · 💾 pour une copie`);return}
 if(writing){again=true;return}writing=true;
 try{await ref.set({json:JSON.stringify(state),rev:state.rev,at:new Date().toISOString()});status('ok',`Enregistré et synchronisé · ${hhmm()}`)}
 catch(e){const c=e&&e.code;if(c==='unavailable'){setTimeout(pushRemote,1500+Math.random()*1000)}else{status('err',`Pas synchronisé (${c||'erreur'}) : gardé sur cet appareil`);if(c==='invalid_argument'||c==='not_granted'){readOnly=true;applyRO()}}}
 writing=false;if(again){again=false;pushRemote()}}
function applyRemote(d){try{const s=JSON.parse(d.json);if(!s||!s.songs)return;splitRepeats(s);state=fixMeta(s);LS.set('state',state);try{HOST&&HOST.save(state)}catch(e){}renderAll();status('ok',`Synchronisé · ${hhmm()}`)}catch(e){}}
const typing=()=>{const a=document.activeElement;return a&&a.closest&&a.closest('main,header')&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)};
document.addEventListener('focusout',()=>setTimeout(()=>{if(pendingRemote&&!typing()){const p=pendingRemote;pendingRemote=null;if(p.rev>state.rev)applyRemote(p)}},50));
const CFG=window.MDCFG||(HOST&&HOST.cfg())||(HASHT?{mqtt:(()=>{const m=/(?:^#|&)b=([^&]+)/.exec(location.hash);return m?[decodeURIComponent(m[1])]:['wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt']})(),topic:HASHT,ownerHash:''}:null),HOSTED=!!CFG;
function checkOwner(){if(HASHT||HOST)return;if(!(HOSTED&&CFG.ownerHash&&location.hash.length>1&&window.crypto&&crypto.subtle))return;const k=location.hash.slice(1);try{history.replaceState(null,'',location.pathname)}catch(e){}
 crypto.subtle.digest('SHA-256',new TextEncoder().encode(k)).then(b=>{const h=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');if(h===CFG.ownerHash){LS.set('owner',true);readOnly=false;setViewer(false);renderAll();if(typeof room!=='undefined'&&room&&state.rev>remoteRev)pushRemote();try{toast('Mode MD activé sur cet appareil')}catch(e){}}})}
checkOwner();window.addEventListener('hashchange',checkOwner);
let inApp=false,viewer=HOST?false:HASHT?true:location.protocol==='file:'?false:HOSTED?!LS.get('owner',false):true;
function setViewer(v){const ch=viewer!==v;viewer=v;document.body.classList.toggle('viewer',v);const rb=document.getElementById('role');if(rb)rb.textContent=HOSTED?(v?'👁 Mode musicien':'🎛 Mode MD'):'';if(v){readOnly=true;if(editing){editing=false}}if(ch&&typeof renderAll==='function')try{renderAll()}catch(e){}}
setViewer(viewer);
(async()=>{if(HOSTED){status('warn','Connexion au relais…');return}if(!(window.claude&&window.claude.use)){status('ok','Fichier local : les modifications restent dans ce navigateur (💾 pour une copie)');return}
 inApp=true;status('warn','Connexion à la sauvegarde…');
 let own=false;try{const u=await window.claude.use('user');own=(u&&u.isOwner)?((await u.isOwner())??false):false}catch(e){}
 if(own===true){readOnly=false;setViewer(false)}else setViewer(true)
 const db=await window.claude.use('db');
 if(!db){status('ok','Enregistré sur cet appareil (sauvegarde en ligne indisponible ici)');return}
 ref=db.doc('md/state');let first=true;const to=setTimeout(()=>{if(first)status('warn','Sauvegarde en ligne lente : tes modifs restent sur cet appareil')},10000);
 ref.onSnapshot(snap=>{if(snap.metadata&&snap.metadata.hasPendingWrites)return;const wasFirst=first;if(!snap.metadata.fromCache){first=false;clearTimeout(to)}
  if(!snap.exists){if(wasFirst)status('ok',readOnly?'Lecture seule':'Prêt · tout s\'enregistre et se synchronise tout seul');if(state.rev>(ORIG.rev||0)&&!readOnly)pushRemote();return}
  const d=snap.data();if(d.rev>state.rev){if(typing())pendingRemote=d;else applyRemote(d)}else if(d.rev<state.rev&&!readOnly){pushRemote()}else if(wasFirst)status('ok',readOnly?'Lecture seule · synchronisé':'Synchronisé · tout s\'enregistre tout seul')},
 e=>{clearTimeout(to);status('err','Sauvegarde en ligne coupée : tes modifs restent sur cet appareil')})})();
function applyRO(){if(readOnly){$('#bEdit').style.display='none';if(editing){editing=false;renderAll()}}}