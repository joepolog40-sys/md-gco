// ---------- helpers ----------
const get=(p)=>p.split('.').reduce((o,k)=>o==null?o:o[k],state);
function setP(p,v){const ks=p.split('.');const last=ks.pop();const o=ks.reduce((o,k)=>o[k],state);o[last]=v}
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isNaN(n)?0:n};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));