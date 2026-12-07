// Mises à jour : bande « nouvelle version », téléchargement et installation.
import { $, esc, toast, reloadLib } from './core.js';
import { renderLib, libMsg, refreshStatus } from './library.js';

// un seul téléchargement à la fois (bande, popup, « Voir les détails » : même chemin)
let installing = null;

export async function checkUpd(manual) {
  const b = $('#bUpd'); if (manual) { b.disabled = true; b.textContent = '⟳ Vérification…'; }
  const u = await API.updCheck(); b.disabled = false; b.textContent = '⟳ Mises à jour';
  const bar = $('#updBar');
  if (u.error) { if (manual) toast('Impossible de vérifier : ' + u.error); return; }
  $('#ver').textContent = 'v' + u.current;
  if (!u.newer) { bar.hidden = true; document.body.classList.remove('upd'); if (manual) toast('✓ Tu as la dernière version (' + u.current + ')'); return; }
  lastUpd = u;
  // téléchargement en cours : on ne touche pas à la bande (sinon le bouton redevient cliquable)
  if (installing) { bar.hidden = false; document.body.classList.add('upd'); return; }
  bar.hidden = false; document.body.classList.add('upd');
  bar.innerHTML = `<b>Nouvelle version ${esc(u.latest)}</b> <span>(tu as ${esc(u.current)})</span><button class="primary" id="updGo">⬇︎ Installer la mise à jour</button><button class="ghost" id="updNotes">Voir les détails</button><button class="ghost" id="updX" title="Plus tard">✕</button><span id="updP"></span>`;
  $('#updX').onclick = () => { bar.hidden = true; document.body.classList.remove('upd'); };
  $('#updNotes').onclick = () => showNotes(u);
  $('#updGo').onclick = install;
}

function install() {
  if (installing) return installing;
  const go = $('#updGo'); if (go) { go.disabled = true; go.textContent = 'Téléchargement… 0 %'; }
  const x = $('#updX'); if (x) x.disabled = true;
  installing = (async () => {
    const r = await API.updGet();
    const go = $('#updGo'), x = $('#updX');
    if (r.error) { installing = null; if (go) { go.disabled = false; go.textContent = '⬇︎ Réessayer'; } if (x) x.disabled = false; toast('Échec : ' + r.error); return; }
    if (go) go.textContent = '✓ Téléchargé';
    $('#updP').textContent = r.quit ? 'L\'installeur s\'ouvre, l\'app va se fermer…' : 'Glisse « MD » dans Applications (remplace l\'ancienne), puis rouvre l\'app. Fichier : ' + r.file.split(/[\\/]/).pop();
  })();
  return installing;
}

// « Voir les détails » : nouveautés et corrections de chaque version depuis la mienne (texte de NOUVEAUTES.md publié avec la release)
let lastUpd = null;
function inline(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
function showNotes(u) {
  u = u || lastUpd; if (!u) return;
  const box = $('#updInfo'), list = u.notes || [];
  $('#updInfoT').textContent = `Nouveautés · version ${u.latest} (tu as ${u.current})`;
  $('#updInfoB').innerHTML = (list.length ? list.map(n => `<h3>Version ${esc(n.version)}${n.date ? `<small>${new Date(n.date).toLocaleDateString('fr-CH')}</small>` : ''}</h3><ul>${
    n.text.split(/\r?\n/).map(l => l.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean).map(l => `<li>${inline(l)}</li>`).join('')}</ul>`).join('')
    : '<p class="muted">Pas de détail pour cette version.</p>') + '<p class="muted"><a href="#" id="updInfoPage">Page GitHub de la version</a></p>';
  $('#updInfoPage').onclick = e => { e.preventDefault(); API.updPage(); };
  $('#updInfoGo').hidden = !u.newer || !!installing;
  $('#updInfoGo').onclick = () => { box.hidden = true; if ($('#updGo')) install(); };
  $('#updInfoX').onclick = () => { box.hidden = true; };
  box.hidden = false;
}
if (API.onUpdNotes) API.onUpdNotes(async () => { if (!installing) await checkUpd(false); showNotes(); });
// « Installer maintenant » dans le popup : même chemin que le bouton de la bande
if (API.onUpdInstall) API.onUpdInstall(async () => { if (installing) return; await checkUpd(false); if ($('#updGo')) install(); });
API.onUpdProg(p => { const go = $('#updGo'); if (go && p < 1) go.textContent = 'Téléchargement… ' + Math.round(p * 100) + ' %'; });
$('#bUpd').onclick = async () => {
  checkUpd(true);
  // en même temps : bibliothèque partagée + indications ✓ Référence / ✎ Modifié
  const r = await API.syncLib(); if (r && !r.error) { if (r.changed) { reloadLib(); renderLib(); toast(libMsg(r)); } refreshStatus(); }
};
API.info().then(i => $('#ver').textContent = 'v' + i.version);
setTimeout(() => checkUpd(false), 1500); setInterval(() => checkUpd(false), 6 * 3600e3);
