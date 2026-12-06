// Accueil de l'app MD : onglets et démarrage.
import { ctx, reloadLib, toast, loadLibCfg } from './core.js';
import { loadSets, renderSets } from './setlists.js';
import { renderLib, libMsg, refreshStatus } from './library.js';
import { renderSettings } from './settings.js';
import { renderTuto } from './tuto.js';
import './importer.js';  // boutons Importer / Dossier
import './updates.js';   // vérification des mises à jour

export function setTab(t) {
  ctx.tab = t; localStorage.setItem('home:tab', t);
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  if (t === 'lib') renderLib(); else if (t === 'settings') renderSettings(); else if (t === 'tuto') renderTuto(); else renderSets();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
// ❓ aide optionnelle (Jo, 06.12.2026) : les petites explications ne s'affichent que si elle est activée (même réglage que la feuille MD)
const aideOn = () => { try { return JSON.parse(localStorage.getItem('md29:aide') || 'false'); } catch (e) { return false; } };
export function aideApply() { document.body.classList.toggle('aide', aideOn()); const b = document.getElementById('bAide'); if (b) b.classList.toggle('on', aideOn()); const c = document.getElementById('sAide'); if (c) c.checked = aideOn(); }
document.getElementById('bAide').onclick = () => { localStorage.setItem('md29:aide', JSON.stringify(!aideOn())); aideApply(); toast(aideOn() ? '❓ Aide affichée' : 'Aide masquée'); };
window.addEventListener('storage', e => { if (e.key === 'md29:aide') aideApply(); });
aideApply();
Promise.all([loadSets(), loadLibCfg()]).then(() => setTab(ctx.tab));
API.onLibChanged(r => { reloadLib(); if (ctx.tab === 'lib') renderLib(); refreshStatus(); toast(libMsg(r)); });

