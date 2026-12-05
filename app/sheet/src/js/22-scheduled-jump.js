// ---------- Saut programmé : clic sur une autre case en live = on y va à la fin de la section en cours ----------
// voix : « À la fin de la section, on part sur … » (ou « Saut annulé »), en coupant ce qu'elle disait
// annonces de changement désactivées (par défaut) : on coupe la phrase en cours ; le guide redira seulement le nom de la nouvelle section (et le décompte)
function quietChange(){if(!GUIDE.on||!gReady||!ac||live.follow)return;if(GACT.length)gHush();live.gSaid=null}
function sayChange(){if(!GUIDE.on||!gReady||!ac||live.follow)return;if(!GUIDE.chg){quietChange();return}const s=state.songs[live.si];if(!s)return;const N=gNext(s,live.si,curSec());gHush();let x=ac.currentTime+.03;
 if(!N.q&&!N.song){sayText('Annulé',x);return}x=sayText('Changement, on part sur',x);if(N.song){x=sayList(['next'],x,GRATE);sayText(N.song.title,x)}else sayList(N.rep?['encore']:gKeys(N.q),x,GRATE);live.gSaid=null}
function jumpSay(T){if(!GUIDE.on||!gReady||!ac||live.follow)return;if(!GUIDE.chg){quietChange();return}gHush();let x=ac.currentTime+.03;if(!T){sayChange();return}/* plus de « À la fin de la section, on part sur » : c'est logique (Jo, 05.12.2026) */x=sayList([...gKeys(T),...(isDrop(T)?['drop']:T.mark==='stop'?['stop']:[])],x,GRATE);live.gEnd=x;const s0=state.songs[live.si],V=live.view||live;live.gSaid=null;if(s0&&V.sec!=null){const q=s0.sections[V.sec];if(q&&V.bar===(+q.bars||1)-1){const N=gNext(s0,live.si,V.sec);live.gSaid=[live.si,V.sec,N.rep?'r':N.q?N.q.name:'fin',N.song?1:0].join('|')}}}
// un seul ordre à la fois pour la fin de la section : le dernier demandé remplace les autres
function emitLoops(){if(room&&!viewer&&!live.follow&&live.on){const lp={};Object.keys(live.loops).forEach(x=>{if(x.startsWith(live.id+':'))lp[x]=live.loops[x]});try{room.emit('loops',{id:live.id,loops:lp})}catch(e){}}}
function oneOrder(keep){if(!live.on||live.follow)return;
 if(keep!=='jump'&&live.jumpTo!=null){live.jumpTo=null;paintJump();if(room&&!viewer)try{room.emit('jump',{id:live.id,jt:-1})}catch(e){}}
 if(keep!=='loop'){let ch=false;new Set([curSec(),live.sec]).forEach(i=>{const k=live.id+':'+i;if(live.loops[k]!==undefined){delete live.loops[k];ch=true}});if(ch){LS.set('loops',live.loops);paintLoops();emitLoops()}}
 if(keep!=='glide'&&(live.glideEnd||live.glideReq)){live.glideEnd=false;live.glideReq=false;live.glideManual=false;if(live.ramp&&live.ramp.pre){live.per=live.base=live.ramp.from;live.ramp=null}paintGlide();if(room&&!viewer)try{room.emit('jump',{id:live.id,jt:-1,ns:0})}catch(e){}}
 liveDraw(true)}
// R / C / P : saut vers le refrain / couplet / pont « standard » du chant (⭐ dans l'édition), sinon le premier de ce type
const STDN={refrain:'refrain',couplet:'couplet',pont:'pont'};
function stdIdx(s,kind){const S=s.sections;let i=S.findIndex(q=>q.kind===kind&&q.std);if(i<0)i=S.findIndex(q=>q.kind===kind);return i}
function stdJump(kind){if(!live.on||live.follow)return;const s=state.songs[live.si];if(!s)return;const i=stdIdx(s,kind);if(i<0){toast('Pas de '+STDN[kind]+' dans ce chant');return}if(live.sb){sbTarget(i,true);return}if(live.jumpTo===i){toast('Déjà prévu : « '+SN(s.sections[i])+' »');return}queueJump(i)}
function queueJump(i){if(!live.on||live.follow)return;const S=state.songs[live.si].sections;i=clamp(i,0,S.length-1);const cur=curSec();
 {const E=live.lastEnd;if(E&&!live.sb&&live.id===E.id&&live.sec===E.to&&live.bar===0&&live.count<=0&&live.jumpTo==null&&i!==E.to&&i!==E.from&&ac&&ac.currentTime<=E.t+Math.min(.5,.5*live.per)){live.sec=i;live.lastEnd=null;if(GUIDE.on&&gReady){gHush(true);sayList(gKeys(S[i]),ac.currentTime+.02,GRATE)}SCH.q.push({t:ac.currentTime+.05,run:()=>{live.view=Object.assign({},live.view||{},{sec:i});paintJump();liveDraw(true);jumpFlash(SN(S[i]))}});try{leadEmit({sec:live.sec,bar:live.bar},0)}catch(e){}toast('⤳ '+SN(S[i])+' tout de suite');flash();return}}
 if(i===cur&&live.jumpTo==null){toast('C’est la section en cours');return}
 if(live.jumpTo===i||i===cur){live.jumpTo=null;toast('Saut annulé')}else{oneOrder('jump');live.jumpTo=i;toast(`⤳ « ${SN(S[i])} » à la fin de « ${SN(S[cur])} » · reclique pour annuler`)}
 jumpSay(live.jumpTo!=null?S[live.jumpTo]:null);
 paintJump();liveDraw(true);if(room&&!viewer)try{room.emit('jump',{id:live.id,jt:live.jumpTo!=null?live.jumpTo:-1})}catch(e){}flash()}
function paintJumpHud(T,rem,bpb){const el=$('#hJump');if(!el)return;if(!T||!live.on){el.hidden=true;return}el.hidden=false;
 const txt=rem>=bpb?`dans ${Math.ceil((rem+1)/bpb)} mes.`:rem>0?`dans ${rem} temps`:'MAINTENANT';el.innerHTML=`⤳ ${T.ns?'CHANT SUIVANT':'SAUT'} → <b>${esc(T.name)}</b> <small>${txt}</small>`;el.classList.toggle('soon',rem<bpb);el.style.setProperty('--jc',`var(${KC[T.kind]||'--intro'})`)}
function loopFlash(v){const el=$('#jflash');if(!el)return;el.textContent=v==='inf'?'∞ En boucle':v?'↻ On va refaire cette section':'Boucle annulée';el.classList.toggle('lp',!!v);el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>{el.classList.remove('on');el.classList.remove('lp')},2200)}
function jumpFlash(name){const el=$('#jflash');if(!el)return;el.textContent='⤳ '+name;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),1600)}
function paintJump(){document.querySelectorAll('.blk.jt').forEach(b=>b.classList.remove('jt'));const j=live.follow?fol.jt:live.jumpTo;if(j==null||!live.on)return;const s=state.songs[live.si];const b=s&&document.querySelector(`#${s.id} .blk[data-i="${j}"]`);b&&b.classList.add('jt')}