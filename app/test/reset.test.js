'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { resetFromLib } = require('../src/main/reset');
const lib = { id: 'lib-x', title: 'X', key: 'C', bpm: '72', lead: '', edited: true, ver: 'pc',
  sections: [{ name: 'Couplet', kind: 'couplet', bars: 8 }],
  versions: [{ id: 'pc', label: 'Planning Center', sections: null }, { id: 'mt', label: 'MultiTracks', sections: [{ name: 'Couplet', kind: 'couplet', bars: 8 }, { name: 'Fin', kind: 'fin', bars: 3 }] }] };
const set = { id: 'x', n: 3, slot: 'Louange', libId: 'lib-x', key: 'D', bpm: '74', lead: 'Tim', next: 'enchaîner', sections: [{ name: 'Faux', kind: 'pont', bars: 99 }] };

test('reset : sections de la bibliothèque, réglages du dimanche gardés', () => {
  const c = resetFromLib(set, lib, 'pc');
  assert.equal(c.sections[0].name, 'Couplet'); assert.equal(c.id, 'x'); assert.equal(c.n, 3); assert.equal(c.slot, 'Louange');
  assert.equal(c.libId, 'lib-x'); assert.equal(c.key, 'D'); assert.equal(c.lead, 'Tim'); assert.equal(c.edited, undefined);
});
test('reset dans une autre version, sans garder la tona', () => {
  const c = resetFromLib(set, lib, 'mt', ['lead']);
  assert.equal(c.ver, 'mt'); assert.equal(c.sections.length, 2); assert.equal(c.key, 'C'); assert.equal(c.lead, 'Tim');
  assert.equal(c.versions.find(v => v.id === 'pc').sections.length, 1);
  assert.equal(lib.sections.length, 1, 'la bibliothèque n\'est pas modifiée');
});
