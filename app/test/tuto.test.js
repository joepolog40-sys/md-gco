// Le tutoriel doit être revu à chaque livraison (Jo, 05.12.2026) : TUTO_VERSION = version de l'app.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const src = fs.readFileSync(path.join(root, 'src/renderer/home/js/tuto.js'), 'utf8');

test('le tutoriel est à jour pour la version de l\'app', () => {
  const m = src.match(/TUTO_VERSION\s*=\s*'([^']+)'/);
  assert.ok(m, 'TUTO_VERSION introuvable dans tuto.js');
  assert.strictEqual(m[1], pkg.version, `Tutoriel pas revu : mets à jour le texte de tuto.js pour ${pkg.version}, puis TUTO_VERSION = '${pkg.version}'`);
});

test('le tutoriel contient les deux parcours (live, setlists et chants)', () => {
  assert.match(src, /live: \{/);
  assert.match(src, /sets: \{/);
});

test('les touches du live citées dans le tutoriel existent dans la feuille', () => {
  const pad = fs.readFileSync(path.join(root, 'sheet/src/js/13-pad.js'), 'utf8');
  for (const k of ['enter:', 'x:', 'b:', 'n:', 'i:', 'r:', 'c:', 'p:', 't:', 'm:']) assert.ok(pad.includes(k + '()=>'), 'touche ' + k + ' absente du clavier live');
  // Standby = Entrée seulement (Jo, 07.12.2026) : F ne fait plus rien
  assert.ok(pad.includes("enter:()=>standby('click',e)"), 'Entrée doit faire le Standby');
  assert.ok(!pad.includes('f:()=>'), 'F ne doit plus faire le Standby');
  assert.ok(!/<kbd>F<\/kbd>/.test(fs.readFileSync(path.join(root, 'src/renderer/home/js/tuto.js'), 'utf8')), 'le tutoriel cite encore F');
});
