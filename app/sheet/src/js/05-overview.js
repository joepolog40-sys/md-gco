// ---------- header & overview ----------
// une section répétée = la section écrite plusieurs fois à la suite (plus de « ×2 / ×3 », seule la boucle ∞ reste)
function splitRepeats(st){let ch=false;if(!st||!Array.isArray(st.songs))return false;for(const so of st.songs){if(!Array.isArray(so.sections))continue;const out=[];for(const q of so.sections){let n=0,base=q.name||'';const m=/^(.*?)\s*[×x](\d)\s*$/.exec(base);if(typeof q.loop==='number'||/^\d+$/.test(String(q.loop||''))){n=Math.max(n,+q.loop)}let nb=+q.bars||1;if(m&&+m[2]>1&&nb%+m[2]===0){n=Math.max(n,+m[2]);base=m[1].trim()}if(n>1){const per=m&&nb%+m[2]===0?nb/+m[2]:nb;let nash=String(q.nash||'');const r=new RegExp('\\s*\\('+n+'\\s*×\\)\\s*$');if(m&&r.test(nash))nash=nash.replace(r,'');for(let k=0;k<n;k++){const c=JSON.parse(JSON.stringify(q));delete c.loop;c.name=base;c.bars=per;c.nash=nash;if(k>0){delete c.dropAt;if(c.mark==='drop'||c.mark==='stop')c.mark='none';delete c.sub;delete c.subk}if(k<n-1){delete c.toNext;delete c.toNextSec}out.push(c)}ch=true}else out.push(q)}so.sections=out}return ch}
function fixMeta(st){if(!st)return st;st.meta=Object.assign({date:'',theme:'',series:'',services:[],schedule:[],team:[],run:[],decide:[],signals:[]},st.meta||{});if(!Array.isArray(st.songs))st.songs=[];return st}
function renderHead(){fixMeta(state);const M=state.meta,editing=EDIT.side;
 $('#h1').textContent=`MD · ${M.date}`;$('#sub').textContent=HOST||HASHT?[M.theme,M.series,M.services.length?'cultes à '+M.services.join(' et '):''].filter(Boolean).join(' · '):`${M.theme} · ${M.series} · cultes à ${M.services.join(' et ')} · Jo à la basse et au MD`;
 if(editing){$('#sched').innerHTML=`<div class="ed card" style="flex:1"><label>Horaires (une ligne : jour heure — quoi)</label><textarea data-lines="meta.schedule" data-split="sched">${esc(M.schedule.map(([d,h,w])=>`${d} ${h} — ${w}`).join('\n'))}</textarea></div>`;
  ($('#team')||{}).innerHTML=`<div class="ed card" style="flex:1"><label>Équipe (une ligne : nom — rôle)</label><textarea data-lines="meta.team" data-split="team">${esc(M.team.map(([n,r])=>`${n} — ${r}`).join('\n'))}</textarea></div>`}
 else{$('#sched').innerHTML=M.schedule.map(([d,h,w])=>`<span class="chip"><b>${esc(d)} ${esc(h)}</b> · ${esc(w)}</span>`).join('');
  ($('#team')||{}).innerHTML=M.team.map(([n,r])=>`<span class="chip ${/pas encore|absent|\?/.test(r)?'warn':''}"><b>${esc(n)}</b> · ${esc(r)}</span>`).join('')}
 $('#nav').innerHTML=`<a href="#home" data-id="home" class="${ownView==='home'?'cur':''}">☰ Vue d'ensemble</a><a href="#metro" data-id="metro" class="metnav${ownView==='metro'?' cur':''}">🥁 Métronome</a>`+state.songs.map(s=>`<a href="#${s.id}" data-id="${s.id}" class="${s.id===ownView?'cur':''}">${s.n}. ${esc(s.title)}<span class="k">${esc(s.key)}</span></a>`).join('');
 ['#bChords2'].forEach(id=>{const b=$(id);b.classList.toggle('on',chords);b.textContent=chords?'G C D ⇄ 1 4 5':'1 4 5 ⇄ G C D'});{const b=$('#bSimple');if(b){b.classList.toggle('on',cmode!=='normal');b.textContent={normal:'Normal',simple:'Simplifié',bass:'Basse'}[cmode]}}
 $('#bEdit').classList.toggle('on',editing);$('#bEdit').textContent=editing?'✓ Terminer l\'édition':'✏️ Mode édition';
 $('#bTheme').classList.toggle('on',theme==='dark');document.body.classList.toggle('editing',editing);document.documentElement.dataset.theme=theme}
// intensité dans le temps : début, 0 à 3 points intermédiaires (répartis), fin
const IP=q=>Array.isArray(q.pts)&&q.pts.length?[+q.i0,...q.pts.map(Number),+q.i1]:[+q.i0,+q.i1];
const IX=q=>{const n=IP(q).length;return IP(q).map((v,k)=>[k/(n-1),v])};
const IMAX=q=>Math.max(...IP(q));
function spark(song,h=34){const tot=song.sections.reduce((a,b)=>a+(+b.bars||1),0)||1;let x=0,p='';const W=200;let cols='';
 song.sections.forEach((s,i)=>{const b=+s.bars||1,x0=x/tot*W,x1=(x+b)/tot*W;IX(s).forEach(([f,v],k)=>{p+=(i||k?'L':'M')+(x0+f*(x1-x0)).toFixed(1)+','+(h-2-(v/10)*(h-4)).toFixed(1)});cols+=`<rect x="${x0.toFixed(1)}" y="${h-2}" width="${(x1-x0).toFixed(1)}" height="2" fill="var(${KC[s.kind]||'--intro'})"/>`;x+=b});
 return `<svg viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${p}L${W},${h}L0,${h}Z" fill="currentColor" opacity=".12"/><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/>${cols}</svg>`}
function renderOverview(){const S=state.songs;$('#ov').innerHTML=S.map((s,i)=>`<a class="sc" href="#${s.id}"><div class="slot">${esc(s.slot)}</div><div class="t">${s.n}. ${esc(s.title)}</div>
 <div class="row"><span class="key">${esc(s.key)}</span><span class="bpm">${esc(s.bpm)} BPM<br>${esc(s.dur)}</span></div>${spark(s)}${i<S.length-1?'<span class="arrow">›</span>':''}</a>`).join('')}
function renderSide(){const M=state.meta,editing=EDIT.side;
 if(!$('#run')){$('#legend').innerHTML=Object.keys(KL).map(k=>`<span><i style="background:var(${KC[k]})"></i>${KL[k]}</span>`).join('');return}
 $('#run').innerHTML=editing?M.run.map((r,i)=>`<li class="ed" style="display:grid;grid-template-columns:58px 1fr 70px 30px;gap:4px">
   <input data-f="meta.run.${i}.h" value="${esc(r.h)}"><input data-f="meta.run.${i}.w" value="${esc(r.w)}"><input data-f="meta.run.${i}.d" value="${esc(r.d)}"><button class="mini" data-act="run-del" data-i="${i}">✕</button>
   <input data-f="meta.run.${i}.x" value="${esc(r.x)}" placeholder="détail" style="grid-column:2/4"></li>`).join('')+`<li><button class="mini" data-act="run-add">+ ligne</button></li>`
  :M.run.map(r=>`<li class="${r.x?'music':''}"><span class="h">${esc(r.h)}</span><span>${esc(r.w)}</span><span class="d">${esc(r.d)}</span>${r.x?`<span class="x">${esc(r.x)}</span>`:''}</li>`).join('');
 $('#decide').innerHTML=M.decide.map((t,i)=>editing?`<div class="check ed"><input type="checkbox" data-chk="${i}" ${t.ok?'checked':''}><input data-f="meta.decide.${i}.t" value="${esc(t.t)}"><button class="mini" data-act="dec-del" data-i="${i}">✕</button></div>`
  :`<label class="check ${t.ok?'done':''}"><input type="checkbox" data-chk="${i}" ${t.ok?'checked':''}><span>${esc(t.t)}</span></label>`).join('')+(editing?`<button class="mini" data-act="dec-add" style="margin-top:6px">+ point</button>`:'');
 $('#sig').innerHTML=M.signals.map(([a,b])=>`<b>${esc(a)}</b><span>${esc(b)}</span>`).join('');
 $('#scale').innerHTML='<span>Intensités :</span>'+[[0,'silence'],['1-2','très doux'],['3-4','doux'],['5-6','moyen'],['7-8','fort'],['9-10','max']].map(([a,b])=>`<span><b>${a}</b> ${b}</span>`).join('');
 $('#legend').innerHTML=Object.keys(KL).map(k=>`<span><i style="background:var(${KC[k]})"></i>${KL[k]}</span>`).join('')}