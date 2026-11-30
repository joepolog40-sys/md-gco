'use strict';
// Parties MIDI par section : lecture du .mid et transposition vers la tonalité du chant.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'sheet', 'src', 'js', f), 'utf8');
// on charge seulement ce qu'il faut (keyMidi du pad + module MIDI), avec un faux navigateur minimal
function load() {
  const ctx = { LS: { get: () => null, set() {} }, document: { addEventListener() {} }, console };
  vm.createContext(ctx);
  const pad = read('13-pad.js').split('\n').filter(l => /^(const KEYI|function keyMidi)/.test(l)).join('\n');
  vm.runInContext(pad + '\n' + read('28-midi.js') + '\nthis.midiParse=midiParse;this.midiShift=midiShift;', ctx);
  return ctx;
}
test('le .mid du refrain test se relit en temps (noires)', () => {
  const { midiParse } = load();
  const buf = fs.readFileSync(path.join(__dirname, 'fixtures', 'refrain-test.mid'));
  const P = midiParse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  assert.ok(P.n.length > 50);
  assert.equal(Math.round(P.bpm), 82);
  // 1re mesure (Fa) : accord sur le 1 qui contient le Fa et le La
  const first = P.n.filter(x => x[0] === 0).map(x => x[2] % 12);
  assert.ok(first.includes(5) && first.includes(9), JSON.stringify(first));
  assert.ok(P.n.every(x => x[0] >= 0 && x[0] < 32 && x[1] > 0));
});
test('transposition : chemin le plus court vers la tonalité du chant', () => {
  const { midiShift } = load();
  assert.equal(midiShift('C', 'D'), 2);
  assert.equal(midiShift('C', 'A'), -3);
  assert.equal(midiShift('G', 'C'), 5);
  assert.equal(midiShift('Bb', 'Bb'), 0);
  assert.equal(midiShift('C', 'F#'), -6);
});
