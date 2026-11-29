// App MD — point d'entrée du processus principal (Electron).
// Rôles : démarrer le stockage, ouvrir la fenêtre, brancher les échanges avec les pages.
'use strict';
const path = require('path');
const { app, BrowserWindow, Menu } = require('electron');
const C = require('./config');
const { Store } = require('./store');
const { Windows } = require('./windows');
const { Updater } = require('./updater');
const { registerIpc } = require('./ipc');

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
  registerIpc({ store, windows, updater });
  appMenu();
  windows.create();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) windows.create(); });
});

app.on('before-quit', () => { if (store) store.flush(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
