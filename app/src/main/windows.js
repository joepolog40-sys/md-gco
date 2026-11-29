// Fenêtre principale : accueil (setlists + bibliothèque) ou feuille MD d'une setlist.
'use strict';
const path = require('path');
const { BrowserWindow, shell } = require('electron');
const C = require('./config');

const isWeb = url => /^https?:/i.test(url);

class Windows {
  constructor() { this.main = null; }

  create() {
    const win = new BrowserWindow({
      width: 1440, height: 920, minWidth: 900, minHeight: 600, backgroundColor: '#14161b', title: 'MD', icon: C.ICON,
      webPreferences: { preload: C.PRELOAD, contextIsolation: true, sandbox: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }
    });
    // liens externes : toujours dans le navigateur, jamais dans l'app
    win.webContents.setWindowOpenHandler(({ url }) => { if (isWeb(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (isWeb(url)) { e.preventDefault(); shell.openExternal(url); } });
    this.main = win;
    this.home();
    return win;
  }

  home() { this.main.loadFile(path.join(C.RENDERER_DIR, 'home', 'index.html')); }
  sheet(id) { this.main.loadFile(path.join(C.RENDERER_DIR, 'sheet', 'sheet.html'), { query: { sid: id } }); }
}

module.exports = { Windows };
