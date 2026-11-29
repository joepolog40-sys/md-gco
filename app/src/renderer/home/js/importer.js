// Import de fichiers (setlist, feuille MD, bibliothèque) et accès au dossier des données.
import { $, clone, ctx, norm, saveLib, toast } from './core.js';
import { loadSets, toLib } from './setlists.js';

$('#bFolder').onclick = () => API.openFolder();
$('#bImport').onclick = async () => {
  const res = await API.importFile(); let n = 0, last = null; const errs = [];
  for (const r of res) {
    if (r.error) { errs.push(r.file.split(/[\\/]/).pop() + ' : ' + r.error); continue; }
    if (r.kind === 'library') { let add = 0; r.songs.forEach(s => { if (!ctx.lib.songs.some(x => x.id === s.id)) { ctx.lib.songs.push(s); add++; } }); await saveLib(); toast(add + ' chant(s) ajouté(s) à la bibliothèque'); n++; continue; }
    const st = r.kind === 'setlist' ? r.setlist.state : r.state;
    // les chants inconnus rejoignent aussi la bibliothèque
    st.songs.forEach(s => { if (!s.libId) { const ex = ctx.lib.songs.find(x => norm(x.title) === norm(s.title)); if (ex) s.libId = ex.id; else { const c = toLib(s); ctx.lib.songs.push(c); s.libId = c.id; } } });
    await saveLib();
    const base = r.kind === 'setlist' ? Object.assign(clone(r.setlist), { id: undefined, topic: undefined }) : { name: r.name, date: '', state: st };
    const made = await API.create(base); last = made.id; n++;
  }
  if (last) await loadSets(last);
  if (errs.length) toast('Pas importé : ' + errs.join(' · ')); else if (n) toast('Import terminé');
};

