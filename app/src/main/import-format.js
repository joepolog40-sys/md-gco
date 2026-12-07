// Reconnaissance des fichiers importés (fonction pure, testée dans test/import.test.js).
'use strict';
const path = require('path');

/** Reconnaît le contenu d'un fichier importé (fonction pure, testée). */
function parseImport(file, text) {
  if (/\.html?$/i.test(file)) {
    const m = text.match(/<script id="data"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) return { file, error: 'pas de données MD dans ce fichier' };
    const st = JSON.parse(m[1]);
    return { file, kind: 'sheet', state: st, name: (st.meta && st.meta.date) || path.basename(file, path.extname(file)) };
  }
  const j = JSON.parse(text);
  if (j.mdsong && j.song && Array.isArray(j.song.sections)) return { file, kind: 'song', song: j.song };
  if (j.state && j.state.songs) return { file, kind: 'setlist', setlist: j };
  if (Array.isArray(j.songs) && !j.meta) return { file, kind: 'library', songs: j.songs };
  if (j.songs) return { file, kind: 'sheet', state: j, name: (j.meta && j.meta.date) || path.basename(file) };
  return { file, error: 'format inconnu' };
}

module.exports = { parseImport };
