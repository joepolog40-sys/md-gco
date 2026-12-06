'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/main/store');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'md-store-'));

test('premier lancement : bibliothèque vide (on importe depuis 🌐 Explorer) + setlist d\'exemple', () => {
  const st = new Store(tmp()).init();
  assert.equal(st.getLibrary().songs.length, 0);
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

test('1.14 : les chants de l\'ancienne bibliothèque partagée suivent GCO ; fusion par source', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'bibliotheque.json'), JSON.stringify({ version: 4, songs: [{ id: 'a', title: 'A', sections: [] }, { id: 'p', title: 'Perso', sections: [] }] }));
  fs.writeFileSync(path.join(dir, 'reference.json'), JSON.stringify({ version: 4, songs: [{ id: 'a', title: 'A', sections: [] }] }));
  const st = new Store(dir).init();
  const lib = st.getLibrary();
  assert.deepEqual(lib.songs[0].src, { lib: 'gco', id: 'a' }); assert.equal(lib.songs[1].src, undefined);
  assert.ok(fs.existsSync(path.join(dir, 'references', 'gco.json')));
  assert.equal(st.refSongOf(lib.songs[0]).title, 'A'); assert.equal(st.refSongOf(lib.songs[1]), null);
  const r = st.applySource('gco', { version: 5, songs: [{ id: 'a', title: 'A2', sections: [], rev: 9 }, { id: 'b', title: 'B', sections: [] }] }, false);
  assert.equal(r.updated, 1); assert.equal(r.added, 0); assert.equal(st.getLibrary().songs[0].title, 'A2');
  const r2 = st.applySource('gco', { version: 6, songs: [{ id: 'b', title: 'B', sections: [] }] }, true);
  assert.equal(r2.added, 1);
  const im = st.importSong('x', 'Église X', { id: 'z', title: 'Z', sections: [] });
  assert.equal(im.mode, 'new'); assert.equal(st.getLibrary().songs.find(s => s.id === 'z').src.lib, 'x');
  st.setLibCfg({ github: 'paul', mine: 'x' }); assert.equal(st.libCfg().mine, 'x');
  st.adoptPublished('p', 'x', 'p', 77); const p = st.getLibrary().songs.find(s => s.id === 'p');
  assert.deepEqual(p.src, { lib: 'x', id: 'p' }); assert.equal(p.rev, 77);
});

test('1.15 : bibliothèque connectée (premier choix, connexion, attente, publication)', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'bibliotheque.json'), JSON.stringify({ version: 4, songs: [{ id: 'a', title: 'A', sections: [] }, { id: 'p', title: 'Perso', sections: [] }, { id: 'e', title: 'E', sections: [], edited: true }] }));
  fs.writeFileSync(path.join(dir, 'reference.json'), JSON.stringify({ version: 4, songs: [{ id: 'a', title: 'A', sections: [] }, { id: 'e', title: 'E', sections: [] }] }));
  // lecteur : connecté à GCO, chants perso / modifiés mis de côté
  let st = new Store(dir).init(); let c = st.ensureConn();
  assert.equal(c.conn, 'gco'); assert.deepEqual(st.getMine().songs.map(s => s.id).sort(), ['e', 'p']);
  const r = st.applyConnected('gco', { version: 5, songs: [{ id: 'a', title: 'A', sections: [] }, { id: 'e', title: 'E', sections: [] }] });
  assert.deepEqual(st.getLibrary().songs.map(s => s.id).sort(), ['a', 'e']); assert.equal(r.removed, 1);
  // se connecter à une autre bibliothèque
  const k = st.connect('x', { version: 2, songs: [{ id: 'z', title: 'Z', sections: [] }] }, false);
  assert.ok(k.ok); assert.deepEqual(st.getLibrary().songs.map(s => s.id), ['z']); assert.equal(st.libCfg().conn, 'x');
  // propriétaire : import en attente puis publication
  const im = st.importPending('_mes', 'Mes anciens chants', st.getMine().songs[0]);
  assert.equal(im.mode, 'new'); assert.ok(st.getLibrary().songs.find(s => s.id === im.song.id).edited);
  st.markPublished([im.song.id], [], 99); const p = st.getLibrary().songs.find(s => s.id === im.song.id);
  assert.equal(p.edited, undefined); assert.equal(p.rev, 99);
  // propriétaire dès le départ : ses chants perso deviennent « à publier »
  const dir2 = tmp();
  fs.writeFileSync(path.join(dir2, 'bibliotheque.json'), JSON.stringify({ songs: [{ id: 'a', title: 'A', sections: [] }, { id: 'p', title: 'P', sections: [] }] }));
  fs.writeFileSync(path.join(dir2, 'reference.json'), JSON.stringify({ version: 4, songs: [{ id: 'a', title: 'A', sections: [] }] }));
  fs.writeFileSync(path.join(dir2, 'bibliotheques.json'), JSON.stringify({ github: 'joepolog40-sys', mine: 'gco' }));
  st = new Store(dir2).init(); c = st.ensureConn();
  assert.equal(c.conn, 'gco'); const lib = st.getLibrary();
  assert.ok(lib.songs.find(s => s.id === 'p').isNew); assert.ok(!lib.songs.find(s => s.id === 'a').edited);
  assert.equal(st.getMine().songs.length, 0);
});

test('accès retiré : la copie locale disparaît, les modifications sont gardées', () => {
  const dir = tmp(); const st = new Store(dir).init();
  st.connect('x', { version: 2, songs: [{ id: 'z', title: 'Z', sections: [] }] }, false);
  const lib = st.getLibrary(); lib.songs.push({ id: 'n', title: 'N', sections: [], edited: true, isNew: true }); st.saveLibrary(lib);
  const r = st.disconnect();
  assert.equal(r.disconnected, 'x'); assert.equal(st.getLibrary().songs.length, 0); assert.equal(st.libCfg().conn, '');
  assert.ok(st.getMine().songs.some(s => s.id === 'n'));
  assert.ok(fs.readdirSync(path.join(dir, 'sauvegardes')).some(f => f.startsWith('bibliotheque-retiree-x')));
});
