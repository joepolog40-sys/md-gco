// ---------- Chant de la feuille -> bibliothèque / référence partagée (app seulement) ----------
// Bouton dans l'en-tête du chant en édition. Montre les différences avec la référence : ce qui décrit le chant est coché,
// ce qui est propre au dimanche (tona, BPM, lead, enchaînement) est décoché. Admin : enregistre et publie pour tout le monde.
const REF_OK=!!(HOST&&HOST.refDiff);
const refAdmin=()=>LS.get('admin',false)===true;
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
  <div class="setsec refbtns"><button data-refgo="0" ${empty?'disabled':''}>↥ Enregistrer dans ma bibliothèque</button>${a?`<button class="pub" data-refgo="1" ${empty&&!d.edited?'disabled':''}>☁️ Enregistrer et publier pour tout le monde</button>`:''}</div></div>`;
 m.hidden=false;m.dataset.si=si}
async function refGo(pub){const m=document.getElementById('refm');const si=+m.dataset.si,s=state.songs[si];if(!s)return;
 const ids=[...m.querySelectorAll('[data-refid]')].filter(x=>x.checked).map(x=>x.dataset.refid);
 m.querySelectorAll('[data-refgo]').forEach(b=>b.disabled=true);
 let r;try{r=await HOST.toRef(JSON.parse(JSON.stringify(s)),ids,pub)}catch(e){r={ok:false,error:e.message}}
 if(r&&r.libId&&s.libId!==r.libId){s.libId=r.libId;commit()}
 m.hidden=true;
 if(!r||!r.ok){toast('⚠ '+((r&&r.error)||'Échec')+(r&&r.libId?' (bibliothèque quand même mise à jour)':''));return}
 toast(r.tokenBad?'🔑 Jeton GitHub refusé : publication par GitHub dans le navigateur, clique « Create » (tu peux retirer le jeton dans Réglages → Administration)':r.mode==='web'?'🌐 GitHub s\'ouvre : clique « Create » et c\'est publié pour tout le monde (1 à 2 min)':r.mode==='token'?'✓ « '+s.title+' » est la nouvelle référence pour tout le monde':'✓ Bibliothèque mise à jour')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-toref]');if(b){refOpen(+b.dataset.toref);return}
 const g=e.target.closest('[data-refgo]');if(g){refGo(g.dataset.refgo==='1');return}
 if(e.target.closest('[data-refx]')||e.target.id==='refm'){document.getElementById('refm').hidden=true}});
