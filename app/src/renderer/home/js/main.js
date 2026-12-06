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
// explications cachées (Jo, 06.12.2026) : tout est dans le tutoriel
try { localStorage.removeItem('md29:aide'); } catch (e) { /* rien */ }
Promise.all([loadSets(), loadLibCfg()]).then(() => {
  // pas encore de bibliothèque connectée : on la choisit dans 🌐 Explorer
  if (!ctx.libCfg.conn) { ctx.lm = 'web'; setTab('lib'); } else setTab(ctx.tab);
  if (ctx.libCfg.conn) API.syncLib().then(r => { if (r && r.changed) { reloadLib(); if (ctx.tab === 'lib') renderLib(); refreshStatus(); } }).catch(() => {});
});
API.onLibChanged(r => { reloadLib(); if (ctx.tab === 'lib') renderLib(); refreshStatus(); toast(libMsg(r)); });

