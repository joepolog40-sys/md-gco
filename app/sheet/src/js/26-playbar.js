// ---------- barre de lecture toujours là (hors édition) ----------
let selSec=0;
const myView=()=>viewer?selId:ownView;
function selectSec(i){const S=state.songs.find(x=>x.id===myView());if(!S)return;selSec=clamp(i,0,S.sections.length-1);idleDraw()}
function playSel(){if(live.on){if(!live.follow)liveStop();return}if(viewer&&!rep)return;const v=myView();if(!v||v==='home')return;liveStart(v,selSec)}
function idleDraw(){const hud=$('#hud');if(!hud)return;document.querySelectorAll('.blk.pick').forEach(b=>b.classList.remove('pick'));
 if(live.on)return;const S=state.songs.find(x=>x.id===myView());
 if((viewer&&!rep)||editing||!S){hud.hidden=true;document.body.classList.remove('idle');return}
 document.body.classList.add('idle');hud.hidden=false;live.si=state.songs.indexOf(S);selSec=clamp(selSec,0,S.sections.length-1);const q=S.sections[selSec];
 const b=document.querySelector(`#${S.id} .blk[data-i="${selSec}"]`);b&&b.classList.add('pick');
 $('#hSong').textContent=`${S.n}. ${S.title} · ${S.key}`;$('#hKey').textContent=S.key||'';$('#hSec').textContent=SN(q);$('#hSec').style.color=`var(${KC[q.kind]||'--intro'})`;
 $('#hBar').textContent=selSec?`départ à la section ${selSec+1}`:'départ au début';$('#hBeats').innerHTML='';$('#hImpro').hidden=true;
 $('#hCall').textContent=q.call||'';paintNash(q,S);
 const n=cinOf(S,selSec);$('#hNext').innerHTML=`<b>▶ Play</b> (ou L)${n===STARTER?' · starter : le clic tourne, <b>Entrée</b> = départ':n?` · ${n} mes. de décompte`:''} · clique une case pour choisir où partir`;$('#hNext').classList.remove('soon');
 $('#hProg').style.width='0%';$('#hBpm').textContent=fBpm((live.bpmOver&&live.bpmOver[S.id])||bpmOf(S));$('#hTime').textContent='';}
$('#hPlay').onclick=playSel;$('#hFade').onclick=percFade;paintFade();
