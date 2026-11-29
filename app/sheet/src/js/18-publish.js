// ---------- publier la feuille pour l'équipe (lien public, sans compte) ----------
let art=null;(async()=>{if(HOSTED||!(window.claude&&window.claude.use))return;try{art=await window.claude.use('artifact')}catch(e){}
 try{if(!room&&!(await window.claude.use('room'))){const n=$('#anon');if(n)n.hidden=false}}catch(e){}})();
async function publishTeam(){if(!art||readOnly||!(state.rev>(ORIG.rev||0)))return;status('warn','Publication de la feuille pour l\'équipe…');
 try{await art.publish(cleanSrc());status('ok',`Feuille publiée pour l'équipe · ${hhmm()}`)}catch(e){const c=e&&e.code;if(c==='not_granted'||c==='not_writer')return;status('warn',c==='conflict'?'Publication : une autre version est passée, réessaie':`Publication pour l'équipe impossible (${c||'erreur'}) : tes modifs restent enregistrées`)}}
