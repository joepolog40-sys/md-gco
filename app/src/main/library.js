// Règles de la bibliothèque de chants (fonctions pures, testées dans test/library.test.js).
'use strict';

/**
 * Applique une nouvelle bibliothèque de référence (livrée avec l'app ou publiée sur GitHub) à celle de l'utilisateur.
 * - chants nouveaux : ajoutés (sauf ceux que l'utilisateur a supprimés : `lib.deleted`)
 * - chants que l'utilisateur n'a pas modifiés (`edited` absent) : remplacés
 * - chants modifiés : gardés tels quels ; si la référence a changé, elle est proposée (`refUpdate`)
 * - chants retirés (`def.removed`) : supprimés sauf s'ils ont été modifiés
 * Les setlists ne sont jamais touchées : elles ont leur propre copie de chaque chant.
 * @returns {{lib: object, changed: boolean, added: number, updated: number, proposed: number}}
 */
function mergeLibrary(lib, def) {
  const cur = lib && Array.isArray(lib.songs) ? lib : { songs: [] };
  const none = { lib: cur, changed: false, added: 0, updated: 0, proposed: 0 };
  if (!def || !Array.isArray(def.songs)) return none;
  if ((cur.version || 1) >= (def.version || 1)) {
    // même version : seulement compléter les versions de structure des chants modifiés (rien d'autre ne change)
    const byId = new Map(def.songs.map(s => [s.id, s])); let n = 0;
    const songs = cur.songs.map(x => { const r = x.edited && byId.get(x.id); const m = r && addVersions(x, r); if (m) { n++; return m; } return x; });
    return n ? { lib: Object.assign({}, cur, { songs }), changed: true, added: 0, updated: n, proposed: 0 } : none;
  }
  const songs = cur.songs.slice();
  const index = new Map(songs.map((s, i) => [s.id, i]));
  const deleted = new Set(Array.isArray(cur.deleted) ? cur.deleted : []);
  let added = 0, updated = 0, proposed = 0;
  for (const s of def.songs) {
    const i = index.get(s.id);
    if (i == null) { if (!deleted.has(s.id)) { songs.push(s); added++; } }
    else if (!songs[i].edited) { if (JSON.stringify(songs[i]) !== JSON.stringify(s)) updated++; songs[i] = s; }
    else {
      if (s.rev && s.rev !== songs[i].rev && !(songs[i].refUpdate && songs[i].refUpdate.rev === s.rev)) { songs[i] = Object.assign({}, songs[i], { refUpdate: s }); proposed++; }
      const m = addVersions(songs[i], s); if (m) { songs[i] = m; updated++; }
    }
  }
  const removed = new Set(Array.isArray(def.removed) ? def.removed : []);
  const out = Object.assign({}, cur, { songs: songs.filter(s => !(removed.has(s.id) && !s.edited)), version: def.version });
  return { lib: out, changed: true, added, updated, proposed };
}

/**
 * Chant modifié par l'utilisateur : on garde sa structure, mais on lui ajoute les versions de la référence
 * qu'il n'a pas encore (ex. « MultiTracks »). Renvoie le chant complété, ou null si rien à ajouter.
 */
function addVersions(mine, ref) {
  const RV = Array.isArray(ref.versions) ? ref.versions : [];
  if (RV.length < 2) return null;
  const refAct = ref.ver || RV[0].id;
  const MV = Array.isArray(mine.versions) && mine.versions.length ? mine.versions.slice()
    : [{ id: mine.ver || 'pc', label: (RV.find(v => v.id === (mine.ver || 'pc')) || {}).label || 'Ma version', sections: null }];
  const have = new Set(MV.map(v => v.id));
  const add = RV.filter(v => !have.has(v.id)).map(v => {
    const c = JSON.parse(JSON.stringify(v));
    if (v.id === refAct) { c.sections = JSON.parse(JSON.stringify(ref.sections || [])); if (ref.dur !== undefined) c.dur = ref.dur; }
    return c;
  });
  if (!add.length) return null;
  return Object.assign({}, mine, { versions: MV.concat(add), ver: mine.ver || MV[0].id });
}

/**
 * Publie un chant comme nouvelle référence dans la bibliothèque partagée (mode admin).
 * Le chant est nettoyé (marques locales retirées), daté (`rev`) et la version de la bibliothèque augmente.
 * @returns {{lib: object, song: object}}
 */
function publishSong(remote, song, now = Date.now()) {
  const base = remote && Array.isArray(remote.songs) ? remote : { version: 1, songs: [] };
  const clean = JSON.parse(JSON.stringify(song));
  for (const k of ['edited', 'refUpdate', 'libId', 'n', 'slot']) delete clean[k];
  (clean.sections || []).forEach(q => { q.t = null; });
  clean.rev = now;
  const songs = base.songs.filter(s => s.id !== clean.id);
  const at = base.songs.findIndex(s => s.id === clean.id);
  songs.splice(at < 0 ? songs.length : at, 0, clean);
  const removed = (base.removed || []).filter(id => id !== clean.id);
  return { lib: Object.assign({}, base, { songs, removed, version: (base.version || 1) + 1 }), song: clean };
}

/** Résumé d'une setlist pour la liste de l'accueil. */
function summarize(s) {
  const songs = (s.state && s.state.songs) || [];
  return { id: s.id, name: s.name, date: s.date || '', updated: s.updated || 0, n: songs.length, titles: songs.map(x => x.title), locked: !!(s.state && s.state.meta && s.state.meta.locked) };
}

const bySetlistDate = (a, b) => (b.date || '').localeCompare(a.date || '') || b.updated - a.updated;

/**
 * Lien « publier sans jeton » : ouvre une demande (issue) GitHub préremplie avec le chant compressé.
 * Une action GitHub (bibliotheque.yml) l'applique si elle vient du propriétaire du dépôt.
 */
function publishLink(song, repo, rev = Date.now()) {
  const zlib = require('zlib');
  const clean = JSON.parse(JSON.stringify(song)); clean.rev = rev;
  const code = zlib.deflateRawSync(Buffer.from(JSON.stringify(clean)), { level: 9 }).toString('base64url');
  const title = 'Bibliothèque : publier « ' + (clean.title || clean.id) + ' » comme référence';
  const body = 'Envoyé par l\'app MD. Clique simplement sur « Create » / « Submit new issue » : la bibliothèque partagée est mise à jour toute seule (1 à 2 minutes).\n\nmd-song:' + code + '\n';
  return 'https://github.com/' + repo + '/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
}
/** Inverse de publishLink (utilisé par l'action GitHub). */
function readPublishBody(body) {
  const m = String(body || '').match(/md-song:([A-Za-z0-9_-]+)/); if (!m) return null;
  return JSON.parse(require('zlib').inflateRawSync(Buffer.from(m[1], 'base64url')).toString('utf8'));
}

module.exports = { addVersions, mergeLibrary, publishSong, publishLink, readPublishBody, summarize, bySetlistDate };
