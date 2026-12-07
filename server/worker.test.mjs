// Tests du serveur des bibliothèques : vraie base SQLite (node:sqlite) derrière une imitation de D1, GitHub simulé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import worker, { SCHEMA } from './worker.js';

function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(SCHEMA);
  const st = (sql, args = []) => ({
    bind: (...a) => st(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => db.prepare(sql).run(...args)
  });
  return { prepare: sql => st(sql), batch: async L => { for (const s of L) await s.run(); return []; } };
}
const GH = {};
globalThis.fetch = async url => { const p = String(url).replace(/^https:\/\/raw\.githubusercontent\.com\/joepolog40-sys\/md-gco\/main\//, '').replace(/\?.*$/, ''); return GH[p] ? new Response(JSON.stringify(GH[p])) : new Response('nope', { status: 404 }); };
const MASTER = "M-TEST-MASTER";
const env = { DB: d1(), MASTER_H: crypto.createHash("sha256").update("md-master:" + MASTER).digest("hex") };
const call = async (r, b, ip = '1.2.3.4') => (await worker.fetch(new Request('https://x/api/' + r, { method: 'POST', body: JSON.stringify(b), headers: { 'cf-connecting-ip': ip } }), env)).json().then(j => j);
const song = (id, extra = {}) => Object.assign({ id, title: 'Chant ' + id, key: 'G', sections: [{ name: 'Intro', kind: 'intro', bars: 4 }] }, extra);

GH['bibliotheques/index.json'] = { libs: [{ id: 'gco', path: 'bibliotheque/bibliotheque.json', name: 'Gospel Center Oron', owners: ['joepolog40-sys'] }] };
GH['bibliotheque/bibliotheque.json'] = { version: 7, songs: [song('a'), song('b')] };

test('GCO repris de GitHub à la première lecture, lisible par les anciens connectés', async () => {
  const v = await call('visible', { keys: {}, conn: 'gco' });
  assert.equal(v.libs.length, 1); assert.equal(v.libs[0].role, 'legacy'); assert.equal(v.libs[0].count, 2);
  const g = await call('get', { id: 'gco', legacy: true });
  assert.equal(g.version, 7); assert.equal(g.songs.length, 2);
  assert.equal((await call('get', { id: 'gco' })).error, 'accès refusé');
  assert.equal((await call('visible', { keys: {}, conn: '' })).libs.length, 0); // pas connecté : rien
});

test('récupérer GCO (claim), publier, partager par personne, retirer un accès', async () => {
  const key = 'O-' + 'K'.repeat(24);
  assert.equal((await call('claim', { id: 'gco', key })).waiting, true);
  GH['bibliotheques/claims.json'] = { gco: [crypto.createHash('sha256').update('md-claim:' + key).digest('hex')] };
  assert.ok((await call('claim', { id: 'gco', key })).ok);
  const v = await call('visible', { keys: { gco: key }, conn: 'gco' }); assert.equal(v.libs[0].role, 'creator'); assert.equal(v.libs[0].legacy, true);
  // publication directe
  const p = await call('publish', { id: 'gco', key, songs: [song('a', { bpm: '90', edited: true })], del: ['b'] });
  assert.ok(p.ok); assert.equal(p.version, 8);
  const g = await call('get', { id: 'gco', key }); assert.equal(g.songs.length, 1); assert.equal(g.songs[0].bpm, '90'); assert.equal(g.songs[0].edited, undefined); assert.deepEqual(g.removed, ['b']);
  assert.equal((await call('get', { id: 'gco', key, since: 8 })).same, true);
  assert.equal((await call('publish', { id: 'gco', key: 'O-FAUX', songs: [song('z')] })).error, 'accès refusé');
  // accès par personne
  const m = await call('access', { id: 'gco', key, add: { name: 'Marc' } }); const pa = await call('access', { id: 'gco', key, add: { name: 'Paul' } });
  assert.match(m.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const cm = await call('code', { code: m.code.toLowerCase() }); assert.equal(cm.id, 'gco'); assert.equal(cm.role, 'reader');
  assert.ok((await call('get', { id: 'gco', key: cm.key })).songs);
  const acc = (await call('visible', { keys: { gco: key } })).libs[0].access; assert.deepEqual(acc.map(a => a.n), ['Marc', 'Paul']);
  await call('access', { id: 'gco', key, del: acc[0].h });
  assert.equal((await call('get', { id: 'gco', key: cm.key })).error, 'accès refusé'); // Marc coupé
  assert.ok((await call('get', { id: 'gco', key: pa.code })).songs);               // Paul garde
  assert.equal((await call('access', { id: 'gco', key: pa.code, add: { name: 'X' } })).error, 'accès refusé'); // un lecteur ne partage pas
  // couper les anciens connectés
  await call('access', { id: 'gco', key, legacy: false });
  assert.equal((await call('get', { id: 'gco', legacy: true })).error, 'accès refusé');
  assert.equal((await call('visible', { keys: {}, conn: 'gco' })).libs.length, 0);
  // GCO ne se supprime pas
  assert.ok((await call('drop', { id: 'gco', key })).error);
});

test('nouvelle bibliothèque, co-propriétaire par code, suggestions, suppression par le créateur', async () => {
  const n = await call('new', { fiche: { name: 'Église Test', lang: 'FR' } }); assert.equal(n.id, 'eglise-test'); assert.match(n.key, /^O-/);
  const co = await call('access', { id: n.id, key: n.key, add: { name: 'Marc', role: 'owner' } });
  const c = await call('code', { code: co.code }); assert.equal(c.role, 'owner');
  assert.ok((await call('publish', { id: n.id, key: c.key, songs: [song('x')] })).ok); // le co-propriétaire publie
  const r = await call('access', { id: n.id, key: n.key, add: { name: 'Léa' } });
  assert.ok((await call('suggest', { id: n.id, key: r.code, song: song('x', { bpm: '100' }), note: 'pont trop court', who: 'Léa' })).ok);
  const S = await call('sugs', { id: n.id, key: n.key }); assert.equal(S.list.length, 1); assert.equal(S.list[0].login, 'Léa');
  assert.equal((await call('sugs', { id: n.id, key: r.code })).error, 'accès refusé');
  await call('publish', { id: n.id, key: n.key, songs: [S.list[0].song], closes: S.list[0].n });
  assert.equal((await call('sugs', { id: n.id, key: n.key })).list.length, 0);
  assert.ok((await call('drop', { id: n.id, key: c.key })).error); // co-propriétaire : non
  assert.ok((await call('drop', { id: n.id, key: n.key })).ok);
  assert.equal((await call('get', { id: n.id, key: n.key })).error, 'bibliothèque introuvable');
});

test('codes devinés : bloqué après 20 essais par heure', async () => {
  for (let i = 0; i < 20; i++) await call('code', { code: 'AAAA-AAA' + i }, '9.9.9.9');
  assert.match((await call('code', { code: 'BBBB-BBBB' }, '9.9.9.9')).error, /trop d'essais/);
});

test('🛡 admin master : journal, blocage d\'un code, droits, gel, historique et restauration', async () => {
  assert.equal((await call('admin', { master: 'faux', op: 'libs' }, '7.7.7.7')).error, 'clé master refusée');
  const n = await call('new', { fiche: { name: 'Admin Test' } });
  const lea = await call('access', { id: n.id, key: n.key, add: { name: 'Léa' } });
  await call('publish', { id: n.id, key: n.key, songs: [song('s1', { bpm: '80' })] });
  await call('publish', { id: n.id, key: n.key, songs: [song('s1', { bpm: '120' })] });
  const A = (await call('admin', { master: MASTER, op: 'libs' })).libs.find(l => l.id === n.id);
  assert.deepEqual(A.keys.map(k => k.name), ['Créateur', 'Léa']);
  const L = (await call('admin', { master: MASTER, op: 'log', lib: n.id })).log;
  assert.deepEqual(L.map(x => x.action), ['publish', 'publish', 'access+', 'new']);
  assert.deepEqual(L[0].detail, [{ id: 's1', t: 'Chant s1', op: 'pub' }]); assert.equal(L[0].who, 'Créateur');
  // bloquer Léa, puis la passer co-propriétaire et la débloquer
  const h = A.keys[1].h;
  await call('admin', { master: MASTER, op: 'key', h, blocked: true });
  assert.equal((await call('get', { id: n.id, key: lea.code })).error, 'accès refusé');
  assert.equal((await call('code', { code: lea.code })).error, 'code bloqué');
  await call('admin', { master: MASTER, op: 'key', h, blocked: false, role: 'owner' });
  assert.ok((await call('publish', { id: n.id, key: lea.code, songs: [song('s2')] })).ok);
  // gel : lecture seule, puis fermée
  await call('admin', { master: MASTER, op: 'state', lib: n.id, state: 'ro' });
  assert.match((await call('publish', { id: n.id, key: n.key, songs: [song('s3')] })).error, /gelée/);
  assert.ok((await call('get', { id: n.id, key: n.key })).songs);
  await call('admin', { master: MASTER, op: 'state', lib: n.id, state: 'closed' });
  assert.equal((await call('get', { id: n.id, key: n.key })).error, 'bibliothèque bloquée');
  await call('admin', { master: MASTER, op: 'state', lib: n.id, state: '' });
  // historique et restauration de l'ancienne version
  const H = await call('admin', { master: MASTER, op: 'hist', lib: n.id, id: 's1' });
  assert.equal(H.cur.bpm, '120'); assert.equal(H.hist.length, 1); assert.equal(H.hist[0].song.bpm, '80');
  await call('admin', { master: MASTER, op: 'restore', lib: n.id, id: 's1', at: H.hist[0].at });
  assert.equal((await call('get', { id: n.id, key: n.key })).songs.find(s => s.id === 's1').bpm, '80');
  const so = await call('admin', { master: MASTER, op: 'songs', lib: n.id }); assert.equal(so.songs.find(s => s.id === 's1').hist, 2);
  // nouveau code donné par l'admin
  const k = await call('admin', { master: MASTER, op: 'keyadd', lib: n.id, name: 'Tom', role: 'reader' });
  assert.ok((await call('get', { id: n.id, key: k.code })).songs);
});
