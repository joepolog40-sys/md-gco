// Canaux entre les pages (preload) et le processus principal. Un canal = une action.
'use strict';
const { ipcMain, clipboard, shell, app } = require('electron');
const { importFiles, exportSetlist, exportLibrary } = require('./transfer');
const { publishLink } = require('./library');
const { refDiff, refApply, refStatus } = require('./reference');
const { resetFromLib } = require('./reset');
const C = require('./config');

const isWeb = u => /^https?:/i.test(String(u || ''));

function registerIpc({ store, windows, updater, remote }) {
  const win = () => windows.main;

  // bibliothèque
  ipcMain.on('lib:get', e => { e.returnValue = store.getLibrary(); });
  ipcMain.handle('lib:save', (e, lib) => store.saveLibrary(lib));
  ipcMain.handle('lib:sync', () => syncLibrary({ store, remote }));
  ipcMain.handle('lib:publish', async (e, song) => {
    const r = await remote.publish(song); if (!r.ok) return r;
    store.adoptPublished(r.lib, r.song); return { ok: true, song: r.song, version: r.lib.version };
  });
  ipcMain.handle('lib:publishWeb', (e, song) => {
    const rev = Date.now();
    shell.openExternal(publishLink(song, C.LIB_REPO, rev));
    return { ok: true, rev };
  });
  // feuille MD -> bibliothèque : différences avec la référence, puis enregistrement (et publication si admin)
  const findRef = (lib, song) => song && song.libId ? lib.songs.findIndex(x => x.id === song.libId) : -1;
  // identique à la référence partagée, modifié, ou chant perso (songs : chants de la bibliothèque, ou d'une setlist si setlist=true)
  ipcMain.handle('lib:status', (e, songs, setlist) => {
    const ref = store.getReference(), by = new Map((ref.songs || []).map(x => [x.id, x]));
    return (songs || []).map(s => refStatus(by.get(setlist ? s.libId : s.id) || null, s, !!setlist));
  });
  ipcMain.handle('lib:refDiff', (e, song) => {
    const lib = store.getLibrary(); const i = findRef(lib, song);
    return { exists: i >= 0, title: i >= 0 ? lib.songs[i].title : song.title, edited: i >= 0 && !!lib.songs[i].edited, items: refDiff(i >= 0 ? lib.songs[i] : null, song) };
  });
  ipcMain.handle('lib:toRef', async (e, song, ids, publish) => {
    const lib = store.getLibrary(); if (!Array.isArray(lib.songs)) lib.songs = [];
    const i = findRef(lib, song);
    const slug = String(song.title || 'chant').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 34);
    const libId = i >= 0 ? lib.songs[i].id : 'lib-' + slug + '-' + Date.now().toString(36).slice(-4);
    const c = refApply(i >= 0 ? lib.songs[i] : null, song, ids, libId);
    if (i >= 0) lib.songs[i] = c; else lib.songs.push(c);
    lib.deleted = (lib.deleted || []).filter(id => id !== c.id);
    store.saveLibrary(lib);
    if (!publish) return { ok: true, libId: c.id, mode: 'local' };
    if (remote.hasToken()) {
      const r = await remote.publish(c);
      if (r.ok) { store.adoptPublished(r.lib, r.song); return { ok: true, libId: c.id, mode: 'token' }; }
      if (!r.auth) return { ok: false, libId: c.id, error: r.error };
      // jeton refusé ou expiré : on passe par la demande GitHub préremplie, comme sans jeton
      const rev = Date.now(); shell.openExternal(publishLink(c, C.LIB_REPO, rev));
      c.rev = rev; delete c.edited; store.saveLibrary(lib);
      return { ok: true, libId: c.id, mode: 'web', tokenBad: r.error, cleared: !!r.cleared };
    }
    const rev = Date.now(); shell.openExternal(publishLink(c, C.LIB_REPO, rev));
    c.rev = rev; delete c.edited; store.saveLibrary(lib);
    return { ok: true, libId: c.id, mode: 'web' };
  });
  // feuille MD : remettre un chant depuis la bibliothèque (chant trouvé par libId, sinon par titre)
  const findLib = (lib, song) => {
    let L = song.libId && lib.songs.find(x => x.id === song.libId);
    if (!L) { const n = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); L = lib.songs.find(x => n(x.title) === n(song.title) || (x.orig && n(x.orig) === n(song.orig || song.title))); }
    return L || null;
  };
  ipcMain.handle('lib:resetInfo', (e, song) => {
    const L = findLib(store.getLibrary(), song); if (!L) return { found: false };
    const V = Array.isArray(L.versions) && L.versions.length ? L.versions : [{ id: L.ver || 'pc', label: 'Version de base', sections: null }];
    const dv = L.def && V.some(v => v.id === L.def) ? L.def : (L.ver || V[0].id);
    return { found: true, libId: L.id, title: L.title, key: L.key, bpm: L.bpm, ver: dv,
      versions: V.map(v => ({ id: v.id, label: v.label, n: (v.id === (L.ver || V[0].id) ? L.sections : v.sections || []).length })) };
  });
  ipcMain.handle('lib:reset', (e, song, verId, keep) => {
    const L = findLib(store.getLibrary(), song); if (!L) return { ok: false, error: 'chant introuvable dans la bibliothèque' };
    return { ok: true, song: resetFromLib(song, L, verId, keep) };
  });
  ipcMain.handle('admin:hasToken', () => remote.hasToken());
  ipcMain.handle('admin:setToken', (e, t) => remote.setToken(t));
  ipcMain.handle('admin:clearToken', () => remote.clearToken());

  // setlists
  ipcMain.handle('sl:list', () => store.listSetlists());
  ipcMain.on('sl:get', (e, id) => { e.returnValue = store.getSetlist(id); });
  ipcMain.handle('sl:save', (e, s) => store.saveSetlist(s));
  ipcMain.handle('sl:new', (e, base) => store.createSetlist(base));
  ipcMain.handle('sl:delete', (e, id) => store.trashSetlist(id));

  // feuille MD
  ipcMain.on('cfg', (e, id) => { e.returnValue = store.sheetConfig(id); });
  ipcMain.on('viewerUrl', (e, id) => { e.returnValue = store.viewerUrl(id); });
  ipcMain.on('sheet:save', (e, id, state) => store.queueSheetSave(id, state));

  // navigation
  ipcMain.on('go:home', () => { store.flush(); windows.home(); });
  ipcMain.on('go:sheet', (e, id) => windows.sheet(id));

  // système
  ipcMain.on('copy', (e, t) => clipboard.writeText(String(t || '')));
  ipcMain.handle('open:folder', () => shell.openPath(store.dir));
  ipcMain.handle('open:url', (e, u) => { if (isWeb(u)) shell.openExternal(u); });
  ipcMain.handle('info', () => ({ dir: store.dir, version: app.getVersion() }));

  // fichiers
  ipcMain.handle('export:setlist', (e, id) => exportSetlist(win(), store.getSetlist(id)));
  ipcMain.handle('export:library', () => exportLibrary(win(), store.getLibrary()));
  ipcMain.handle('import:file', () => importFiles(win()));

  // mises à jour
  ipcMain.handle('upd:check', () => updater.check());
  ipcMain.handle('upd:get', e => updater.download(p => e.sender.send('upd:prog', p)));
  ipcMain.handle('upd:page', () => updater.openPage());
}

/** Récupère la bibliothèque partagée et l'applique. @returns {{error?:string, changed?:boolean, added?:number, updated?:number, proposed?:number, version?:number}} */
async function syncLibrary({ store, remote }) {
  const g = await remote.get(); if (g.error) return { error: g.error };
  const r = store.applyRemoteLibrary(g.lib);
  return { changed: r.changed, added: r.added, updated: r.updated, proposed: r.proposed, version: g.lib.version };
}

module.exports = { registerIpc, syncLibrary };
