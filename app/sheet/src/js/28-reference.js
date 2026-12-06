// ---------- Chant de la feuille -> bibliothèque / référence partagée (app seulement) ----------
// Bouton dans l'en-tête du chant en édition. Montre les différences avec la référence : ce qui décrit le chant est coché,
// ce qui est propre au dimanche (tona, BPM, lead, enchaînement) est décoché. Admin : enregistre et publie pour tout le monde.
const REF_OK=!!(HOST&&HOST.refDiff);
const refAdmin=()=>LS.get('online',false)===true;/* a une bibliothèque en ligne (Réglages → 🌐) */
function refBtn(si){if(!REF_OK||viewer)return '';const a=refAdmin();
 return `<button class="edref" data-toref="${si}" title="${a?'Mettre à jour la bibliothèque et publier ce chant comme référence pour tout le monde':'Mettre à jour ce chant dans ta bibliothèque'}">${a?'☁️ Référence':'↥ Bibliothèque'}</button>`}
async function refOpen(si){const s=state.songs[si];if(!s)return;const a=refAdmin();let d;
 try{d=await HOST.refDiff(JSON.parse(JSON.stringify(s)))}catch(e){toast('⚠ Bibliothèque inaccessible');return}
 const ref=d.items.filter(x=>x.group==='ref'),sun=d.items.filter(x=>x.group==='sunday');
 const row=x=>`<label class="refit"><input type="checkbox" data-refid="${esc(x.id)}" ${x.on?'checked':''}> <span>${esc(x.label)}</span></label>`;
 let m=document.getElementById('refm');if(!m){m=document.createElement('div');m.id='refm';m.className='setm';document.body.appendChild(m)}
 const empty=!d.items.length;
 m.innerHTML=`<div class="setp refp"><div class="sethd"><b>${a?'☁️ Référence':'↥ Bibliothèque'} · ${esc(s.title)}</b><button data-refx="1" title="Fermer">✕</button></div>
  <p class="seth2">${d.exists?`Comparé au chant « ${esc(d.title)} » de ta bibliothèque${d.edited?' (déjà modifié chez toi)':''}.`:'Ce chant n\'est pas encore dans ta bibliothèque : il y sera ajouté.'}</p>
  ${empty?'<div class="setsec"><p>Aucune différence avec la bibliothèque.</p></div>':''}
  ${ref.length?`<div class="setsec"><h4>Part dans la référence</h4>${ref.map(row).join('')}</div>`:''}
  ${sun.length?`<div class="setsec"><h4>Propre à ce dimanche <small class="seth2">(coche si ça doit devenir la référence)</small></h4>${sun.map(row).join('')}</div>`:''}
  <div class="setsec refbtns">${a?`<button data-refgo="0" ${empty?'disabled':''}>↥ Enregistrer</button><button class="pub" data-refgo="1" ${empty&&!d.edited?'disabled':''}>☁️ Enregistrer et publier</button>`:`<button class="pub" data-refgo="0" ${empty?'disabled':''}>↗ Proposer au propriétaire</button>`}</div></div>`;
 m.hidden=false;m.dataset.si=si}
async function refGo(pub){const m=document.getElementById('refm');const si=+m.dataset.si,s=state.songs[si];if(!s)return;
 const ids=[...m.querySelectorAll('[data-refid]')].filter(x=>x.checked).map(x=>x.dataset.refid);
 m.querySelectorAll('[data-refgo]').forEach(b=>b.disabled=true);
 let r;try{r=await HOST.toRef(JSON.parse(JSON.stringify(s)),ids,pub)}catch(e){r={ok:false,error:e.message}}
 if(r&&r.libId&&s.libId!==r.libId){s.libId=r.libId;commit()}
 m.hidden=true;
 if(!r||!r.ok){toast('⚠ '+((r&&r.error)||'Échec')+(r&&r.libId?' (bibliothèque quand même mise à jour)':''));return}
 toast(r.tokenBad?'🌐 GitHub s\'ouvre : clique « Create » et c\'est publié.'+(r.cleared?' (Ancien jeton GitHub refusé : il a été retiré, ce message ne reviendra plus.)':''):r.mode==='sent'?'↗ Envoyé au propriétaire':r.mode==='token'?'✓ Publié':r.mode==='web'?'🌐 GitHub s\'ouvre : clique « Create » et c\'est publié pour tout le monde (1 à 2 min)':r.mode==='token'?'✓ « '+s.title+' » est la nouvelle référence pour tout le monde':'✓ Bibliothèque mise à jour')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-toref]');if(b){refOpen(+b.dataset.toref);return}
 const g=e.target.closest('[data-refgo]');if(g){refGo(g.dataset.refgo==='1');return}
 if(e.target.closest('[data-refx]')||e.target.id==='refm'){document.getElementById('refm').hidden=true}});
// ---------- ⟲ Reprendre le chant depuis la bibliothèque (reset) ----------
const RESET_OK=!!(HOST&&HOST.resetInfo);
function resetBtn(si){if(!RESET_OK||viewer)return '';return `<button class="edref" data-reset="${si}" title="Remplacer ce chant par sa version actuelle de la bibliothèque (après l'avoir corrigé là-bas)">⟲ Reprendre</button>`}
async function resetOpen(si){const s=state.songs[si];if(!s)return;let d;try{d=await HOST.resetInfo(JSON.parse(JSON.stringify(s)))}catch(e){toast('⚠ Bibliothèque inaccessible');return}
 if(!d.found){toast('⚠ « '+s.title+' » n\'est pas dans la bibliothèque');return}
 const cur=s.ver&&d.versions.some(v=>v.id===s.ver)?s.ver:d.ver;
 let m=document.getElementById('resm');if(!m){m=document.createElement('div');m.id='resm';m.className='setm';document.body.appendChild(m)}
 const kp=[['key','Tona du jour ('+esc(s.key||'')+(d.key&&d.key!==s.key?' · bibliothèque : '+esc(d.key):'')+')'],['bpm','BPM du jour ('+esc(String(s.bpm||''))+')'],['lead','Lead'],['next','Enchaînement vers le chant suivant']];
 m.innerHTML=`<div class="setp refp"><div class="sethd"><b>⟲ Reprendre · ${esc(s.title)}</b><button data-resx="1" title="Fermer">✕</button></div>
  <p class="seth2">Le chant de cette setlist est remplacé par « ${esc(d.title)} » tel qu'il est maintenant dans ta bibliothèque. Annulable avec ↶.</p>
  <div class="setsec"><h4>Version de la structure</h4>${d.versions.map(v=>`<label class="refit"><input type="radio" name="resv" value="${esc(v.id)}" ${v.id===cur?'checked':''}> <span>${esc(v.label)} · ${v.n} sections</span></label>`).join('')}</div>
  <div class="setsec"><h4>Garder de ce dimanche</h4>${kp.map(([k,l])=>`<label class="refit"><input type="checkbox" data-keep="${k}" checked> <span>${l}</span></label>`).join('')}</div>
  <div class="setsec refbtns"><button class="pub" data-resgo="1">⟲ Remettre depuis la bibliothèque</button></div></div>`;
 m.hidden=false;m.dataset.si=si}
async function resetGo(){const m=document.getElementById('resm'),si=+m.dataset.si,s=state.songs[si];if(!s)return;
 const ver=(m.querySelector('input[name=resv]:checked')||{}).value,keep=[...m.querySelectorAll('[data-keep]')].filter(x=>x.checked).map(x=>x.dataset.keep);
 let r;try{r=await HOST.resetSong(JSON.parse(JSON.stringify(s)),ver,keep)}catch(e){r={ok:false,error:e.message}}
 m.hidden=true;if(!r||!r.ok){toast('⚠ '+((r&&r.error)||'Échec'));return}
 pushUndo();state.songs[si]=r.song;try{splitRepeats({songs:[r.song]})}catch(e){}commit();renderSong(si);toast('⟲ « '+s.title+' » repris de la bibliothèque')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-reset]');if(b){resetOpen(+b.dataset.reset);return}
 if(e.target.closest('[data-resgo]')){resetGo();return}
 if(e.target.closest('[data-resx]')||e.target.id==='resm'){document.getElementById('resm').hidden=true}});

// ---------- ✓ identique à la référence / ✎ modifié / ★ perso (comparé à la bibliothèque de référence partagée) ----------
const RSTC={};const RSTL={ref:['✓ Référence','Identique à la version de référence'],mod:['✎ Modifié','Différent de la version de référence (hors tona, BPM, lead, enchaînement du jour)'],perso:['★ Perso','Pas dans la bibliothèque de référence']};
async function rstTick(){if(viewer||!(HOST&&HOST.refStatus))return;for(const s of state.songs){if(!s)continue;const k=JSON.stringify(s);const c=RSTC[s.id];if(c&&c.k===k&&Date.now()-c.at<15000)continue;
 let r;try{r=await HOST.refStatus(JSON.parse(k))}catch(e){continue}if(!r||!RSTL[r.st])continue;const L=RSTL[r.st],tip=L[1]+(r.items.length?' :\n• '+r.items.slice(0,12).join('\n• ')+(r.items.length>12?'\n…':''):'');
 RSTC[s.id]={k,at:Date.now(),h:`<span class="rst st-${r.st}" title="${esc(tip)}">${L[0]}</span>`}}
 document.querySelectorAll('[data-rsts]').forEach(e=>{const c=RSTC[e.dataset.rsts];if(c&&e.innerHTML!==c.h)e.innerHTML=c.h})}
if(!viewer&&HOST&&HOST.refStatus){setTimeout(rstTick,400);setInterval(()=>{if(!live.on)rstTick()},2000)}
