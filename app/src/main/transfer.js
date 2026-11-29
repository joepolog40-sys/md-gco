// Import / export de fichiers (setlist .mdset, bibliothèque .json, feuille MD .html).
'use strict';
const fs = require('fs');
const path = require('path');
const { dialog } = require('electron');
const { writeJSON, safeName } = require('./fsx');

/** Reconnaît le contenu d'un fichier importé (fonction pure, testée). */
function parseImport(file, text) {
  if (/\.html?$/i.test(file)) {
    const m = text.match(/<script id="data"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) return { file, error: 'pas de données MD dans ce fichier' };
    const st = JSON.parse(m[1]);
    return { file, kind: 'sheet', state: st, name: (st.meta && st.meta.date) || path.basename(file, path.extname(file)) };
  }
  const j = JSON.parse(text);
  if (j.state && j.state.songs) return { file, kind: 'setlist', setlist: j };
  if (Array.isArray(j.songs) && !j.meta) return { file, kind: 'library', songs: j.songs };
  if (j.songs) return { file, kind: 'sheet', state: j, name: (j.meta && j.meta.date) || path.basename(file) };
  return { file, error: 'format inconnu' };
}

async function importFiles(win) {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Setlist, feuille MD ou bibliothèque', extensions: ['mdset', 'json', 'html', 'htm'] }] });
  if (r.canceled) return [];
  return r.filePaths.map(f => { try { return parseImport(f, fs.readFileSync(f, 'utf8')); } catch (e) { return { file: f, error: String(e.message || e) }; } });
}

async function exportSetlist(win, s) {
  if (!s) return false;
  const r = await dialog.showSaveDialog(win, { defaultPath: safeName(s.name || 'setlist') + '.mdset', filters: [{ name: 'Setlist MD', extensions: ['mdset', 'json'] }] });
  if (r.canceled) return false; writeJSON(r.filePath, s); return true;
}

async function exportLibrary(win, lib) {
  const r = await dialog.showSaveDialog(win, { defaultPath: 'Bibliothèque MD.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled) return false; writeJSON(r.filePath, lib); return true;
}

module.exports = { parseImport, importFiles, exportSetlist, exportLibrary };
