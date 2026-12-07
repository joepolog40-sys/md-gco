// ---------- Nashville -> accords ----------
const NS=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],NF=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const ROOT={C:0,'C#':1,Db:1,D:2,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};const STEP=[0,2,4,5,7,9,11];
const flatKey=k=>['F','Bb','Eb','Ab','Db','Gb'].includes(k);
function d2n(key,d,acc){let s=(ROOT[key]??0)+STEP[d-1]+(acc==='b'?-1:acc==='#'?1:0);s=((s%12)+12)%12;return (acc==='b'||flatKey(key)?NF:NS)[s]}
// Qualités (Jo, 07.12.2026 : accords complets de Planning Center) : m, m7, maj7, maj (= majeur sur 2/3/6),
// ° , ⁷ (ou 7) = septième, ⁹ = add9, sus (= sus4), sus4, sus2, et leurs combinaisons (6m⁹, 1⁹sus4, 2maj⁷…).
const TOK=/([♭b#♯]?)([1-7])((?:maj7|maj|m7|m|°|⁹|⁷|sus4|sus2|sus|add9|9|7)*)(\/([♭b#♯]?)([1-7]))?(?!\s*×)(?![0-9])/g;
const accOf=a=>(a==='♭'||a==='b')?'b':(a?'#':'');
const semi=(d,acc)=>STEP[d-1]+(acc==='b'?-1:acc==='#'?1:0);
// mineur sous-entendu sur 2, 3, 6 ; sauf si la basse est la tierce majeure (2/♯4 = D/F♯) ou maj, sus, °
function impMinor(d,acc,q,d2,acc2){if(acc||![2,3,6].includes(d))return false;if(/m|°|sus/.test(q))return false;
 if(d2&&((semi(d2,acc2)-semi(d,acc))%12+12)%12===4)return false;return true}
function toChords(str,key){return String(str??'').replace(TOK,(m,a,d,q,sl,a2,d2,off,full)=>{const p=full[off-1];if(p&&/[0-9a-zA-Z.]/.test(p))return m;
 const acc=accOf(a),ac2=accOf(a2);d=+d;q=q||'';const r=d2n(key,d,acc);
 let qu=q.replace(/maj(?!7)/,'').replace(/add9|⁹/g,'(9)').replace(/⁷/g,'7');
 if(impMinor(d,acc,q,d2?+d2:0,ac2))qu='m'+qu;
 else if(!q&&!acc&&d===7)qu='°';
 qu=qu.replace(/sus4?(?!2)/,'sus4').replace(/^\(9\)sus4$/,'sus4(9)');
 return r+qu+(sl?'/'+d2n(key,+d2,ac2):'')})}
// ≈ Simplifié (Jo, 07.12.2026) : accords de base (sans sus, 7e, 9e) mais AVEC le renversement ; Normal = tout
function simpNash(str){return String(str??'').replace(TOK,(m,a,d,q,sl,a2,d2,off,full)=>{const p=full[off-1];if(p&&/[0-9a-zA-Z.]/.test(p))return m;
 q=q||'';const acc=accOf(a),dd=+d;const minor=impMinor(dd,acc,q,d2?+d2:0,accOf(a2))||/m(?!aj)/.test(q);let base=a+d;
 if(/°/.test(q))base+='°';
 else if([2,3,6].includes(dd)&&!acc){const tierce=d2&&((semi(+d2,accOf(a2))-semi(dd,acc))%12+12)%12===4;if(!minor&&!/sus/.test(q)&&!tierce)base+='maj'}
 else if(minor)base+='m';
 return base+(sl||'')})} // la basse joue toujours la note de basse : le renversement reste (Jo, 07.12.2026)
// 🎸 Basse (Jo, 07.12.2026) : seulement la note que joue la basse (1/3 → 3, 5sus → 5) ; en accords = le nom de la note (E, G…)
function bassNash(str){return String(str??'').replace(TOK,(m,a,d,q,sl,a2,d2,off,full)=>{const p=full[off-1];if(p&&/[0-9a-zA-Z.]/.test(p))return m;return sl?a2+d2:a+d})}
function toNotes(str,key){return String(str??'').replace(TOK,(m,a,d,q,sl,a2,d2,off,full)=>{const p=full[off-1];if(p&&/[0-9a-zA-Z.]/.test(p))return m;return sl?d2n(key,+d2,accOf(a2)):d2n(key,+d,accOf(a))})}
const NV=s=>cmode==='simple'?simpNash(s):cmode==='bass'?bassNash(s):String(s??'');
const CH=(s,k)=>cmode==='bass'?toNotes(bassNash(s),k):toChords(NV(s),k);
const show=(s,k)=>chords?CH(s,k):NV(s);
// accents : « _5 » = 5 souligné (comme sur les fiches). À appliquer sur du texte DÉJÀ échappé.
// Les accents qui se suivent partagent un même trait : « 4 5 _1 _3 _6 _5 » -> 4 5 <u>1 3 6 5</u>
// notes de passage : « 2' » (ou 2’) = 2 en plus petit (seulement un degré ou un accord : « d’accords » reste du texte)
function ACC(h){return String(h).replace(/_([^\s()_<>]+)((?:[ \u00a0]+_[^\s()_<>]+)*)/g,(m,a,b)=>`<u class="acc">${a}${b.replace(/_/g,'')}</u>`).replace(/(^|[\s>(\u00a0])([♭b#♯]?[1-7A-G][^\s()<>'’"]*)['’]/g,'$1<small class="pas">$2</small>')}
function relTable(song){const base=[1,2,3,4,5,6,7].map(d=>[String(d),toChords(String(d),song.key)]);const extra=new Set();
 const all=[...song.sections.map(x=>x.nash),...song.bass.map(b=>b[1]),...(song.intro?song.intro.chords:[])].join(' ');
 (all.match(TOK)||[]).forEach(t=>{if(/[\/♭b#♯m°⁹⁷9]|maj|sus/.test(t)&&!/^[1-7]$/.test(t))extra.add(t)});
 return `<div class="rel" title="Correspondance Nashville → accords en ${esc(song.key)}">${base.map(([a,b])=>`<span><b>${a}</b><i>${esc(b)}</i></span>`).join('')}${[...extra].slice(0,8).map(t=>`<span class="x"><b>${esc(t)}</b><i>${esc(toChords(t,song.key))}</i></span>`).join('')}</div>`}