// ---------- 🥁 Métronome (Jo, 05.12.2026) : un onglet comme un chant, qui joue juste le clic ----------
// Tempo, mesure, son, accent, dédoublé, tap. Joue même si le clic du live est coupé ; s'arrête dès qu'un chant démarre.
const MET=Object.assign({bpm:80,meter:'4/4',pad:false,key:'C',perc:'none'},LS.get('metro',{}));MET.on=false;let metFn=null,metBeat=0,metTaps=[];
const METERS=['2/4','3/4','4/4','5/4','6/8','12/8'];const MKEYS=['C','C#','Db','D','Eb','E','F','F#','Gb','G','Ab','A','Bb','B'];let metPadOn=false;
function metSave(){LS.set('metro',{bpm:MET.bpm,meter:MET.meter,pad:MET.pad,key:MET.key,perc:MET.perc})}
// 🎹 pad avec le métronome (Jo, 05.12.2026) : nappe dans la tonalité choisie, même si le pad du live est désactivé
async function metPad(){if(!ac)return;if(MET.pad&&metRunning()){try{await buildPad()}catch(e){}if(!(MET.pad&&metRunning()))return;const was=PAD.on;PAD.on=true;padSwitch(MET.key,ac.currentTime+.05);PAD.on=was;metPadOn=true}else if(metPadOn){metPadOn=false;if(!live.on)padStop(2.5)}}
function metBpb(){return BPB(MET.meter)}
// départ IMMÉDIAT (Jo, 05.12.2026) : le 1er clic tombe sur l'appui (pointerdown / keydown, pas au relâchement), contexte audio préparé dès l'ouverture de l'onglet
async function metStart(ev){if(live.on)liveStop(true);if(mid)toggleMetro(mid);ensureAC();if(ac&&ac.state!=='running'){try{await ac.resume()}catch(e){}}metBeat=0;if(MET.perc!=='none')buildSamples();pLvl=1;if(BUS.perc)setPercGain(.02);
 metFn=t=>{const per=b2p(MET.bpm,MET.meter),bpb=metBpb(),b=metBeat%bpb,was=sound;sound=true;clickAt(t,b===0);
  if(CLK.sub||TERN(MET.meter)){const n=TERN(MET.meter)?3:2;for(let k=1;k<n;k++)clickAt(t+per*k/n,false,.5)}sound=was;
  if(MET.perc&&MET.perc!=='none'){const po=PERC.on;PERC.on=true;sound=true;try{percBeat(t,{perc:MET.perc},b,per,bpb)}catch(e){}PERC.on=po;sound=was}
  {const T3=TERN(MET.meter);SCH.q.push({t,run:()=>metDot(T3?b*3:b)});if(T3)for(let k=1;k<3;k++)SCH.q.push({t:t+per*k/3,run:()=>metDot(b*3+k,1)})}metBeat++;return per};
 MET.on=schedStart(metFn,true,ev?pressAt(ev):null)!==false;metPad();metPaint()}
function metStop(){if(MET.on&&SCH.fn===metFn)schedStop();MET.on=false;metFn=null;metPad();metPaint()}
function metToggle(ev){if(metRunning())metStop();else metStart(ev)}
function metWarm(){try{ensureAC();if(MET.perc&&MET.perc!=='none')buildSamples();if(MET.pad&&window.buildPad)buildPad()}catch(e){}}
const metRunning=()=>MET.on&&!!metFn&&SCH.fn===metFn;
function metSetBpm(v){MET.bpm=clamp(Math.round(+v||MET.bpm),30,260);metSave();metPaint()}
function metTap(){const now=performance.now();metTaps=metTaps.filter(x=>now-x<2500);metTaps.push(now);if(metTaps.length<2)return metPaint(true);
 const d=[];for(let i=1;i<metTaps.length;i++)d.push(metTaps[i]-metTaps[i-1]);const av=d.slice(-4).reduce((a,x)=>a+x,0)/Math.min(4,d.length);metSetBpm(60000/av)}
function metDot(b,sub){document.querySelectorAll('#metro .mdot').forEach((x,i)=>{x.classList.toggle('hit',i===b)});const d=document.querySelector('#metro .mdots');if(d&&!sub){d.classList.remove('beat');void d.offsetWidth;d.classList.add('beat')}}
function metPaint(tapOnly){const el=$('#metro');if(!el||el.hidden&&!tapOnly&&ownView!=='metro')return;
 const on=metRunning();if(!on)MET.on=false;
 if(!el.dataset.built){el.dataset.built='1';el.innerHTML=`
  <div class="mhead"><h2>🥁 Métronome</h2><p class="muted aide">Le clic sans chant, avec pad et percus si tu veux. Espace = démarrer / arrêter · + − ou ↑ ↓ = tempo (Maj = 5) · T = tap tempo</p></div>
  <div class="mbig"><button class="mstep" data-met="-5" title="−5 (Maj + −)">−5</button><button class="mstep" data-met="-1">−1</button>
   <div class="mbpm"><b id="metBpm"></b><small>BPM</small></div><button class="mstep" data-met="+1">+1</button><button class="mstep" data-met="+5" title="+5 (Maj + +)">+5</button></div>
  <input type="range" id="metRange" min="30" max="260" step="1" aria-label="Tempo">
  <div class="mdots" id="metDots"></div>
  <div class="mrow"><button id="metGo" class="mgo"></button><button id="metTap" class="mtap" title="Tape les noires (T)">👆 Tap</button></div>
  <div class="mrow mopts"><label>Mesure <select id="metMeter">${METERS.map(m=>`<option>${m}</option>`).join('')}</select></label>
   <label>Son <select id="metSnd">${Object.entries(CLKS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
   <button id="metPad" title="Nappe de pad dans la tonalité choisie, avec le métronome"></button><select id="metKey" title="Tonalité du pad">${MKEYS.map(k=>`<option>${k}</option>`).join('')}</select>
   <label>🥁 Percus <select id="metPerc">${Object.entries(PATS).map(([k,P])=>`<option value="${k}">${k==='none'?'aucune':esc(P.s||P.n)}</option>`).join('')}</select></label>
   <button id="metAcc"></button><button id="metSub"></button>
   <label class="mvol">Volume <input type="range" id="metVol" min="0" max="1" step="0.05"></label></div>
  <div class="msongs" id="metSongs"></div>`;
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
   if(b.dataset.met){metSetBpm(MET.bpm+(+b.dataset.met));return}
   if(b.id==='metGo')return;/* géré au pointerdown */if(b.id==='metTap')return metTap();
   if(b.id==='metPad'){MET.pad=!MET.pad;metSave();metPad();return metPaint()}
   if(b.id==='metAcc'){CLK.accent=!CLK.accent;LS.set('clk',CLK);paintClk();return metPaint()}
   if(b.id==='metSub'){CLK.sub=!CLK.sub;LS.set('clk',CLK);paintClk();return metPaint()}
   if(b.dataset.msong){const s=state.songs.find(x=>x.id===b.dataset.msong);if(s){MET.meter=METERS.includes(s.meter)?s.meter:'4/4';if(MKEYS.includes(s.key))MET.key=s.key;metSetBpm(bpmOf(s));metPad()}}});
  el.addEventListener('pointerdown',e=>{const b=e.target.closest('#metGo');if(!b||e.button>0)return;e.preventDefault();metToggle(e)});
  el.addEventListener('keydown',e=>{if(e.target.id==='metGo'&&(e.key==='Enter'||e.key===' '))e.preventDefault()});
  el.addEventListener('input',e=>{const t=e.target;if(t.id==='metRange'){MET.bpm=+t.value;metSave();$('#metBpm').textContent=MET.bpm}else if(t.id==='metVol'){CLK.vol=+t.value;LS.set('clk',CLK)}});
  el.addEventListener('change',e=>{const t=e.target;if(t.id==='metMeter'){MET.meter=t.value;metSave();metBeat=0;metPaint()}else if(t.id==='metSnd'){CLK.type=t.value;LS.set('clk',CLK);paintClk();if(!metRunning())previewClk()}else if(t.id==='metPerc'){MET.perc=t.value;metSave();if(MET.perc!=='none')buildSamples()}else if(t.id==='metKey'){MET.key=t.value;metSave();metPad()}else if(t.id==='metRange')metPaint()})}
 $('#metBpm').textContent=MET.bpm;$('#metRange').value=MET.bpm;$('#metMeter').value=MET.meter;$('#metSnd').value=CLK.type;$('#metVol').value=CLK.vol;$('#metKey').value=MET.key;$('#metPerc').value=PATS[MET.perc]?MET.perc:'none';{const p=$('#metPad');p.classList.toggle('on',!!MET.pad);p.textContent=MET.pad?'🎹 Pad : oui':'🎹 Pad : non'}
 const ac_=$('#metAcc');ac_.classList.toggle('on',!!CLK.accent);ac_.textContent=CLK.accent?'Accent sur le 1 : oui':'Accent sur le 1 : non';
 const sb=$('#metSub');sb.classList.toggle('on',!!CLK.sub);sb.textContent=CLK.sub?'♪♪ Dédoublé : oui':'♪♪ Dédoublé : non';
 const g=$('#metGo');g.textContent=on?'■ Arrêter':'▶ Démarrer';g.classList.toggle('on',on);
 const T3=TERN(MET.meter),n=metBpb()*(T3?3:1),D=$('#metDots');if(D.children.length!==n)D.innerHTML=Array.from({length:n},(_,i)=>`<i class="mdot${i===0?' one':''}${T3&&i%3?' e8':''}${T3&&i&&i%3===0?' g3':''}"></i>`).join('');
 if(!on)D.querySelectorAll('.mdot').forEach(x=>x.classList.remove('hit'));
 $('#metSongs').innerHTML=state.songs.length?``+state.songs.map(s=>`<button data-msong="${esc(s.id)}">${esc(s.title)} · ${fBpm(bpmOf(s))}${s.key?' · '+esc(s.key):''}${s.meter&&s.meter!=='4/4'?' · '+esc(s.meter):''}</button>`).join(''):'';
 const a=document.querySelector('#nav a[data-id="metro"]');if(a)a.classList.toggle('run',on)}
// clavier dans l'onglet Métronome (hors live et hors champ de saisie)
window.addEventListener('keydown',e=>{if(ownView!=='metro'||live.on||viewer||editing)return;if(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.target.type!=='range')return;
 const k=e.key.toLowerCase(),st=e.shiftKey?5:1;let done=true;
 if(k===' '||k==='enter'){if(!e.repeat)metToggle(e)}else if(k==='+'||k==='arrowup'||k==='arrowright')metSetBpm(MET.bpm+st);else if(k==='-'||k==='arrowdown'||k==='arrowleft')metSetBpm(MET.bpm-st);else if(k==='t')metTap();else if(k==='escape'||k==='s')metStop();else done=false;
 if(done){e.preventDefault();e.stopImmediatePropagation()}},true);
// le métronome s'arrête de lui-même quand un chant démarre (le live reprend l'horloge) : on remet l'affichage à jour
setInterval(()=>{if(MET.on&&!metRunning()){MET.on=false;if(metPadOn){metPadOn=false;if(!PAD.on)padStop(2.5)}metPaint()}},500);
