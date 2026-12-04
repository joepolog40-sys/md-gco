// ---------- Standby = structure libre (04.12.2026) ----------
// En standby, la structure complète est remplacée par une case par grille différente (Couplet, Refrain, Pont…),
// accords en grand, sans doublons. Clic sur une case = on joue ça (montré à tous) ; la reprise (F / Entrée)
// part de la prochaine fois que cette section revient après l'endroit quitté ; ← → = autre passage (Refrain · 2/3).
// « Structure complète » = l'affichage habituel pour viser un endroit précis.
// Option du chant (s.free) : le live démarre directement ici (clic + percus seuls, pas de décompte).
function freeGroups(s){const G=[],by={};(s.sections||[]).forEach((q,i)=>{const k=(q.kind||'')+'|'+String(q.nash||'').replace(/\s+/g,' ').trim();let g=by[k];if(!g){g=by[k]={idx:[],q};G.push(g)}g.idx.push(i)});
 const seen={};G.forEach(g=>{const b=SN(g.q)||'Section';seen[b]=(seen[b]||0)+1;g.label=b;g.n=seen[b]});
 G.forEach(g=>{const b=g.label;if(seen[b]>1&&g.n>1){const nm=String(g.q.name||'').trim();g.label=nm&&nm!==b&&!G.some(o=>o!==g&&o.label===nm)?nm:`${b} (${g.n})`}});return G}
const freeOf=(G,i)=>G.find(g=>g.idx.includes(i));
function freeOcc(s,i){const g=freeOf(freeGroups(s),i);return g&&g.idx.length>1?` · ${g.idx.indexOf(i)+1}/${g.idx.length}`:''}
// prochain passage d'un groupe après la section quittée (sinon le premier)
function freeNext(g,from){return g.idx.find(x=>x>from)??g.idx[0]}
function paintFree(s,sb){const si=state.songs.indexOf(s),box=document.querySelector(`.free[data-free-of="${si}"]`);document.body.classList.toggle('sbfull',!!sb.full);if(!box)return;
 const G=freeGroups(s),tg=freeOf(G,sb.target),ctl=!viewer||rep;
 const head=`<div class="fhead"><b>${sb.mode==='panic'?'⛔ Panic · clic coupé':'🆓 Structure libre · le clic continue'}</b><span>${ctl?(sb.full?'Clique la section de reprise':'Clique ce que vous jouez · F ou Entrée = reprendre au prochain 1 · ← → = autre passage'):'Le MD montre la section jouée'}</span>${ctl?`<button class="fbtn" data-sbfull="1">${sb.full?'🆓 Vue libre':'☰ Structure complète'}</button>`:''}</div>`;
 if(sb.full){if(box.dataset.h!=='full'){box.innerHTML=head;box.dataset.h='full'}else box.querySelector('.fhead').outerHTML=head;return}
 const html=head+`<div class="ftiles">${G.map((g,k)=>{const q=g.q,on=g===tg,big=show(q.nash||'',s.key),small=chords?q.nash||'':toChords(q.nash||'',s.key);
  return `<button class="ftile${on?' on':''}" data-fg="${k}" style="--c:var(${KC[q.kind]||'--intro'})" ${ctl?'':'tabindex="-1"'}><small class="fl">${esc(g.label)}${g.idx.length>1?` <i>×${g.idx.length}</i>`:''}${on&&g.idx.length>1?` <em>reprise ${g.idx.indexOf(sb.target)+1}/${g.idx.length}</em>`:''}</small>${q.nash?`<div class="fn">${NL(big)}</div>${viewer&&small!==big?`<div class="fc">${NL(small)}</div>`:''}`:'<div class="fn fe">—</div>'}</button>`}).join('')}</div>`;
 if(box.dataset.h!==html){const was=box.dataset.on;box.innerHTML=html;box.dataset.h=html;fitFree(box);const on=box.querySelector('.ftile.on');box.dataset.on=on?on.dataset.fg:'';if(on&&viewer&&was!==box.dataset.on)on.scrollIntoView({block:'center',behavior:'smooth'})}}
function fitFree(box){box.querySelectorAll('.fn,.fc').forEach(el=>{el.style.fontSize='';const w=el.clientWidth,sw=el.scrollWidth;if(w>0&&sw>w+1){const f=parseFloat(getComputedStyle(el).fontSize);el.style.fontSize=Math.max(12,Math.floor(f*w/sw*10)/10)+'px'}})}
// ← → en standby : vue libre = autre passage de la même section ; structure complète = section voisine
function sbArrow(d){if(!live.sb)return;if(live.sb.full){sbTarget(live.sb.target+d);return}const s=state.songs[live.si],g=s&&freeOf(freeGroups(s),live.sb.target);
 if(!g||g.idx.length<2){toast('Une seule fois dans le chant');return}const k=g.idx.indexOf(live.sb.target);sbTarget(g.idx[(k+d+g.idx.length)%g.idx.length],true);flash()}
document.addEventListener('click',e=>{
 const f=e.target.closest('[data-fg]');if(f){if(!live.on||live.follow||!live.sb||(viewer&&!rep))return;e.preventDefault();e.stopPropagation();const s=state.songs[live.si],G=freeGroups(s),g=G[+f.dataset.fg];if(!g)return;
  const cg=freeOf(G,live.sb.target);let i;if(cg===g&&g.idx.length>1){const k=g.idx.indexOf(live.sb.target);i=g.idx[(k+1)%g.idx.length]}else i=freeNext(g,live.sb.from??live.sec);
  live.sb.picked=true;if(live.sb.t0==null)live.sb.t0=live.sb.target;live.sb.target=i;live.sb.free=i;if(live.sbPending!=null)live.sbPending=i;liveDraw(true);leadEmitSb();flash();return}
 if(e.target.closest('[data-sbfull]')){if(!live.on||live.follow||!live.sb)return;live.sb.full=!live.sb.full;liveDraw(true);leadEmitSb();return}
 const b=e.target.closest('[data-freesong]');if(b&&!viewer){const si=+b.dataset.freesong,s=state.songs[si];if(!s)return;pushUndo();if(s.free)delete s.free;else s.free=true;commit();renderSong(si);toast(s.free?'🆓 Structure libre : le live de ce chant démarre en standby (clic seul) · F = reprendre la structure':'Structure normale : le live avance section par section')}});
