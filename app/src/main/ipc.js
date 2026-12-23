// Canaux entre les pages (preload) et le processus principal. Un canal = une action.
'use strict';
const { ipcMain, clipboard, shell, app } = require('electron');
const { importFiles, exportSetlist, exportLibrary, exportSong } = require('./transfer');
const L = require('./libs');

// Depuis Electron 44, l'écriture est asynchrone : un presse-papiers occupé ne doit pas faire tomber l'app.
const copier = async t => { try { await clipboard.writeText(String(t || '')); return true; } catch (e) { return false; } };
const { refDiff, refApply, refStatus } = require('./reference');
const { resetFromLib } = require('./reset');
const C = require('./config');

const isWeb = u => /^https?:/i.test(String(u || ''));

function registerIpc({ store, windows, updater, remote, srv }) {
  const win = () => windows.main;

  // bibliothèque
  ipcMain.on('lib:get', e => { e.returnValue = store.getLibrary(); });
  ipcMain.handle('lib:save', (e, lib) => store.saveLibrary(lib));
  ipcMain.handle('lib:sync', () => syncLibrary({ store, srv }));
  // 🌐 bibliothèques sur le serveur MD (1.18 : plus de GitHub) — on est toujours connecté à UNE bibliothèque.
  // cfg.keys = { idBiblio: clé } (clé de propriétaire « O-… » ou code reçu « XXXX-XXXX »).
  const keysOf = () => Object.assign({}, store.libCfg().keys);
  let visCache = null, visAt = 0; const libCache = new Map();
  const visible = async (force) => {
    if (!force && visCache && Date.now() - visAt < 15000) return visCache;
    const cfg = store.libCfg(); const r = await srv.call('visible', { keys: keysOf(), conn: cfg.conn || '', legacy: cfg.legacy || [] });
    if (!r.error) { visCache = r.libs || []; visAt = Date.now(); store.setRef('_visible', { songs: [], libs: visCache }); }
    return r.error ? ((store.getRef('_visible') || {}).libs || visCache || []) : visCache;
  };
  const libGet = async (id, force) => {
    if (id === '_mes') return store.getMine();
    const c = libCache.get(id); if (!force && c && Date.now() - c.at < 60000) return c.lib;
    const k = keysOf()[id]; const r = await srv.call('get', { id, key: k || '', legacy: !k });
    if (r.error || !Array.isArray(r.songs)) return store.getRef(id);
    const lib = { version: r.version, songs: r.songs, removed: r.removed || [] }; libCache.set(id, { at: Date.now(), lib }); return lib;
  };
  const isOwnerRole = r => r === 'owner' || r === 'creator';
  /** Ma situation : bibliothèque connectée, droit de la modifier. */
  const status = async () => {
    let cfg = store.libCfg();
    if (cfg.conn === undefined) {
      const lib = store.getLibrary(); const cand = cfg.mine || (lib.songs.some(x => L.srcOf(x) && L.srcOf(x).lib === L.GCO.id) ? L.GCO.id : '');
      if (cand && !store.getRef(cand)) { const r = await libGet(cand); if (!r) return { conn: undefined, canEdit: false, offline: true }; store.setRef(cand, r); }
      cfg = store.ensureConn();
    }
    const V = await visible(); const e = cfg.conn ? V.find(l => l.id === cfg.conn) : null;
    return { name: cfg.name || '', github: cfg.github || '', conn: cfg.conn || '', connName: e ? e.name : cfg.conn || '', role: e ? e.role : '', canEdit: !!(e && isOwnerRole(e.role)), creator: !!(e && e.role === 'creator'), gone: !!(cfg.conn && visCache && !e), claimed: !!cfg.claimed, hasKey: !!keysOf()[cfg.conn], serverReady: srv.ready };
  };
  /** ☁️ Publier (tout, ou une liste de chants) dans la bibliothèque connectée : direct, instantané. */
  const publish = async (onlyIds, closes) => {
    const st = await status(); if (!st.canEdit) return { ok: false, error: 'pas autorisé à modifier cette bibliothèque' };
    const P = L.pendingOf(store.getLibrary());
    const songs = onlyIds ? P.songs.filter(x => onlyIds.includes(x.id)) : P.songs; const del = onlyIds ? [] : P.del;
    if (!songs.length && !del.length && !closes) return { ok: true, mode: 'none', n: 0 };
    const r = await srv.call('publish', { id: st.conn, key: keysOf()[st.conn], songs: songs.map(s => L.cleanSong(s, Date.now())), del, closes: closes || undefined });
    if (r.error) return { ok: false, error: r.error };
    store.markPublished(songs.map(x => x.id), del, r.rev); libCache.delete(st.conn);
    return { ok: true, mode: 'token', n: songs.length + del.length };
  };
  ipcMain.handle('lib:publishWeb', async (e, song) => { const lib = store.getLibrary(); const i = lib.songs.findIndex(x => x.id === song.id); if (i >= 0 && !lib.songs[i].edited) { lib.songs[i].edited = true; store.saveLibrary(lib); } return publish([song.id]); });
  ipcMain.handle('libs:publishAll', () => publish(null));
  ipcMain.handle('libs:cfg', () => status());
  ipcMain.handle('libs:setCfg', async (e, c) => { const n = {}; if (c && 'github' in c) n.github = L.cleanLogin(c.github); if (c && 'mine' in c) n.mine = String(c.mine || ''); if (c && 'conn' in c) n.conn = String(c.conn || ''); if (c && 'name' in c) n.name = String(c.name || '').trim().slice(0, 40); store.setLibCfg(n); return status(); });
  ipcMain.handle('libs:index', async (e, force) => { const V = await visible(force); return { libs: V, offline: !visCache, mes: store.getMine().songs.length }; });
  // ＋ Code : code reçu (lecteur / co-propriétaire) ou clé de propriétaire (récupération)
  ipcMain.handle('libs:addCode', async (e, code) => {
    const r = await srv.call('code', { code: String(code || '').trim() }); if (r.error) return { ok: false, error: r.error };
    const cfg = store.libCfg(); store.setLibCfg({ keys: Object.assign({}, cfg.keys, { [r.id]: r.key }) }); visCache = null;
    return { ok: true, id: r.id, name: r.name, role: r.role };
  });
  // accès par personne : add {name, role} → code ; del h ; legacy → couper les anciens connectés
  ipcMain.handle('libs:access', async (e, act, arg, role) => {
    const st = await status(); if (!st.canEdit) return { ok: false };
    const b = { id: st.conn, key: keysOf()[st.conn] };
    if (act === 'add') b.add = { name: String(arg || '').trim() || '?', role: role === 'owner' ? 'owner' : 'reader' };
    else if (act === 'del') b.del = String(arg || ''); else if (act === 'legacy') b.legacy = false; else return { ok: false };
    const r = await srv.call('access', b); visCache = null; if (r.error) return { ok: false, error: r.error };
    if (r.code) await copier(r.code); return { ok: true, code: r.code || '' };
  });
  ipcMain.handle('libs:copy', (e, c) => copier(c));
  ipcMain.handle('libs:myKey', async () => { const st = await status(); const k = keysOf()[st.conn]; if (k && st.canEdit) { await copier(k); return { ok: true, key: k }; } return { ok: false }; });
  ipcMain.handle('libs:open', async (e, id) => { const lib = await libGet(id); return lib ? { songs: lib.songs, version: lib.version } : { error: 'bibliothèque indisponible (connexion ?)' }; });
  ipcMain.handle('libs:connect', async (e, id, carry) => {
    const lib = await libGet(id, true); if (!lib) return { ok: false, error: 'bibliothèque indisponible (connexion ?)' };
    const cfg0 = store.libCfg(); if (cfg0.conn && !keysOf()[cfg0.conn]) store.setLibCfg({ legacy: [...new Set([...(cfg0.legacy || []), cfg0.conn])] });
    const r = store.connect(id, lib, !!carry); visCache = null; return Object.assign(r, await status());
  });
  ipcMain.handle('libs:import', async (e, id, songId, verId) => {
    const st = await status(); if (!st.canEdit) return { ok: false, error: 'connecte-toi à une bibliothèque que tu peux modifier' };
    const lib = await libGet(id); const s = lib && lib.songs.find(x => x.id === songId); if (!s) return { ok: false, error: 'chant introuvable' };
    const ent = id === '_mes' ? { name: 'Mes anciens chants' } : (await visible()).find(l => l.id === id) || { name: id };
    const r = store.importPending(id, ent.name, s, verId || null);
    return { ok: true, mode: r.mode, id: r.song.id };
  });
  ipcMain.handle('libs:new', async (e, fiche) => {
    const r = await srv.call('new', { fiche: Object.assign({}, fiche, { descr: fiche && fiche.desc }) }); if (r.error) return { ok: false, error: r.error };
    const cfg = store.libCfg(); store.setLibCfg({ keys: Object.assign({}, cfg.keys, { [r.id]: r.key }) }); visCache = null;
    return { ok: true, id: r.id, name: r.name };
  });
  ipcMain.handle('libs:edit', async (e, fiche) => {
    const st = await status(); if (!st.canEdit) return { ok: false };
    const r = await srv.call('edit', { id: st.conn, key: keysOf()[st.conn], fiche: Object.assign({}, fiche, { descr: fiche && fiche.desc }) }); visCache = null;
    return r.error ? { ok: false, error: r.error } : { ok: true };
  });
  ipcMain.handle('libs:drop', async () => {
    const st = await status(); if (!st.creator) return { ok: false };
    const r = await srv.call('drop', { id: st.conn, key: keysOf()[st.conn] }); if (r.error) return { ok: false, error: r.error };
    const cfg = store.libCfg(); const K = Object.assign({}, cfg.keys); delete K[st.conn]; store.setLibCfg({ keys: K }); store.disconnect(); visCache = null;
    return { ok: true };
  });
  const suggest = async (song, note, libId) => {
    const k = keysOf()[libId]; const cfg = store.libCfg();
    const r = await srv.call('suggest', { id: libId, key: k || '', legacy: !k, song: L.cleanSong(song, Date.now()), note: String(note || '').slice(0, 500), who: cfg.name || '' });
    return r.error ? { ok: false, error: r.error } : { ok: true, mode: 'sent' };
  };
  ipcMain.handle('libs:suggest', async (e, song, note) => { const st = await status(); return st.conn ? suggest(song, note, st.conn) : { ok: false, error: 'pas de bibliothèque connectée' }; });
  ipcMain.handle('libs:suggestions', async () => {
    const st = await status(); if (!st.canEdit) return { list: [] };
    const r = await srv.call('sugs', { id: st.conn, key: keysOf()[st.conn] }); return r.error ? { list: [], error: r.error } : { list: r.list || [] };
  });
  ipcMain.handle('libs:accept', async (e, sug) => {
    // la suggestion remplace mon chant (ou s'ajoute) puis est publiée tout de suite
    const lib = store.getLibrary(); const c = Object.assign({}, sug.song, { edited: true });
    const i = lib.songs.findIndex(s => s.id === c.id); if (i < 0) { c.isNew = true; lib.songs.push(c); } else { c.baseRev = lib.songs[i].baseRev; lib.songs[i] = c; }
    store.saveLibrary(lib);
    return publish([c.id], sug.n);
  });
  ipcMain.handle('libs:refuse', async (e, n) => { const st = await status(); if (!st.canEdit) return { ok: false }; const r = await srv.call('sugclose', { id: st.conn, key: keysOf()[st.conn], n, accepted: false }); return r.error ? { ok: false, error: r.error } : { ok: true }; });
  // passage au serveur : récupérer mes bibliothèques GitHub (une seule demande GitHub, une fois)
  ipcMain.handle('libs:claim', async () => {
    const cfg = store.libCfg(); const gi = await remote.getIndex(); if (gi.error) return { ok: false, error: gi.error };
    const mine = (gi.index.libs || []).filter(l => cfg.github && L.isOwner(l, cfg.github)); if (!mine.length) return { ok: false, error: 'aucune bibliothèque GitHub à ton nom' };
    let key = cfg.claimKey; if (!key) { key = 'O-' + require('crypto').randomBytes(18).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 24).toUpperCase(); store.setLibCfg({ claimKey: key }); }
    const h = require('crypto').createHash('sha256').update('md-claim:' + key).digest('hex');
    shell.openExternal(L.reqLink(C.LIB_REPO, 'Passage au serveur MD : récupérer mes bibliothèques', { t: 'claim', h }));
    return { ok: true, libs: mine.map(l => l.id) };
  });
  ipcMain.handle('libs:claimCheck', async () => {
    const cfg = store.libCfg(); if (!cfg.claimKey) return { ok: false };
    const gi = await remote.getIndex(); const mine = ((gi.index || {}).libs || []).filter(l => cfg.github && L.isOwner(l, cfg.github));
    const K = Object.assign({}, cfg.keys); let done = 0;
    for (const l of mine) { const r = await srv.call('claim', { id: l.id, key: cfg.claimKey }); if (r.ok) { K[l.id] = cfg.claimKey; done++; } }
    if (done) { store.setLibCfg({ keys: K, claimed: done === mine.length }); visCache = null; }
    return { ok: done > 0, done, total: mine.length };
  });
  // feuille MD -> bibliothèque : différences avec la référence, puis enregistrement (et publication si admin)
  const findRef = (lib, song) => song && song.libId ? lib.songs.findIndex(x => x.id === song.libId) : -1;
  // identique à la référence partagée, modifié, ou chant perso (songs : chants de la bibliothèque, ou d'une setlist si setlist=true)
  ipcMain.handle('lib:status', async (e, songs, setlist) => {
    const lib = store.getLibrary();
    if (setlist) { const byId = new Map(lib.songs.map(x => [x.id, x])); return (songs || []).map(s => refStatus(byId.get(s.libId) || null, s, true)); }
    const ref = lib.conn ? store.getRef(lib.conn) : null; const byRef = new Map(((ref && ref.songs) || []).map(x => [x.id, x]));
    return (songs || []).map(s => (!s.edited ? { st: 'ref', items: [] } : s.isNew ? { st: 'new', items: [] } : refStatus(byRef.get(s.id) || null, s, false)));
  });
  // ↺ Original : le chant tel qu'il est publié dans la bibliothèque connectée (pour annuler mes modifications)
  ipcMain.handle('lib:refSong', (e, id) => { const lib = store.getLibrary(); const ref = lib.conn ? store.getRef(lib.conn) : null; const x = ((ref && ref.songs) || []).find(q => q.id === id); return x ? JSON.parse(JSON.stringify(x)) : null; });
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
  ipcMain.on('copy', (e, t) => { copier(t); });
  ipcMain.handle('open:folder', () => shell.openPath(store.dir));
  ipcMain.handle('open:url', (e, u) => { if (isWeb(u)) shell.openExternal(u); });
  ipcMain.handle('info', () => ({ dir: store.dir, version: app.getVersion() }));

  // fichiers
  ipcMain.handle('export:setlist', (e, id) => exportSetlist(win(), store.getSetlist(id)));
  ipcMain.handle('export:song', (e, song) => exportSong(win(), song));
  ipcMain.handle('export:library', () => exportLibrary(win(), store.getLibrary()));
  ipcMain.handle('import:file', () => importFiles(win()));

  // mises à jour
  ipcMain.handle('upd:check', () => updater.check());
  ipcMain.handle('upd:get', e => updater.download(p => e.sender.send('upd:prog', p)));
  ipcMain.handle('upd:page', () => updater.openPage());
}

/** Récupère la bibliothèque partagée et l'applique. @returns {{error?:string, changed?:boolean, added?:number, updated?:number, proposed?:number, version?:number}} */
/** Met ma copie locale à jour avec la bibliothèque connectée (rien tant qu'aucune n'est choisie). */
async function syncLibrary({ store, srv }) {
  const cfg = store.libCfg(); if (!cfg.conn) return { changed: false, none: true };
  const k = (cfg.keys || {})[cfg.conn];
  const r = await srv.call('get', { id: cfg.conn, key: k || '', legacy: !k, since: (store.getLibrary().connVer || 0) });
  if (r.status === 403 || r.status === 404) return Object.assign(store.disconnect(), { name: cfg.conn });
  if (r.error) return { error: r.error };
  if (r.same) return { changed: false };
  const x = store.applyConnected(cfg.conn, { version: r.version, songs: r.songs, removed: r.removed || [] });
  return { changed: x.changed, added: x.added, updated: x.updated, removed: x.removed, proposed: x.proposed };
}

module.exports = { registerIpc, syncLibrary };
