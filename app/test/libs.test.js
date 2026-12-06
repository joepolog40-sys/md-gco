'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const L = require('../src/main/libs');

const memIO = (files = {}) => ({ files, read: p => (files[p] ? JSON.parse(JSON.stringify(files[p])) : null), write: (p, o) => { files[p] = JSON.parse(JSON.stringify(o)); } });
const song = (id, extra = {}) => Object.assign({ id, title: 'Chant ' + id, key: 'G', bpm: '72', sections: [{ name: 'Intro', kind: 'intro', bars: 4, nash: '1' }] }, extra);

test('demande : aller-retour md-req et ancien md-song', () => {
  const r = { t: 'new', fiche: { name: 'Église de Test' } };
  assert.deepEqual(L.readReq(L.reqBody(r)), r);
  const zlib = require('zlib');
  const old = 'md-song:' + zlib.deflateRawSync(Buffer.from(JSON.stringify(song('a')))).toString('base64url');
  assert.equal(L.readReq(old).lib, 'gco');
  assert.equal(L.readReq('rien'), null);
  assert.match(L.reqLink('o/r', 'T', r), /^https:\/\/github\.com\/o\/r\/issues\/new\?title=T&body=/);
});

test('créer une bibliothèque : tout le monde peut, le créateur en est propriétaire', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) });
  const r = L.applyRequest({ t: 'new', fiche: { name: 'Église Lausanne', lang: 'FR' } }, 'Paul-MD', io, 5);
  assert.ok(r.ok); assert.equal(r.lib, 'eglise-lausanne');
  const e = L.findLib(io.files[L.INDEX_PATH], 'eglise-lausanne');
  assert.deepEqual(e.owners, ['paul-md']); assert.equal(e.path, 'bibliotheques/eglise-lausanne.json');
  assert.deepEqual(io.files[e.path].songs, []);
  // même nom : identifiant différent
  assert.equal(L.applyRequest({ t: 'new', fiche: { name: 'Église Lausanne' } }, 'x', io).lib, 'eglise-lausanne-2');
  assert.equal(L.applyRequest({ t: 'new', fiche: {} }, 'x', io).ok, false);
});

test('publier : seulement les propriétaires ; co-propriétaires ajoutés par la fiche', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }), 'bibliotheque/bibliotheque.json': { version: 3, songs: [] } });
  const pub = { t: 'song', lib: 'gco', song: song('a', { edited: true, src: { lib: 'gco', id: 'a' } }) };
  const no = L.applyRequest(pub, 'intrus', io);
  assert.equal(no.ok, false); assert.equal(io.files['bibliotheque/bibliotheque.json'].songs.length, 0);
  const ok = L.applyRequest(pub, 'JoePolog40-sys', io, 9);
  assert.ok(ok.ok); const lib = io.files['bibliotheque/bibliotheque.json'];
  assert.equal(lib.version, 4); assert.equal(lib.songs[0].edited, undefined); assert.equal(lib.songs[0].src, undefined);
  assert.equal(L.findLib(io.files[L.INDEX_PATH], 'gco').count, 1);
  // l'intrus ne peut pas se rajouter ; un propriétaire peut l'ajouter
  assert.equal(L.applyRequest({ t: 'edit', lib: 'gco', owners: ['intrus'] }, 'intrus', io).ok, false);
  assert.ok(L.applyRequest({ t: 'edit', lib: 'gco', owners: ['joepolog40-sys', 'marc'] }, 'joepolog40-sys', io).ok);
  assert.ok(L.applyRequest(pub, 'marc', io).ok);
  // retrait
  assert.ok(L.applyRequest({ t: 'del', lib: 'gco', id: 'a' }, 'marc', io).ok);
  assert.deepEqual(io.files['bibliotheque/bibliotheque.json'].removed, ['a']);
});

test('suggestion : acceptée pour tout le monde, laissée ouverte avec une étiquette', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) });
  const r = L.applyRequest({ t: 'suggest', lib: 'gco', song: song('a') }, 'quelquun', io);
  assert.ok(r.ok); assert.equal(r.close, false); assert.equal(r.label, 'suggestion');
  const p = L.applyRequest({ t: 'song', lib: 'gco', song: song('a'), closes: 12 }, 'joepolog40-sys', io);
  assert.equal(p.closes, 12);
});

test('fusion : les chants importés suivent leur source ; la mienne ajoute ses nouveaux chants', () => {
  const ref = { version: 5, songs: [song('a', { rev: 2, bpm: '80' }), song('b', { rev: 2 })], removed: [] };
  const mine = { songs: [Object.assign(song('a', { rev: 1 }), { src: { lib: 'x', id: 'a' } }), song('perso')] };
  const r1 = L.mergeSource(mine, 'x', ref, false);
  assert.equal(r1.updated, 1); assert.equal(r1.added, 0); assert.equal(r1.lib.songs[0].bpm, '80');
  assert.equal(r1.lib.songs.length, 2);
  // même version : rien
  assert.equal(L.mergeSource(r1.lib, 'x', ref, false).changed, false);
  // la mienne : ajoute b
  const r2 = L.mergeSource(mine, 'x', ref, true); assert.equal(r2.added, 1);
  // modifié chez moi : proposé, pas écrasé
  const ed = { songs: [Object.assign(song('a', { rev: 1, edited: true, bpm: '60' }), { src: { lib: 'x', id: 'a' } })] };
  const r3 = L.mergeSource(ed, 'x', ref, false);
  assert.equal(r3.proposed, 1); assert.equal(r3.lib.songs[0].bpm, '60'); assert.equal(r3.lib.songs[0].refUpdate.bpm, '80');
});

test('import : chant entier, ou une seule version ajoutée au chant déjà importé', () => {
  const s = song('a', { ver: 'pc', versions: [{ id: 'pc', label: 'Planning Center', sections: null }, { id: 'mt', label: 'MultiTracks', sections: [{ name: 'Tag', kind: 'tag', bars: 2 }] }] });
  const r1 = L.importSong({ songs: [] }, 'x', 'Église X', s);
  assert.equal(r1.mode, 'new'); assert.deepEqual(r1.song.src, { lib: 'x', id: 'a' }); assert.equal(r1.song.versions.length, 2);
  assert.equal(L.importSong(r1.lib, 'x', 'Église X', s).mode, 'already');
  // seule version MT d'un autre chant
  const r2 = L.importSong({ songs: [song('a')] }, 'x', 'Église X', s, 'mt');
  assert.equal(r2.mode, 'new'); assert.equal(r2.song.id, 'a-x'); assert.equal(r2.song.sections[0].name, 'Tag'); assert.equal(r2.song.versions.length, 1);
  // version ajoutée à un chant déjà importé
  const base = L.importSong({ songs: [] }, 'x', 'Église X', song('a')).lib;
  const r3 = L.importSong(base, 'x', 'Église X', s, 'mt');
  assert.equal(r3.mode, 'version'); assert.equal(r3.song.versions.length, 2); assert.equal(r3.song.versions[1].sections[0].name, 'Tag');
});

test('migration : les chants de l\'ancienne bibliothèque partagée suivent GCO', () => {
  const r = L.migrateLegacy({ version: 7, songs: [song('a'), song('perso')] }, { songs: [song('a')] });
  assert.deepEqual(r.lib.songs[0].src, { lib: 'gco', id: 'a' }); assert.equal(r.lib.songs[1].src, undefined);
  assert.equal(r.lib.srcVer.gco, 7); assert.equal(L.migrateLegacy(r.lib, { songs: [] }).changed, false);
});

test('script de l\'action : crée une bibliothèque dans un dépôt de test, refuse un chemin hors bibliothèques', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'md-libs-'));
  fs.mkdirSync(path.join(root, 'bibliotheques')); fs.writeFileSync(path.join(root, L.INDEX_PATH), JSON.stringify(L.seedIndex({ songs: [] })));
  const out = path.join(root, 'res.json');
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'libs-action.js')], { env: { BODY: L.reqBody({ t: 'new', fiche: { name: 'Test' } }), LOGIN: 'paul', ROOT: root, OUT: out }, stdio: 'pipe' });
  assert.ok(JSON.parse(fs.readFileSync(out, 'utf8')).ok);
  assert.ok(fs.existsSync(path.join(root, 'bibliotheques', 'test.json')));
  // index trafiqué avec un chemin dangereux : refusé
  const idx = JSON.parse(fs.readFileSync(path.join(root, L.INDEX_PATH), 'utf8')); idx.libs.push({ id: 'evil', path: '../../etc/x.json', owners: ['paul'] });
  fs.writeFileSync(path.join(root, L.INDEX_PATH), JSON.stringify(idx));
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'libs-action.js')], { env: { BODY: L.reqBody({ t: 'song', lib: 'evil', song: song('z') }), LOGIN: 'paul', ROOT: root, OUT: out }, stdio: 'pipe' });
  assert.equal(JSON.parse(fs.readFileSync(out, 'utf8')).ok, false);
});
