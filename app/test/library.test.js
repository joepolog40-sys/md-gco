'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { mergeLibrary, summarize, bySetlistDate } = require('../src/main/library');

test('mise à jour de la bibliothèque : ajoute, remplace, garde ce que Jo a modifié', () => {
  const lib = { version: 4, songs: [{ id: 'a', t: 1 }, { id: 'b', t: 1, edited: true }, { id: 'c', t: 1 }, { id: 'd', t: 1, edited: true }] };
  const def = { version: 5, removed: ['c', 'd'], songs: [{ id: 'a', t: 2 }, { id: 'b', t: 2 }, { id: 'e', t: 2 }] };
  const { lib: out, changed } = mergeLibrary(lib, def);
  assert.equal(changed, true);
  assert.equal(out.version, 5);
  assert.deepEqual(out.songs.map(s => [s.id, s.t]), [['a', 2], ['b', 1], ['d', 1], ['e', 2]]);
});

test('pas de mise à jour si la version est la même', () => {
  const lib = { version: 5, songs: [{ id: 'a' }] };
  assert.equal(mergeLibrary(lib, { version: 5, songs: [] }).changed, false);
});

test('résumé et tri des setlists (plus récente en premier)', () => {
  const s = summarize({ id: 'x', name: 'N', date: '2026-11-29', state: { songs: [{ title: 'A' }, { title: 'B' }] } });
  assert.deepEqual(s.titles, ['A', 'B']); assert.equal(s.n, 2);
  const l = [{ date: '2026-01-01', updated: 0 }, { date: '2026-12-01', updated: 0 }, { date: '', updated: 5 }].sort(bySetlistDate);
  assert.equal(l[0].date, '2026-12-01');
});
