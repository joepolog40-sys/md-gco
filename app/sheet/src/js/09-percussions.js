// ---------- ESSAI : percussions par section (œuf, tambourin…), synchro sur le clic, clic à gauche / percus à droite ----------
let OUT=null;const BUS={};
const PERC=Object.assign({on:true,vol:.7},LS.get('perc2',{}));
const SEP=Object.assign({on:true},LS.get('sep',{}));
function bus(k){if(!ac)return null;if(!BUS[k]){const p=ac.createStereoPanner?ac.createStereoPanner():null,g=ac.createGain();if(p){g.connect(p);p.connect(ac.destination)}else g.connect(ac.destination);BUS[k]={g,p};g.gain.value=k==='perc'?PERC.vol*pLvl:k==='gd'?GUIDE.vol:k==='fx'?(PERC.fx??.9):k==='pad'?PAD.vol:1}
 const B=BUS[k];if(B.p)B.p.pan.value=SEP.on?(k==='clk'||k==='gd'?-1:1):0;return B.g}
// sorties séparées : clic + voix à GAUCHE, percus / pad / drops à DROITE (réglable dans ⚙️)
function applyPan(){for(const k in BUS){const B=BUS[k];if(B.p)B.p.pan.setValueAtTime(SEP.on?(k==='clk'||k==='gd'?-1:1):0,ac.currentTime)}}
function lrTest(){ensureAC();if(!ac)return;const t=ac.currentTime+.08;[0,.45,.9].forEach(d=>clickAt(t+d,d===0));setTimeout(()=>{try{const t2=ac.currentTime+.05;for(let i=0;i<3;i++){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=330;g.gain.setValueAtTime(0,t2+i*.45);g.gain.linearRampToValueAtTime(.25,t2+i*.45+.01);g.gain.exponentialRampToValueAtTime(.001,t2+i*.45+.35);o.connect(g).connect(bus('pad'));o.start(t2+i*.45);o.stop(t2+i*.45+.4)}}catch(e){}},1500);toast(SEP.on?'Test : 3 clics à GAUCHE, puis 3 sons graves à DROITE':'Sorties non séparées : tout est au milieu')}
// sélection CCM / worship : jeu droit, accent sur le « et » (pas de 4e double croche appuyée = pas de feeling samba)
const PATS={
 none:{n:'—',st:null},
 shk8:{s:'Shaker croches',n:'Shaker · croches (couplet)',ico:'🥚',snd:'shk',st:[.42,.8]},
 shk16:{s:'Shaker doubles',n:'Shaker · doubles croches',ico:'🥚',snd:'shk',st:[.55,.3,.82,.3]},
 shk16f:{s:'Shaker doubles fort',n:'Shaker · doubles croches fort (refrain)',ico:'🥚',snd:'shk',st:[.72,.45,.95,.45]},
 shk68:{s:'Shaker 6/8',n:'Shaker · 6/8 (croches ternaires)',ico:'🥚',snd:'shk',st:[.85,.4,.55],tern:1},
 tamb24:{s:'Tambourin 2 et 4',n:'Tambourin · frappé 2 et 4',ico:'🪘',snd:'tamb',st:'b24'},
 tamb8:{s:'Tambourin croches',n:'Tambourin · croches + 2 et 4 (gros refrain)',ico:'🪘',snd:'tamb',st:[.42,.6],hit24:1},
 combo:{s:'Shaker + tambourin',n:'Shaker doubles + tambourin 2 et 4',ico:'🥚🪘',snd:'shk',st:[.5,.28,.78,.28],tamb24:1}};
const PALIAS={egg8:'shk8',egg16:'shk16',shk3:'shk68',shk6:'shk68',shk32:'shk16f',mar16:'shk16',cab16:'shk16',tamb16:'tamb8',rim24:'tamb24'};const PK=k=>PALIAS[k]||k;
// vrais échantillons libres de droits (VSCO 2 CE, CC0), intégrés à la page, calés sur leur pic
const SMP={shk:[],mar:[],tamb:[],tshk:[],cab:[],shkc:[]};let smpReady=false,smpBusy=false;
async function buildSamples(){if(smpReady||smpBusy||!window.PSAMP)return;ensureAC();if(!ac)return;smpBusy=true;try{
 for(const k of Object.keys(SMP))for(const x of (PSAMP[k]||[])){const bin=atob(x.d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const buf=await new Promise((res,rej)=>ac.decodeAudioData(u.buffer,res,rej));SMP[k].push({buf,pre:x.pre||0})}
 SMP.shkc=[0,3,4].map(i=>SMP.shk[i]).filter(Boolean);if(!SMP.shkc.length)SMP.shkc=SMP.shk;smpReady=true}catch(e){console.warn(e)}smpBusy=false}
let lastPick={};
function pickS(k){const a=SMP[k];if(!a||!a.length)return null;let i=Math.floor(Math.random()*a.length);if(a.length>1&&i===lastPick[k])i=(i+1)%a.length;lastPick[k]=i;return a[i]}
function playS(t,s,v){if(!s||SCH.mute)return;const n=ac.createBufferSource(),g=ac.createGain();n.buffer=s.buf;g.gain.value=v*(.96+Math.random()*.08);n.connect(g);g.connect(bus('perc'));
 const st=t-s.pre,now=ac.currentTime;if(st>=now)n.start(st);else if(now-st<s.pre+.05)n.start(now,now-st)}
function percHit(t,P,v,strong){if(!smpReady)return;try{if(P.snd==='shk'&&!strong){playS(t,pickS('shkc'),v);return}
 if(P.snd==='tamb')playS(t,pickS(strong?'tamb':'tshk'),strong?v:v*1.1);else playS(t,pickS(P.snd),v)}catch(e){}}
function percBeat(t,q,beat,per,bpb){const k=q&&PK(q.perc);if(!(PERC.on||PERC._fadeOff)||!k||k==='none')return;/* indépendant du bouton Clic : clic/guide à gauche et percus/drop à droite se coupent séparément (Jo, 05.12.2026) */const P=PATS[k];if(!P||!P.st)return;if(!smpReady){buildSamples();return}
 if(P.st==='b24'){if(beat%2===1)percHit(t,P,1,true);return}
 if(P.tamb24&&beat%2===1)percHit(t,PATS.tamb24,.9,true);
 const st=P.st,n=st.length;for(let j=0;j<n;j++){const tt=t+j*per/n;if(P.hit24&&j===0&&beat%2===1){percHit(tt,P,1,true);continue}percHit(tt,P,st[j],false)}}
// aperçu d'une percu quand on la choisit (2 mesures au tempo du chant, avec le clic)
async function previewPerc(k,songIdx){if(live.on)return;const P=PATS[PK(k)];if(!P||!P.st)return;ensureAC();if(!ac)return;if(ac.state!=='running'){try{await ac.resume()}catch(e){}}
 if(!smpReady)await buildSamples();if(!smpReady)return;const S=state.songs[songIdx];const per=b2p((live.bpmOver&&S&&live.bpmOver[S.id])||(S?bpmOf(S):80),S&&S.meter);const bpb=S?(BPB(S.meter)):4;
 const t0=ac.currentTime+.08,was=sound,on=PERC.on;sound=true;PERC.on=true;bus('clk');bus('perc');
 for(let b=0;b<bpb*2;b++){const t=t0+b*per;clickAt(t,b%bpb===0);percBeat(t,{perc:k},b%bpb,per,bpb)}
 sound=was;PERC.on=on;setTimeout(()=>{bus('clk');bus('perc')},(bpb*2*per+.3)*1000)}
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!/\.perc$/.test(t.dataset.f||''))return;const m=t.dataset.f.match(/^songs\.(\d+)/);});

// drop/stop = seulement la puce (le texte de l'appel n'est qu'une note)
// DROP (04.12.2026) = ancien « Subdrop » : moment choisi au temps près (dropAt), compte à rebours, son au choix (subk, « none » = aucun son)
// BREAKDOWN = ancienne puce DROP (mark 'drop') : flèche affichée seulement, ni son ni compte à rebours
const isDrop=q=>!!q&&!!q.sub;const isBrk=q=>!!q&&q.mark==='drop';const isStop=q=>!!q&&q.mark==='stop';
// degrés : une ligne par ligne de la fiche (« · » = retour à la ligne), jamais coupée au milieu ; police réduite si trop large
// retour à la ligne : Entrée dans le champ (ou « · », « | »)
const LBR=/\s*\n\s*|\s+·\s+|\s*\|\s*/;
function NL(t){return esc(t).split(LBR).map(l=>`<span class="nl">${ACC(l)}</span>`).join('')}
function fitNash(root){(root||document).querySelectorAll('.blk .nash,.blk .chd').forEach(el=>{el.style.fontSize='';const w=el.clientWidth,sw=el.scrollWidth;if(w>0&&sw>w+1){const f=parseFloat(getComputedStyle(el).fontSize);el.style.fontSize=Math.max(11,Math.floor(f*w/sw*10)/10)+'px'}})}
var fitT=0;function fitSoon(){cancelAnimationFrame(fitT);fitT=requestAnimationFrame(()=>fitNash())}window.addEventListener('resize',fitSoon);
function paintNash(q,s,nx,nk){const el=$('#hNash');if(!el)return;const n=q&&q.nash?q.nash:'',hasN=!!(nx&&nx.nash);el.hidden=!n&&!hasN;if(el.hidden)return;el.innerHTML='';
 if(n){const big=show(n,s.key),small=chords?NV(n):CH(n,s.key);el.innerHTML=`<b>${esc(big).split(LBR).map(ACC).join('<br>')}</b>${viewer&&small!==big?`<span>${esc(small).split(LBR).map(ACC).join('<br>')}</span>`:''}`;el.style.color=`var(${KC[q.kind]||'--intro'})`}
 if(hasN){const nb=show(nx.nash,nk||s.key);el.insertAdjacentHTML('beforeend',`<div class="nnext" style="color:var(${KC[nx.kind]||'--intro'})"><small>→ ${esc(SN(nx))}${nk&&nk!==s.key?' · '+esc(nk):''}</small><b>${esc(nb).split(LBR).map(ACC).join('<br>')}</b></div>`)}}
// où tombe le drop : 0 = sur le 1 de la section, 1 = sur le dernier temps avant, 2 = l'avant-dernier, 0.5 = sur le « et » du dernier temps
const DROPAT={1:'sur le 4 de la dernière mesure avant (par défaut)',0.5:'sur le « et » du 4',2:'sur le 3 de la dernière mesure avant',3:'sur le 2 de la dernière mesure avant',0:'sur le 1 de la section'};
// dropAt = nombre de temps AVANT le 1 de la section (1 = sur le 4 de la dernière mesure d'avant ; 0 = sur le 1 ; négatif = dans la 1re mesure de la section ; demi-temps = « et »)
// sans dropAt : un ancien subdrop seul tombait sur le 1 (0), un ancien DROP sur le 4 d'avant (1) ; un nouveau Drop a toujours son dropAt (1 par défaut)
const dAt=q=>{if(!q||q.dropAt==null||q.dropAt==='')return q&&q.sub&&!isBrk(q)?0:1;const v=Math.round(+q.dropAt*2)/2;return isFinite(v)&&v<=8&&v>-8?v:1};
const dPos=(at,bpb)=>{const p=-at,pos=p<0?p+bpb:p;return {end:p<0,beat:Math.floor(pos)+1,and:pos%1!==0}};
const dLbl=(q,bpb)=>{const d=dPos(dAt(q),bpb);return `${d.end?'fin de la section d’avant':'début de la section'}, sur le ${d.beat}${d.and?' &':''}`};
const dShort=(q,bpb)=>{const d=dPos(dAt(q),bpb);return `${d.end?'fin':'début'} · ${d.beat}${d.and?'&':''}`};
function paintDrop(q,nx,left,V,L){const el=$('#hDrop');if(!el)return;let txt='',cls='';const bpb=live.bpb||4,bars=+q.bars||1;
 if(V.count>0){el.hidden=true;return}
 const remain=(bars-V.bar)*bpb-V.beat,into=V.bar*bpb+V.beat; // temps restants dans la section / temps écoulés dans la section
 const nd=!L&&nx&&isDrop(nx)?nx:null,ns=!L&&nx&&!nd&&isStop(nx)?nx:null;
 const say=(b,qq)=>b<=bpb?`⬇ DROP dans ${b} temps · ${dShort(qq,bpb)}`:`⬇ DROP dans ${Math.ceil(b/bpb)} mes. · ${dShort(qq,bpb)} (${SN(qq)})`;
 if(isDrop(q)&&dAt(q)<=0){const k=Math.ceil(-dAt(q));const to=k-into;          // drop dans la 1re mesure de cette section
  if(to>0&&to<=2*bpb){txt=say(to,q);cls=to<=bpb?'soon beat':'soon'}else if(to<=0&&to>-2){txt='⬇ DROP';cls='now'}}
 if(!txt&&nd){const to=remain-Math.ceil(dAt(nd));                              // drop qui arrive (fin de cette section ou début de la suivante)
  if(to<=0){txt='⬇ DROP';cls='now'}else if(to<=2*bpb){txt=say(to,nd);cls=to<=bpb?'soon beat':'soon'}}
 if(!txt&&isDrop(q)&&dAt(q)>0&&into<2){txt='⬇ DROP';cls='now'}                 // tenir l'affichage 2 temps après un drop tombé juste avant
 if(!txt&&ns&&remain<=bpb){txt=`■ STOP dans ${remain} temps · ${SN(ns)}`;cls='soon stop'}
 else if(!txt&&ns&&remain<=2*bpb){txt=`■ STOP dans ${Math.ceil(remain/bpb)} mes. · ${SN(ns)}`;cls='soon stop'}
 else if(!txt&&isStop(q)&&V.bar===0){txt='■ STOP';cls='now stop'}
 el.hidden=!txt;el.className='hdrop '+cls;el.textContent=txt;if(cls.startsWith('now')&&el.dataset.f!==txt+V.sec){el.dataset.f=txt+V.sec;flash()}}
// sélecteur visuel : dernière mesure de la section d'avant | 1re mesure de la section, au demi-temps près
function dropPicker(s,si,i,q){const bpb=BPB(s.meter),prev=s.sections[i-1],cur=dAt(q);let h='';
 const cell=(at,lab,strong)=>`<button class="dcell${cur===at?' on':''}${strong?' b':''}" data-act="dropat" data-s="${si}" data-i="${i}" data-v="${at}" title="${esc(dLbl({dropAt:at},bpb))}">${lab}</button>`;
 let a='';for(let k=0;k<bpb*2;k++){const p=-bpb+k/2;a+=cell(-p,k%2?'&':String(k/2+1),k%2===0)}
 let b='';for(let k=0;k<bpb*2;k++){const p=k/2;b+=cell(-p,k%2?'&':String(k/2+1),k%2===0)}
 return `<div class="dpick"><div class="dl">Le drop tombe où ? <b>${esc(dLbl(q,bpb))}</b></div><div class="drow"><div class="dbar"><small>fin de ${esc(prev?SN(prev):'l’intro')}</small><div>${a}</div></div><div class="dsep"></div><div class="dbar"><small>début de ${esc(SN(q))}</small><div>${b}</div></div></div></div>`}

// fondu des percus en live (bouton ou touche P) : fade out sur 1 mesure, puis fade in
let pLvl=1;
function setPercGain(dur){if(!ac||!BUS.perc)return;const g=BUS.perc.g.gain,now=ac.currentTime;g.cancelScheduledValues(now);g.setValueAtTime(g.value,now);g.linearRampToValueAtTime(PERC.vol*pLvl,now+Math.max(.03,dur||0))}
function percFade(){ensureAC();bus('perc');pLvl=pLvl>0?0:1;const per=live.per||.75,dur=clamp((live.bpb||4)*per,1,4);setPercGain(dur);paintFade();flash();toast(pLvl?'Percus : fade in':'Percus : fade out')}
function paintFade(){const b=$('#hFade');if(!b)return;b.textContent=pLvl?'🥁 Fade out':'🥁 Fade in';b.classList.toggle('on',!pLvl);b.hidden=!PERC.on}

document.addEventListener('click',e=>{const b=e.target.closest('[data-sep],[data-lrtest]');if(!b)return;if(b.dataset.sep){SEP.on=!SEP.on;LS.set('sep',SEP);if(ac)applyPan();const ss=document.querySelectorAll('[data-sep]');ss.forEach(x=>{x.classList.toggle('on',SEP.on);x.textContent=SEP.on?'🎧 Sorties séparées : clic + voix à GAUCHE · percus, pad, drops à DROITE':'🔀 Tout mélangé au milieu (stéréo)'});toast(SEP.on?'Clic + voix à gauche, le reste à droite':'Tout au milieu');return}lrTest()});
function percUI(){return `<span class="clk"><button data-perc="on" class="${PERC.on?'on':''}" title="Percus des sections : percus des sections (dans l'oreille DROITE si les sorties sont séparées, voir ⚙️ Clic).">${PERC.on?'🥁 Percus activées · clic à gauche, percus à droite':'🥁 Percus désactivées · clic seul'}</button>${PERC.on?`<input data-perc="vol" type="range" min="0" max="1" step="0.05" value="${PERC.vol}" title="Volume des percus">`:''}<label class="fxv">⬇ Drops <input data-perc="fx" type="range" min="0" max="1.5" step="0.05" value="${PERC.fx??.9}" title="Volume du son des drops"></label></span>`}
function paintPerc(){paintClk()}
// pendant le live, le bouton Percus on/off fait un fondu sur 1 mesure (comme B) au lieu de couper net
let pOffT=null;
document.addEventListener('click',e=>{const b=e.target.closest('[data-perc="on"]');if(!b)return;const lv=live.on&&!live.follow&&ac&&SCH.fn;const dur=clamp((live.bpb||4)*(live.per||.75),1,4);clearTimeout(pOffT);
 if(lv&&PERC.on){bus('perc');pLvl=0;setPercGain(dur);PERC.on=false;PERC._fadeOff=true;pOffT=setTimeout(()=>{PERC._fadeOff=false;if(!PERC.on){pLvl=1;setPercGain(0)}},dur*1000+80);toast('🥁 Percus : fondu de sortie')}
 else if(lv&&!PERC.on){PERC.on=true;PERC._fadeOff=false;bus('perc');const g=BUS.perc.g.gain,now=ac.currentTime;g.cancelScheduledValues(now);g.setValueAtTime(0,now);pLvl=1;g.linearRampToValueAtTime(PERC.vol,now+dur);buildSamples();toast('🥁 Percus : fondu d’entrée')}
 else{PERC.on=!PERC.on;PERC._fadeOff=false;if(ac){bus('clk');bus('perc')}if(PERC.on)buildSamples()}
 LS.set('perc2',{on:PERC.on,vol:PERC.vol,fx:PERC.fx});paintPerc();paintFade()});
document.addEventListener('input',e=>{const f=e.target.closest('[data-perc="fx"]');if(f){PERC.fx=+f.value;LS.set('perc2',PERC);if(ac&&BUS.fx)BUS.fx.g.gain.value=PERC.fx;return}const b=e.target.closest('[data-perc="vol"]');if(!b)return;PERC.vol=+b.value;LS.set('perc2',PERC);if(ac){bus('perc');setPercGain(0.05)}});

// 🔊 écouter un son de percu ou de subdrop (seulement quand on le demande)
document.addEventListener('click',e=>{const b=e.target.closest('[data-listen]');if(!b)return;e.preventDefault();e.stopPropagation();if(live.on){toast('Écoute impossible pendant le live');return}const k=b.dataset.k;
 if(b.dataset.listen==='perc'){previewPerc(k,+b.dataset.s||0);return}
 ensureAC();buildFx().then(()=>{const F=FXB[k];playSub(ac.currentTime+.05+(F?F.hit:0),k)})});

// 🥁 percus sur tout le chant : un même motif partout, ou « auto » selon le type et l'intensité de chaque section
const PAUTO={intro:'shk8',couplet:'shk8',prerefrain:'shk16',refrain:'combo',pont:'shk16f',tag:'combo',fin:'none'};
function percAuto(q){const k=PAUTO[q.kind]||'shk8';if(k==='none')return null;const i=Math.max(+q.i0||0,+q.i1||0);if(i<3.5&&q.kind!=='refrain')return null;if(q.kind==='refrain'&&i<5)return 'shk16';return k}
function percAllSel(si){if(viewer)return '';return `<select class="edref percall" data-percall="${si}" title="Mettre les percus sur toutes les sections du chant"><option value="">🥁 Percus du chant…</option><option value="auto">✨ Auto selon les sections</option>${Object.entries(PATS).filter(([k])=>k!=='none').map(([k,v])=>`<option value="${k}">Partout : ${v.n}</option>`).join('')}<option value="none">✕ Aucune percu</option></select>`}
document.addEventListener('change',e=>{const t=e.target.closest('[data-percall]');if(!t||!t.value)return;const si=+t.dataset.percall,s=state.songs[si];if(!s)return;pushUndo();let n=0;
 s.sections.forEach(q=>{const k=t.value==='auto'?percAuto(q):t.value==='none'?null:t.value;if(k){q.perc=k;n++}else delete q.perc});
 commit();renderSong(si);toast(t.value==='none'?'🥁 Percus retirées de tout le chant':`🥁 Percus sur ${n} section${n>1?'s':''} sur ${s.sections.length} (Ctrl+Z pour annuler)`)});
