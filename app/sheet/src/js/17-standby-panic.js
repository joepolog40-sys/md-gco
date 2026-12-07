// ---------- STANDBY (clic continue) / PANIC (clic coupé) ----------
function standby(mode,ev){if(!live.on||live.follow)return;padKeep();
 if(live.sb){if(live.sb.mode===mode){sbExit(ev);return}
  // standby (le clic tourne) + section choisie + X : on repart tout de suite sur cette section, le 1 tombe sur ton appui
  if(mode==='panic'&&live.sb.mode==='click'&&(live.sb.picked||live.sb.starter)){const tg=live.sb.target;live.sb=null;live.sbPending=null;live.sec=tg;live.bar=0;live.beat=0;live.ended=false;live.countN=0;live.count=0;live.slideN=0;live.jumpTo=null;schedStart(liveBeat,true,pressAt(ev));sbClear(true);try{const S=state.songs[live.si].sections;jumpFlash(SN(S[tg]))}catch(e){}flash();return}
  if(mode==='panic'){live.sb.mode='panic';live.sbPending=null;schedStop()}else{live.sb.mode='click';live.beat=0;schedStart(liveBeat,true,pressAt(ev))}if(mode!=='panic'){queueMicrotask(()=>{document.body.classList.remove('panic');paintSb();liveDraw(true)});flash();return}
  document.body.classList.toggle('panic',live.sb.mode==='panic');paintSb();liveDraw(true);leadEmitSb();flash();return}
 live.sb={mode,from:live.sec,target:clamp(live.pend?(live.jumpTo!=null?live.jumpTo:live.loops[live.id+':'+live.sec]?live.sec:live.sec+1):live.sec,0,state.songs[live.si].sections.length-1)};live.lastEnd=null;live.rewound=null;if(live.jumpTo!=null||live.glideEnd||live.glideReq){live.jumpTo=null;live.glideEnd=false;live.glideReq=false;live.glideManual=false;try{paintJump();paintGlide();if(room&&!viewer)room.emit('jump',{id:live.id,jt:-1,ns:0})}catch(e){}}live.sbPending=null;live.count=0;live.down=null;live.prevDown=null;if(mode==='panic')schedStop();
 document.body.classList.add('standby');document.body.classList.toggle('panic',mode==='panic');paintSb();liveDraw(true);leadEmitSb();flash()}
// le pad ne s'arrête jamais en standby ni en panic (Jo, 05.12.2026)
function padKeep(){try{if(PAD.on&&!padCur){const s=state.songs[live.si];if(s)padSwitch(s.key,ac.currentTime+.02)}}catch(e){}}
function sbExit(ev){const tg=live.sb.target;
 if(live.sb.mode==='panic'){live.sb=null;live.sbPending=null;live.sec=tg;live.bar=0;live.beat=0;live.ended=false;live.countN=0;live.count=0;schedStart(liveBeat,true,pressAt(ev));sbClear(true);flash();return}
 const now=ac.currentTime-outLat(),g=.25*live.per,ok=d=>d!=null&&now>=d&&now-d<g;
 live.sbPending=tg;if(!(live.sb.starter&&cinOf(state.songs[live.si],tg)>0))sbAnnounce(tg);paintSb();liveDraw(true);leadEmitSb();flash()}
// reprise de standby / starter (Jo, 05.12.2026) : la voix annonce quand même la section qui part au prochain 1
// (finit juste avant le 1 si possible, sinon part tout de suite, un peu accélérée)
function sbAnnounce(i){if(!GUIDE.on||!gReady||!ac||live.follow||SCH.mute)return;const s=state.songs[live.si],q=s&&s.sections[i];if(!q)return;
 const per=live.per,bpb=live.bpb,t1=SCH.next+((bpb-live.beat)%bpb)*per,now=ac.currentTime+.03,keys=[...gKeys(q),...(isDrop(q)?['drop']:q.mark==='stop'?['stop']:[])];
 gHush();const d=gFit(()=>sayNote(q,sayList(keys,0,GRATE)),t1-now-.05),x=Math.max(now,t1-d-.05);live.gEnd=sayNote(q,sayList(keys,x,GRATE));GRATE=1;if(window.__gdLog)__gdLog.push(['SBANN',+(x-ac.currentTime).toFixed(3),+(t1-ac.currentTime).toFixed(3)])}
function sbTarget(i,fromClick){const S=state.songs[live.si].sections;i=clamp(i,0,S.length-1);if(live.sb.t0==null)live.sb.t0=live.sb.target;
 if(fromClick&&live.sb.picked&&i===live.sb.target){live.sb.picked=false;i=live.sb.t0;toast('Sélection annulée · reprise sur « '+SN(S[i])+' »')}else live.sb.picked=fromClick?true:i!==live.sb.t0;live.sb.target=i;live.sb.free=i;if(live.sbPending!=null)live.sbPending=live.sb.target;liveDraw(true);leadEmitSb()}
// noEmit : le clic vient d'être relancé et a déjà envoyé sa position calée aux musiciens (ne pas la remplacer par une moins précise)
function sbClear(noEmit){document.body.classList.remove('starter');impOpen(false);document.body.classList.remove('sbfull');document.querySelectorAll('.free').forEach(f=>{f.innerHTML='';delete f.dataset.h});if(live.impro)impSet([]);document.body.classList.remove('standby','panic');document.querySelectorAll('.blk.target').forEach(b=>b.classList.remove('target'));paintSb();lastSec=-1;liveDraw(true);if(live.view&&!noEmit)leadEmit({sec:live.sec,bar:0})}
function paintSb(){const a=$('#hSb'),b=$('#hPanic');if(!a)return;const sb=live.sb;
 a.textContent=!sb?'⏸ Standby':sb.mode==='panic'?'⏸ Clic seul':live.sbPending!=null?'⏳ fin de mesure…':'▶ Repartir';a.classList.toggle('on',!!sb&&sb.mode!=='panic');
 b.textContent=sb&&sb.mode==='panic'?'▶ Repartir':'⛔ Panic';b.classList.toggle('on',!!sb&&sb.mode==='panic')}
function leadEmitSb(){if(!room||live.follow||viewer||!live.sb)return;const s=state.songs[live.si];try{room.emit('pos',{v:VER,id:s.id,bpb:live.bpb,per:live.per,sb:{mode:live.sb.mode,target:live.sb.target,pending:live.sbPending!=null,end:!!live.sb.end,full:!!live.sb.full,starter:!!live.sb.starter},impro:live.impro||''})}catch(e){}}
function sbDraw(){const s=state.songs[live.si];if(!s)return;const S=s.sections,sb=live.follow?fol.sb:live.sb;if(!sb)return;const tq=S[sb.target]||S[0],panic=sb.mode==='panic',pend=live.follow?sb.pending:live.sbPending!=null;
 $('#hSong').textContent=live.follow?'👁 En direct avec le MD':`${s.n}. ${s.title} · ${s.key}`;
 $('#hSec').textContent=panic?'⛔ PANIC':sb.end?'■ FIN DU CHANT':sb.starter?'🔊 CLIC SEUL':'⏸ STANDBY';$('#hSec').style.color=panic?'var(--red)':'#e6a100';
 $('#hBar').textContent=panic?'clic coupé':pend?'reprise au prochain 1':'';
 const V=live.view;$('#hBeats').innerHTML=panic||live.follow?'':Array.from({length:live.bpb},(_,k)=>`<i class="${V&&V.sb&&k===V.beat?'on':''}${k===0?' one':''}"></i>`).join('');
 $('#hCall').textContent=`Reprise : ${SN(tq)}${freeOcc(s,sb.target)}${tq.call?' · '+tq.call:''}`;{const nh=$('#hNash');if(nh){nh.hidden=!(live.follow||viewer);nh.innerHTML='<b class="sbfollow">👁 Suivre MD / Leader</b>'}const hj=$('#hJump'),hd=$('#hDrop');if(hj)hj.hidden=true;if(hd)hd.hidden=true}
 $('#hNext').innerHTML=live.follow?(pend?'<b>On repart au prochain 1</b>':'Le MD a mis en pause · attends son signe'):panic?`<span class="aide">Clique la section de reprise · <b>${keyName('panic')}</b> = repartir sur ton appui (ou ${keyName('restart')} = remettre le clic)</span>`:pend?`Au prochain 1 : <b>${esc(SN(tq))}</b>`:(sb.picked?`<span class="aide"><b>${keyName('restart')}</b> = reprise au prochain 1 · <b>${keyName('panic')}</b> = repartir tout de suite, le 1 sur ton appui</span>`:`<span class="aide">Clique une case ci-dessous ou la structure · <b>${keyName('restart')}</b> = repartir au prochain 1 · ${keyName('panic')} = panic</span>`);
 if(sb.starter&&!panic){const n=cinOf(s,sb.target);$('#hNext').innerHTML=live.follow?(pend?'Décompte au prochain 1':'Le clic tourne · on part au signe du MD'):pend?`Fin de la mesure${n?`, puis ${n} mes. de décompte`:''} → <b>${esc(SN(tq))}</b>`:`<span class="aide"><b>▶ Play</b> = on finit la mesure${n?`, ${n} mes. de décompte`:''}, puis <b>${esc(SN(tq))}</b> · ■ = arrêter le clic</span>`}
 if(sb.end&&!pend){const nx=state.songs[state.songs.indexOf(s)+1];$('#hNext').innerHTML=live.follow?'Fin du chant · le clic continue · attends le signe du MD':`${nx?`Chant suivant : <b>${esc(nx.title)}</b>`:''}<span class="aide">${nx?` → <b>${keyName('next')}</b> ou ⏭ Chant suivant · `:''}<b>${keyName('restart')}</b> = reprendre ce chant au début</span>`}
 $('#hNext').classList.toggle('soon',!!pend);{const hc=$('#hClick');if(hc)hc.textContent=sb.starter?'■ Arrêter le clic':'🔊 Clic seul'}paintNextBtn();paintImpro();
 const root=document.getElementById(s.id);if(root)root.querySelectorAll('.blk').forEach(b=>b.classList.toggle('target',+b.dataset.i===sb.target));paintFree(s,sb)}
