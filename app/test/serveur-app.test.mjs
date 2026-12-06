// De bout en bout : les canaux de l'app (ipc.js, avec un faux Electron) + le vrai serveur (worker.js sur SQLite).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import Module from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import worker, { SCHEMA } from '../../server/worker.js';

const require = createRequire(import.meta.url);
// faux Electron
const H = new Map(); const opened = []; let clip = '';
const fakeElectron = { ipcMain: { handle: (n, f) => H.set(n, f), on: (n, f) => H.set(n, f) }, shell: { openExternal: u => opened.push(u), openPath: () => {} }, clipboard: { writeText: t => { clip = t; } }, app: { getVersion: () => 'test' } };
const orig = Module._load; Module._load = function (r, ...a) { return r === 'electron' ? fakeElectron : orig.call(this, r, ...a); };
const { registerIpc, syncLibrary } = require('../src/main/ipc.js');
const { Store } = require('../src/main/store.js');
const { LibServer } = require('../src/main/server.js');

function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(SCHEMA);
  const st = (sql, args = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...args) ?? null, all: async () => ({ results: db.prepare(sql).all(...args) }), run: async () => db.prepare(sql).run(...args) });
  return { prepare: sql => st(sql), batch: async L => { for (const s of L) await s.run(); } };
}
const env = { DB: d1() };
const GH = { 'bibliotheques/index.json': { libs: [{ id: 'gco', path: 'bibliotheque/bibliotheque.json', name: 'Gospel Center Oron', owners: ['joepolog40-sys'] }] }, 'bibliotheque/bibliotheque.json': { version: 5, songs: [{ id: 'a', title: 'A', sections: [{ name: 'Intro', kind: 'intro', bars: 4 }] }, { id: 'b', title: 'B', sections: [] }] } };
globalThis.fetch = async url => { const p = String(url).replace(/^https:\/\/raw\.githubusercontent\.com\/joepolog40-sys\/md-gco\/main\//, '').replace(/\?.*$/, ''); return GH[p] ? new Response(JSON.stringify(GH[p])) : new Response('x', { status: 404 }); };
const srvFetch = async (u, o) => worker.fetch(new Request(u, o), env);
const remote = { getIndex: async () => ({ index: GH['bibliotheques/index.json'] }) };

function app(dir) {
  H.clear(); const store = new Store(dir).init(); const srv = new LibServer({ fetch: srvFetch, base: 'https://srv' });
  registerIpc({ store, windows: {}, updater: {}, remote, srv });
  const call = (n, ...a) => H.get(n)({}, ...a);
  return { store, srv, call };
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'md-srv-'));

test('Jo : récupère GCO (claim), publie sans GitHub ; Marc lit avec son code puis perd l\'accès', async () => {
  // Jo, installation existante reliée à GCO
  const dj = tmp(); fs.writeFileSync(path.join(dj, 'bibliotheque.json'), JSON.stringify({ version: 5, songs: GH['bibliotheque/bibliotheque.json'].songs }));
  fs.writeFileSync(path.join(dj, 'reference.json'), JSON.stringify(GH['bibliotheque/bibliotheque.json']));
  fs.writeFileSync(path.join(dj, 'bibliotheques.json'), JSON.stringify({ github: 'joepolog40-sys', mine: 'gco' }));
  let J = app(dj);
  let st = await J.call('libs:cfg'); assert.equal(st.conn, 'gco'); assert.equal(st.canEdit, false); // pas encore de clé serveur
  const c = await J.call('libs:claim'); assert.ok(c.ok); assert.equal(opened.length, 1); // une seule demande GitHub
  const key = J.store.libCfg().claimKey;
  GH['bibliotheques/claims.json'] = { gco: [crypto.createHash('sha256').update('md-claim:' + key).digest('hex')] };
  assert.equal((await J.call('libs:claimCheck')).done, 1);
  st = await J.call('libs:cfg'); assert.equal(st.canEdit, true); assert.equal(st.creator, true);
  // modifier puis publier : direct
  const lib = J.store.getLibrary(); lib.songs[0].bpm = '99'; lib.songs[0].edited = true; lib.songs[0].baseRev = 0; J.store.saveLibrary(lib);
  const p = await J.call('libs:publishAll'); assert.ok(p.ok); assert.equal(p.mode, 'token'); assert.equal(opened.length, 1);
  // partager avec Marc
  const m = await J.call('libs:access', 'add', 'Marc', 'reader'); assert.match(m.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/); assert.equal(clip, m.code);

  // Marc : nouvelle installation
  const M = app(tmp());
  assert.equal((await M.call('libs:index', true)).libs.length, 0); // ne voit rien
  const ac = await M.call('libs:addCode', m.code.toLowerCase()); assert.equal(ac.id, 'gco');
  assert.ok((await M.call('libs:connect', 'gco')).ok);
  assert.equal(M.store.getLibrary().songs.find(s => s.id === 'a').bpm, '99');
  st = await M.call('libs:cfg'); assert.equal(st.canEdit, false);
  assert.equal((await M.call('libs:import', 'gco', 'a')).ok, false); // lecteur : pas d'import
  // Marc propose une correction, Jo la voit et l'accepte
  assert.ok((await M.call('libs:suggest', { id: 'a', title: 'A', bpm: '100', sections: [] }, 'trop lent')).ok);
  J = app(dj);
  const S = await J.call('libs:suggestions'); assert.equal(S.list.length, 1);
  assert.ok((await J.call('libs:accept', S.list[0])).ok);
  assert.equal((await J.call('libs:suggestions')).list.length, 0);
  // Jo retire l'accès à Marc
  const v = (await J.call('libs:index', true)).libs.find(l => l.id === 'gco');
  const marc = v.access.find(a => a.n === 'Marc'); assert.ok((await J.call('libs:access', 'del', marc.h)).ok);
  const r = await syncLibrary({ store: M.store, srv: M.srv });
  assert.equal(r.disconnected, 'gco'); assert.equal(M.store.getLibrary().songs.length, 0);
});

test('nouveau MD : crée sa bibliothèque, ajoute un co-propriétaire, supprime', async () => {
  const dp = tmp(); let P = app(dp);
  const n = await P.call('libs:new', { name: 'Église Paul', lang: 'FR' }); assert.ok(n.ok);
  assert.ok((await P.call('libs:connect', n.id)).ok);
  let st = await P.call('libs:cfg'); assert.equal(st.creator, true); assert.equal(st.connName, 'Église Paul');
  const co = await P.call('libs:access', 'add', 'Léa', 'owner');
  const L2 = app(tmp()); const a = await L2.call('libs:addCode', co.code); assert.equal(a.role, 'owner');
  await L2.call('libs:connect', n.id); assert.equal((await L2.call('libs:cfg')).canEdit, true);
  P = app(dp); // (un seul faux Electron : on rebranche Paul)
  const k = await P.call('libs:myKey'); assert.match(k.key, /^O-/);
  assert.ok((await P.call('libs:drop')).ok); assert.equal(P.store.libCfg().conn, '');
});
