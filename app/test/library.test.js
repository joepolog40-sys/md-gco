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

const { publishSong } = require('../src/main/library');

test('bibliothèque partagée : chant modifié gardé, nouvelle référence proposée, chant supprimé pas remis', () => {
  const lib = { version: 7, deleted: ['x'], songs: [{ id: 'a', rev: 1, t: 1, edited: true }, { id: 'b', rev: 1, t: 1 }] };
  const remote = { version: 8, songs: [{ id: 'a', rev: 2, t: 2 }, { id: 'b', rev: 2, t: 2 }, { id: 'x', rev: 1 }, { id: 'n', rev: 1 }] };
  const r = mergeLibrary(lib, remote);
  const by = Object.fromEntries(r.lib.songs.map(s => [s.id, s]));
  assert.equal(by.a.t, 1); assert.equal(by.a.refUpdate.t, 2); // ma version reste, la référence est proposée
  assert.equal(by.b.t, 2); assert.ok(!by.x); assert.ok(by.n);
  assert.deepEqual([r.added, r.updated, r.proposed], [1, 1, 1]);
  // même référence déjà proposée : pas reproposée
  assert.equal(mergeLibrary(Object.assign({}, r.lib, { version: 8 }), Object.assign({}, remote, { version: 9 })).proposed, 0);
});

test('publication admin : chant nettoyé, daté, version +1, même place', () => {
  const remote = { version: 8, removed: ['b'], songs: [{ id: 'a', t: 1 }, { id: 'b', t: 1 }, { id: 'c', t: 1 }] };
  const { lib, song } = publishSong(remote, { id: 'b', t: 5, edited: true, refUpdate: {}, libId: 'b', n: 3, sections: [{ t: 12 }] }, 42);
  assert.equal(lib.version, 9); assert.deepEqual(lib.songs.map(s => s.id), ['a', 'b', 'c']);
  assert.deepEqual(song, { id: 'b', t: 5, rev: 42, sections: [{ t: null }] });
  assert.deepEqual(lib.removed, []);
  assert.equal(remote.songs[1].t, 1); // l'original n'est pas modifié
});

const { publishLink, readPublishBody } = require('../src/main/library');

test('publication sans jeton : le lien GitHub contient le chant, relu à l\'identique', () => {
  const song = { id: 'a', title: 'Chant « test »', sections: [{ name: 'Intro', nash: '1 4 5' }] };
  const url = publishLink(song, 'joepolog40-sys/md-gco', 77);
  assert.match(url, /^https:\/\/github\.com\/joepolog40-sys\/md-gco\/issues\/new\?title=/);
  assert.ok(url.length < 8000);
  const body = decodeURIComponent(url.split('&body=')[1]);
  assert.deepEqual(readPublishBody(body), Object.assign({}, song, { rev: 77 }));
  assert.equal(readPublishBody('rien'), null);
});
