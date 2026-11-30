'use strict';
// Feuille MD -> référence : différences cochables et application.
const test = require('node:test');
const assert = require('node:assert/strict');
const { refDiff, refApply } = require('../src/main/reference');

const lib = { id: 'lib-x', title: 'X', key: 'C', bpm: '72', lead: 'Tim', next: '', barsSrc: 'songmap', tips: ['a'],
  sections: [{ name: 'Couplet 1', kind: 'couplet', bars: 8, nash: '1 4', i0: 3, i1: 3, call: '', t: 12 },
             { name: 'Refrain', kind: 'refrain', bars: 8, nash: '4 1 6 5', i0: 6, i1: 7, call: '', t: 40 }] };

test('mêmes sections : une ligne par champ modifié, le dimanche décoché', () => {
  const s = JSON.parse(JSON.stringify(lib)); Object.assign(s, { libId: 'lib-x', id: 'x', n: 2, key: 'D', lead: 'Ketsia' });
  s.sections[1].bars = 9; s.sections[1].call = 'Tout le monde !'; s.sections[0].t = 99;
  const d = refDiff(lib, s), by = Object.fromEntries(d.map(x => [x.id, x]));
  assert.equal(by['s:1:bars'].label, 'Refrain : 8 → 9 mesures'); assert.equal(by['s:1:bars'].on, true);
  assert.ok(by['s:1:call'].on);
  assert.equal(by['f:key'].group, 'sunday'); assert.equal(by['f:key'].on, false); assert.equal(by['f:lead'].on, false);
  assert.ok(!by['s:0:t'] && !by['f:id'] && !by['f:n'] && !by['f:libId'], 'position et identité ignorées');
  const c = refApply(lib, s, d.filter(x => x.on).map(x => x.id));
  assert.equal(c.sections[1].bars, 9); assert.equal(c.sections[1].call, 'Tout le monde !');
  assert.equal(c.key, 'C'); assert.equal(c.lead, 'Tim'); assert.equal(c.sections[0].t, 12);
  assert.equal(c.barsSrc, 'releve'); assert.equal(c.edited, true); assert.equal(c.id, 'lib-x');
  assert.equal(c.libId, undefined);
});
test('structure changée : une seule ligne qui remplace les sections', () => {
  const s = JSON.parse(JSON.stringify(lib)); s.sections.push({ name: 'Pont', kind: 'pont', bars: 4, nash: '6 5', i0: 8, i1: 9 });
  const d = refDiff(lib, s);
  assert.deepEqual(d.map(x => x.id), ['struct']);
  const c = refApply(lib, s, ['struct']);
  assert.equal(c.sections.length, 3); assert.equal(c.sections[0].t, 12); assert.equal(c.sections[2].t, null);
});
test('rien de coché : la référence ne change pas (sauf marque « modifié »)', () => {
  const s = JSON.parse(JSON.stringify(lib)); s.sections[0].bars = 12;
  const c = refApply(lib, s, []);
  assert.equal(c.sections[0].bars, 8); assert.equal(c.barsSrc, 'songmap');
});
test('chant absent de la bibliothèque : ajouté sans les champs de setlist', () => {
  const s = { id: 'y', n: 1, slot: 'Louange', cin: 2, title: 'Y', key: 'G', bpm: '80', lead: 'Tim', next: 'enchaîner', sections: [{ name: 'Intro', kind: 'intro', bars: 4, t: 3 }] };
  const d = refDiff(null, s); assert.equal(d[0].id, 'new');
  const c = refApply(null, s, ['new'], 'lib-y-1');
  assert.equal(c.id, 'lib-y-1'); assert.equal(c.key, 'G'); assert.equal(c.bpm, '80');
  assert.equal(c.n, undefined); assert.equal(c.slot, undefined); assert.equal(c.cin, undefined); assert.equal(c.lead, undefined); assert.equal(c.next, undefined);
  assert.equal(c.sections[0].t, null);
});

test('versions : la feuille sur la version MultiTracks met à jour cette version, pas Planning Center', () => {
  const L = JSON.parse(JSON.stringify(lib));
  L.ver = 'pc'; L.versions = [{ id: 'pc', label: 'Planning Center', sections: null },
    { id: 'mt', label: 'MultiTracks · X', sections: [{ name: 'Couplet 1', kind: 'couplet', bars: 8 }, { name: 'Refrain', kind: 'refrain', bars: 8 }, { name: 'Fin', kind: 'fin', bars: 3 }] }];
  const s = JSON.parse(JSON.stringify(L)); s.ver = 'mt'; s.sections = JSON.parse(JSON.stringify(L.versions[1].sections)); s.versions[0].sections = L.sections; s.versions[1].sections = null;
  s.sections[2].bars = 4;
  const d = refDiff(L, s);
  assert.deepEqual(d.map(x => x.id), ['s:2:bars']); assert.match(d[0].label, /MultiTracks/);
  const c = refApply(L, s, ['s:2:bars']);
  assert.equal(c.versions[1].sections[2].bars, 4); assert.equal(c.sections.length, 2); assert.equal(c.ver, 'pc'); assert.equal(c.barsSrc, 'songmap');
});
test('versions : une version perso créée dans la feuille devient une nouvelle version', () => {
  const s = JSON.parse(JSON.stringify(lib)); s.ver = 'v1'; s.versions = [{ id: 'pc', label: 'Planning Center', sections: lib.sections }, { id: 'v1', label: 'Version courte', sections: null }];
  s.sections = [s.sections[1]];
  const d = refDiff(lib, s); assert.equal(d[0].id, 'newver');
  const c = refApply(lib, s, ['newver']);
  assert.equal(c.versions.length, 2); assert.equal(c.versions[1].label, 'Version courte'); assert.equal(c.versions[1].sections.length, 1); assert.equal(c.sections.length, 2);
});
