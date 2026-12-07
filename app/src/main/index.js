// App MD — point d'entrée du processus principal (Electron).
// Rôles : démarrer le stockage, ouvrir la fenêtre, brancher les échanges avec les pages.
'use strict';
const path = require('path');
const { app, BrowserWindow, Menu, net, safeStorage, dialog } = require('electron');
const C = require('./config');
const { Store } = require('./store');
const { Windows } = require('./windows');
const { Updater } = require('./updater');
const { registerIpc, syncLibrary } = require('./ipc');
const { RemoteLibrary } = require('./remote');
const { LibServer } = require('./server');

// une seule instance : un deuxième lancement ramène la fenêtre existante
if (!app.requestSingleInstanceLock()) { app.quit(); }

let store;
const windows = new Windows();

function appMenu() {
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  } else Menu.setApplicationMenu(null);
}

app.on('second-instance', () => { const w = windows.main; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

app.whenReady().then(() => {
  store = new Store(C.DATA_DIR_OVERRIDE || path.join(app.getPath('userData'), 'MD')).init();
  store.dailyBackup();
  const updater = new Updater({ beforeInstall: () => store.flush() });
  const remote = new RemoteLibrary({ dir: store.dir, fetch: (u, o) => net.fetch(u, o), safeStorage });
  const srv = new LibServer({ fetch: (u, o) => net.fetch(u, o) });
  registerIpc({ store, windows, updater, remote, srv });
  appMenu();
  windows.create();
  // bibliothèque partagée : mise à jour en arrière-plan au démarrage, puis toutes les 6 h
  const sync = async () => { const r = await syncLibrary({ store, srv }); if (r.changed && windows.main) windows.main.webContents.send('lib:changed', r); };
  setTimeout(sync, 2500); setInterval(sync, 6 * 3600e3);
  autoUpdates(updater);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) windows.create(); });
});

// Mise à jour : popup automatique (Jo, 04.12.2026). Vérifié au démarrage puis toutes les heures.
// Jamais par-dessus la feuille MD (live possible) : la question attend le retour à l'accueil.
// quelques lignes de nouveautés dans le popup (le détail complet : « Voir les détails »)
function notesBrief(u) {
  const lines = []; for (const n of u.notes || []) for (const l of n.text.split(/\r?\n/)) { const t = l.replace(/^\s*[-*]\s*/, '').replace(/\*\*/g, '').trim(); if (t) lines.push(t.length > 110 ? t.slice(0, 107) + '…' : t); }
  if (!lines.length) return '';
  return '\n\nNouveautés :\n' + lines.slice(0, 5).map(t => '• ' + t).join('\n') + (lines.length > 5 ? `\n… et ${lines.length - 5} de plus (Voir les détails)` : '');
}
function autoUpdates(updater) {
  let pending = null, open = false; const asked = new Set();
  const onHome = () => { const w = windows.main; return !!w && !w.isDestroyed() && /[\\/]home[\\/]index\.html/i.test(decodeURIComponent(w.webContents.getURL())); };
  const ask = async () => {
    const u = pending; const w = windows.main;
    if (!u || open || updater.busy || asked.has(u.latest) || !onHome()) return;
    open = true; asked.add(u.latest);
    const mac = process.platform === 'darwin';
    const r = await dialog.showMessageBox(w, {
      type: 'info', title: 'Mise à jour de MD',
      message: `Nouvelle version ${u.latest} disponible`,
      detail: `Tu as la version ${u.current}.` + notesBrief(u) + (mac ? '\n\nAprès le téléchargement, glisse « MD » dans Applications (remplace l\'ancienne), puis rouvre l\'app.' : '\n\nL\'installeur s\'ouvre et l\'app se ferme toute seule.'),
      buttons: ['⬇︎ Installer maintenant', 'Plus tard', 'Voir les détails'], defaultId: 0, cancelId: 1, noLink: true
    }).catch(() => ({ response: 1 }));
    open = false;
    if (r.response === 0 && !w.isDestroyed() && !updater.busy) w.webContents.send('upd:install');
    else if (r.response === 2 && !w.isDestroyed()) w.webContents.send('upd:notes');
  };
  const check = async () => { const u = await updater.check(); if (u && !u.error && u.newer) { pending = u; ask(); } };
  if (windows.main) windows.main.webContents.on('did-finish-load', () => setTimeout(ask, 800));
  setTimeout(check, 4000); setInterval(check, 3600e3);
}

app.on('before-quit', () => { if (store) store.flush(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
