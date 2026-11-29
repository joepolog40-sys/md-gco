// Fenêtre « Ajouter des chants » (piocher dans la bibliothèque).
import { $, ctx, esc, libFilter, toast } from './core.js';
import { fromLib, renderSetDetail, saveCur } from './setlists.js';

// ---------- choix des chants ----------
export function openPick() { $('#pick').hidden = false; $('#pickQ').value = ''; renderPick(); setTimeout(() => $('#pickQ').focus(), 30); }
export function renderPick() {
  const inSet = new Map(); ctx.cur.state.songs.forEach(s => s.libId && inSet.set(s.libId, (inSet.get(s.libId) || 0) + 1));
  $('#pickList').innerHTML = libFilter($('#pickQ').value).map(s => `<button class="pk${inSet.get(s.id) ? ' in' : ''}" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM · ${(s.sections || []).length} sect.</span>${inSet.get(s.id) ? '<em>✓ dans la setlist</em>' : ''}</button>`).join('') || '<p class="empty">Aucun chant trouvé.</p>';
  document.querySelectorAll('.pk').forEach(b => b.onclick = () => { const L = ctx.lib.songs.find(x => x.id === b.dataset.id); ctx.cur.state.songs.push(fromLib(L)); saveCur(); renderPick(); toast('« ' + L.title + ' » ajouté'); });
}
$('#pickQ').oninput = renderPick;
$('#pickX').onclick = () => { $('#pick').hidden = true; renderSetDetail(); };
$('#pick').onclick = e => { if (e.target.id === 'pick') $('#pickX').onclick(); };
