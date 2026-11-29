// Applique splitRepeats (de app.js) à la bibliothèque et à la setlist d'exemple
const fs=require('fs');const src=require('../build-sheet').sheetScript();
const m=src.match(/function splitRepeats\(st\)\{[\s\S]*?\n(?=function fixMeta)/);eval(m[0]);
const L=JSON.parse(fs.readFileSync('resources/defaults/bibliotheque.json','utf8'));let n=splitRepeats(L);L.version=3;fs.writeFileSync('resources/defaults/bibliotheque.json',JSON.stringify(L));
const E=JSON.parse(fs.readFileSync('resources/defaults/setlist-exemple.json','utf8'));n=splitRepeats(E.state)||n;fs.writeFileSync('resources/defaults/setlist-exemple.json',JSON.stringify(E));
const left=[...L.songs,...E.state.songs].flatMap(s=>s.sections.filter(q=>/×\d\s*$/.test(q.name)||typeof q.loop==='number'||/^\d+$/.test(String(q.loop||''))).map(q=>s.title+' / '+q.name));console.log('reste ×N :',left);
const j=E.state.songs.find(s=>s.id==='jesus');console.log(j.sections.map(q=>q.name+' '+q.bars+' | '+q.nash.replace(/\n/g,' / ')).join('\n'));
const a=E.state.songs.find(s=>s.id==='ahkj');console.log(a.sections.slice(-3).map(q=>q.name+' '+q.bars+' loop='+q.loop).join('\n'));
