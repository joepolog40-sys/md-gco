// Accueil de l'app MD : onglets et démarrage.
import { ctx, reloadLib, toast, loadLibCfg } from './core.js';
import { exploreState } from './explore.js';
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
// explications cachées (Jo, 06.12.2026) : tout est dans le tutoriel
try { localStorage.removeItem('md29:aide'); } catch (e) { /* rien */ }
Promise.all([loadSets(null, true), loadLibCfg()]).then(() => {
  // pas encore de bibliothèque connectée : on la choisit dans 🌐 Explorer
  if (!ctx.libCfg.conn || ctx.libCfg.gone) { ctx.lm = 'web'; setTab('lib'); if (ctx.libCfg.gone) toast('« ' + (ctx.libCfg.connName || ctx.libCfg.conn) + ' » n\'est plus disponible · connecte-toi à une autre bibliothèque (ou ＋ Code)'); } else setTab(ctx.tab);
  if (ctx.libCfg.conn) API.syncLib().then(async r => { if (r && r.disconnected) { await loadLibCfg(); reloadLib(); ctx.lm = 'web'; setTab('lib'); toast('« ' + (r.name || r.disconnected) + ' » n\'est plus disponible · connecte-toi à une autre bibliothèque (ou ＋ Code)'); return; } if (r && r.changed) { reloadLib(); if (ctx.tab === 'lib') renderLib(); refreshStatus(); } }).catch(() => {});
});
API.onLibChanged(async r => { if (r && r.disconnected) { await loadLibCfg(); reloadLib(); ctx.lm = 'web'; setTab('lib'); toast('« ' + (r.name || r.disconnected) + ' » n\'est plus disponible · connecte-toi à une autre bibliothèque (ou ＋ Code)'); return; } reloadLib(); if (ctx.tab === 'lib') renderLib(); refreshStatus(); toast(libMsg(r)); });


// retour sur la fenêtre : on relit la situation (bibliothèque connectée, droits, nouvelles bibliothèques)
let focusAt = 0;
window.addEventListener('focus', async () => {
  if (Date.now() - focusAt < 20000) return; focusAt = Date.now();
  const before = JSON.stringify(ctx.libCfg); await loadLibCfg();
  if (ctx.tab === 'lib') { if (ctx.lm === 'web' && !exploreState.lib) exploreState.libs = null; if (before !== JSON.stringify(ctx.libCfg)) reloadLib(); renderLib(); }
});
