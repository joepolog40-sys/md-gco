// ---------- Nashville -> accords ----------
const NS=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],NF=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const ROOT={C:0,'C#':1,Db:1,D:2,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};const STEP=[0,2,4,5,7,9,11];
const flatKey=k=>['F','Bb','Eb','Ab','Db','Gb'].includes(k);
function d2n(key,d,acc){let s=(ROOT[key]??0)+STEP[d-1]+(acc==='b'?-1:acc==='#'?1:0);s=((s%12)+12)%12;return (acc==='b'||flatKey(key)?NF:NS)[s]}
const TOK=/([♭b#♯]?)([1-7])(maj7|m7|m|°|⁹|9|sus4|sus|7)?(\/([♭b#♯]?)([1-7]))?(?!\s*×)(?![0-9])/g;
function toChords(str,key){return String(str??'').replace(TOK,(m,a,d,q,sl,a2,d2,off,full)=>{const p=full[off-1];if(p&&/[0-9a-zA-Z.]/.test(p))return m;
 const acc=(a==='♭'||a==='b')?'b':(a?'#':'');d=+d;let r=d2n(key,d,acc),qu=q||'';
 if(!q&&!acc&&(d===2||d===3||d===6))qu='m';if(!q&&!acc&&d===7)qu='°';if(q==='⁹')qu='(9)';
 return r+qu+(sl?'/'+d2n(key,+d2,(a2==='♭'||a2==='b')?'b':(a2?'#':'')):'')})}
const show=(s,k)=>chords?toChords(s,k):String(s??'');
// accents : « _5 » = 5 souligné (comme sur les fiches). À appliquer sur du texte DÉJÀ échappé.
// Les accents qui se suivent partagent un même trait : « 4 5 _1 _3 _6 _5 » -> 4 5 <u>1 3 6 5</u>
// notes de passage : « 2' » (ou 2’) = 2 en plus petit (seulement un degré ou un accord : « d’accords » reste du texte)
function ACC(h){return String(h).replace(/_([^\s()_<>]+)((?:[ \u00a0]+_[^\s()_<>]+)*)/g,(m,a,b)=>`<u class="acc">${a}${b.replace(/_/g,'')}</u>`).replace(/(^|[\s>(\u00a0])([♭b#♯]?[1-7A-G][^\s()<>'’"]*)['’]/g,'$1<small class="pas">$2</small>')}
function relTable(song){const base=[1,2,3,4,5,6,7].map(d=>[String(d),toChords(String(d),song.key)]);const extra=new Set();
 const all=[...song.sections.map(x=>x.nash),...song.bass.map(b=>b[1]),...(song.intro?song.intro.chords:[])].join(' ');
 (all.match(TOK)||[]).forEach(t=>{if(/[\/♭b#♯m°⁹9]|maj|sus/.test(t)&&!/^[1-7]$/.test(t))extra.add(t)});
 return `<div class="rel" title="Correspondance Nashville → accords en ${esc(song.key)}">${base.map(([a,b])=>`<span><b>${a}</b><i>${esc(b)}</i></span>`).join('')}${[...extra].slice(0,8).map(t=>`<span class="x"><b>${esc(t)}</b><i>${esc(toChords(t,song.key))}</i></span>`).join('')}</div>`}