// ---------- édition directe ----------
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2200)}
function selectBlk(si,i){sel=[si,i];document.querySelectorAll('.blk.ed').forEach(b=>b.classList.toggle('sel',+b.dataset.si===si&&+b.dataset.i===i))}
function doCopy(si,i){clip=JSON.parse(JSON.stringify(state.songs[si].sections[i]));LS.set('clip',clip);toast(`« ${clip.name} » copiée · Ctrl+V ou 📋 Coller dans n'importe quel chant`);document.querySelectorAll('.palette').forEach((p,k)=>renderSong(k))}
function doPaste(si){if(!clip)return;pushUndo();lastUndoAt=0;const S=state.songs[si];const at=sel&&sel[0]===si?sel[1]+1:S.sections.length;S.sections.splice(at,0,JSON.parse(JSON.stringify(clip)));sel=[si,at];commit();renderSong(si);renderOverview();toast('Collée')}
let ed=null;
function blkOf(si,i){return document.querySelector(`.blk.ed[data-si="${si}"][data-i="${i}"]`)}
function paintWm(b,q){const pl=IX(q).map(([f,v])=>`${(f*100).toFixed(1)},${100-v*10}`).join(' ');b.querySelector('.wf').setAttribute('points',`0,100 ${pl} 100,100`);b.querySelector('.wl').setAttribute('points',pl);
 b.querySelectorAll('.wh').forEach(h=>{const w=+h.dataset.wh.split(':')[2];const v=w===0?q.i0:w===1?q.i1:w===2?(q.i0+q.i1)/2:q.pts[w-3];h.style.top=(100-v*10)+'%'})}
document.addEventListener('pointerdown',e=>{if(!editing)return;const g=e.target.closest('[data-grip],[data-wh],[data-rsz]');if(!g)return;e.preventDefault();
 const b=g.closest('.blk'),r=(g.dataset.wh&&g.closest('.whz')||b).getBoundingClientRect();pushUndo();lastUndoAt=0;
 if(g.dataset.wh){const[si,i,w]=g.dataset.wh.split(':').map(Number);const q=state.songs[si].sections[i];ed={t:'wh',si,i,w,b,r,y0:e.clientY,a0:q.i0,b0:q.i1};b.classList.add('dragging')}
 else if(g.dataset.rsz){const[si,i]=g.dataset.rsz.split(':').map(Number);const q=state.songs[si].sections[i];ed={t:'rsz',si,i,b,x0:e.clientX,n0:+q.bars||1,ppb:Math.max(28,r.width/Math.max(+q.bars||1,4))}}
 else{const[si,i]=g.dataset.grip.split(':').map(Number);const gh=b.cloneNode(true);gh.classList.add('ghost');gh.style.width=r.width+'px';gh.style.height=r.height+'px';document.body.appendChild(gh);
  const ind=document.createElement('div');ind.className='dropind';document.body.appendChild(ind);ed={t:'mv',si,i,b,gh,ind,dx:e.clientX-r.left,dy:e.clientY-r.top,copy:e.altKey||e.ctrlKey||e.metaKey};b.classList.add('moving');moveGhost(e)}
 try{g.setPointerCapture(e.pointerId)}catch(_){}});
function dropAt(x,y){const el=document.elementFromPoint(x,y);const road=el&&el.closest('.road');if(!road)return null;const sec=road.closest('section.song');const si=+sec.dataset.si;let best=null,bd=1e9;
 road.querySelectorAll('.blk').forEach(b=>{if(b.classList.contains('ghost'))return;const r=b.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,d=Math.abs(cy-y)*3+Math.abs(cx-x);if(d<bd){bd=d;best={b,r,after:x>cx}}});
 if(!best){const r=road.getBoundingClientRect();return{si,idx:0,x:r.left,top:r.top,h:120}}return{si,idx:+best.b.dataset.i+(best.after?1:0),x:best.after?best.r.right+2:best.r.left-4,top:best.r.top,h:best.r.height}}
function moveGhost(e){ed.gh.style.left=(e.clientX-ed.dx)+'px';ed.gh.style.top=(e.clientY-ed.dy)+'px';ed.copy=ed.copy||e.altKey||e.ctrlKey||e.metaKey;ed.gh.classList.toggle('copy',ed.copy);
 const d=dropAt(e.clientX,e.clientY);ed.drop=d;if(d){Object.assign(ed.ind.style,{display:'block',left:d.x+'px',top:d.top+'px',height:d.h+'px'})}else ed.ind.style.display='none';
 if(e.clientY<80)window.scrollBy(0,-14);if(e.clientY>innerHeight-60)window.scrollBy(0,14)}
document.addEventListener('pointermove',e=>{if(!ed)return;
 if(ed.t==='mv'){moveGhost(e);return}
 const q=state.songs[ed.si].sections[ed.i];
 if(ed.t==='wh'){const raw=clamp((ed.r.bottom-e.clientY)/ed.r.height*10,0,10);const G=((ed.b.querySelector('.whz')||{}).dataset||{}).gd;const gs=G?G.split(',').map(Number):[];const sn=gs.find(g=>Math.abs(g-raw)<.4);const v=sn!=null?sn:Math.round(raw*2)/2;ed.b.querySelectorAll('.wgd').forEach(x=>x.classList.toggle('on',+x.dataset.v===v));
  if(ed.w===0)q.i0=v;else if(ed.w===1)q.i1=v;else if(ed.w>=3){q.pts[ed.w-3]=v}else{const d=Math.round(((ed.y0-e.clientY)/ed.r.height*10)*2)/2;q.i0=clamp(ed.a0+d,0,10);q.i1=clamp(ed.b0+d,0,10)}
  paintWm(ed.b,q);const tip=ed.b.querySelector('.wtip');const vv=ed.w===0?q.i0:ed.w===1?q.i1:ed.w>=3?q.pts[ed.w-3]:Math.max(q.i0,q.i1);tip.textContent=`${vv} · ${WORD(vv)}`;tip.style.top=(100-vv*10)+'%';renderArc(ed.si)}
 if(ed.t==='rsz'){const n=clamp(Math.round(ed.n0+(e.clientX-ed.x0)/ed.ppb),1,64);if(n!==+q.bars){q.bars=n;ed.b.querySelector('.bars b').textContent=n;ed.b.style.setProperty('--g',Math.max(n,4));renderArc(ed.si)}}});
document.addEventListener('pointerup',e=>{if(!ed)return;const E=ed;ed=null;
 if(E.t==='mv'){E.gh.remove();E.ind.remove();E.b.classList.remove('moving');const d=E.drop;if(!d)return;
  const src=state.songs[E.si].sections,dst=state.songs[d.si].sections;let item=E.copy?JSON.parse(JSON.stringify(src[E.i])):null,idx=d.idx;
  if(!E.copy){if(E.si===d.si&&(idx===E.i||idx===E.i+1))return;item=src.splice(E.i,1)[0];if(E.si===d.si&&idx>E.i)idx--}
  dst.splice(idx,0,item);sel=[d.si,idx];commit();renderSong(E.si);if(d.si!==E.si)renderSong(d.si);renderOverview();toast(E.copy?'Section copiée':'Section déplacée');return}
 commit();renderSong(E.si);renderOverview()});
document.addEventListener('keydown',e=>{if(!editing||typing())return;const k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey;
 if(c&&k==='v'&&clip){e.preventDefault();doPaste(sel?sel[0]:state.songs.findIndex(x=>x.id===cur));return}
 if(!sel)return;const[si,i]=sel,S=state.songs[si];if(!S||!S.sections[i])return;
 if(c&&k==='c'){e.preventDefault();doCopy(si,i)}
 else if(c&&k==='d'){e.preventDefault();pushUndo();lastUndoAt=0;S.sections.splice(i+1,0,JSON.parse(JSON.stringify(S.sections[i])));sel=[si,i+1];commit();renderSong(si);renderOverview()}
 else if(k==='delete'||k==='backspace'){e.preventDefault();pushUndo();lastUndoAt=0;const x=S.sections.splice(i,1)[0];sel=null;commit();renderSong(si);renderOverview();toast(`« ${x.name} » supprimée · Ctrl+Z pour revenir`)}
 else if(e.altKey&&(k==='arrowleft'||k==='arrowright')){e.preventDefault();const j=clamp(i+(k==='arrowright'?1:-1),0,S.sections.length-1);if(j===i)return;pushUndo();lastUndoAt=0;const x=S.sections.splice(i,1)[0];S.sections.splice(j,0,x);sel=[si,j];commit();renderSong(si);renderOverview()}
 else if(k==='escape')selectBlk(-1,-1)},true);
const cin=()=>{const n=CIN();$('#bCount').textContent=n===STARTER?'Départ : starter (clic seul)':n?`Décompte : ${n} mes.`:'Décompte : off';$('#bCount').title='Début du chant : 2 mes. → 1 mes. → aucun → starter (le clic tourne seul, Entrée = départ au prochain 1)';$('#bCount').classList.toggle('on',n>0)};
$('#bCount').onclick=()=>{LS.set('countin2',({2:1,1:0,0:STARTER,3:2})[CIN()]);cin()};cin();
