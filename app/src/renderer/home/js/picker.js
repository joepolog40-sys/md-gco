// Fenêtre « Ajouter des chants » (piocher dans la bibliothèque).
import { $, ctx, esc, libFilter, toast, versionsOf, activeVer, defVer, switchVer } from './core.js';
import { fromLib, renderSetDetail, saveCur } from './setlists.js';

// ---------- choix des chants ----------
const pickVer = new Map(); // version choisie avant d'ajouter le chant
export function openPick() { $('#pick').hidden = false; $('#pickQ').value = ''; renderPick(); setTimeout(() => $('#pickQ').focus(), 30); }
export function renderPick() {
  const inSet = new Map(); ctx.cur.state.songs.forEach(s => s.libId && inSet.set(s.libId, (inSet.get(s.libId) || 0) + 1));
  const inVer = new Map(); ctx.cur.state.songs.forEach(s => s.libId && inVer.set(s.libId, activeVer(s)));
  $('#pickList').innerHTML = libFilter($('#pickQ').value).map(s => {
    const V = versionsOf(s), on = inSet.get(s.id), cur = on ? inVer.get(s.id) : (pickVer.get(s.id) || defVer(s));
    const chips = V.length > 1 ? `<span class="pkv">${V.map(v => `<i class="pvc${v.id === cur ? ' on' : ''}" data-pv="${esc(v.id)}" title="${esc(v.label)}${v.id === defVer(s) ? ' (★ par défaut)' : ''} — ${on ? 'utiliser cette structure dans la setlist' : 'choisir cette structure (clique ensuite sur le chant pour l\'ajouter)'}">${v.id === defVer(s) ? '★ ' : ''}${esc(v.label.split(' · ')[0])} · ${v.id === activeVer(s) ? (s.sections || []).length : (v.sections || []).length} sect.</i>`).join('')}</span>` : '';
    return `<div class="pk${on ? ' in' : ''}" data-id="${esc(s.id)}" role="button" tabindex="0"><b>${esc(s.title)}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM · ${(s.sections || []).length} sect.</span>${chips}${on ? '<em>✓ dans la setlist · clique pour retirer</em>' : ''}</div>`;
  }).join('') || '<p class="empty">Aucun chant trouvé.</p>';
  // puce de version : choisit seulement la version (le chant s'ajoute ensuite en cliquant dessus) ;
  // si le chant est déjà dans la setlist, sa structure change tout de suite
  document.querySelectorAll('.pvc').forEach(c => c.onclick = e => {
    e.stopPropagation(); const L = ctx.lib.songs.find(x => x.id === c.closest('.pk').dataset.id), songs = ctx.cur.state.songs;
    let x = null; songs.forEach(y => { if (y.libId === L.id) x = y; });
    if (x) { if (switchVer(x, c.dataset.pv)) { saveCur(); toast('« ' + L.title + ' » : ' + c.textContent.split(' · ')[0]); } }
    else pickVer.set(L.id, c.dataset.pv);
    renderPick();
  });
  document.querySelectorAll('.pk').forEach(b => b.onclick = () => {
    const L = ctx.lib.songs.find(x => x.id === b.dataset.id), songs = ctx.cur.state.songs;
    // 2e clic sur un chant déjà dans la setlist : on le retire (le dernier ajouté s'il y est plusieurs fois)
    let j = -1; songs.forEach((x, k) => { if (x.libId === L.id) j = k; });
    if (j >= 0) { songs.splice(j, 1); songs.forEach((x, k) => { x.n = k + 1; }); saveCur(); renderPick(); toast('« ' + L.title + ' » retiré'); return; }
    const n = fromLib(L), pv = pickVer.get(L.id); if (pv) switchVer(n, pv); // fromLib prend déjà la ★ version par défaut
    songs.push(n); saveCur(); renderPick(); toast('« ' + L.title + ' » ajouté' + (pv ? ' (' + (versionsOf(n).find(v => v.id === pv) || {}).label + ')' : ''));
  });
}
$('#pickQ').oninput = renderPick;
$('#pickX').onclick = () => { $('#pick').hidden = true; renderSetDetail(); };
$('#pick').onclick = e => { if (e.target.id === 'pick') $('#pickX').onclick(); };
