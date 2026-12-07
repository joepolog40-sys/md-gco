// Accueil : chaque id="…" doit être unique (Jo, 07.12.2026 : « Ton nom » et le nom de la setlist avaient le même id, le nom ne s'enregistrait jamais)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

test('aucun id en double dans l\'accueil', () => {
  const dir = path.join(__dirname, '../src/renderer/home');
  const files = ['index.html', ...fs.readdirSync(path.join(dir, 'js')).map(f => 'js/' + f)];
  const seen = new Map();
  for (const f of files) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\bid="([A-Za-z][\w-]*)"/g)) {
    const id = m[1]; if (seen.has(id) && seen.get(id) !== f) assert.fail(`id « ${id} » dans ${seen.get(id)} et ${f}`); seen.set(id, f);
  }
});
