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

test('bibliothèque connectée : synchro, attente, retraits', () => {
  const remote = { version: 3, songs: [song('a', { rev: 1 }), song('b', { rev: 1 }), song('c', { rev: 5 })] };
  const local = { songs: [song('a', { rev: 0 }), Object.assign(song('b', { rev: 1, bpm: '99' }), { edited: true, baseRev: 1 }), song('old'), Object.assign(song('n'), { edited: true, isNew: true })] };
  const r = L.syncConnected(local, remote, 'gco');
  const ids = r.lib.songs.map(s => s.id);
  assert.deepEqual(ids.sort(), ['a', 'b', 'c', 'n']);
  assert.equal(r.lib.songs.find(s => s.id === 'b').bpm, '99'); // en attente : gardé
  assert.equal(r.removed, 1); assert.equal(r.lib.connVer, 3);
  assert.equal(L.syncConnected(r.lib, remote, 'gco').changed, false);
  // l'original a changé pendant que j'avais une modification en attente
  const r2 = L.syncConnected(r.lib, { version: 4, songs: [song('b', { rev: 2 })] }, 'gco');
  assert.equal(r2.lib.songs.find(s => s.id === 'b').refUpdate.rev, 2);
  // suppression en attente : reste supprimé
  const r3 = L.syncConnected({ songs: [], pendingDel: ['a'] }, { version: 2, songs: [song('a')] }, 'x');
  assert.equal(r3.lib.songs.length, 0); assert.deepEqual(r3.lib.pendingDel, ['a']);
});

test('publier tout : lots qui tiennent dans une adresse, action « batch » réservée aux propriétaires', () => {
  const big = Array.from({ length: 30 }, (_, i) => song('s' + i, { sections: Array.from({ length: 20 }, (_, k) => ({ name: 'Refrain ' + k + ' ' + Math.random().toString(36), kind: 'refrain', bars: 8, nash: Math.random().toString(36).repeat(3) })) }));
  const B = L.packBatches('gco', big, ['z']);
  assert.ok(B.length > 1); assert.equal(B.reduce((n, b) => n + b.songs.length, 0), 30); assert.deepEqual(B[0].del, ['z']);
  B.forEach(b => assert.ok(encodeURIComponent(L.reqBody(b)).length <= 7000 || b.songs.length === 1));
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }), 'bibliotheque/bibliotheque.json': { version: 1, songs: [song('z')] } });
  assert.equal(L.applyRequest(B[0], 'intrus', io).ok, false);
  for (const b of B) assert.ok(L.applyRequest(b, 'joepolog40-sys', io).ok);
  const lib = io.files['bibliotheque/bibliotheque.json'];
  assert.equal(lib.songs.length, 30); assert.deepEqual(lib.removed, ['z']);
});

test('import vers ma bibliothèque : en attente de publication, version ajoutée', () => {
  const s = song('a', { ver: 'pc', versions: [{ id: 'pc', label: 'Planning Center', sections: null }, { id: 'mt', label: 'MultiTracks', sections: [{ name: 'Tag', kind: 'tag', bars: 2 }] }] });
  const r = L.importPending({ songs: [song('a')] }, 'x', 'Église X', s);
  assert.equal(r.song.id, 'a-x'); assert.ok(r.song.edited && r.song.isNew); assert.equal(r.song.from.lib, 'x');
  assert.equal(L.importPending(r.lib, 'x', 'Église X', s).mode, 'already');
  const r2 = L.importPending(r.lib, 'x', 'Église X', s, 'mt'); assert.equal(r2.mode, 'already'); // déjà toutes les versions
  const one = L.importPending({ songs: [] }, 'x', 'Église X', s, 'mt');
  assert.equal(one.song.versions.length, 1);
  const r3 = L.importPending(one.lib, 'x', 'Église X', s, 'pc'); assert.equal(r3.mode, 'version'); assert.equal(r3.song.versions.length, 2);
  assert.deepEqual(L.pendingOf(r3.lib).songs.map(x => x.id), ['a']);
});

test('supprimer une bibliothèque : seulement celui qui l\'a créée, jamais GCO', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) }); io.remove = p => { delete io.files[p]; };
  const id = L.applyRequest({ t: 'new', fiche: { name: 'Test' } }, 'paul', io).lib;
  L.applyRequest({ t: 'edit', lib: id, owners: ['paul', 'marc'] }, 'paul', io);
  assert.equal(L.applyRequest({ t: 'drop', lib: id }, 'marc', io).ok, false);
  assert.ok(L.applyRequest({ t: 'drop', lib: id }, 'paul', io).ok);
  assert.equal(L.findLib(io.files[L.INDEX_PATH], id), null); assert.equal(io.files['bibliotheques/test.json'], undefined);
  assert.equal(L.applyRequest({ t: 'drop', lib: 'gco' }, 'joepolog40-sys', io).ok, false);
});

test('partage : on ne voit que ses bibliothèques, la connectée et celles dont on a le code', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) });
  const code = L.shareCode(); assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const id = L.applyRequest({ t: 'new', fiche: { name: 'Privée' }, shareHash: L.shareHash(code) }, 'paul', io).lib;
  const idx = io.files[L.INDEX_PATH];
  assert.ok(!JSON.stringify(idx).includes(L.normCode(code))); // le code n'est jamais en ligne
  assert.deepEqual(L.visibleLibs(idx, 'marc', 'gco', []).map(l => l.id), ['gco']);
  assert.deepEqual(L.visibleLibs(idx, 'paul', '', []).map(l => l.id), [id]);
  const found = idx.libs.find(l => l.shareHash === L.shareHash(code.toLowerCase().replace('-', ' ')));
  assert.equal(found.id, id);
  assert.deepEqual(L.visibleLibs(idx, 'marc', 'gco', { [id]: L.shareHash(code) }).map(l => l.id).sort(), ['gco', id].sort());
  // nouveau code par la fiche
  const c2 = L.shareCode(); L.applyRequest({ t: 'edit', lib: id, fiche: {}, shareHash: L.shareHash(c2) }, 'paul', io);
  assert.equal(L.findLib(io.files[L.INDEX_PATH], id).shareHash, L.shareHash(c2));
});

test('dé-partager : nouveau code (les anciens perdent l\'accès) ou ne plus partager du tout', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) });
  const see = (who, conn, known) => L.visibleLibs(io.files[L.INDEX_PATH], who, conn, known).map(l => l.id);
  // l'équipe connectée à GCO avant tout partage
  assert.deepEqual(see('', 'gco', {}), ['gco']);
  const c1 = L.shareCode(); L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, shareHash: L.shareHash(c1) }, 'joepolog40-sys', io);
  assert.deepEqual(see('', 'gco', {}), ['gco']);                        // premier partage : l'équipe garde l'accès
  assert.deepEqual(see('', '', { gco: L.shareHash(c1) }), ['gco']);      // un nouveau avec le code
  const c2 = L.shareCode(); L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, shareHash: L.shareHash(c2) }, 'joepolog40-sys', io);
  assert.deepEqual(see('', 'gco', {}), []);                             // ↻ nouveau code : les anciens n'ont plus accès
  assert.deepEqual(see('', 'gco', { gco: L.shareHash(c1) }), []);
  assert.deepEqual(see('', 'gco', { gco: L.shareHash(c2) }), ['gco']);
  L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, close: true }, 'joepolog40-sys', io);
  assert.deepEqual(see('', 'gco', { gco: L.shareHash(c2) }), []);       // 🚫 ne plus partager
  assert.deepEqual(see('joepolog40-sys', '', {}), ['gco']);             // le propriétaire la voit toujours
  assert.equal(L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, close: true }, 'intrus', io).ok, false);
});

test('accès par personne : chacun son code, on retire l\'accès à une seule personne', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) });
  const see = (conn, known) => L.visibleLibs(io.files[L.INDEX_PATH], '', conn, known).map(l => l.id);
  const cm = L.shareCode(), cp = L.shareCode(), hm = L.shareHash(cm), hp = L.shareHash(cp);
  L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, addShare: { h: hm, n: 'Marc' } }, 'joepolog40-sys', io);
  L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, addShare: { h: hp, n: 'Paul' } }, 'joepolog40-sys', io);
  assert.deepEqual(L.sharesOf(L.findLib(io.files[L.INDEX_PATH], 'gco')).map(x => x.n), ['Marc', 'Paul']);
  assert.deepEqual(see('', { gco: hm }), ['gco']); assert.deepEqual(see('', { gco: hp }), ['gco']);
  assert.deepEqual(see('gco', {}), ['gco']); // équipe connectée avant tout partage : garde l'accès
  L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, delShare: hm }, 'joepolog40-sys', io);
  assert.deepEqual(see('', { gco: hm }), []); assert.deepEqual(see('', { gco: hp }), ['gco']); // seul Marc perd l'accès
  L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, cutLegacy: true }, 'joepolog40-sys', io);
  assert.deepEqual(see('gco', {}), []); assert.deepEqual(see('gco', { gco: hp }), ['gco']);
  assert.equal(L.applyRequest({ t: 'edit', lib: 'gco', fiche: {}, delShare: hp }, 'paul', io).ok, false);
});

test('passage au serveur : le propriétaire GitHub dépose l\'empreinte de sa clé (claim)', () => {
  const io = memIO({ [L.INDEX_PATH]: L.seedIndex({ songs: [] }) });
  const h = 'a'.repeat(64);
  assert.equal(L.applyRequest({ t: 'claim', h }, 'intrus', io).ok, false);
  assert.ok(L.applyRequest({ t: 'claim', h }, 'joepolog40-sys', io).ok);
  assert.deepEqual(io.files['bibliotheques/claims.json'], { gco: [h] });
});
