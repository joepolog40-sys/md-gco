'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { RemoteLibrary } = require('../src/main/remote');

const safe = { isEncryptionAvailable: () => true, encryptString: s => Buffer.from('enc:' + s), decryptString: b => b.toString().slice(4) };
const res = (status, body) => ({ ok: status < 300, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), json: async () => body });

test('lecture de la bibliothèque partagée sans jeton', async () => {
  const calls = [];
  const r = new RemoteLibrary({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'md-r-')), safeStorage: safe, fetch: async (u, o) => { calls.push([u, o]); return res(200, { version: 9, songs: [{ id: 'a' }] }); } });
  const g = await r.get();
  assert.equal(g.lib.version, 9);
  assert.match(calls[0][0], /repos\/joepolog40-sys\/md-gco\/contents\/bibliotheque\/bibliotheque\.json\?ref=main$/);
  assert.ok(!calls[0][1].headers.Authorization);
});

test('publication : jeton chiffré, PUT avec le sha, conflit réessayé une fois', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-r-'));
  let puts = 0; let sent = null;
  const fetch = async (u, o) => {
    if (o.method === 'PUT') { puts++; if (puts === 1) return res(409, {}); sent = JSON.parse(o.body); return res(200, {}); }
    assert.equal(o.headers.Authorization, 'Bearer github_pat_X');
    return res(200, { sha: 'abc', content: Buffer.from(JSON.stringify({ version: 3, songs: [{ id: 'a', t: 1 }] })).toString('base64') });
  };
  const r = new RemoteLibrary({ dir, safeStorage: safe, fetch });
  assert.equal((await r.publish({ id: 'a' })).error.includes('jeton'), true); // pas encore de jeton
  r.setToken(' github_pat_X ');
  assert.ok(!fs.readFileSync(path.join(dir, 'admin-jeton.bin')).toString().startsWith('github_pat')); // jamais en clair
  const p = await r.publish({ id: 'a', t: 2, edited: true });
  assert.equal(p.ok, true); assert.equal(puts, 2); assert.equal(sent.sha, 'abc'); assert.equal(sent.branch, 'main');
  const lib = JSON.parse(Buffer.from(sent.content, 'base64').toString());
  assert.equal(lib.version, 4); assert.equal(lib.songs[0].t, 2); assert.ok(!lib.songs[0].edited);
});

test('jeton refusé par GitHub : erreur marquée « auth » (l\'app publie alors par le navigateur)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-r-'));
  const r = new RemoteLibrary({ dir, safeStorage: safe, fetch: async () => res(401, {}) });
  r.setToken('github_pat_PERIME');
  const p = await r.publish({ id: 'a' });
  assert.equal(p.auth, true); assert.match(p.error, /jeton refusé/);
  assert.equal(r.hasToken(), false, 'jeton refusé = effacé');
  const r2 = new RemoteLibrary({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'md-r-')), safeStorage: safe, fetch: async (u, o) => o.method === 'PUT' ? res(403, {}) : res(200, { sha: 'x', content: Buffer.from('{"version":1,"songs":[]}').toString('base64') }) });
  r2.setToken('github_pat_LECTURE');
  const p2 = await r2.publish({ id: 'a' });
  assert.equal(p2.auth, true); assert.equal(r2.hasToken(), false);
});
