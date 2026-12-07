// Import / export de fichiers (setlist .mdset, chant .mdsong, bibliothèque .json, feuille MD .html).
'use strict';
const fs = require('fs');
const path = require('path');
const { dialog } = require('electron');
const { writeJSON, safeName } = require('./fsx');
const { parseImport } = require('./import-format');

async function importFiles(win) {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Setlist, chant, feuille MD ou bibliothèque', extensions: ['mdset', 'mdsong', 'json', 'html', 'htm'] }] });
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

/** ⬇ Exporter un chant : un petit fichier .mdsong (toutes ses versions), à envoyer par WhatsApp ou mail. */
async function exportSong(win, song) {
  if (!song) return false;
  const c = JSON.parse(JSON.stringify(song)); for (const k of ['edited', 'refUpdate', 'libId', 'n', 'slot', 'src', 'from', 'isNew', 'baseRev']) delete c[k];
  (c.sections || []).forEach(q => { q.t = null; });
  const r = await dialog.showSaveDialog(win, { defaultPath: safeName(c.title || 'chant') + '.mdsong', filters: [{ name: 'Chant MD', extensions: ['mdsong'] }] });
  if (r.canceled) return false; writeJSON(r.filePath, { mdsong: 1, song: c }); return true;
}

module.exports = { importFiles, exportSetlist, exportLibrary, exportSong };
