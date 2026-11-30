// Fenêtre « Ajouter des chants » (piocher dans la bibliothèque).
import { $, ctx, esc, libFilter, toast } from './core.js';
import { fromLib, renderSetDetail, saveCur } from './setlists.js';

// ---------- choix des chants ----------
export function openPick() { $('#pick').hidden = false; $('#pickQ').value = ''; renderPick(); setTimeout(() => $('#pickQ').focus(), 30); }
export function renderPick() {
  const inSet = new Map(); ctx.cur.state.songs.forEach(s => s.libId && inSet.set(s.libId, (inSet.get(s.libId) || 0) + 1));
  $('#pickList').innerHTML = libFilter($('#pickQ').value).map(s => `<button class="pk${inSet.get(s.id) ? ' in' : ''}" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM · ${(s.sections || []).length} sect.</span>${inSet.get(s.id) ? '<em>✓ dans la setlist · clique pour retirer</em>' : ''}</button>`).join('') || '<p class="empty">Aucun chant trouvé.</p>';
  document.querySelectorAll('.pk').forEach(b => b.onclick = () => {
    const L = ctx.lib.songs.find(x => x.id === b.dataset.id), songs = ctx.cur.state.songs;
    // 2e clic sur un chant déjà dans la setlist : on le retire (le dernier ajouté s'il y est plusieurs fois)
    let j = -1; songs.forEach((x, k) => { if (x.libId === L.id) j = k; });
    if (j >= 0) { songs.splice(j, 1); songs.forEach((x, k) => { x.n = k + 1; }); saveCur(); renderPick(); toast('« ' + L.title + ' » retiré'); return; }
    songs.push(fromLib(L)); saveCur(); renderPick(); toast('« ' + L.title + ' » ajouté');
  });
}
$('#pickQ').oninput = renderPick;
$('#pickX').onclick = () => { $('#pick').hidden = true; renderSetDetail(); };
$('#pick').onclick = e => { if (e.target.id === 'pick') $('#pickX').onclick(); };
