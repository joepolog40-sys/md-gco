// Fenêtre « Ajouter des chants » (piocher dans la bibliothèque).
import { $, ctx, esc, libFilter, toast, versionsOf, activeVer, switchVer } from './core.js';
import { fromLib, renderSetDetail, saveCur } from './setlists.js';

// ---------- choix des chants ----------
export function openPick() { $('#pick').hidden = false; $('#pickQ').value = ''; renderPick(); setTimeout(() => $('#pickQ').focus(), 30); }
export function renderPick() {
  const inSet = new Map(); ctx.cur.state.songs.forEach(s => s.libId && inSet.set(s.libId, (inSet.get(s.libId) || 0) + 1));
  const inVer = new Map(); ctx.cur.state.songs.forEach(s => s.libId && inVer.set(s.libId, activeVer(s)));
  $('#pickList').innerHTML = libFilter($('#pickQ').value).map(s => {
    const V = versionsOf(s), on = inSet.get(s.id), cur = on ? inVer.get(s.id) : activeVer(s);
    const chips = V.length > 1 ? `<span class="pkv">${V.map(v => `<i class="pvc${v.id === cur ? ' on' : ''}" data-pv="${esc(v.id)}" title="${esc(v.label)} — ${on ? 'utiliser cette structure dans la setlist' : 'ajouter le chant avec cette structure'}">${esc(v.label.split(' · ')[0])} · ${v.id === activeVer(s) ? (s.sections || []).length : (v.sections || []).length} sect.</i>`).join('')}</span>` : '';
    return `<div class="pk${on ? ' in' : ''}" data-id="${esc(s.id)}" role="button" tabindex="0"><b>${esc(s.title)}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM · ${(s.sections || []).length} sect.</span>${chips}${on ? '<em>✓ dans la setlist · clique pour retirer</em>' : ''}</div>`;
  }).join('') || '<p class="empty">Aucun chant trouvé.</p>';
  document.querySelectorAll('.pvc').forEach(c => c.onclick = e => {
    e.stopPropagation(); const L = ctx.lib.songs.find(x => x.id === c.closest('.pk').dataset.id), songs = ctx.cur.state.songs;
    let x = null; songs.forEach(y => { if (y.libId === L.id) x = y; });
    if (x) { if (switchVer(x, c.dataset.pv)) { saveCur(); toast('« ' + L.title + ' » : ' + c.textContent.split(' · ')[0]); } }
    else { const n = fromLib(L); switchVer(n, c.dataset.pv); songs.push(n); saveCur(); toast('« ' + L.title + ' » ajouté (' + c.textContent.split(' · ')[0] + ')'); }
    renderPick();
  });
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
