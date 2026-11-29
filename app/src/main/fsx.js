// Petits outils fichiers : lecture JSON tolérante, écriture atomique.
'use strict';
const fs = require('fs');
const crypto = require('crypto');

const rid = (n = 8) => crypto.randomBytes(n).toString('hex');

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}

/** Écrit dans un fichier temporaire puis renomme : jamais de fichier à moitié écrit en cas de coupure. */
function writeJSON(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1));
  fs.renameSync(tmp, file);
}

const safeName = s => String(s || '').replace(/[\\/:*?"<>|]/g, '-');

module.exports = { rid, readJSON, writeJSON, safeName };
