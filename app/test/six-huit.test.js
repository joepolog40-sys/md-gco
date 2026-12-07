// 6/8 comme MultiTracks (Jo, 07.12.2026) : le BPM est celui de la noire, clic sur les 6 croches, décompte 1 à 6
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const js = f => fs.readFileSync(path.join(__dirname, '../sheet/src/js', f), 'utf8');

test('BPM = noire : en 6/8 la noire pointée vaut BPM × 2/3', () => {
  const core = js('01-core.js');
  const src = ['TERN', 'QF', 'b2p'].map(n => core.split('\n').find(l => l.startsWith(`const ${n}=`))).join('\n');
  const { b2p, p2b, QF } = new Function(src + '\nreturn {b2p, p2b, QF};')();
  assert.equal(QF('6/8'), 1.5); assert.equal(QF('4/4'), 1);
  assert.ok(Math.abs(b2p(70, '6/8') - 60 / 70 * 1.5) < 1e-9); // Graves into Gardens : noire 70 → noire pointée ≈ 46,7
  assert.equal(b2p(120, '4/4'), .5);
  assert.ok(Math.abs(p2b(b2p(70, '6/8'), 1.5) - 70) < 1e-9, 'affichage : on retrouve le BPM de la noire');
});

test('aucune conversion tempo → durée oubliée dans la feuille', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '../sheet/src/js'))) {
    const s = js(f);
    assert.ok(!/=60\/\(?\(?(live\.bpmOver|bpmOf|MET\.bpm)/.test(s), `${f} : 60/BPM sans tenir compte du 6/8 (utiliser b2p)`);
  }
});

test('clic : en 6/8 toujours les 6 croches ; décompte « 1 2 3 4 5 6 »', () => {
  assert.match(js('08-audio-clock.js'), /function clickSub\(t,per\)\{if\(!per\|\|!sound\|\|!\(live\.tern\|\|CLK\.sub\)\)return/);
  assert.match(js('13-pad.js'), /function sayCnt\(b,t\)/);
});

test('accueil : durée et relevé en noires (6/8 = 3 noires par mesure)', () => {
  const core = fs.readFileSync(path.join(__dirname, '../src/renderer/home/js/core.js'), 'utf8');
  const line = core.split('\n').find(l => l.startsWith('export const QPB'));
  const QPB = new Function(line.replace('export const QPB =', 'return'))();
  assert.equal(QPB('6/8'), 3); assert.equal(QPB('12/8'), 6); assert.equal(QPB('4/4'), 4);
  assert.ok(!fs.readFileSync(path.join(__dirname, '../src/renderer/home/js/measure.js'), 'utf8').includes('BPB('));
});

test('6/8 : la voix compte 1 à 6 aussi en fin de section, pastilles des 6 croches', () => {
  const pad = js('13-pad.js');
  assert.ok(!/say\('n'\+\(beat\+1\),t\)/.test(pad), 'fin de section : utiliser sayCnt (sinon « 1, 2 » en 6/8)');
  assert.match(js('14-live.js'), /function paintBeats\(V,cnt\)/);
  assert.match(js('31-metronome.js'), /metBpb\(\)\*\(T3\?3:1\)/);
  // la classe « sub » est déjà cachée par la feuille : ne pas la réutiliser pour les pastilles
  assert.ok(!/' sub'/.test(js('14-live.js') + js('31-metronome.js')));
});
