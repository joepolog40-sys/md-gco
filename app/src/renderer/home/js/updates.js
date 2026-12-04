// Mises à jour : bande « nouvelle version », téléchargement et installation.
import { $, esc, toast, reloadLib } from './core.js';
import { renderLib, libMsg, refreshStatus } from './library.js';

export async function checkUpd(manual) {
  const b = $('#bUpd'); if (manual) { b.disabled = true; b.textContent = '⟳ Vérification…'; }
  const u = await API.updCheck(); b.disabled = false; b.textContent = '⟳ Mises à jour';
  const bar = $('#updBar');
  if (u.error) { if (manual) toast('Impossible de vérifier : ' + u.error); return; }
  $('#ver').textContent = 'v' + u.current;
  if (!u.newer) { bar.hidden = true; document.body.classList.remove('upd'); if (manual) toast('✓ Tu as la dernière version (' + u.current + ')'); return; }
  bar.hidden = false; document.body.classList.add('upd');
  bar.innerHTML = `<b>Nouvelle version ${esc(u.latest)}</b> <span>(tu as ${esc(u.current)})</span><button class="primary" id="updGo">⬇︎ Installer la mise à jour</button><button class="ghost" id="updNotes">Voir les détails</button><button class="ghost" id="updX" title="Plus tard">✕</button><span id="updP"></span>`;
  $('#updX').onclick = () => { bar.hidden = true; document.body.classList.remove('upd'); };
  $('#updNotes').onclick = () => API.updPage();
  $('#updGo').onclick = async () => {
    const go = $('#updGo'); go.disabled = true; go.textContent = 'Téléchargement… 0 %';
    const r = await API.updGet();
    if (r.error) { go.disabled = false; go.textContent = '⬇︎ Réessayer'; toast('Échec : ' + r.error); return; }
    go.textContent = '✓ Téléchargé';
    $('#updP').textContent = r.quit ? 'L\'installeur s\'ouvre, l\'app va se fermer…' : 'Glisse « MD » dans Applications (remplace l\'ancienne), puis rouvre l\'app. Fichier : ' + r.file.split(/[\\/]/).pop();
  };
}
// « Installer maintenant » dans le popup : même chemin que le bouton de la bande
if (API.onUpdInstall) API.onUpdInstall(async () => { await checkUpd(false); const go = $('#updGo'); if (go && !go.disabled) go.click(); });
API.onUpdProg(p => { const go = $('#updGo'); if (go && p < 1) go.textContent = 'Téléchargement… ' + Math.round(p * 100) + ' %'; });
$('#bUpd').onclick = async () => {
  checkUpd(true);
  // en même temps : bibliothèque partagée + indications ✓ Référence / ✎ Modifié
  const r = await API.syncLib(); if (r && !r.error) { if (r.changed) { reloadLib(); renderLib(); toast(libMsg(r)); } refreshStatus(); }
};
API.info().then(i => $('#ver').textContent = 'v' + i.version);
setTimeout(() => checkUpd(false), 1500); setInterval(() => checkUpd(false), 6 * 3600e3);
