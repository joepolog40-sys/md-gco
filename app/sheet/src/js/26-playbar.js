// ---------- barre de lecture toujours là (hors édition) ----------
let selSec=0;
const myView=()=>viewer?selId:ownView;
function selectSec(i){const S=state.songs.find(x=>x.id===myView());if(!S)return;selSec=clamp(i,0,S.sections.length-1);idleDraw()}
function playSel(e){if(live.on){if(live.sb&&live.sb.starter&&!live.follow){if(live.sbPending==null)sbExit(e);return}if(!live.follow)liveStop();return}if(viewer&&!rep)return;const v=myView();if(!v||v==='home')return;if(v==='metro'){metToggle();return}liveStart(v,selSec)}
function idleDraw(){const hud=$('#hud');if(!hud)return;document.querySelectorAll('.blk.pick').forEach(b=>b.classList.remove('pick'));
 if(live.on)return;const S=state.songs.find(x=>x.id===myView());
 if((viewer&&!rep)||editing||!S){hud.hidden=true;document.body.classList.remove('idle');return}
 document.body.classList.add('idle');hud.hidden=false;live.si=state.songs.indexOf(S);selSec=clamp(selSec,0,S.sections.length-1);const q=S.sections[selSec];
 const b=document.querySelector(`#${S.id} .blk[data-i="${selSec}"]`);b&&b.classList.add('pick');
 $('#hSong').textContent=`${S.n}. ${S.title} · ${S.key}`;$('#hKey').textContent=S.key||'';$('#hSec').textContent=SN(q);$('#hSec').style.color=`var(${KC[q.kind]||'--intro'})`;
 $('#hBar').textContent=selSec?`départ à la section ${selSec+1}`:'départ au début';$('#hBeats').innerHTML='';$('#hImpro').hidden=true;
 $('#hCall').textContent=q.call||'';paintNash(q,S);
 const n=cinOf(S,selSec);$('#hNext').innerHTML=`<span class="aide"><b>▶ Play</b> (${keyName('play')})${n?` · ${n} mes. de décompte`:''} · <b>🔊 Clic seul</b> = le clic d'abord, Play ensuite · clique une case pour choisir où partir</span>`;$('#hNext').classList.remove('soon');
 $('#hProg').style.width='0%';{const hc=$('#hClick');if(hc)hc.textContent='🔊 Clic seul'}$('#hBpm').textContent=fBpm((live.bpmOver&&live.bpmOver[S.id])||bpmOf(S));$('#hTime').textContent='';}
$('#hPlay').onclick=playSel;
// 🔊 Clic seul (Jo, 05.12.2026) : le clic démarre au tempo du chant ; ▶ Play = fin de la mesure, puis décompte et chant
function clickOnly(){if(live.on){if(live.sb&&live.sb.starter&&!live.follow)liveStop();return}if(viewer&&!rep)return;const v=myView();if(!v||v==='home'||v==='metro')return;liveStart(v,selSec,{starter:true})}
$('#hClick').onclick=clickOnly;$('#hFade').onclick=percFade;paintFade();
