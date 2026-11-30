// App MD — point d'entrée du processus principal (Electron).
// Rôles : démarrer le stockage, ouvrir la fenêtre, brancher les échanges avec les pages.
'use strict';
const path = require('path');
const { app, BrowserWindow, Menu, net, safeStorage } = require('electron');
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
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) windows.create(); });
});

app.on('before-quit', () => { if (store) store.flush(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
