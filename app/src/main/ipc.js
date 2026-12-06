// Canaux entre les pages (preload) et le processus principal. Un canal = une action.
'use strict';
const { ipcMain, clipboard, shell, app } = require('electron');
const { importFiles, exportSetlist, exportLibrary } = require('./transfer');
const L = require('./libs');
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
  // ☁️ publier un chant de MA bibliothèque dans MA bibliothèque en ligne (demande GitHub préremplie, ou jeton)
  const publishMine = async (c, closes) => {
    const cfg = store.libCfg(); if (!cfg.mine) return { ok: false, error: 'pas de bibliothèque en ligne (Réglages → 🌐)' };
    const idx = await indexCached(); const e = L.findLib(idx, cfg.mine); if (!e) return { ok: false, error: 'bibliothèque en ligne introuvable' };
    const r0 = L.srcOf(c); const pubId = r0 && r0.lib === cfg.mine ? r0.id : c.id; const rev = Date.now();
    const pub = Object.assign(L.cleanSong(c, rev), { id: pubId });
    if (remote.hasToken() && !closes) {
      const r = await remote.publish(pub, e.path);
      if (r.ok) { store.adoptPublished(c.id, cfg.mine, pubId, r.song.rev); return { ok: true, mode: 'token' }; }
      if (!r.auth) return { ok: false, error: r.error };
    }
    shell.openExternal(L.reqLink(C.LIB_REPO, `${e.name} : publier « ${pub.title} »`, { t: 'song', lib: cfg.mine, song: pub, closes: closes || undefined }));
    store.adoptPublished(c.id, cfg.mine, pubId, rev); return { ok: true, mode: 'web' };
  };
  ipcMain.handle('lib:publishWeb', (e, song) => publishMine(song));

  // 🌐 bibliothèques en ligne
  let idxCache = null, idxAt = 0; const libCache = new Map();
  const indexCached = async (force) => {
    if (!force && idxCache && Date.now() - idxAt < 120000) return idxCache;
    const g = await remote.getIndex(); if (g.index) { idxCache = g.index; idxAt = Date.now(); store.setRef('_index', Object.assign({ songs: [] }, g.index)); }
    return idxCache || store.getRef('_index') || L.seedIndex({ songs: [] });
  };
  const libCached = async id => {
    const c = libCache.get(id); if (c && Date.now() - c.at < 300000) return c.lib;
    const e = L.findLib(await indexCached(), id); if (!e) return null;
    const g = await remote.getLib(e); if (g.lib) { libCache.set(id, { at: Date.now(), lib: g.lib }); return g.lib; }
    return store.getRef(id);
  };
  ipcMain.handle('libs:cfg', () => store.libCfg());
  ipcMain.handle('libs:setCfg', (e, c) => store.setLibCfg({ github: L.cleanLogin(c && c.github), mine: String((c && c.mine) || '') }));
  ipcMain.handle('libs:index', async (e, force) => { const idx = await indexCached(force); return { libs: idx.libs || [], offline: !idxCache }; });
  ipcMain.handle('libs:open', async (e, id) => { const lib = await libCached(id); return lib ? { songs: lib.songs, version: lib.version } : { error: 'bibliothèque indisponible (connexion ?)' }; });
  ipcMain.handle('libs:import', async (e, id, songId, verId) => {
    const lib = await libCached(id); const s = lib && lib.songs.find(x => x.id === songId); if (!s) return { ok: false, error: 'chant introuvable' };
    const ent = L.findLib(await indexCached(), id) || { name: id };
    store.setRef(id, lib); const r = store.importSong(id, ent.name, s, verId || null);
    return { ok: true, mode: r.mode, id: r.song.id };
  });
  ipcMain.handle('libs:new', (e, fiche) => { shell.openExternal(L.reqLink(C.LIB_REPO, 'Nouvelle bibliothèque : ' + String((fiche && fiche.name) || ''), { t: 'new', fiche: L.cleanFiche(fiche) })); return { ok: true }; });
  ipcMain.handle('libs:edit', (e, fiche, owners) => {
    const cfg = store.libCfg(); if (!cfg.mine) return { ok: false };
    shell.openExternal(L.reqLink(C.LIB_REPO, 'Fiche de bibliothèque : ' + cfg.mine, { t: 'edit', lib: cfg.mine, fiche: L.cleanFiche(fiche), owners: (owners || []).map(L.cleanLogin).filter(Boolean) })); return { ok: true };
  });
  ipcMain.handle('libs:suggest', async (e, song, note) => {
    const r = L.srcOf(song); if (!r) return { ok: false, error: 'chant perso : rien à proposer' };
    const ent = L.findLib(await indexCached(), r.lib) || { name: r.lib };
    shell.openExternal(L.reqLink(C.LIB_REPO, `Suggestion pour ${ent.name} : « ${song.title} »`, { t: 'suggest', lib: r.lib, song: Object.assign(L.cleanSong(song, Date.now()), { id: r.id }), note: String(note || '').slice(0, 500) }));
    return { ok: true };
  });
  ipcMain.handle('libs:suggestions', async () => {
    const cfg = store.libCfg(); if (!cfg.mine) return { list: [] };
    const g = await remote.suggestions(); if (g.error) return g;
    return { list: g.list.filter(x => x.lib === cfg.mine) };
  });
  ipcMain.handle('libs:accept', async (e, sug) => {
    // la suggestion remplace mon chant (ou s'ajoute) puis est publiée dans ma bibliothèque en ligne ; l'issue est fermée par l'action
    const cfg = store.libCfg(); const lib = store.getLibrary();
    let i = lib.songs.findIndex(s => { const r = L.srcOf(s); return r && r.lib === cfg.mine && r.id === sug.song.id; });
    const c = Object.assign({}, sug.song, { src: { lib: cfg.mine, id: sug.song.id } });
    if (i < 0) { c.id = lib.songs.some(s => s.id === c.id) ? c.id + '-' + Date.now().toString(36).slice(-4) : c.id; lib.songs.push(c); i = lib.songs.length - 1; }
    else { c.id = lib.songs[i].id; lib.songs[i] = c; }
    store.saveLibrary(lib);
    return publishMine(lib.songs[i], sug.n);
  });
  ipcMain.handle('libs:openIssue', (e, n) => { shell.openExternal(`https://github.com/${C.LIB_REPO}/issues/${+n}`); return true; });
  // feuille MD -> bibliothèque : différences avec la référence, puis enregistrement (et publication si admin)
  const findRef = (lib, song) => song && song.libId ? lib.songs.findIndex(x => x.id === song.libId) : -1;
  // identique à la référence partagée, modifié, ou chant perso (songs : chants de la bibliothèque, ou d'une setlist si setlist=true)
  ipcMain.handle('lib:status', (e, songs, setlist) => {
    const lib = setlist ? store.getLibrary() : null, byId = lib ? new Map(lib.songs.map(x => [x.id, x])) : null;
    return (songs || []).map(s => { const own = setlist ? byId.get(s.libId) : s; return refStatus(own ? store.refSongOf(own) : null, s, !!setlist); });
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
    const r = await publishMine(c);
    return Object.assign({ libId: c.id }, r);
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
/**
 * Met à jour ma bibliothèque depuis les bibliothèques en ligne qu'elle suit : celles d'où viennent mes chants
 * importés, et MA bibliothèque en ligne (ses nouveaux chants sont ajoutés).
 */
async function syncLibrary({ store, remote }) {
  const gi = await remote.getIndex(); if (gi.error) return { error: gi.error };
  store.setRef('_index', Object.assign({ songs: [] }, gi.index));
  const cfg = store.libCfg(), mine = cfg.mine;
  const ids = new Set(store.getLibrary().songs.map(s => (L.srcOf(s) || {}).lib).filter(Boolean)); if (mine) ids.add(mine);
  const tot = { changed: false, added: 0, updated: 0, proposed: 0 }; let err = null;
  for (const id of ids) {
    const e = L.findLib(gi.index, id); if (!e) continue;
    const g = await remote.getLib(e); if (g.error) { err = g.error; continue; }
    const r = store.applySource(id, g.lib, id === mine);
    if (r.changed) { tot.changed = true; tot.added += r.added; tot.updated += r.updated; tot.proposed += r.proposed; }
  }
  if (err && !tot.changed) return { error: err };
  return tot;
}

module.exports = { registerIpc, syncLibrary };
