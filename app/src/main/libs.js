// Bibliothèques en ligne (Jo, 06.12.2026) : chaque MD a SA bibliothèque ; il peut regarder celles des autres
// et importer des chants ou des versions dans la sienne. Une bibliothèque en ligne n'est modifiable que par
// ses propriétaires (comptes GitHub). Fonctions pures, testées dans test/libs.test.js, utilisées aussi par
// l'action GitHub (scripts/libs-action.js).
'use strict';
const zlib = require('zlib');

/** Bibliothèque historique de Jo : son fichier ne bouge pas (les anciennes versions de l'app le lisent). */
const GCO = { id: 'gco', path: 'bibliotheque/bibliotheque.json' };
const INDEX_PATH = 'bibliotheques/index.json';

const clone = o => JSON.parse(JSON.stringify(o));
const slugify = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'biblio';
const cleanLogin = l => String(l || '').trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 39);
const FICHE = ['name', 'church', 'lang', 'style', 'desc'];
const crypto = require('crypto');
/** Code de partage (ex. 7K2Q-M9XD) : seule son empreinte est en ligne. */
const shareCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = crypto.randomBytes(8); let s = ''; for (let i = 0; i < 8; i++) s += A[b[i] % A.length]; return s.slice(0, 4) + '-' + s.slice(4); };
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const shareHash = c => crypto.createHash('sha256').update('md-lib:' + normCode(c)).digest('hex');
const okHash = h => /^[0-9a-f]{64}$/.test(String(h || ''));
/**
 * Puis-je voir cette bibliothèque ? known = { idBiblio: empreinte du code que j'ai ('' = j'y étais avant tout code) }.
 * - propriétaire : toujours
 * - « 🚫 Ne plus partager » (closed) : plus personne d'autre
 * - j'ai le code actuel : oui
 * - j'y étais connecté avant le premier partage : oui, jusqu'au premier « ↻ Nouveau code » (renewed)
 */
function canSee(l, login, conn, known) {
  const me = cleanLogin(login);
  if (me && (l.owners || []).map(cleanLogin).includes(me)) return true;
  if (l.closed) return false;
  const K = known && !Array.isArray(known) ? known : {}; const k = K[l.id];
  if (k && sharesOf(l).some(x => x.h === k)) return true;
  if ((l.id === conn || k !== undefined) && !l.renewed && (k === undefined || k === '')) return true;
  return false;
}
/** Accès donnés : un code par personne [{ h: empreinte, n: nom }] (l'ancien code unique = « Code général »). */
const sharesOf = l => (Array.isArray(l.shares) ? l.shares : []).concat(l.shareHash && !(l.shares || []).some(x => x.h === l.shareHash) ? [{ h: l.shareHash, n: 'Code général' }] : []);
function visibleLibs(index, login, conn, known) { return ((index && index.libs) || []).filter(l => canSee(l, login, conn, known)); }
const cleanFiche = f => { const o = {}; for (const k of FICHE) if (f && f[k] != null) o[k] = String(f[k]).replace(/\s+/g, ' ').trim().slice(0, k === 'desc' ? 300 : 60); return o; };

// ---------- demandes (issues GitHub préremplies) ----------
/** Encode une demande dans le texte d'une issue : « md-req:<json compressé> ». */
function reqBody(req) {
  return 'Envoyé par l\'app MD : clique sur « Create » / « Submit new issue ».\n\nmd-req:' + zlib.deflateRawSync(Buffer.from(JSON.stringify(req)), { level: 9 }).toString('base64url') + '\n';
}
function reqLink(repo, title, req) {
  return 'https://github.com/' + repo + '/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(reqBody(req));
}
/** Lit une demande (nouvelle forme md-req, ou ancienne md-song = publier dans GCO). */
function readReq(body) {
  const s = String(body || '');
  let m = s.match(/md-req:([A-Za-z0-9_-]+)/);
  if (m) { const r = JSON.parse(zlib.inflateRawSync(Buffer.from(m[1], 'base64url'), { maxOutputLength: 4e6 }).toString('utf8')); return r && typeof r === 'object' ? r : null; }
  m = s.match(/md-song:([A-Za-z0-9_-]+)/);
  if (m) return { t: 'song', lib: GCO.id, song: JSON.parse(zlib.inflateRawSync(Buffer.from(m[1], 'base64url'), { maxOutputLength: 4e6 }).toString('utf8')) };
  return null;
}

// ---------- index des bibliothèques ----------
const emptyIndex = () => ({ version: 1, libs: [] });
const findLib = (index, id) => ((index && index.libs) || []).find(l => l.id === id) || null;
const isOwner = (entry, login) => !!entry && (entry.owners || []).map(cleanLogin).includes(cleanLogin(login));
/** Chant publié : nettoyé (marques locales retirées), daté. */
function cleanSong(song, rev) {
  const c = clone(song);
  for (const k of ['edited', 'refUpdate', 'libId', 'n', 'slot', 'src', 'from']) delete c[k];
  (c.sections || []).forEach(q => { q.t = null; });
  c.rev = rev; return c;
}

/**
 * Applique une demande venue d'une issue GitHub (action bibliotheque.yml).
 * io = { read(path) → objet|null, write(path, objet) } ; login = auteur de l'issue.
 * Renvoie { ok, msg, close, label?, closes? } : jamais d'exception pour une demande mal formée.
 */
function applyRequest(req, login, io, now = Date.now()) {
  const who = cleanLogin(login);
  if (!req || !req.t) return { ok: false, msg: 'demande illisible', close: true };
  const index = io.read(INDEX_PATH) || emptyIndex();
  const touch = () => { index.version = (index.version || 1) + 1; io.write(INDEX_PATH, index); };
  if (req.t === 'new') {
    const f = cleanFiche(req.fiche); if (!f.name) return { ok: false, msg: 'il manque le nom de la bibliothèque', close: true };
    let id = slugify(f.name), n = 2; while (findLib(index, id) || id === GCO.id) id = slugify(f.name) + '-' + n++;
    const path = 'bibliotheques/' + id + '.json';
    io.write(path, { version: 1, songs: [] });
    index.libs.push(Object.assign({ id, path, owners: [who], count: 0, updated: now }, f, okHash(req.shareHash) ? { shareHash: req.shareHash } : {})); touch();
    return { ok: true, msg: `Bibliothèque « ${f.name} » créée (${id}). Propriétaire : @${who}.`, close: true, lib: id };
  }
  if (req.t === 'claim') {
    // passage au serveur MD : le propriétaire GitHub dépose l'empreinte de sa clé pour chacune de ses bibliothèques
    const h = String(req.h || ''); if (!/^[0-9a-f]{64}$/.test(h)) return { ok: false, msg: 'clé illisible', close: true };
    const mine = (index.libs || []).filter(l => isOwner(l, who)); if (!mine.length) return { ok: false, msg: `@${who} n'est propriétaire d'aucune bibliothèque.`, close: true };
    const C = io.read('bibliotheques/claims.json') || {};
    for (const l of mine) C[l.id] = [...new Set([...(C[l.id] || []), h])].slice(-5);
    io.write('bibliotheques/claims.json', C);
    return { ok: true, msg: `Clé déposée pour : ${mine.map(l => l.name).join(', ')}. L'app les récupère toute seule.`, close: true };
  }
  const e = findLib(index, req.lib);
  if (!e) return { ok: false, msg: 'bibliothèque inconnue : ' + req.lib, close: true };
  if (req.t === 'suggest') {
    if (!req.song || !Array.isArray(req.song.sections)) return { ok: false, msg: 'chant illisible', close: true };
    return { ok: true, msg: `Suggestion pour « ${e.name} » : « ${req.song.title} ». Le propriétaire la voit dans son app (📬).`, close: false, label: 'suggestion' };
  }
  if (!isOwner(e, who)) return { ok: false, msg: `@${who} n'est pas propriétaire de « ${e.name} » : rien n'a été changé.`, close: true };
  if (req.t === 'drop') {
    if (e.id === GCO.id) return { ok: false, msg: 'la bibliothèque Gospel Center Oron ne peut pas être supprimée.', close: true };
    if (cleanLogin((e.owners || [])[0]) !== who) return { ok: false, msg: `seul @${cleanLogin((e.owners || [])[0])} (qui l'a créée) peut supprimer « ${e.name} ».`, close: true };
    index.libs = index.libs.filter(l => l.id !== e.id); touch();
    if (io.remove) io.remove(e.path);
    return { ok: true, msg: `Bibliothèque « ${e.name} » supprimée.`, close: true };
  }
  if (req.t === 'edit') {
    Object.assign(e, cleanFiche(req.fiche));
    if (req.close) { delete e.shareHash; e.shares = []; e.closed = true; e.renewed = true; }
    else if (okHash(req.shareHash)) { if (e.shareHash || e.closed) e.renewed = true; e.shareHash = req.shareHash; e.closed = false; }
    if (req.addShare && okHash(req.addShare.h)) { e.shares = sharesOf(e).filter(x => x.h !== req.addShare.h).concat([{ h: req.addShare.h, n: String(req.addShare.n || '?').replace(/\s+/g, ' ').trim().slice(0, 40) }]); delete e.shareHash; e.closed = false; }
    if (req.delShare) { e.shares = sharesOf(e).filter(x => x.h !== req.delShare); delete e.shareHash; }
    if (req.cutLegacy) e.renewed = true;
    if (Array.isArray(req.owners)) { const o = [...new Set(req.owners.map(cleanLogin).filter(Boolean))]; if (!o.includes(who)) o.unshift(who); e.owners = o.slice(0, 10); }
    e.updated = now; touch();
    return { ok: true, msg: `Fiche de « ${e.name} » mise à jour. Propriétaires : ${e.owners.map(x => '@' + x).join(', ')}.`, close: true };
  }
  if (req.t === 'batch') {
    const lib = io.read(e.path) || { version: 1, songs: [] };
    const S = (Array.isArray(req.songs) ? req.songs : []).filter(s => s && s.id && Array.isArray(s.sections));
    const D = (Array.isArray(req.del) ? req.del : []).map(String);
    if (!S.length && !D.length) return { ok: false, msg: 'rien à publier', close: true };
    for (const s of S) { const c = cleanSong(s, s.rev || now); const at = lib.songs.findIndex(x => x.id === c.id); if (at < 0) lib.songs.push(c); else lib.songs[at] = c; }
    const ids = new Set(S.map(s => s.id));
    lib.removed = (lib.removed || []).filter(id => !ids.has(id));
    if (D.length) { lib.songs = lib.songs.filter(x => !D.includes(x.id)); lib.removed = [...new Set([...lib.removed, ...D])]; }
    lib.version = (lib.version || 1) + 1; io.write(e.path, lib);
    e.count = lib.songs.length; e.updated = now; touch();
    return { ok: true, msg: `${S.length} chant(s) publié(s)${D.length ? `, ${D.length} retiré(s)` : ''} dans « ${e.name} » (v${lib.version}).`, close: true };
  }
  if (req.t === 'song' || req.t === 'del') {
    const lib = io.read(e.path) || { version: 1, songs: [] };
    let title;
    if (req.t === 'song') {
      if (!req.song || !req.song.id || !Array.isArray(req.song.sections)) return { ok: false, msg: 'chant illisible', close: true };
      const c = cleanSong(req.song, req.song.rev || now); title = c.title;
      const at = lib.songs.findIndex(s => s.id === c.id);
      if (at < 0) lib.songs.push(c); else lib.songs[at] = c;
      lib.removed = (lib.removed || []).filter(id => id !== c.id);
    } else {
      const s = lib.songs.find(x => x.id === req.id); if (!s) return { ok: false, msg: 'chant introuvable', close: true };
      title = s.title; lib.songs = lib.songs.filter(x => x.id !== req.id); lib.removed = [...new Set([...(lib.removed || []), req.id])];
    }
    lib.version = (lib.version || 1) + 1; io.write(e.path, lib);
    e.count = lib.songs.length; e.updated = now; touch();
    return { ok: true, msg: `${req.t === 'song' ? 'Publié' : 'Retiré'} : « ${title} » dans « ${e.name} » (v${lib.version}).`, close: true, closes: req.closes || null };
  }
  return { ok: false, msg: 'demande inconnue', close: true };
}

// ---------- côté app : d'où vient un chant ----------
/** Source suivie d'un chant de MA bibliothèque : { lib, id } ou null (chant perso). */
const srcOf = s => (s && s.src && s.src.lib ? s.src : null);

/**
 * Fusionne une bibliothèque en ligne `ref` (id `libId`) dans la mienne.
 * - chants qui la suivent (src.lib = libId), non modifiés : remplacés ; modifiés : nouvelle version proposée (refUpdate)
 * - si c'est MA bibliothèque en ligne (own) : ses nouveaux chants sont aussi ajoutés, ses chants retirés supprimés
 * Les setlists ne sont jamais touchées.
 */
function mergeSource(lib, libId, ref, own) {
  const cur = lib && Array.isArray(lib.songs) ? lib : { songs: [] };
  const res = { lib: cur, changed: false, added: 0, updated: 0, proposed: 0 };
  if (!ref || !Array.isArray(ref.songs)) return res;
  const vers = Object.assign({}, cur.srcVer || {});
  if ((vers[libId] || 0) >= (ref.version || 1)) return res;
  const songs = cur.songs.slice();
  const at = new Map(); songs.forEach((s, i) => { const r = srcOf(s); if (r && r.lib === libId) at.set(r.id, i); });
  const deleted = new Set(Array.isArray(cur.deleted) ? cur.deleted : []);
  const link = s => Object.assign(clone(s), { src: { lib: libId, id: s.id } });
  for (const s of ref.songs) {
    const i = at.get(s.id);
    if (i == null) {
      if (own && !deleted.has(s.id) && !songs.some(x => x.id === s.id)) { songs.push(link(s)); res.added++; }
      continue;
    }
    const mine = songs[i];
    if (!mine.edited) { const n = Object.assign(link(s), { id: mine.id }); if (JSON.stringify(n) !== JSON.stringify(mine)) { songs[i] = n; res.updated++; } }
    else if (s.rev && s.rev !== mine.rev && !(mine.refUpdate && mine.refUpdate.rev === s.rev)) { songs[i] = Object.assign({}, mine, { refUpdate: link(s) }); res.proposed++; }
  }
  let out = songs;
  if (own) { const gone = new Set(ref.removed || []); out = songs.filter(s => { const r = srcOf(s); return !(r && r.lib === libId && gone.has(r.id) && !s.edited); }); }
  vers[libId] = ref.version || 1;
  res.lib = Object.assign({}, cur, { songs: out, srcVer: vers }); res.changed = true;
  return res;
}

/**
 * Importe un chant d'une autre bibliothèque dans la mienne.
 * verId absent : le chant entier (toutes ses versions). verId : seulement cette version de structure,
 * ajoutée au chant déjà importé s'il existe, sinon nouveau chant avec cette seule version.
 * @returns {{lib, song, mode:'new'|'version'|'already'}}
 */
function importSong(lib, libId, libName, song, verId, now = Date.now()) {
  const cur = lib && Array.isArray(lib.songs) ? clone(lib) : { songs: [] };
  const exist = cur.songs.find(s => { const r = srcOf(s); return r && r.lib === libId && r.id === song.id; });
  const pick = verId && Array.isArray(song.versions) ? song.versions.find(v => v.id === verId) : null;
  const act = song.ver || ((song.versions || [])[0] || {}).id;
  const secsOf = v => clone(v.id === act ? song.sections : (v.sections || []));
  if (exist) {
    if (!pick) return { lib: cur, song: exist, mode: 'already' };
    const V = Array.isArray(exist.versions) && exist.versions.length ? exist.versions : [{ id: exist.ver || 'pc', label: 'Ma version', sections: null }];
    if (!exist.versions || !exist.versions.length) { exist.versions = V; exist.ver = V[0].id; }
    const vid = V.some(v => v.id === pick.id) ? pick.id + '-' + libId : pick.id;
    if (V.some(v => v.label === pick.label + ' · ' + libName)) return { lib: cur, song: exist, mode: 'already' };
    exist.versions.push({ id: vid, label: pick.label + (vid === pick.id ? '' : ' · ' + libName), sections: secsOf(pick) });
    exist.edited = true;
    return { lib: cur, song: exist, mode: 'version' };
  }
  const c = clone(song);
  delete c.refUpdate; delete c.edited;
  if (pick) { c.sections = secsOf(pick); c.versions = [Object.assign(clone(pick), { sections: null })]; c.ver = pick.id; c.def = pick.id; }
  const taken = new Set(cur.songs.map(s => s.id));
  if (taken.has(c.id)) c.id = c.id + '-' + libId;
  c.src = { lib: libId, id: song.id }; c.from = { lib: libId, name: libName, at: now };
  if (pick) c.edited = true; // une seule version : ce n'est plus identique à l'original
  cur.songs.push(c); cur.deleted = (cur.deleted || []).filter(id => id !== c.id);
  return { lib: cur, song: c, mode: 'new' };
}

/**
 * Passage à la 1.14 : les chants venant de l'ancienne bibliothèque partagée suivent désormais
 * explicitement GCO (src). Rien n'est supprimé ni ajouté.
 */
function migrateLegacy(lib, gco) {
  const cur = lib && Array.isArray(lib.songs) ? lib : { songs: [] };
  if (cur.libsMigrated) return { lib: cur, changed: false };
  const ids = new Set(((gco && gco.songs) || []).map(s => s.id));
  const songs = cur.songs.map(s => (!s.src && ids.has(s.id) ? Object.assign({}, s, { src: { lib: GCO.id, id: s.id } }) : s));
  const srcVer = Object.assign({}, cur.srcVer || {}); if (cur.version) srcVer[GCO.id] = cur.version;
  return { lib: Object.assign({}, cur, { songs, srcVer, libsMigrated: true }), changed: true };
}

/** Index de départ (première fois) : la bibliothèque GCO de Jo. */
function seedIndex(gcoLib, now = Date.now()) {
  return { version: 1, libs: [{ id: GCO.id, path: GCO.path, name: 'Gospel Center Oron', church: 'Gospel Center Oron', lang: 'FR', style: 'Louange', desc: '', owners: ['joepolog40-sys'], count: ((gcoLib && gcoLib.songs) || []).length, updated: now }] };
}

// ---------- bibliothèque connectée (Jo, 06.12.2026, app 1.15) ----------
// On est toujours connecté à UNE bibliothèque (la sienne ou celle d'un autre). Ma copie locale = cette bibliothèque
// + mes modifications en attente (edited, pendingDel) si j'ai le droit de la modifier. Les setlists n'y piochent que là.

/**
 * Met ma copie locale à jour avec la bibliothèque connectée `remote`.
 * Chants en attente (edited) : gardés ; si l'original a aussi changé entre-temps, il est proposé (refUpdate).
 * Les autres : remplacés / ajoutés / retirés comme en ligne. Les suppressions en attente restent supprimées.
 */
function syncConnected(local, remote, connId) {
  const cur = local && Array.isArray(local.songs) ? local : { songs: [] };
  const res = { lib: cur, changed: false, added: 0, updated: 0, removed: 0, proposed: 0 };
  if (!remote || !Array.isArray(remote.songs)) return res;
  if (cur.conn === connId && (cur.connVer || 0) >= (remote.version || 1)) return res;
  const byId = new Map(cur.songs.map(s => [s.id, s]));
  const pendDel = new Set(cur.pendingDel || []);
  const out = [];
  for (const r of remote.songs) {
    if (pendDel.has(r.id)) continue;
    const l = byId.get(r.id);
    if (!l) { out.push(clone(r)); res.added++; continue; }
    byId.delete(r.id);
    if (l.edited) {
      const base = l.baseRev; const changed = r.rev && base !== undefined && r.rev !== base;
      out.push(changed && !(l.refUpdate && l.refUpdate.rev === r.rev) ? (res.proposed++, Object.assign({}, l, { refUpdate: clone(r) })) : l);
    } else { if (JSON.stringify(l) !== JSON.stringify(r)) res.updated++; out.push(clone(r)); }
  }
  for (const l of byId.values()) { if (l.edited && l.isNew) out.push(l); else res.removed++; } // chants retirés en ligne (sauf nouveaux en attente)
  res.lib = Object.assign({}, cur, { songs: out, conn: connId, connVer: remote.version || 1, pendingDel: [...pendDel].filter(id => remote.songs.some(s => s.id === id)) });
  res.changed = true; return res;
}

/** Chants en attente de publication : { songs, del }. */
function pendingOf(local) {
  const cur = local && Array.isArray(local.songs) ? local : { songs: [] };
  return { songs: cur.songs.filter(s => s.edited), del: (cur.pendingDel || []).slice() };
}

/**
 * Découpe une publication en lots qui tiennent dans une adresse d'issue GitHub (~7 000 caractères de corps).
 * @returns {Array<{t:'batch',lib,songs,del}>}
 */
function packBatches(libId, songs, del, max = 7000, rev = Date.now()) {
  const enc = req => encodeURIComponent(reqBody(req)).length;
  const out = []; let cur = { t: 'batch', lib: libId, songs: [], del: (del || []).slice() };
  for (const s of songs) {
    const c = cleanSong(s, rev);
    const tryReq = Object.assign({}, cur, { songs: cur.songs.concat([c]) });
    if (cur.songs.length && enc(tryReq) > max) { out.push(cur); cur = { t: 'batch', lib: libId, songs: [c], del: [] }; }
    else cur = tryReq;
  }
  if (cur.songs.length || cur.del.length) out.push(cur);
  return out;
}

/** Import (vers une bibliothèque que je peux modifier) : le chant arrive EN ATTENTE de publication. */
function importPending(local, fromId, fromName, song, verId, now = Date.now()) {
  const cur = local && Array.isArray(local.songs) ? clone(local) : { songs: [] };
  const exist = cur.songs.find(s => s.from && s.from.lib === fromId && s.from.id === song.id);
  const pick = verId && Array.isArray(song.versions) ? song.versions.find(v => v.id === verId) : null;
  const act = song.ver || ((song.versions || [])[0] || {}).id;
  const secsOf = v => clone(v.id === act ? song.sections : (v.sections || []));
  if (exist) {
    if (!pick) return { lib: cur, song: exist, mode: 'already' };
    const V = Array.isArray(exist.versions) && exist.versions.length ? exist.versions : [{ id: exist.ver || 'pc', label: 'Ma version', sections: null }];
    if (!exist.versions || !exist.versions.length) { exist.versions = V; exist.ver = V[0].id; }
    const label = pick.label + ' · ' + fromName;
    if (V.some(v => v.label === label || v.label === pick.label)) return { lib: cur, song: exist, mode: 'already' };
    exist.versions.push({ id: pick.id + '-' + fromId, label, sections: secsOf(pick) });
    exist.edited = true;
    return { lib: cur, song: exist, mode: 'version' };
  }
  const c = clone(song);
  for (const k of ['refUpdate', 'src', 'baseRev']) delete c[k];
  if (pick) { c.sections = secsOf(pick); c.versions = [Object.assign(clone(pick), { sections: null })]; c.ver = pick.id; c.def = pick.id; }
  if (cur.songs.some(s => s.id === c.id)) c.id = c.id + '-' + slugify(fromId).slice(0, 12);
  c.from = { lib: fromId, id: song.id, name: fromName, at: now }; c.edited = true; c.isNew = true;
  cur.songs.push(c); cur.pendingDel = (cur.pendingDel || []).filter(id => id !== c.id);
  return { lib: cur, song: c, mode: 'new' };
}

module.exports = { sharesOf, canSee, shareCode, normCode, shareHash, visibleLibs, syncConnected, pendingOf, packBatches, importPending, GCO, INDEX_PATH, slugify, cleanLogin, cleanFiche, reqBody, reqLink, readReq, applyRequest, findLib, isOwner, srcOf, mergeSource, importSong, migrateLegacy, seedIndex, cleanSong };
