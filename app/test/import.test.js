'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseImport } = require('../src/main/import-format');

test('import : setlist, bibliothèque, feuille HTML', () => {
  assert.equal(parseImport('a.mdset', JSON.stringify({ id: 'x', state: { songs: [] } })).kind, 'setlist');
  assert.equal(parseImport('b.json', JSON.stringify({ songs: [{ id: 's' }] })).kind, 'library');
  assert.equal(parseImport('c.mdsong', JSON.stringify({ mdsong: 1, song: { id: 's', title: 'S', sections: [] } })).kind, 'song');
  const html = '<html><script id="data" type="application/json">{"meta":{"date":"Dimanche"},"songs":[]}</script></html>';
  const r = parseImport('c.html', html); assert.equal(r.kind, 'sheet'); assert.equal(r.name, 'Dimanche');
  assert.ok(parseImport('d.html', '<html></html>').error);
  assert.ok(parseImport('e.json', '{"x":1}').error);
});
