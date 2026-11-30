// ---------- Versions de structure d'un chant (Planning Center par défaut, MultiTracks, perso) ----------
// s.sections = structure active ; s.versions = [{id,label,sections (null pour l'active),dur?}] ; s.ver = id actif.
function versOf(s){if(Array.isArray(s.versions)&&s.versions.length)return s.versions;const tips=(s.tips||[]).join(' ');return [{id:'pc',label:s.pcStructure||/Planning Center/.test(tips)?'Planning Center':'Version de base',sections:null}]}
const verAct=s=>s.ver||versOf(s)[0].id;
function verSwitch(s,id){const V=versOf(s);s.versions=V;const cur=V.find(v=>v.id===verAct(s)),to=V.find(v=>v.id===id);if(!to||to===cur)return false;
 if(cur){cur.sections=s.sections;if(to.dur!==undefined)cur.dur=s.dur}s.sections=to.sections||[];to.sections=null;if(to.dur!==undefined)s.dur=to.dur;s.ver=id;try{splitRepeats({songs:[s]})}catch(e){}return true}
function verUI(s,si){const V=versOf(s),a=verAct(s);
 return `<div style="grid-column:1/-1"><label>Structure (version)</label><div class="verrow"><select data-verset="${si}">${V.map(v=>`<option value="${esc(v.id)}" ${v.id===a?'selected':''}>${esc(v.label)}${v.id===a?'':' · '+(v.sections||[]).length+' sections'}</option>`).join('')}</select><button class="mini" data-veradd="${si}" title="Nouvelle version : copie de la structure affichée">＋ Version</button></div></div>`}
function verLabel(s){const V=versOf(s);if(V.length<2)return '';const v=V.find(x=>x.id===verAct(s));return v?` · <span class="verb">${esc(v.label)}</span>`:''}
document.addEventListener('change',e=>{const b=e.target.closest('[data-verset]');if(!b)return;const si=+b.dataset.verset,s=state.songs[si];if(!s)return;pushUndo();if(verSwitch(s,b.value)){commit();renderSong(si);toast('Structure : '+b.selectedOptions[0].textContent.split(' · ')[0])}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-veradd]');if(!b)return;const si=+b.dataset.veradd,s=state.songs[si];if(!s)return;pushUndo();const V=versOf(s);s.versions=V;const id='v'+Date.now().toString(36);V.push({id,label:'Version '+(V.length+1),sections:JSON.parse(JSON.stringify(s.sections))});verSwitch(s,id);commit();renderSong(si);toast('Nouvelle version (copie) : modifie-la librement')});
// copie de setlist faite avant les versions : on propose celles du chant de la bibliothèque (choix = reprise)
const LIBV={};
async function libvLoad(){if(!(HOST&&HOST.resetInfo)||viewer)return;for(let si=0;si<state.songs.length;si++){const s=state.songs[si];if(!s||versOf(s).length>1||LIBV[s.id])continue;
 try{const d=await HOST.resetInfo(JSON.parse(JSON.stringify(s)));if(d&&d.found&&d.versions.length>1){LIBV[s.id]=d.versions;renderSong(si)}}catch(e){}}}
setTimeout(libvLoad,800);
function verBadge(s,si){const V=versOf(s);
 if(V.length<2&&LIBV[s.id]&&!viewer){const cur=V[0].id;return `<div class="badge verbadge" title="Choisir une autre structure reprend le chant depuis la bibliothèque (tona, BPM, lead, enchaînement gardés)"><small>Structure</small><select data-verlib="${si}">${LIBV[s.id].map(v=>`<option value="${esc(v.id)}" ${v.id===cur?'selected':''}>${esc(v.label)}</option>`).join('')}</select></div>`}
 if(V.length<2)return '';const a=verAct(s),cur=V.find(v=>v.id===a)||V[0];
 if(viewer)return `<div class="badge verbadge"><small>Structure</small><span class="vb">${esc(cur.label)}</span></div>`;
 return `<div class="badge verbadge" title="Changer la structure de ce chant pour ce dimanche"><small>Structure</small><select data-verset="${si}">${V.map(v=>`<option value="${esc(v.id)}" ${v.id===a?'selected':''}>${esc(v.label)}</option>`).join('')}</select></div>`}
document.addEventListener('change',async e=>{const b=e.target.closest('[data-verlib]');if(!b)return;const si=+b.dataset.verlib,s=state.songs[si];if(!s)return;
 let r;try{r=await HOST.resetSong(JSON.parse(JSON.stringify(s)),b.value,['key','bpm','lead','next'])}catch(err){r={ok:false,error:err.message}}
 if(!r||!r.ok){toast('⚠ '+((r&&r.error)||'Échec'));renderSong(si);return}
 pushUndo();state.songs[si]=r.song;delete LIBV[s.id];try{splitRepeats({songs:[r.song]})}catch(err){}commit();renderSong(si);toast('Structure : '+b.selectedOptions[0].textContent+' (reprise de la bibliothèque)')});
