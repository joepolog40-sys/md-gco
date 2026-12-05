// ---------- 📣 Message : message géant chez tous les musiciens (texte libre, derniers messages gardés) ----------
const SHOUT='🔥 Vas-y Mic, envoie du pâté, faut que ça masse là !';
function showShout(t){const el=$('#shout');if(!el)return;el.textContent=t||SHOUT;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),4500)}
let shoutList=(LS.get('shoutMsgs',null)||['On reprend le refrain !','Plus doux 🤫','On monte ! 🔥','On termine après cette section','Bravo l\'équipe 🙌']).slice(0,8);
function sendShout(txt){txt=String(txt||'').trim().slice(0,120);if(!txt)return;showShout(txt);if(room&&!viewer)try{room.emit('shout',{txt})}catch(e){}
 shoutList=[txt,...shoutList.filter(x=>x!==txt)].slice(0,8);LS.set('shoutMsgs',shoutList);shoutClose()}
function shoutOpen(){if(viewer)return;let m=$('#shm');if(!m){m=document.createElement('div');m.id='shm';m.className='shm';document.body.appendChild(m)}
 m.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')shoutClose()};m.innerHTML=`<div class="shmhd"><b>📣 Message à tous les musiciens</b><button data-shx="1" title="Fermer">✕</button></div>
 <form id="shf"><input id="shin" maxlength="120" placeholder="Tape ton message puis Entrée…" autocomplete="off"><button type="submit">Envoyer</button></form>
 <div class="shmlist">${shoutList.map((t,i)=>`<span class="shc"><button data-shsend="${i}" title="Envoyer tout de suite">${esc(t)}</button><i data-shdel="${i}" title="Oublier ce message">✕</i></span>`).join('')}</div>`;
 m.hidden=false;const b=$('#hShout'),r=b&&b.getBoundingClientRect(),W=m.offsetWidth,H=m.offsetHeight,ok=r&&r.width>0&&r.bottom>0&&r.top<innerHeight&&r.left<innerWidth;
 m.style.top=Math.round(Math.max(8,Math.min(innerHeight-H-8,ok?(r.bottom+8+H<=innerHeight?r.bottom+8:r.top-H-8):70)))+'px';m.style.left=Math.round(Math.max(8,Math.min(innerWidth-W-8,ok?r.left:(innerWidth-W)/2)))+'px'
 setTimeout(()=>{const i=$('#shin');i&&i.focus()},30)}
function shoutClose(){const m=$('#shm');if(m)m.hidden=true}
document.addEventListener('submit',e=>{if(e.target.id!=='shf')return;e.preventDefault();sendShout($('#shin').value)});
document.addEventListener('click',e=>{const s=e.target.closest('[data-shsend]');if(s){sendShout(shoutList[+s.dataset.shsend]);return}
 const d=e.target.closest('[data-shdel]');if(d){shoutList.splice(+d.dataset.shdel,1);LS.set('shoutMsgs',shoutList);shoutOpen();return}
 if(e.target.closest('[data-shx]')){shoutClose();return}
 const m=$('#shm');if(m&&!m.hidden&&!e.target.closest('#shm')&&!e.target.closest('#hShout'))shoutClose()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')shoutClose()});
// ⏭ Chant suivant (Jo, 05.12.2026, remplace « Enchaîner » et « Suivant en fin de section ») : la page passe au chant suivant,
// le clic part seul à son tempo (mode Clic seul) et le pad passe dans sa tonalité ; Entrée / L / ▶ Play = départ au prochain 1 avec le décompte
function nextOf(){const i=state.songs.findIndex(x=>x.id===live.id);return i<0?null:state.songs[i+1]||null}
function paintNextBtn(){const nb=$('#hNextSong');if(nb)nb.hidden=!(live.on&&!live.follow&&!viewer&&nextOf()&&!(live.sb&&live.sb.mode==='panic'))}
async function startNext(){if(!live.on||live.follow||viewer)return;const n=nextOf();if(!n){toast('Pas de chant suivant');return}
 await liveStart(n.id,0,{starter:true});if(PAD.on&&ac)padSwitch(n.key,ac.currentTime+.05);toast(`⏭ ${n.title} · clic à ${fBpm((live.bpmOver&&live.bpmOver[n.id])||bpmOf(n))} BPM · Entrée = départ`);flash()}
$('#hNextSong').onclick=startNext;$('#hShout').onclick=()=>{const m=$('#shm');if(m&&!m.hidden)shoutClose();else shoutOpen()};
const PRESETS=[['Intense',[[1,'6 3 5 2'],[2,'6 5 1/3 4'],[3,'2 6 1 5'],[4,'2 6 5 5']]],['Pas trop intense',[[6,'4 6 1 5'],[7,'4 1 5 6'],[8,'4 1 5 2']]],['Plein d\'espoir',[[11,'1 2 6 4'],[12,'1/3 4 6 5'],[13,'1 6 5 4'],[14,'1 4 1/3 4']]]];
function impTokens(){return (live.impro||'').split(' ').filter(Boolean)}
function impSet(t){live.impro=t.join(' ').slice(0,80);impPaintPad();paintImpro();if(room&&!live.follow&&!viewer)try{room.emit('impro',{id:live.id,impro:live.impro})}catch(e){}}
let impFlat=false;
function impKey(k){let t=impTokens();const last=t[t.length-1]||'';
 if(k==='clr'){impFlat=false;impSet([]);return}
 if(k==='bs'){if(!last)return;const l=last.slice(0,-1);if(l&&l!=='♭')t[t.length-1]=l;else t.pop();impSet(t);return}
 if(k==='♭'){impFlat=!impFlat;impPaintPad();return}
 if(k==='/'){if(last&&!last.endsWith('/')){t[t.length-1]=last+'/';impSet(t)}return}
 if(/^[1-7]$/.test(k)){const d=(impFlat?'♭':'')+k;impFlat=false;if(last.endsWith('/'))t[t.length-1]=last+d;else t.push(d);impSet(t);return}
 if(k==='m'){if(last&&!/m$/.test(last)){t[t.length-1]=last+'m';impSet(t)}return}}
function impToggle(){const p=$('#imp');if(!p||viewer||!live.sb)return;p.hidden=!p.hidden;document.body.classList.toggle('impopen',!p.hidden);$('#hImp').classList.toggle('on',!p.hidden);impPaintPad()}
const impIsOpen=()=>{const p=$('#imp');return !!(p&&!p.hidden&&live.sb&&!viewer)};
function impOpen(on){const p=$('#imp');if(!p||viewer)return;p.hidden=!on;document.body.classList.toggle('impopen',!!on);$('#hImp')&&$('#hImp').classList.toggle('on',on);if(on)impPaintPad()}
function impPaintPad(){const p=$('#imp');if(!p)return;const s=state.songs[live.si];const key=s?s.key:'C';
 p.innerHTML=`<div class="improw"><b class="impseq">${esc(live.impro||'—')}</b><span class="impchd">${live.impro?esc(toChords(live.impro,key)):'tape les degrés (clavier 1 à 7 ou boutons) : ça part tout de suite chez les musiciens'}</span></div>
 <div class="impkb">Clavier : <b>1–7</b> degré · <b>B</b> ♭ · <b>/</b> renversement · <b>M</b> mineur · <b>⌫</b> dernier · <b>Suppr</b> tout effacer · <b>I</b> ou <b>Échap</b> fermer · <b>Entrée</b> repartir</div>
 <div class="improw keys">${['1','2','3','4','5','6','7'].map(k=>`<button data-imp="${k}">${k}<small>${esc(toChords(k,key))}</small></button>`).join('')}<button data-imp="♭" class="${impFlat?'on':''}">♭</button><button data-imp="/">/</button><button data-imp="bs">⌫</button><button data-imp="clr" class="clr">Effacer</button></div>
 <div class="impgrp">${PRESETS.map(([g,L])=>`<div class="improw"><span class="gl">${esc(g)}</span>${L.map(([n,x])=>`<button class="pre${live.impro===x?' on':''}" data-pre="${x}"><i>${n}.</i> ${x}<small>${esc(toChords(x,key))}</small></button>`).join('')}</div>`).join('')}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-imp],[data-pre]');if(!b||viewer)return;if(b.dataset.imp)impKey(b.dataset.imp);else impSet(b.dataset.pre.split(' '))});
$('#hImp').onclick=impToggle;
function paintImpro(){const el=$('#hImpro');if(!el)return;const seq=live.follow?(fol.impro||''):(live.impro||'');const s=state.songs[live.si];
 el.hidden=!seq;if(!seq)return;const nash=seq,ch=s?toChords(seq,s.key):'';el.innerHTML=`🎹 IMPRO <b>${esc(chords?ch:nash)}</b><span>${esc(chords?nash:ch)}</span>`}
(async()=>{for(let k=0;k<40&&!room;k++)await new Promise(r=>setTimeout(r,500));if(!room)return;room.on('impro',a=>{const d=unwrap(a);if(!d||!live.follow)return;fol.impro=typeof d.impro==='string'?d.impro.slice(0,80):'';paintImpro()})})();
