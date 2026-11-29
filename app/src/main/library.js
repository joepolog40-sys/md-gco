// Règles de la bibliothèque de chants (fonctions pures, testées dans test/library.test.js).
'use strict';

/**
 * Applique une nouvelle bibliothèque par défaut à celle de l'utilisateur.
 * - chants nouveaux : ajoutés
 * - chants que l'utilisateur n'a pas modifiés (`edited` absent) : remplacés
 * - chants retirés (`def.removed`) : supprimés sauf s'ils ont été modifiés
 * @returns {{lib: object, changed: boolean}}
 */
function mergeLibrary(lib, def) {
  const cur = lib && Array.isArray(lib.songs) ? lib : { songs: [] };
  if ((cur.version || 1) >= (def.version || 1)) return { lib: cur, changed: false };
  const songs = cur.songs.slice();
  const index = new Map(songs.map((s, i) => [s.id, i]));
  for (const s of def.songs || []) {
    const i = index.get(s.id);
    if (i == null) songs.push(s);
    else if (!songs[i].edited) songs[i] = s;
  }
  const removed = new Set(Array.isArray(def.removed) ? def.removed : []);
  const out = Object.assign({}, cur, { songs: songs.filter(s => !(removed.has(s.id) && !s.edited)), version: def.version });
  return { lib: out, changed: true };
}

/** Résumé d'une setlist pour la liste de l'accueil. */
function summarize(s) {
  const songs = (s.state && s.state.songs) || [];
  return { id: s.id, name: s.name, date: s.date || '', updated: s.updated || 0, n: songs.length, titles: songs.map(x => x.title) };
}

const bySetlistDate = (a, b) => (b.date || '').localeCompare(a.date || '') || b.updated - a.updated;

module.exports = { mergeLibrary, summarize, bySetlistDate };
