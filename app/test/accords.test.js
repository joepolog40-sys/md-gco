// Accords complets et mode Simplifié (Jo, 07.12.2026)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '../sheet/src/js/02-nashville.js'), 'utf8').split('// accents')[0];
const load = simple => new Function('cmode', 'chords', src + '\nreturn {toChords, simpNash, bassNash, toNotes, show};')(simple, false);
const { toChords, simpNash, bassNash, toNotes } = load(false);

test('accords complets : renversements, sus, 7e, add9, majeur sur 2/3/6', () => {
  const t = '1 1sus 5/7 6m7 4⁹ 2/♯4 2m7 6m9 1⁹sus4 ♭7 4/1 2maj⁷ 6maj 1sus2 5⁷ 4maj7 7 3/♯5 2m/1 4m';
  assert.equal(toChords(t, 'C'), 'C Csus4 G/B Am7 F(9) D/F♯ Dm7 Am9 Csus4(9) B♭ F/C D7 A Csus2 G7 Fmaj7 B° E/G♯ Dm/C Fm');
  assert.equal(toChords('2 3 6 ♭3 ♭6', 'G'), 'Am Bm Em B♭ E♭');
});

test('Simplifié : accords de base, mais le renversement reste (la basse joue la note de basse)', () => {
  const t = '1/3 5sus 6m7 4⁹ 2/♯4 2m7 6maj 5⁷ 4maj7 4m _5sus 1⁹/3 5sus/7 16th (2×)';
  assert.equal(simpNash(t), '1/3 5 6 4 2/♯4 2 6maj 5 4 4m _5 1/3 5/7 16th (2×)');
  assert.equal(toChords(simpNash(t), 'C'), 'C/E G Am F D/F♯ Dm A G F Fm _G C/E G/B 16th (2×)');
});

test('Basse : seulement la note que joue la basse (1/3 → 3)', () => {
  const t = '1/3 5sus 6m7 4⁹ 2/♯4 ♭7 _5sus 4/1 16th (2×)';
  assert.equal(bassNash(t), '3 5 6 4 ♯4 ♭7 _5 1 16th (2×)');
  assert.equal(toNotes(bassNash(t), 'C'), 'E G A F F♯ B♭ _G C 16th (2×)');
});

test('le bouton Normal / Simplifié existe dans la feuille', () => {
  const body = fs.readFileSync(path.join(__dirname, '../sheet/src/body.html'), 'utf8');
  assert.ok(body.includes('id="bSimple"'));
  const ev = fs.readFileSync(path.join(__dirname, '../sheet/src/js/07-events.js'), 'utf8');
  assert.ok(ev.includes("LS.set('cmode',cmode)"));
});
