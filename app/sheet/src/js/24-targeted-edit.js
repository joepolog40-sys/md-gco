// ---------- édition ciblée : ✏️ sur une section, un chant ou la vue d'ensemble ----------
function setEdit(k,v){const was=editing;EDIT.song=null;EDIT.sec=null;EDIT.side=false;if(k)EDIT[k]=v;editing=!!(EDIT.song||EDIT.sec||EDIT.side);sel=null;
 document.body.classList.toggle('editing',editing);renderAll();if(was&&!editing)publishTeam();idleDraw();if(editing)status('ok','Modification : tout s\'enregistre tout seul')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-edsec],[data-edsong],[data-edside],[data-edclose]');if(!b||viewer||readOnly||live.on)return;e.stopPropagation();e.preventDefault();
 if(b.dataset.edclose)setEdit(null);else if(b.dataset.edsec)setEdit('sec',b.dataset.edsec);else if(b.dataset.edsong)setEdit('song',b.dataset.edsong);else setEdit(EDIT.side?null:'side',true)},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&editing&&!live.on&&!typing()){setEdit(null)}});
