// ---------- ⌨️ Raccourcis personnalisables + ❓ aide optionnelle (Jo, 06.12.2026) ----------
// Les touches se changent dans l'accueil : Réglages → ⌨️ Raccourcis (clé 'keys', même stockage que la feuille).
// En interne, le clavier du live garde ses touches d'origine : on traduit la touche appuyée vers celle d'origine.
const KEYDEF={play:'l',loop:'l',rep1:' ',standby:'f',restart:'enter',panic:'x',stop:'escape',next:'n',impro:'i',msg:'m',fade:'b',refrain:'r',couplet:'c',pont:'p',debut:'d',resync:'1',tap:'t',tplus:'+',tminus:'-'};
const KEYLIVE=Object.keys(KEYDEF).filter(a=>a!=='play');
let HKEYS={},KMAP={},KDEAD=new Set();
function keysLoad(){HKEYS=Object.assign({},KEYDEF,LS.get('keys',{})||{});KMAP={};KDEAD=new Set();
 for(const a of KEYLIVE){const c=String(HKEYS[a]||'').toLowerCase();if(c)KMAP[c]=KEYDEF[a]}
 for(const a of KEYLIVE){const d=KEYDEF[a];if(!(d in KMAP)&&String(HKEYS[a]).toLowerCase()!==d)KDEAD.add(d)}}
// touche appuyée (minuscule) → touche d'origine de l'action ; '' = touche libérée (son action a été déplacée)
function liveKey(k){if(k in KMAP)return KMAP[k];if(KDEAD.has(k))return '';return k}
const isPlayKey=k=>k===String(HKEYS.play||'l').toLowerCase();
function keyName(a){const k=String((HKEYS[a]??KEYDEF[a])||'');return k===' '?'Espace':k==='enter'?'Entrée':k==='escape'?'Échap':k.length===1?k.toUpperCase():k.replace(/^arrow/,'Flèche ')}
// ❓ aide : les petites explications ne s'affichent que si l'aide est activée (désactivée par défaut)
function aideApply(){document.body.classList.toggle('aide',!!LS.get('aide',false));const b=$('#bAide');if(b)b.classList.toggle('on',!!LS.get('aide',false))}
function aideToggle(){LS.set('aide',!LS.get('aide',false));aideApply();toast(LS.get('aide',false)?'❓ Aide affichée':'Aide masquée')}
keysLoad();aideApply();
window.addEventListener('storage',e=>{if(!e.key)return;if(/keys$/.test(e.key))keysLoad();if(/aide$/.test(e.key))aideApply()});
