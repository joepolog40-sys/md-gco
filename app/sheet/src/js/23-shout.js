// ---------- « Vas-y Mic » : message géant chez tous les musiciens ----------
const SHOUT='🔥 Vas-y Mic, envoie du pâté, faut que ça masse là !';
function showShout(t){const el=$('#shout');if(!el)return;el.textContent=t||SHOUT;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),4500)}
function sendShout(){showShout(SHOUT);if(room&&!viewer)try{room.emit('shout',{txt:SHOUT})}catch(e){}}
function startNext(){const i=state.songs.findIndex(x=>x.id===live.id),n=state.songs[i+1];if(n)liveStart(n.id)}
$('#hNextSong').onclick=startNext;$('#hGlideEnd').onclick=glideEnd;$('#hShout').onclick=sendShout;$('#hGlide').onclick=glideNext;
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
function impToggle(){const p=$('#imp');if(!p||viewer||!live.sb)return;p.hidden=!p.hidden;$('#hImp').classList.toggle('on',!p.hidden);impPaintPad()}
function impOpen(on){const p=$('#imp');if(!p||viewer)return;p.hidden=!on;$('#hImp')&&$('#hImp').classList.toggle('on',on);if(on)impPaintPad()}
function impPaintPad(){const p=$('#imp');if(!p)return;const s=state.songs[live.si];const key=s?s.key:'C';
 p.innerHTML=`<div class="improw"><b class="impseq">${esc(live.impro||'—')}</b><span class="impchd">${live.impro?esc(toChords(live.impro,key)):'tape les degrés, ça part tout de suite chez les musiciens'}</span></div>
 <div class="improw keys">${['1','2','3','4','5','6','7'].map(k=>`<button data-imp="${k}">${k}<small>${esc(toChords(k,key))}</small></button>`).join('')}<button data-imp="♭" class="${impFlat?'on':''}">♭</button><button data-imp="/">/</button><button data-imp="bs">⌫</button><button data-imp="clr" class="clr">Effacer</button></div>
 <div class="impgrp">${PRESETS.map(([g,L])=>`<div class="improw"><span class="gl">${esc(g)}</span>${L.map(([n,x])=>`<button class="pre${live.impro===x?' on':''}" data-pre="${x}"><i>${n}.</i> ${x}<small>${esc(toChords(x,key))}</small></button>`).join('')}</div>`).join('')}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-imp],[data-pre]');if(!b||viewer)return;if(b.dataset.imp)impKey(b.dataset.imp);else impSet(b.dataset.pre.split(' '))});
$('#hImp').onclick=impToggle;
function paintImpro(){const el=$('#hImpro');if(!el)return;const seq=live.follow?(fol.impro||''):(live.impro||'');const s=state.songs[live.si];
 el.hidden=!seq;if(!seq)return;const nash=seq,ch=s?toChords(seq,s.key):'';el.innerHTML=`🎹 IMPRO <b>${esc(chords?ch:nash)}</b><span>${esc(chords?nash:ch)}</span>`}
(async()=>{for(let k=0;k<40&&!room;k++)await new Promise(r=>setTimeout(r,500));if(!room)return;room.on('impro',a=>{const d=unwrap(a);if(!d||!live.follow)return;fol.impro=typeof d.impro==='string'?d.impro.slice(0,80):'';paintImpro()})})();
