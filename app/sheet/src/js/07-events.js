// ---------- events ----------
document.addEventListener('input',e=>{const t=e.target;if(!t.closest('main,header'))return;
 if(t.dataset.f){pushUndo();let v=t.value;if(t.dataset.num)v=clamp(num(v),0,t.dataset.f.endsWith('bars')?999:10);setP(t.dataset.f,v);commit();
  const m=t.dataset.f.match(/^songs\.(\d+)\.sections\.(\d+)\.(i0|i1|bars)$/);if(m)renderArc(+m[1])}
 else if(t.dataset.lines){pushUndo();const L=t.value.split('\n').map(x=>x.trim()).filter(Boolean);
  if(t.dataset.split==='sched')state.meta.schedule=L.map(l=>{const[a,...r]=l.split('—');const p=a.trim().split(' ');const h=p.pop()||'';return [p.join(' '),h,r.join('—').trim()]});
  else if(t.dataset.split==='team')state.meta.team=L.map(l=>{const[a,...r]=l.split('—');return [a.trim(),r.join('—').trim()]});
  else setP(t.dataset.lines,L);commit()}
 else if(t.dataset.introchords!=null){pushUndo();state.songs[+t.dataset.introchords].intro.chords=t.value.trim().split(/\s+/).filter(Boolean);commit()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.subk){pushUndo();const[a1,b1]=t.dataset.subk.split(':').map(Number),Q=state.songs[a1].sections[b1];if(t.value==='ccm')delete Q.subk;else Q.subk=t.value;commit();renderSong(a1);return}
 if(t.dataset.cin!=null){pushUndo();const S=state.songs[+t.dataset.cin];if(t.value==='')delete S.cin;else S.cin=+t.value;commit();renderSong(+t.dataset.cin);return}
 if(t.dataset.qcin){pushUndo();const[a,b]=t.dataset.qcin.split(':').map(Number),Q=state.songs[a].sections[b];if(t.value==='')delete Q.cin;else Q.cin=+t.value;commit();renderSong(a);return}
 if(t.dataset.tns){pushUndo();const[a,b]=t.dataset.tns.split(':').map(Number);state.songs[a].sections[b].toNextSec=+t.value||0;commit();renderSong(a);return}
 if(t.dataset.chk!=null){pushUndo();state.meta.decide[+t.dataset.chk].ok=t.checked;commit();if(!editing)renderSide();return}
 if(t.dataset.re){const m=(t.dataset.f||'').match(/^songs\.(\d+)/);if(m){renderSong(+m[1]);renderOverview();renderHead()}}
 if(t.dataset.introchords!=null){renderSong(+t.dataset.introchords)}
 if(t.dataset.f&&/\.(title|key|bpm|dur)$/.test(t.dataset.f)){renderOverview();renderHead()}});
// clic sur le graphique : on amène la case de la section à l'écran
function goBlk(sec,i){const b=sec&&sec.querySelector(`.road .blk[data-i="${i}"]`);if(!b)return;b.scrollIntoView({behavior:'smooth',block:'center'});b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash')}
document.addEventListener('click',e=>{const t=e.target.closest('[data-live],[data-loop],[data-act],[data-metro],[data-arcsel],[data-pk],.blk');if(!t||(viewer&&!rep))return;if(viewer&&(t.dataset.act||t.dataset.pk||t.dataset.metro))return;
 if(t.dataset.live){live.on&&live.id===t.dataset.live?liveStop():liveStart(t.dataset.live);return}
 if(t.dataset.loop){const[id,i,m]=t.dataset.loop.split(':');setLoop(id,+i,m);return}
 if(live.on&&!live.follow&&!editing){const sec=t.closest('section.song');const i=t.dataset.arcsel??t.closest('.blk')?.dataset.i;if(sec&&sec.id===live.id&&i!=null){live.sb?sbTarget(+i,true):queueJump(+i);return}}
 if(t.dataset.metro){toggleMetro(t.dataset.metro);return}
 if(t.dataset.pk){pushUndo();const[si,k]=t.dataset.pk.split(':').map(Number);const P=state.songs[si].intro;const b=Math.floor(k/16)+1,p=k%16;const ix=P.hits.findIndex(h=>h[0]===b&&h[1]===p);if(ix>=0)P.hits.splice(ix,1);else P.hits.push([b,p]);commit();renderSong(si);return}
 if(t.dataset.arcsel!=null&&!editing){if(!live.on){selectSec(+t.dataset.arcsel);goBlk(t.closest('section.song'),+t.dataset.arcsel)}return}
 const a=t.dataset.act;
 if(!a){if(t.classList.contains('blk')){if(editing)selectBlk(+t.dataset.si,+t.dataset.i);else if(!live.on)selectSec(+t.dataset.i)}return}
 const si=+t.dataset.s,i=+t.dataset.i,S=si>=0?state.songs[si]:null;pushUndo();lastUndoAt=0;
 if(a==='lv'){const v=clamp(num(get(t.dataset.p))+num(t.dataset.d),0,10);setP(t.dataset.p,v);commit();renderSong(+t.dataset.p.split('.')[1]);return}
 if(a==='bpm'){S.bpm=String(S.bpm).replace(/\d+(?:[.,]\d+)?/,n=>fBpm(clamp(r5(num(n)+num(t.dataset.d)),30,220)));if(live.on&&live.id===S.id){live.per=60/bpmOf(S);live.base=live.per;if(live.bpmOver)delete live.bpmOver[S.id]}commit();renderSong(si);renderOverview();return}
 if(a==='bars'){const q=S.sections[i];q.bars=clamp((+q.bars||1)+num(t.dataset.d),1,64);commit();renderSong(si);renderOverview();return}
 if(a==='pts'){const q=S.sections[i];const n=Math.max(0,Math.min(3,(q.pts||[]).length+num(t.dataset.d)));const ev=f=>{const P=IX(q);for(let k=1;k<P.length;k++){if(f<=P[k][0]){const[a0,v0]=P[k-1],[a1,v1]=P[k];return v0+(v1-v0)*(f-a0)/((a1-a0)||1)}}return q.i1};
  if(n)q.pts=Array.from({length:n},(_,k)=>Math.round(ev((k+1)/(n+1))*2)/2);else delete q.pts;commit();renderSong(si);renderOverview();return}
 if(a==='vc'){const Q=S.sections[i];if(Q.vc)delete Q.vc;else Q.vc=true;commit();renderSong(si);return}
 if(a==='std'){const Q=S.sections[i];S.sections.forEach(x=>{if(x.kind===Q.kind)delete x.std});Q.std=true;commit();renderSong(si);toast('⭐ '+SN(Q)+' = section de la touche '+(Q.kind==='refrain'?'R':Q.kind==='couplet'?'C':'P'));return}
 if(a==='qloop'){const Q=S.sections[i],v=t.dataset.v;if(!v)delete Q.loop;else Q.loop=v==='inf'?'inf':+v;commit();renderSong(si);return}
 if(a==='perc'){const Q=S.sections[i];if(Q.perc&&PK(Q.perc)!=='none')delete Q.perc;else Q.perc='combo';commit();renderSong(si);return}
 if(a==='sub'){const Q=S.sections[i];if(Q.sub)delete Q.sub;else{Q.sub=true;if(Q.dropAt==null||Q.dropAt==='')Q.dropAt=1;if(!Q.subk)Q.subk='ccm'}commit();renderSong(si);return}
 if(a==='tonext'){const Q=S.sections[i];if(Q.toNext)delete Q.toNext;else Q.toNext=true;commit();renderSong(si);return}
 if(a==='dropat'){S.sections[i].dropAt=num(t.dataset.v);commit();renderSong(si);return}
 if(a==='mark'){const q=S.sections[i];q.mark=q.mark===t.dataset.m?'none':t.dataset.m;commit();renderSong(si);return}
 if(a==='copy'){doCopy(si,i);return}
 if(a==='paste'){doPaste(si);return}
 if(a==='sec-new'){const at=sel&&sel[0]===si?sel[1]+1:S.sections.length;const nb=S.sections[at-1]||{i1:4};const k=t.dataset.k;S.sections.splice(at,0,{name:KL[k].split(' ')[0],kind:k,bars:k==='tag'?4:8,nash:'',i0:nb.i1,i1:nb.i1,call:'',cue:'',note:'',mark:'none',t:null});sel=[si,at]}
 if(a==='sec-l'&&i>0){const x=S.sections.splice(i,1)[0];S.sections.splice(i-1,0,x)}
 if(a==='sec-r'&&i<S.sections.length-1){const x=S.sections.splice(i,1)[0];S.sections.splice(i+1,0,x)}
 if(a==='sec-dup'){S.sections.splice(i+1,0,JSON.parse(JSON.stringify(S.sections[i])));sel=[si,i+1];toast('Section dupliquée')}
 if(a==='sec-del'){if(!t.classList.contains('arm')){document.querySelectorAll('.secdel.arm').forEach(b=>{b.classList.remove('arm');b.textContent='🗑 Supprimer la section'});t.classList.add('arm');t.textContent='⚠ Cliquer encore pour supprimer';clearTimeout(t._t);t._t=setTimeout(()=>{t.classList.remove('arm');t.textContent='🗑 Supprimer la section'},3500);return}const x=S.sections.splice(i,1)[0];sel=null;toast(`« ${x.name} » supprimée · ↶ Annuler pour revenir`)}
 if(a==='sec-add'){const l=S.sections[S.sections.length-1]||{i1:5};S.sections.push({name:'Nouvelle',kind:'refrain',bars:8,nash:'',i0:l.i1,i1:l.i1,call:'',cue:'',note:'',mark:'none',t:null})}
 if(a==='bass-add')S.bass.push(['refrain',''])
 if(a==='bass-del')S.bass.splice(i,1)
 if(a==='run-add')state.meta.run.push({h:'',w:'',d:'',x:''})
 if(a==='run-del')state.meta.run.splice(i,1)
 if(a==='dec-add')state.meta.decide.push({t:'',ok:false})
 if(a==='dec-del')state.meta.decide.splice(i,1)
 commit();if(S){renderSong(si);renderOverview()}else renderSide()});
// arc drag (edit)
let drag=null;
document.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-h]');if(!h||!editing)return;e.preventDefault();const svg=h.closest('svg');const si=+h.closest('.arc').dataset.arc;const[i,end]=h.dataset.h.split(':').map(Number);pushUndo();lastUndoAt=0;drag={si,i,end,svg};h.setPointerCapture&&h.setPointerCapture(e.pointerId)});
document.addEventListener('pointermove',e=>{if(!drag)return;const svg=document.querySelector(`.arc[data-arc="${drag.si}"] svg`);if(!svg)return;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(svg.getScreenCTM().inverse());
 const top=+svg.dataset.top,base=+svg.dataset.base;let v=Math.round(((base-p.y)/(base-top))*10*2)/2;v=clamp(v,0,10);const q=state.songs[drag.si].sections[drag.i];const k=drag.end?'i1':'i0';if(q[k]!==v){q[k]=v;renderArc(drag.si)}});
document.addEventListener('pointerup',()=>{if(!drag)return;const si=drag.si;drag=null;commit();renderSong(si);renderOverview()});
function setHere(id,i){const h=LS.get('here',{});h[id]=i;LS.set('here',h);cur=id;restoreHere();markNav();const si=state.songs.findIndex(s=>s.id===id);if(si>=0)renderArc(si)}
// buttons
$('#bEdit').onclick=()=>{if(readOnly)return;editing=!editing;renderAll();if(editing)status('ok','Mode édition : tout s\'enregistre automatiquement');else publishTeam();idleDraw()};
$('#bUndo').onclick=()=>{const p=undo.pop();if(!p)return;state=JSON.parse(p);commit();renderAll()};
$('#bChords2').onclick=()=>{chords=!chords;LS.set('chords',chords);const y=window.scrollY;renderAll();window.scrollTo(0,y)};
$('#bSimple').onclick=()=>{cmode={normal:'simple',simple:'bass',bass:'normal'}[cmode]||'normal';LS.set('cmode',cmode);const y=window.scrollY;renderAll();window.scrollTo(0,y)};
$('#bTheme').onclick=()=>{theme=theme==='dark'?'light':'dark';LS.set('theme',theme);renderHead()};

$('#bPrint').onclick=()=>{try{window.print()}catch(e){}if(inApp)status('warn','Ici l\'impression peut être bloquée : utilise le PDF ou le fichier .html')};
$('#bFile').onclick=async()=>{const html=cleanSrc();
 try{if(window.showSaveFilePicker){const h=await window.showSaveFilePicker({suggestedName:'MD - '+((state.meta&&state.meta.date)||'setlist')+'.html'});const w=await h.createWritable();await w.write(html);await w.close();status('ok','Copie .html enregistrée');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download='MD - '+((state.meta&&state.meta.date)||'setlist')+'.html';document.body.appendChild(a);a.click();a.remove();
  status('ok',inApp?'Dans l\'app tout est déjà enregistré en ligne':'Copie téléchargée : remplace l\'ancien fichier')}catch(e){if(e.name!=='AbortError')status('warn','Copie impossible ici : tout est déjà enregistré')}};
// metronome
let mid=null,ac=null,beatN=0;