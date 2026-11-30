// Collecte des song maps MultiTracks — à exécuter dans un onglet connecté à multitracks.com.
// 1) window.__L = <contenu de liste.json>   2) coller ce script   3) __collect(0, __L.length)   4) JSON.stringify(__R) -> R.json
window.__R=window.__R||{};
window.__collect=async function(a,b){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const meta=(d,label)=>{for(const dt of d.querySelectorAll('dt')){if(dt.textContent.trim().replace(':','')===label){const dd=dt.nextElementSibling;return dd?dd.textContent.trim():null}}return null};
 for(let k=a;k<Math.min(b,__L.length);k++){const [id,q,art,bpm]=__L[k];if(__R[id])continue;
  try{
   const f=document.createElement('iframe');f.style.cssText='width:1200px;height:800px;position:fixed;left:-3000px';f.src='/search/?search='+encodeURIComponent(q);document.body.appendChild(f);
   let links=[];for(let w=0;w<30;w++){await sleep(400);try{const d=f.contentDocument;links=[...d.querySelectorAll('a[href*="/songs/"]')].map(x=>[x.getAttribute('href'),x.textContent.trim().replace(/\s+/g,' ')]).filter(x=>x[1]&&x[1]!=='View Song'&&x[0].split('/').filter(Boolean).length===4);if(links.length&&d.location.href.includes('search='))break}catch(e){}}
   f.remove();const seen=new Set();links=links.filter(x=>!seen.has(x[0])&&seen.add(x[0])).slice(0,6);
   const cands=[];
   for(const [url,title] of links){
    const t=await fetch(url+'rehearsalmix/').then(r=>r.text());const d=new DOMParser().parseFromString(t,'text/html');
    const sid=(t.match(/data-song-id="(\d+)"/)||[])[1]||(t.match(/mtID:?\s*<\/dt>\s*<dd[^>]*>\s*(\d+)/)||[])[1];
    const c={url,title,songID:sid,bpm:meta(d,'BPM'),sig:meta(d,'Time Sig'),len:meta(d,'Length'),key:meta(d,'Key')};
    if(sid){const sm=await fetch('/ws/rehearsalmix/songmap.aspx?songID='+sid,{credentials:'same-origin'}).then(r=>r.json()).catch(()=>({sections:[]}));c.map=(sm.sections||[]).map(s=>[s.title,s.timeBegin,s.timeEnd,s.typeID])}
    cands.push(c)}
   __R[id]={q,art,bpm,cands}
  }catch(e){__R[id]={q,art,bpm,err:String(e)}}
 }
 return Object.keys(__R).length};
'prêt'
