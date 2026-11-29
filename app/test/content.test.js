'use strict';
// Contrôles du contenu livré : feuille assemblée et bibliothèque par défaut.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buildSheet, sheetScript } = require('../scripts/build-sheet');

test('la feuille s\'assemble et son code est valide', () => {
  const html = buildSheet();
  assert.match(html, /const VER=\d+;/);
  assert.ok(html.includes('<script id="data"'));
  new vm.Script(sheetScript()); // erreur de syntaxe = échec
});

test('une page de test n\'embarque jamais la clé MD en clair', () => {
  const html = buildSheet({ cfg: { mqtt: ['ws://x'], topic: 't', ownerKey: 'CLE-SECRETE-123' } });
  assert.ok(!html.includes('CLE-SECRETE-123'));
  assert.ok(html.includes('ownerHash'));
});

test('bibliothèque par défaut cohérente', () => {
  const lib = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'resources', 'defaults', 'bibliotheque.json'), 'utf8'));
  const kinds = new Set(['intro', 'couplet', 'prerefrain', 'refrain', 'pont', 'tag', 'fin']);
  const ids = new Set();
  for (const s of lib.songs) {
    assert.ok(!ids.has(s.id), 'id en double : ' + s.id); ids.add(s.id);
    assert.ok(s.title && Array.isArray(s.sections) && s.sections.length, s.id);
    for (const q of s.sections) {
      assert.ok(kinds.has(q.kind), `${s.title} : type ${q.kind}`);
      assert.ok(q.i0 >= 0 && q.i0 <= 10 && q.i1 >= 0 && q.i1 <= 10, `${s.title} : intensité`);
      assert.ok(+q.bars >= 1, `${s.title} : mesures`);
      assert.ok(!/\s[×x]\d\s*$/.test(q.name), `${s.title} : section « ×N » (${q.name})`);
    }
  }
});
