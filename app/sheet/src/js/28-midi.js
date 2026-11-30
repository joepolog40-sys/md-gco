// ---------- Parties MIDI par section : un .mid (ex. refrain relevé d'un enregistrement) joué par un instrument intégré, calé sur l'horloge du live ----------
// q.midi = {n:[[temps, durée, note, vélocité]…] (en temps depuis le début de la section), key:'C' (tonalité du MIDI), inst:'piano'|'rhodes'|'pad'|'cordes', vol:0..1, on:true}
var MIDI=Object.assign({on:true,vol:.7},LS.get('midi')||{}),midiVoices=[];
const MINST={piano:'🎹 Piano',rhodes:'🎵 Rhodes',pad:'🌫 Nappe',cordes:'🎻 Cordes'};
// lecture d'un fichier MIDI standard (format 0 ou 1) -> notes en temps (noires)
function midiParse(buf){const d=new DataView(buf);let o=0;const str=n=>{let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(d.getUint8(o+i));o+=n;return s};
 if(str(4)!=='MThd')throw new Error('pas un fichier MIDI');const hl=d.getUint32(o);o+=4;const ntr=d.getUint16(o+2),div=d.getUint16(o+4);o+=hl;if(div&0x8000)throw new Error('MIDI SMPTE non géré');
 const notes=[];let bpm=null;
 for(let k=0;k<ntr&&o<d.byteLength;k++){if(str(4)!=='MTrk')break;const len=d.getUint32(o);o+=4;const end=o+len;let tick=0,run=0;const on={};
  const vlq=()=>{let v=0,b;do{b=d.getUint8(o++);v=(v<<7)|(b&127)}while(b&128);return v};
  while(o<end){tick+=vlq();let st=d.getUint8(o);if(st&128)o++;else st=run;
   if(st===0xFF){const ty=d.getUint8(o++),l=vlq();if(ty===0x51&&bpm==null)bpm=60e6/((d.getUint8(o)<<16)|(d.getUint8(o+1)<<8)|d.getUint8(o+2));o+=l;continue}
   if(st===0xF0||st===0xF7){o+=vlq();continue}
   run=st;const t=st&0xF0,a=d.getUint8(o++),b=(t===0xC0||t===0xD0)?0:d.getUint8(o++);
   if(t===0x90&&b>0)(on[a]=on[a]||[]).push([tick,b]);
   else if(t===0x80||(t===0x90&&b===0)){const s=(on[a]||[]).shift();if(s)notes.push([s[0]/div,Math.max(.05,(tick-s[0])/div),a,s[1]])}}
  o=end}
 notes.sort((x,y)=>x[0]-y[0]||x[2]-y[2]);return {n:notes.map(x=>[+x[0].toFixed(3),+x[1].toFixed(3),x[2],x[3]]),bpm}}
// décalage en demi-tons entre la tonalité du MIDI et celle du chant (le plus court : −6 à +5)
function midiShift(from,to){const a=keyMidi(from),b=keyMidi(to);if(a==null||b==null)return 0;let s=(((b-a)%12)+12)%12;if(s>5)s-=12;return s}
function hzM(m){return 440*Math.pow(2,(m-69)/12)}
function midiVoice(t,dur,m,vel,inst,vol){if(!ac)return;const out=bus('midi');if(!out)return;const f=hzM(m),g=ac.createGain(),v=(vel/127)*vol*.32;g.gain.value=0;g.connect(out);const osc=[];
 const o=(type,fr,gain,det)=>{const x=ac.createOscillator();x.type=type;x.frequency.value=fr;if(det)x.detune.value=det;const xg=ac.createGain();xg.gain.value=gain;x.connect(xg);return [x,xg]};
 let rel=.25,stopAt;
 if(inst==='rhodes'){const [c,cg]=o('sine',f,1),[mo,mg]=o('sine',f*2,f*1.4);mg.gain.setValueAtTime(f*1.4,t);mg.gain.exponentialRampToValueAtTime(f*.05,t+1.2);mo.connect(mg);mg.connect(c.frequency);cg.connect(g);osc.push(c,mo);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(v*.35,t+Math.min(dur,1.5)+.01);rel=.18}
 else if(inst==='pad'||inst==='cordes'){const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=inst==='pad'?1400:2600;lp.connect(g);
  for(const det of[-8,8]){const [x,xg]=o('sawtooth',f,.5,det);xg.connect(lp);osc.push(x)}if(inst==='pad'){const [x,xg]=o('triangle',f/2,.35);xg.connect(lp);osc.push(x)}
  const att=inst==='pad'?.5:.12;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.55,t+att);rel=inst==='pad'?1.2:.4}
 else{// piano : quelques partiels qui s'éteignent plus vite dans l'aigu
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(12000,f*9),t);lp.frequency.exponentialRampToValueAtTime(Math.max(400,f*2.5),t+1.5);lp.connect(g);
  [[1,1],[2,.45],[3,.22],[4,.12]].forEach(([h,a])=>{const [x,xg]=o(h===1?'triangle':'sine',f*h,a,h===2?3:0);xg.connect(lp);osc.push(x)});
  const dk=Math.max(.6,3.2-(m-48)*.04);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.003);g.gain.setTargetAtTime(0,t+.01,dk/3);rel=.12}
 stopAt=t+dur;g.gain.setTargetAtTime(0,stopAt,rel/3);osc.forEach(x=>{x.start(t);x.stop(stopAt+rel*2+.05)});
 const V={g,osc,end:stopAt+rel*2};midiVoices.push(V);if(midiVoices.length>64)midiVoices=midiVoices.filter(x=>x.end>ac.currentTime)}
// arrêt (stop, panique, changement de chant) : fondu court de toutes les notes
function midiStop(f){if(!ac)return;const t=ac.currentTime;midiVoices.forEach(V=>{try{V.g.gain.cancelScheduledValues(t);V.g.gain.setTargetAtTime(0,t,(f||.08)/3);V.osc.forEach(x=>x.stop(t+(f||.08)*3))}catch(e){}});midiVoices=[]}
// appelé à chaque temps du live : joue les notes de la section qui tombent dans ce temps
function midiBeat(t,per,s,sec,bar,beat){if(viewer||!MIDI.on||SCH.mute||!s)return;const q=s.sections[sec];if(!q||!q.midi||q.midi.on===false||!Array.isArray(q.midi.n))return;
 const bpb=live.bpb||4,pos=bar*bpb+beat,len=(+q.bars||1)*bpb,tr=midiShift(q.midi.key||s.key,s.key),vol=q.midi.vol??.8,inst=q.midi.inst||'piano';
 for(const [b,d,m,v] of q.midi.n){if(b<pos||b>=pos+1||b>=len)continue;midiVoice(t+(b-pos)*per,Math.min(d,len-b)*per,m+tr,v,inst,vol*MIDI.vol)}}
// écoute hors live : la section au tempo du chant, dans la tonalité de la setlist
function midiPreview(si,i){ensureAC();if(!ac)return;midiStop();const s=state.songs[si],q=s&&s.sections[i];if(!q||!q.midi)return;
 const per=60/(bpmOf(s)||80),t0=ac.currentTime+.08,tr=midiShift(q.midi.key||s.key,s.key),len=(+q.bars||1)*(live.bpb||4);
 for(const [b,d,m,v] of q.midi.n)if(b<len)midiVoice(t0+b*per,Math.min(d,len-b)*per,m+tr,v,q.midi.inst||'piano',(q.midi.vol??.8)*MIDI.vol);}
function midiUI(s,si,i,q){const M=q.midi;const keys=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
 if(!M)return `<div class="midirow"><button data-midi="imp" data-s="${si}" data-i="${i}" title="Importer un fichier .mid pour cette section (temps 1 = début de la section)">🎹 Ajouter une partie MIDI…</button></div>`;
 return `<div class="midirow on"><b>🎹 MIDI</b> <small>${M.n.length} notes</small>
 <select data-midiset="inst" data-s="${si}" data-i="${i}" title="Instrument">${Object.entries(MINST).map(([k,l])=>`<option value="${k}" ${(M.inst||'piano')===k?'selected':''}>${l}</option>`).join('')}</select>
 <label title="Tonalité dans laquelle le MIDI a été relevé ; il est transposé dans celle du chant (${esc(s.key)})">relevé en <select data-midiset="key" data-s="${si}" data-i="${i}">${keys.map(k=>`<option ${keyMidi(k)===keyMidi(M.key||s.key)?'selected':''}>${k}</option>`).join('')}</select></label>
 <input data-midiset="vol" data-s="${si}" data-i="${i}" type="range" min="0" max="1" step="0.05" value="${M.vol??.8}" title="Volume de cette partie">
 <button data-midi="on" data-s="${si}" data-i="${i}" class="${M.on===false?'':'on'}" title="Jouer cette partie en live">${M.on===false?'Coupé':'Actif'}</button>
 <button data-midi="play" data-s="${si}" data-i="${i}" title="Écouter la section">▶</button><button data-midi="del" data-s="${si}" data-i="${i}" title="Retirer la partie MIDI">✕</button></div>`}
function midiImport(si,i){const inp=document.createElement('input');inp.type='file';inp.accept='.mid,.midi,audio/midi';
 inp.onchange=async()=>{const f=inp.files&&inp.files[0];if(!f)return;try{const P=midiParse(await f.arrayBuffer());if(!P.n.length){toast('⚠ Aucune note dans ce fichier');return}
  const s=state.songs[si],q=s.sections[i];pushUndo();q.midi={n:P.n,key:s.key,inst:'piano',vol:.8};commit();renderSong(si);
  const len=(+q.bars||1)*(live.bpb||4),out=P.n.filter(x=>x[0]>=len).length;toast(`🎹 ${P.n.length} notes importées dans ${SN(q)}${out?` (${out} après la fin de la section, ignorées)`:''}`)}catch(e){toast('⚠ MIDI illisible : '+e.message)}};inp.click()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-midi]');if(!b)return;const si=+b.dataset.s,i=+b.dataset.i,s=state.songs[si],q=s&&s.sections[i];if(!q)return;const a=b.dataset.midi;
 if(a==='imp')return midiImport(si,i);if(a==='play')return midiPreview(si,i);
 pushUndo();if(a==='del'){midiStop();delete q.midi}else if(a==='on'){if(q.midi.on===false)delete q.midi.on;else q.midi.on=false}commit();renderSong(si)});
document.addEventListener('change',e=>{const b=e.target.closest('[data-midiset]');if(!b)return;const s=state.songs[+b.dataset.s],q=s&&s.sections[+b.dataset.i];if(!q||!q.midi)return;pushUndo();
 const k=b.dataset.midiset;q.midi[k]=k==='vol'?+b.value:b.value;commit();if(k!=='vol')renderSong(+b.dataset.s)});
