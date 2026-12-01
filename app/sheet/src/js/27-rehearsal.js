// ---------- Mode Répétition (musiciens) : jouer soi-même pour s'entraîner, sans suivre le MD ----------
function setRep(on){rep=!!on&&viewer;document.body.classList.toggle('rep',rep);const b=$('#bRep');if(b){b.classList.toggle('on',rep);b.textContent=rep?'🎧 Répétition · ON':'🎧 Répétition'}
 if(rep){fol.optOut=true;if(live.follow)followStop();ensureAC();try{buildSamples()}catch(e){}cur=selId||(state.songs[0]&&state.songs[0].id);if(!selId&&cur)showSong(cur);markNav();selSec=0;idleDraw();toast('🎧 Répétition : choisis un chant en haut, clique une case, puis ▶ Play. Tu ne suis plus le MD.')}
 else{if(live.on&&!live.follow)liveStop(true);padStop(2);fol.optOut=false;idleDraw();if(mdSel)showSong(mdSel);toast('👁 Retour au suivi du MD')}}
(()=>{const b=$('#bRep');if(b)b.onclick=()=>setRep(!rep)})();

// migration locale (sans envoi) : pré-refrain d'All Hail = une seule ligne sur la fiche
if(!(state.mig||[]).includes('nl1')){state.songs.forEach(so=>so.id==='ahkj'&&so.sections.forEach(q=>{if(q.nash==='2 6 5 · 1 3 4')q.nash='2 6 5  1 3 4'}));state.mig=[...(state.mig||[]),'nl1'];LS.set('state',state)}
// BPM entiers (01.12.2026) : 72,5 -> 73 dans les setlists existantes (côté MD seulement)
if(!viewer&&!(state.mig||[]).includes('bpm1')){let ch=false;state.songs.forEach(so=>{const b=String(so.bpm??'');const m=/(\d+)[.,](\d+)/.exec(b);if(m){so.bpm=b.replace(m[0],String(Math.round(+(m[1]+'.'+m[2]))));ch=true}});state.mig=[...(state.mig||[]),'bpm1'];if(ch)commit();else LS.set('state',state)}
// le contenu laisse toujours la place exacte du panneau du bas : rien n'est caché derrière
(()=>{const h=$('#hud');if(!h)return;const set=()=>{const v=h.hidden||getComputedStyle(h).position!=='fixed'||h.getBoundingClientRect().top<4?0:Math.ceil(h.getBoundingClientRect().height);document.documentElement.style.setProperty('--hudh',v+'px')};try{new ResizeObserver(set).observe(h)}catch(e){}new MutationObserver(set).observe(h,{attributes:true,attributeFilter:['hidden']});new MutationObserver(set).observe(document.body,{attributes:true,attributeFilter:['class']});window.addEventListener('resize',set);set()})();
