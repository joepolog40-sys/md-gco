'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/main/store');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'md-store-'));

test('premier lancement : bibliothèque par défaut + setlist d\'exemple', () => {
  const st = new Store(tmp()).init();
  assert.ok(st.getLibrary().songs.length > 50);
  const sets = st.listSetlists();
  assert.equal(sets.length, 1);
  assert.match(st.getSetlist(sets[0].id).topic, /^md-app\/[0-9a-f]+\//);
});

test('setlists : créer, enregistrer, mettre à la corbeille', () => {
  const dir = tmp(); const st = new Store(dir).init();
  const s = st.createSetlist({ name: 'Test' });
  s.state.songs.push({ title: 'Chant' }); st.saveSetlist(s);
  assert.equal(st.getSetlist(s.id).state.songs.length, 1);
  assert.equal(st.trashSetlist(s.id), true);
  assert.equal(st.getSetlist(s.id), null);
  assert.equal(fs.readdirSync(path.join(dir, 'corbeille')).length, 1);
});

test('sauvegardes de la feuille regroupées puis écrites au flush', () => {
  const st = new Store(tmp()).init(); const s = st.createSetlist({});
  st.queueSheetSave(s.id, { meta: {}, songs: [{ title: 'X' }], rev: 1 });
  st.queueSheetSave(s.id, { meta: {}, songs: [{ title: 'Y' }], rev: 2 });
  st.flush();
  assert.equal(st.getSetlist(s.id).state.songs[0].title, 'Y');
});

test('la clé MD n\'apparaît jamais dans la config envoyée à la feuille', () => {
  const st = new Store(tmp()).init(); const s = st.createSetlist({});
  const c = st.sheetConfig(s.id);
  assert.ok(!JSON.stringify(c).includes(st.cfg.ownerKey));
  assert.equal(c.ownerHash.length, 64);
});

test('sauvegarde du jour créée une seule fois', () => {
  const dir = tmp(); const st = new Store(dir).init();
  st.dailyBackup(); st.dailyBackup();
  assert.equal(fs.readdirSync(path.join(dir, 'sauvegardes')).filter(f => /^\d{4}/.test(f)).length, 1);
});
