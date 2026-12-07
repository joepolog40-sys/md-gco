{
const SRC='<!DOCTYPE html>\n'+document.documentElement.outerHTML;
function cleanSrc(){const d=new DOMParser().parseFromString(SRC,'text/html');d.head.querySelectorAll(':scope>*:not([data-md])').forEach(n=>n.remove());
 [...d.body.children].forEach(n=>{if(!n.hasAttribute('data-md'))n.remove()});d.documentElement.removeAttribute('data-theme');d.body.removeAttribute('class');
 d.getElementById('data').textContent=JSON.stringify(state).replace(/</g,'\\u003c');return '<!DOCTYPE html>\n'+d.documentElement.outerHTML}
const HOST=window.MDHOST||null;
const HASHT=(()=>{const m=/(?:^#|&)t=([^&]+)/.exec(location.hash||'');return m?decodeURIComponent(m[1]):null})();
const MDSID=HOST?HOST.sid:HASHT?('t:'+HASHT):null;
const ORIG=HOST?HOST.data():(()=>{const el=document.getElementById('data');try{return JSON.parse(el.textContent)}catch(e){return {meta:{date:''},songs:[],rev:0}}})();
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const md=v=>esc(v).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const LSK=k=>'md29:'+(MDSID&&/^(state|loops|view|lock|owner)$/.test(k)?MDSID+':':'')+k;
const LS={get(k,d){try{const v=localStorage.getItem(LSK(k));return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(LSK(k),JSON.stringify(v))}catch(e){}}};
let ownView=(()=>{const v=(()=>{try{return JSON.parse(localStorage.getItem(LSK('view')))}catch(e){return null}})();return v||'home'})();
const CINV=[0,1,2];
const CIN=()=>{const v=LS.get('countin2',2);return CINV.includes(v)?v:2};
// décompte : réglage de la section de départ > réglage du chant > réglage général
const cinOf=(s,from)=>{const q=s&&s.sections[from||0],v=q&&q.cin!=null&&q.cin!==''?+q.cin:(s&&s.cin!=null&&s.cin!==''?+s.cin:CIN());return CINV.includes(v)?v:CIN()};
const CINO=(v,def)=>`<option value="" ${v==null||v===''?'selected':''}>${def}</option>`+[[2,'2 mes.'],[1,'1 mes.'],[0,'aucun']].map(([k,l])=>`<option value="${k}" ${v!=null&&v!==''&&+v===k?'selected':''}>${l}</option>`).join('');
const EDIT={song:null,sec:null,side:false};
let state=(()=>{const c=LS.get('state',null);return c&&c.rev>=(ORIG.rev||0)?c:JSON.parse(JSON.stringify(ORIG))})();
if(splitRepeats(state))setTimeout(()=>{try{if(!viewer)commit();else renderAll()}catch(e){}},0);
let chords=LS.get('chords',false),cmode=LS.get('cmode','normal')==='bass'?'bass':'normal',theme=LS.get('theme','dark'),sound=LS.get('sound',true),editing=false,readOnly=false;
let cur=state.songs[0]?state.songs[0].id:null;
const KC={intro:'--intro',couplet:'--couplet',prerefrain:'--prerefrain',refrain:'--refrain',pont:'--pont',tag:'--tag',fin:'--fin'};
const KL={intro:'Intro / instru',couplet:'Couplet',prerefrain:'Pré-refrain',refrain:'Refrain',pont:'Pont',tag:'Tag',fin:'Fin'};
const MARKS={none:'—',cresc:'on monte',descente:'on redescend',drop:'Breakdown : flèche affichée seulement (aucun son, aucun compte à rebours)',stop:'STOP',fill:'fill'};
// temps par mesure : 6/8, 9/8, 12/8 se battent à la noire pointée (2, 3, 4 temps).
// BPM = celui de la NOIRE, comme MultiTracks et tous les logiciels (Jo, 07.12.2026) : en 6/8, noire pointée = BPM × 2/3, croche = BPM × 2
const TERN=m=>{const[a,b]=String(m||'4/4').split('/').map(x=>parseInt(x));return b===8&&a%3===0&&a>3};
const QF=m=>TERN(m)?1.5:1; // durée d'un temps (noire pointée) en noires
const b2p=(bpm,m)=>60/bpm*QF(m),p2b=(per,qf)=>60/per*(qf||1);
const BPB=m=>{const[a,b]=String(m||'4/4').split('/').map(x=>parseInt(x));return b===8&&a%3===0&&a>3?a/3:(a||4)};
const KEYS=['C','C#','Db','D','Eb','E','F','F#','Gb','G','Ab','A','Bb','B'];
const WORD=v=>v<=0?'silence':v<=2?'très doux':v<=4?'doux':v<=6?'moyen':v<=8?'fort':'max';