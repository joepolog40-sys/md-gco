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
  if (!def || !Array.isArray(def.songs) || (cur.version || 1) >= (def.version || 1)) return none;
  const songs = cur.songs.slice();
  const index = new Map(songs.map((s, i) => [s.id, i]));
  const deleted = new Set(Array.isArray(cur.deleted) ? cur.deleted : []);
  let added = 0, updated = 0, proposed = 0;
  for (const s of def.songs) {
    const i = index.get(s.id);
    if (i == null) { if (!deleted.has(s.id)) { songs.push(s); added++; } }
    else if (!songs[i].edited) { if (JSON.stringify(songs[i]) !== JSON.stringify(s)) updated++; songs[i] = s; }
    else if (s.rev && s.rev !== songs[i].rev && !(songs[i].refUpdate && songs[i].refUpdate.rev === s.rev)) { songs[i] = Object.assign({}, songs[i], { refUpdate: s }); proposed++; }
  }
  const removed = new Set(Array.isArray(def.removed) ? def.removed : []);
  const out = Object.assign({}, cur, { songs: songs.filter(s => !(removed.has(s.id) && !s.edited)), version: def.version });
  return { lib: out, changed: true, added, updated, proposed };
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
  return { id: s.id, name: s.name, date: s.date || '', updated: s.updated || 0, n: songs.length, titles: songs.map(x => x.title) };
}

const bySetlistDate = (a, b) => (b.date || '').localeCompare(a.date || '') || b.updated - a.updated;

module.exports = { mergeLibrary, publishSong, summarize, bySetlistDate };
