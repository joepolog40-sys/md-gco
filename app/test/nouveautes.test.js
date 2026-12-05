'use strict';
// Chaque version publiée doit avoir sa section dans NOUVEAUTES.md (affichée par « Voir les détails »).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
test('NOUVEAUTES.md décrit la version de package.json', () => {
  const v = require('../package.json').version;
  const md = fs.readFileSync(path.join(__dirname, '..', 'NOUVEAUTES.md'), 'utf8');
  const m = md.match(new RegExp('^## ' + v.replace(/\./g, '\\.') + '\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))', 'm'));
  assert.ok(m, `section « ## ${v} » manquante dans NOUVEAUTES.md`);
  assert.ok(/^\s*-\s+\S/m.test(m[1]), `aucune ligne « - … » sous ## ${v}`);
});
