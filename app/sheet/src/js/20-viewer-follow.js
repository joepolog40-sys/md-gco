// ---------- musiciens : un seul chant à l'écran (celui du MD) ----------
let selId=null;
function applySel(){fitSoon();if(!viewer){const home=ownView==='home',met=ownView==='metro';document.body.classList.toggle('home',home);document.body.classList.toggle('metro',met);{const m=$('#metro');if(m){m.hidden=!met;if(met){metPaint();metWarm()}}}document.querySelectorAll('section.song').forEach(x=>x.classList.toggle('vsel',x.id===ownView));if(!home&&!met)cur=ownView;markNav();return}
 const id=selId||(state.songs[0]&&state.songs[0].id);let hit=false;
 document.querySelectorAll('section.song').forEach(x=>{const on=x.id===id;x.classList.toggle('vsel',on);if(on)hit=true});
 if(!hit){const f=document.querySelector('section.song');f&&f.classList.add('vsel')}}
function showSong(id){if(!id||!state.songs.some(s=>s.id===id))return;const ch=selId!==id;selId=id;applySel();if(ch&&viewer)window.scrollTo({top:0})}
function leadSel(id){if(!room||viewer||live.follow||!id)return;try{room.emit('sel',{id},true)}catch(e){}}
document.addEventListener('click',e=>{const a=e.target.closest('#nav a,.overview a.sc');if(!a||(viewer&&!rep))return;e.preventDefault();const id=(a.dataset.id||a.getAttribute('href')||'').replace('#','');if(viewer){if(id==='home')return;if(live.on)liveStop(true);selId=null;showSong(id);cur=id;markNav();selSec=0;idleDraw();return}goView(id)});
function goView(id){if(id!=='home'&&id!=='metro'&&!state.songs.some(s=>s.id===id))return;if(ownView!==id)selSec=0;ownView=id;LS.set('view',id);applySel();window.scrollTo({top:0});if(id!=='home'&&id!=='metro')leadSel(id);
 const a=document.querySelector(`#nav a[data-id="${id}"]`);a&&a.scrollIntoView({inline:'center',block:'nearest'});idleDraw()}
(async()=>{for(let k=0;k<40&&!room;k++)await new Promise(r=>setTimeout(r,500));if(!room)return;room.on('sel',a=>{const d=unwrap(a);if(d&&d.id){mdSel=String(d.id);if(!rep)showSong(mdSel)}});room.on('pos',a=>{const d=unwrap(a);if(d&&d.id&&viewer&&!rep){mdSel=String(d.id);showSong(mdSel)}})})();

function nextSong(){if(viewer)return;const i=state.songs.findIndex(x=>x.id===live.id),n=state.songs[i+1];if(!n)return;goView(n.id);toast(`Chant suivant : ${n.title} · ● LIVE ou L pour lancer`)}
