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
  const knownOf = cfg => (Array.isArray(cfg.known) ? Object.fromEntries(cfg.known.map(id => [id, ''])) : Object.assign({}, cfg.known));
  // 🌐 bibliothèques en ligne (1.15 : on est toujours connecté à UNE bibliothèque)
  let idxCache = null, idxAt = 0; const libCache = new Map();
  const indexCached = async (force) => {
    if (!force && idxCache && Date.now() - idxAt < 15000) return idxCache;
    const g = await remote.getIndex(); if (g.index) { idxCache = g.index; idxAt = Date.now(); store.setRef('_index', Object.assign({ songs: [] }, g.index)); }
    return idxCache || store.getRef('_index') || L.seedIndex({ songs: [] });
  };
  const libCached = async (id, force) => {
    if (id === '_mes') return store.getMine();
    const c = libCache.get(id); if (!force && c && Date.now() - c.at < 60000) return c.lib;
    const e = L.findLib(await indexCached(), id); if (!e) return null;
    const g = await remote.getLib(e); if (g.lib) { libCache.set(id, { at: Date.now(), lib: g.lib }); return g.lib; }
    return store.getRef(id);
  };
  /** Ma situation : compte, bibliothèque connectée, droit de la modifier. */
  const status = async () => {
    let cfg = store.libCfg();
    if (cfg.conn === undefined) {
      // première fois : avoir la copie de la future bibliothèque connectée avant de trier mes chants
      const lib = store.getLibrary(); const cand = cfg.mine || (lib.songs.some(x => L.srcOf(x) && L.srcOf(x).lib === L.GCO.id) ? L.GCO.id : '');
      if (cand && !store.getRef(cand)) { const r = await libCached(cand); if (!r) return { github: cfg.github, conn: undefined, canEdit: false, offline: true }; store.setRef(cand, r); }
      cfg = store.ensureConn();
    }
    const idx = await indexCached(); const e = cfg.conn ? L.findLib(idx, cfg.conn) : null;
    const seen = e && L.canSee(e, cfg.github, cfg.conn, knownOf(cfg));
    return { github: cfg.github || '', conn: cfg.conn || '', connName: e ? e.name : cfg.conn || '', canEdit: !!(e && cfg.github && L.isOwner(e, cfg.github)), owners: e ? e.owners : [], gone: !!(cfg.conn && idxCache && !seen), closed: !!(e && e.closed), shared: !!(e && e.shareHash) };
  };
  const pubLinks = (e, batches) => { batches.forEach((b, i) => shell.openExternal(L.reqLink(C.LIB_REPO, `${e.name} : publier ${b.songs.length} chant(s)${batches.length > 1 ? ` (${i + 1}/${batches.length})` : ''}`, b))); };
  /** ☁️ Publier (tout, ou une liste de chants) dans la bibliothèque connectée. */
  const publish = async (onlyIds, closes) => {
    const st = await status(); if (!st.canEdit) return { ok: false, error: 'pas autorisé à modifier cette bibliothèque' };
    const e = L.findLib(await indexCached(), st.conn); const P = L.pendingOf(store.getLibrary());
    const songs = onlyIds ? P.songs.filter(x => onlyIds.includes(x.id)) : P.songs; const del = onlyIds ? [] : P.del;
    if (!songs.length && !del.length) return { ok: true, mode: 'none', n: 0 };
    const rev = Date.now();
    if (remote.hasToken() && !closes) {
      const r = await remote.publishBatch({ songs, del }, e.path);
      if (r.ok) { store.markPublished(songs.map(x => x.id), del, r.rev); return { ok: true, mode: 'token', n: songs.length + del.length }; }
      if (!r.auth) return { ok: false, error: r.error };
    }
    const B = L.packBatches(st.conn, songs, del, 7000, rev); if (closes && B.length) B[B.length - 1].closes = closes;
    pubLinks(e, B); store.markPublished(songs.map(x => x.id), del, rev);
    return { ok: true, mode: 'web', n: songs.length + del.length, tabs: B.length };
  };
  ipcMain.handle('lib:publishWeb', async (e, song) => { const lib = store.getLibrary(); const i = lib.songs.findIndex(x => x.id === song.id); if (i >= 0 && !lib.songs[i].edited) { lib.songs[i].edited = true; store.saveLibrary(lib); } return publish([song.id]); });
  ipcMain.handle('libs:publishAll', () => publish(null));
  ipcMain.handle('libs:cfg', () => status());
  ipcMain.handle('libs:setCfg', async (e, c) => { const n = {}; if (c && 'github' in c) n.github = L.cleanLogin(c.github); if (c && 'mine' in c) n.mine = String(c.mine || ''); if (c && 'conn' in c) n.conn = String(c.conn || ''); store.setLibCfg(n); return status(); });
  ipcMain.handle('libs:index', async (e, force) => {
    const idx = await indexCached(force); const m = store.getMine(); const cfg = store.libCfg(); const codes = cfg.codes || {};
    const libs = L.visibleLibs(idx, cfg.github, cfg.conn, knownOf(cfg)).map(l => {
      const own = cfg.github && L.isOwner(l, cfg.github); if (!own) return Object.assign({}, l, { shares: undefined, shareHash: undefined });
      const on = L.sharesOf(l).map(x => ({ h: x.h, n: x.n, code: codes[x.h] || '' }));
      const pend = ((cfg.pendAcc || {})[l.id] || []).filter(p => !on.some(x => x.h === p.h)).map(p => ({ h: p.h, n: p.n, code: codes[p.h] || '', wait: true }));
      return Object.assign({}, l, { access: on.concat(pend), legacy: !l.renewed && !l.closed });
    });
    return { libs, offline: !idxCache, mes: m.songs.length };
  });
  // 🔗 partage par code : seule l'empreinte du code est en ligne
  ipcMain.handle('libs:addCode', async (e, code) => {
    const h = L.shareHash(code); const idx = await indexCached(true); const l = (idx.libs || []).find(x => L.sharesOf(x).some(y => y.h === h));
    if (!L.normCode(code) || !l) return { ok: false };
    const cfg = store.libCfg(); store.setLibCfg({ known: Object.assign(knownOf(cfg), { [l.id]: h }), codes: Object.assign({}, cfg.codes, { [h]: L.normCode(code).replace(/^(.{4})/, '$1-') }) });
    return { ok: true, id: l.id, name: l.name };
  });
  // 🔗 accès par personne : add (nom) → nouveau code ; del (empreinte) ; legacy → couper ceux d'avant le partage ; close → plus personne
  ipcMain.handle('libs:access', async (e, act, arg) => {
    const st = await status(); if (!st.canEdit) return { ok: false };
    const cfg = store.libCfg(); const t = { t: 'edit', lib: st.conn, fiche: {} }; let code = '', title;
    if (act === 'add') {
      code = L.shareCode(); const h = L.shareHash(code); const n = String(arg || '').trim().slice(0, 40) || '?';
      const pend = Object.assign({}, cfg.pendAcc); pend[st.conn] = (pend[st.conn] || []).concat([{ h, n }]);
      store.setLibCfg({ codes: Object.assign({}, cfg.codes, { [h]: code }), pendAcc: pend }); clipboard.writeText(code);
      t.addShare = { h, n }; title = `Accès à ${st.connName} : ${n}`;
    } else if (act === 'del') {
      t.delShare = String(arg || ''); const pend = Object.assign({}, cfg.pendAcc); pend[st.conn] = (pend[st.conn] || []).filter(p => p.h !== t.delShare); store.setLibCfg({ pendAcc: pend });
      title = `Retirer un accès à ${st.connName}`;
    } else if (act === 'legacy') { t.cutLegacy = true; title = `Retirer l'accès aux anciens connectés : ${st.connName}`; }
    else if (act === 'close') { t.close = true; title = `Ne plus partager : ${st.connName}`; const pend = Object.assign({}, cfg.pendAcc); pend[st.conn] = []; store.setLibCfg({ pendAcc: pend }); }
    else return { ok: false };
    shell.openExternal(L.reqLink(C.LIB_REPO, title, t));
    return { ok: true, code };
  });
  ipcMain.handle('libs:copy', (e, c) => { clipboard.writeText(String(c || '')); return true; });
  ipcMain.handle('libs:open', async (e, id) => { const lib = await libCached(id); return lib ? { songs: lib.songs, version: lib.version } : { error: 'bibliothèque indisponible (connexion ?)' }; });
  ipcMain.handle('libs:connect', async (e, id, carry) => {
    const lib = await libCached(id, true); if (!lib) return { ok: false, error: 'bibliothèque indisponible (connexion ?)' };
    const r = store.connect(id, lib, !!carry); const cfg = store.libCfg(); const K = knownOf(cfg); if (K[id] === undefined) K[id] = ''; store.setLibCfg({ known: K }); return Object.assign(r, await status());
  });
  ipcMain.handle('libs:import', async (e, id, songId, verId) => {
    const st = await status(); if (!st.canEdit) return { ok: false, error: 'connecte-toi à une bibliothèque que tu peux modifier' };
    const lib = await libCached(id); const s = lib && lib.songs.find(x => x.id === songId); if (!s) return { ok: false, error: 'chant introuvable' };
    const ent = id === '_mes' ? { name: 'Mes anciens chants' } : L.findLib(await indexCached(), id) || { name: id };
    const r = store.importPending(id, ent.name, s, verId || null);
    return { ok: true, mode: r.mode, id: r.song.id };
  });
  ipcMain.handle('libs:new', (e, fiche) => { shell.openExternal(L.reqLink(C.LIB_REPO, 'Nouvelle bibliothèque : ' + String((fiche && fiche.name) || ''), { t: 'new', fiche: L.cleanFiche(fiche) })); return { ok: true }; });
  ipcMain.handle('libs:edit', async (e, fiche, owners) => {
    const st = await status(); if (!st.canEdit) return { ok: false };
    shell.openExternal(L.reqLink(C.LIB_REPO, 'Fiche de bibliothèque : ' + st.connName, { t: 'edit', lib: st.conn, fiche: L.cleanFiche(fiche), owners: (owners || []).map(L.cleanLogin).filter(Boolean) })); return { ok: true };
  });
  ipcMain.handle('libs:drop', async () => {
    const st = await status(); if (!st.canEdit || st.conn === L.GCO.id) return { ok: false };
    shell.openExternal(L.reqLink(C.LIB_REPO, 'Supprimer la bibliothèque : ' + st.connName, { t: 'drop', lib: st.conn })); return { ok: true };
  });
  const suggest = async (song, note, libId) => {
    const ent = L.findLib(await indexCached(), libId) || { name: libId };
    shell.openExternal(L.reqLink(C.LIB_REPO, `Suggestion pour ${ent.name} : « ${song.title} »`, { t: 'suggest', lib: libId, song: L.cleanSong(song, Date.now()), note: String(note || '').slice(0, 500) }));
    return { ok: true, mode: 'suggest' };
  };
  ipcMain.handle('libs:suggest', async (e, song, note) => { const st = await status(); return st.conn ? suggest(song, note, st.conn) : { ok: false, error: 'pas de bibliothèque connectée' }; });
  ipcMain.handle('libs:suggestions', async () => {
    const st = await status(); if (!st.canEdit) return { list: [] };
    const g = await remote.suggestions(); if (g.error) return g;
    return { list: g.list.filter(x => x.lib === st.conn) };
  });
  ipcMain.handle('libs:accept', async (e, sug) => {
    // la suggestion remplace mon chant (ou s'ajoute) puis est publiée ; l'issue est fermée par l'action
    const lib = store.getLibrary(); const c = Object.assign({}, sug.song, { edited: true });
    const i = lib.songs.findIndex(s => s.id === c.id); if (i < 0) { c.isNew = true; lib.songs.push(c); } else { c.baseRev = lib.songs[i].baseRev; lib.songs[i] = c; }
    store.saveLibrary(lib);
    return publish([c.id], sug.n);
  });
  ipcMain.handle('libs:openIssue', (e, n) => { shell.openExternal(`https://github.com/${C.LIB_REPO}/issues/${+n}`); return true; });
  // feuille MD -> bibliothèque : différences avec la référence, puis enregistrement (et publication si admin)
  const findRef = (lib, song) => song && song.libId ? lib.songs.findIndex(x => x.id === song.libId) : -1;
  // identique à la référence partagée, modifié, ou chant perso (songs : chants de la bibliothèque, ou d'une setlist si setlist=true)
  ipcMain.handle('lib:status', async (e, songs, setlist) => {
    const lib = store.getLibrary();
    if (setlist) { const byId = new Map(lib.songs.map(x => [x.id, x])); return (songs || []).map(s => refStatus(byId.get(s.libId) || null, s, true)); }
    const ref = lib.conn ? store.getRef(lib.conn) : null; const byRef = new Map(((ref && ref.songs) || []).map(x => [x.id, x]));
    return (songs || []).map(s => (!s.edited ? { st: 'ref', items: [] } : s.isNew ? { st: 'new', items: [] } : refStatus(byRef.get(s.id) || null, s, false)));
  });
  ipcMain.handle('lib:refDiff', (e, song) => {
    const lib = store.getLibrary(); const i = findRef(lib, song);
    return { exists: i >= 0, title: i >= 0 ? lib.songs[i].title : song.title, edited: i >= 0 && !!lib.songs[i].edited, items: refDiff(i >= 0 ? lib.songs[i] : null, song) };
  });
  ipcMain.handle('lib:toRef', async (e, song, ids, pub) => {
    const st = await status();
    const lib = store.getLibrary(); if (!Array.isArray(lib.songs)) lib.songs = [];
    const i = findRef(lib, song);
    const slug = String(song.title || 'chant').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 34);
    const libId = i >= 0 ? lib.songs[i].id : 'lib-' + slug + '-' + Date.now().toString(36).slice(-4);
    const c = refApply(i >= 0 ? lib.songs[i] : null, song, ids, libId);
    // pas le droit de modifier la bibliothèque connectée : on propose la version au propriétaire
    if (!st.canEdit) { if (!st.conn) return { ok: false, error: 'pas de bibliothèque connectée' }; const r = await suggest(c, '', st.conn); return Object.assign({ libId: i >= 0 ? c.id : song.libId }, r); }
    if (i >= 0) { if (!lib.songs[i].edited) c.baseRev = lib.songs[i].rev || 0; else c.baseRev = lib.songs[i].baseRev; lib.songs[i] = c; } else { c.isNew = true; lib.songs.push(c); }
    c.edited = true; lib.pendingDel = (lib.pendingDel || []).filter(id => id !== c.id);
    store.saveLibrary(lib);
    if (!pub) return { ok: true, libId: c.id, mode: 'local' };
    const r = await publish([c.id]);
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
/** Met ma copie locale à jour avec la bibliothèque connectée (rien tant qu'aucune n'est choisie). */
async function syncLibrary({ store, remote }) {
  const cfg = store.libCfg(); if (!cfg.conn) return { changed: false, none: true };
  const gi = await remote.getIndex(); if (gi.error) return { error: gi.error };
  store.setRef('_index', Object.assign({ songs: [] }, gi.index));
  const e = L.findLib(gi.index, cfg.conn);
  const K = Array.isArray(cfg.known) ? Object.fromEntries(cfg.known.map(id => [id, ''])) : (cfg.known || {});
  if (!e || !L.canSee(e, cfg.github, cfg.conn, K)) return Object.assign(store.disconnect(), { name: e ? e.name : cfg.conn });
  const g = await remote.getLib(e); if (g.error) return { error: g.error };
  const r = store.applyConnected(cfg.conn, g.lib);
  return { changed: r.changed, added: r.added, updated: r.updated, removed: r.removed, proposed: r.proposed };
}

module.exports = { registerIpc, syncLibrary };
