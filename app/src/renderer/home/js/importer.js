// Import de fichiers (setlist, feuille MD, bibliothèque) et accès au dossier des données.
import { $, clone, ctx, norm, saveLib, toast, isAdmin, rid, slug, versionsOf, activeVer } from './core.js';
import { loadSets, toLib } from './setlists.js';
import { renderLib } from './library.js';

// ---------- un chant (.mdsong) ----------
const asNew = x => Object.assign(x, { edited: true, isNew: true });
const versList = x => versionsOf(x).map(v => ({ label: v.label, sections: clone(v.id === activeVer(x) ? x.sections : (v.sections || [])), dur: v.id === activeVer(x) ? x.dur : v.dur }));
function askExisting(ex, x) {
  return new Promise(res => { const m = $('#songImp'); $('#songImpT').textContent = '« ' + ex.title + ' » existe déjà'; m.hidden = false;
    const end = v => { m.hidden = true; res(v); };
    $('#songImpVer').onclick = () => end('ver'); $('#songImpRep').onclick = () => end('rep'); $('#songImpNew').onclick = () => end('new'); $('#songImpX').onclick = () => end(null); });
}
async function importSong(x) {
  if (!isAdmin()) { toast('Connecte-toi à une bibliothèque que tu peux modifier'); return false; }
  x = clone(x); const ex = ctx.lib.songs.find(y => y.id === x.id) || ctx.lib.songs.find(y => norm(y.title) === norm(x.title));
  if (!ex) { if (ctx.lib.songs.some(y => y.id === x.id)) x.id = 'lib-' + slug(x.title) + '-' + rid(); ctx.lib.songs.push(asNew(x)); ctx.song = x; toast('＋ « ' + x.title + ' »'); return true; }
  const how = await askExisting(ex, x); if (!how) return false;
  if (!ex.edited) ex.baseRev = ex.rev || 0;
  if (how === 'rep') { const i = ctx.lib.songs.indexOf(ex); const keep = { id: ex.id, rev: ex.rev, baseRev: ex.baseRev, isNew: ex.isNew }; const n = Object.assign(x, keep, { edited: true }); if (!n.isNew) delete n.isNew; ctx.lib.songs[i] = n; ctx.song = n; toast('⟲ « ' + ex.title + ' » remplacé'); return true; }
  if (how === 'new') { x.id = 'lib-' + slug(x.title) + '-' + rid(); x.title = x.title + ' (importé)'; ctx.lib.songs.push(asNew(x)); ctx.song = x; toast('＋ « ' + x.title + ' »'); return true; }
  const V = versionsOf(ex); ex.versions = V; if (!ex.def) ex.def = activeVer(ex);
  for (const v of versList(x)) V.push({ id: 'v' + Date.now().toString(36) + rid().slice(0, 3), label: v.label + ' (importée)', sections: v.sections, ...(v.dur !== undefined ? { dur: v.dur } : {}) });
  ex.edited = true; ctx.song = ex; toast('＋ ' + versList(x).length + ' version(s) dans « ' + ex.title + ' »'); return true;
}

$('#bFolder').onclick = () => API.openFolder();
$('#bImport').onclick = async () => {
  const res = await API.importFile(); let n = 0, last = null; const errs = [];
  for (const r of res) {
    if (r.error) { errs.push(r.file.split(/[\\/]/).pop() + ' : ' + r.error); continue; }
    if (r.kind === 'song') { if (await importSong(r.song)) { await saveLib(); ctx.lm = 'mine'; const tb = document.querySelector('.tabs [data-tab="lib"]'); if (tb) tb.click(); else renderLib(); n++; } continue; }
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

