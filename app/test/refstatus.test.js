'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { refStatus } = require('../src/main/reference');
const ref = { id: 'lib-a', title: 'A', key: 'G', bpm: '72', sections: [{ name: 'Refrain', kind: 'refrain', bars: 8, nash: '1 4', t: 3 }] };
test('statut face à la référence', () => {
  assert.strictEqual(refStatus(null, ref).st, 'perso');
  assert.strictEqual(refStatus(ref, JSON.parse(JSON.stringify(ref))).st, 'ref');
  const set = Object.assign(JSON.parse(JSON.stringify(ref)), { id: 'x', libId: 'lib-a', key: 'A', bpm: '80', n: 2 });
  set.sections[0].t = null;
  assert.strictEqual(refStatus(ref, set, true).st, 'ref', 'tona/BPM du jour ignorés dans une setlist');
  assert.strictEqual(refStatus(ref, set, false).st, 'mod', 'dans la bibliothèque, la tona compte');
  set.sections[0].nash = '1 5';
  const r = refStatus(ref, set, true);
  assert.strictEqual(r.st, 'mod'); assert.ok(r.items.some(x => /grille/.test(x)));
});

test('le lien vers l\'original (src, from) ne compte pas comme une modification', () => {
  const { refStatus } = require('../src/main/reference');
  const s = { id: 'a', title: 'A', key: 'G', sections: [{ name: 'Intro', kind: 'intro', bars: 4 }] };
  assert.equal(refStatus(s, Object.assign({}, s, { src: { lib: 'gco', id: 'a' }, from: { lib: 'x' } }), false).st, 'ref');
});
