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
  registerIpc({ store, windows, updater, remote });
  appMenu();
  windows.create();
  // bibliothèque partagée : mise à jour en arrière-plan au démarrage, puis toutes les 6 h
  const sync = async () => { const r = await syncLibrary({ store, remote }); if (r.changed && windows.main) windows.main.webContents.send('lib:changed', r); };
  setTimeout(sync, 2500); setInterval(sync, 6 * 3600e3);
  autoUpdates(updater);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) windows.create(); });
});

// Mise à jour : popup automatique (Jo, 04.12.2026). Vérifié au démarrage puis toutes les heures.
// Jamais par-dessus la feuille MD (live possible) : la question attend le retour à l'accueil.
function autoUpdates(updater) {
  let pending = null, open = false; const asked = new Set();
  const onHome = () => { const w = windows.main; return !!w && !w.isDestroyed() && /[\\/]home[\\/]index\.html/i.test(decodeURIComponent(w.webContents.getURL())); };
  const ask = async () => {
    const u = pending; const w = windows.main;
    if (!u || open || asked.has(u.latest) || !onHome()) return;
    open = true; asked.add(u.latest);
    const mac = process.platform === 'darwin';
    const r = await dialog.showMessageBox(w, {
      type: 'info', title: 'Mise à jour de MD',
      message: `Nouvelle version ${u.latest} disponible`,
      detail: `Tu as la version ${u.current}.` + (mac ? '\n\nAprès le téléchargement, glisse « MD » dans Applications (remplace l\'ancienne), puis rouvre l\'app.' : '\n\nL\'installeur s\'ouvre et l\'app se ferme toute seule.'),
      buttons: ['⬇︎ Installer maintenant', 'Plus tard', 'Voir les détails'], defaultId: 0, cancelId: 1, noLink: true
    }).catch(() => ({ response: 1 }));
    open = false;
    if (r.response === 0 && !w.isDestroyed()) w.webContents.send('upd:install');
    else if (r.response === 2) updater.openPage();
  };
  const check = async () => { const u = await updater.check(); if (u && !u.error && u.newer) { pending = u; ask(); } };
  if (windows.main) windows.main.webContents.on('did-finish-load', () => setTimeout(ask, 800));
  setTimeout(check, 4000); setInterval(check, 3600e3);
}

app.on('before-quit', () => { if (store) store.flush(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
