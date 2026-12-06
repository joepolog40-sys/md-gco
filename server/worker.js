// Serveur des bibliothèques de l'app MD (Cloudflare Worker + base D1) — Jo, 06.12.2026.
// Remplace les demandes GitHub : créer, publier, partager par personne, suggestions… tout se fait directement depuis l'app.
// Personne n'a de compte : chaque bibliothèque a des clés (empreintes SHA-256 seulement dans la base).
//   - propriétaire : clé longue donnée à la création (ou code d'invitation « co-propriétaire »)
//   - lecteur : code par personne (XXXX-XXXX), retirable un par un
// Les bibliothèques déjà sur GitHub (GCO…) sont reprises automatiquement à la première lecture (« anciens connectés »),
// et leur propriétaire les récupère une fois avec une demande GitHub (« claim »).
const GH_RAW = 'https://raw.githubusercontent.com/joepolog40-sys/md-gco/main/';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
const bad = (msg, s = 400) => J({ error: msg }, s);
const enc = new TextEncoder();
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', enc.encode(String(s))); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = n => { const b = crypto.getRandomValues(new Uint8Array(n)); let s = ''; for (const x of b) s += A[x % A.length]; return s; };
const newCode = () => { const s = rnd(8); return s.slice(0, 4) + '-' + s.slice(4); };
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const keyHash = k => sha('md-key:' + (String(k || '').startsWith('O-') ? String(k) : normCode(k)));
const slug = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'biblio';
const FICHE = ['name', 'church', 'lang', 'style', 'descr'];
const fiche = f => { const o = {}; for (const k of FICHE) { const v = f && (f[k] ?? (k === 'descr' ? f.desc : undefined)); if (v != null) o[k] = String(v).replace(/\s+/g, ' ').trim().slice(0, k === 'descr' ? 300 : 60); } return o; };
function cleanSong(s, rev) {
  const c = JSON.parse(JSON.stringify(s));
  for (const k of ['edited', 'refUpdate', 'libId', 'n', 'slot', 'src', 'from', 'isNew', 'baseRev']) delete c[k];
  (c.sections || []).forEach(q => { q.t = null; });
  c.rev = rev; return c;
}
const libMeta = (l, extra) => Object.assign({ id: l.id, name: l.name, church: l.church || '', lang: l.lang || '', style: l.style || '', desc: l.descr || '', count: l.count || 0, updated: l.updated, version: l.version }, extra || {});

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS libs(id TEXT PRIMARY KEY, name TEXT, church TEXT, lang TEXT, style TEXT, descr TEXT, version INTEGER DEFAULT 1, updated INTEGER, legacy INTEGER DEFAULT 0, creator TEXT, count INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS songs(lib TEXT, id TEXT, rev INTEGER, data TEXT, PRIMARY KEY(lib, id));
CREATE TABLE IF NOT EXISTS removed(lib TEXT, id TEXT, PRIMARY KEY(lib, id));
CREATE TABLE IF NOT EXISTS keys(h TEXT PRIMARY KEY, lib TEXT, role TEXT, name TEXT, code TEXT, created INTEGER);
CREATE INDEX IF NOT EXISTS keys_lib ON keys(lib);
CREATE TABLE IF NOT EXISTS sugs(n INTEGER PRIMARY KEY AUTOINCREMENT, lib TEXT, song TEXT, note TEXT, who TEXT, at INTEGER, state TEXT DEFAULT 'open');
CREATE TABLE IF NOT EXISTS fails(ip TEXT, at INTEGER);
`;

// ---------- accès ----------
async function roleOf(db, lib, key) {
  if (!key) return null;
  const r = await db.prepare('SELECT role FROM keys WHERE h = ? AND lib = ?').bind(await keyHash(key), lib).first();
  return r ? r.role : null;
}
const isOwner = r => r === 'owner' || r === 'creator';

// ---------- reprise des bibliothèques GitHub (une fois, à la première lecture) ----------
async function ghJSON(path) { try { const r = await fetch(GH_RAW + path + '?t=' + Date.now(), { cf: { cacheTtl: 0 } }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
async function ensureImported(env, id) {
  const db = env.DB;
  const have = await db.prepare('SELECT id FROM libs WHERE id = ?').bind(id).first(); if (have) return true;
  const idx = await ghJSON('bibliotheques/index.json'); const e = idx && (idx.libs || []).find(l => l.id === id); if (!e) return false;
  const lib = await ghJSON(e.path); if (!lib || !Array.isArray(lib.songs)) return false;
  const now = Date.now(); const st = [db.prepare('INSERT OR IGNORE INTO libs(id,name,church,lang,style,descr,version,updated,legacy,count) VALUES (?,?,?,?,?,?,?,?,1,?)').bind(id, e.name || id, e.church || '', e.lang || '', e.style || '', e.desc || '', lib.version || 1, now, lib.songs.length)];
  for (const s of lib.songs) st.push(db.prepare('INSERT OR IGNORE INTO songs(lib,id,rev,data) VALUES (?,?,?,?)').bind(id, s.id, s.rev || 0, JSON.stringify(s)));
  for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
  return true;
}

// ---------- routes ----------
const R = {};
/** Bibliothèques que je vois : celles dont j'ai une clé, + l'ancienne connectée (« connectés avant ») tant que legacy. */
R.visible = async (env, b) => {
  const db = env.DB, keys = b.keys || {}, out = [];
  const leg = new Set([b.conn, ...(Array.isArray(b.legacy) ? b.legacy : [])].filter(Boolean)); // bibliothèques où j'étais connecté sans code
  const ids = [...new Set([...Object.keys(keys), ...leg])].slice(0, 30);
  for (const id of ids) await ensureImported(env, id);
  for (const id of ids) {
    const l = await db.prepare('SELECT * FROM libs WHERE id = ?').bind(id).first(); if (!l) continue;
    const role = await roleOf(db, id, keys[id]);
    if (!role && !(leg.has(id) && l.legacy)) continue;
    const extra = { role: role || 'legacy' };
    if (isOwner(role)) {
      const me = await keyHash(keys[id]);
      const K = await db.prepare('SELECT h, role, name, code, created FROM keys WHERE lib = ? ORDER BY created').bind(id).all();
      extra.access = K.results.filter(k => k.h !== me && k.role !== 'creator').map(k => ({ h: k.h, n: k.name, role: k.role, code: k.code || '' }));
      extra.legacy = !!l.legacy; extra.creator = role === 'creator';
      extra.sugs = (await db.prepare("SELECT COUNT(*) AS n FROM sugs WHERE lib = ? AND state = 'open'").bind(id).first()).n;
    }
    out.push(libMeta(l, extra));
  }
  return J({ libs: out });
};
/** ＋ Code : un code reçu d'un propriétaire (lecteur ou co-propriétaire). */
R.code = async (env, b, ip) => {
  const db = env.DB; const since = Date.now() - 3600e3;
  const f = await db.prepare('SELECT COUNT(*) AS n FROM fails WHERE ip = ? AND at > ?').bind(ip, since).first();
  if (f.n >= 20) return bad('trop d\'essais, réessaie dans une heure', 429);
  const k = await db.prepare('SELECT lib, role FROM keys WHERE h = ?').bind(await keyHash(b.code)).first();
  if (!k) { await db.prepare('INSERT INTO fails(ip, at) VALUES (?, ?)').bind(ip, Date.now()).run(); return bad('code inconnu', 404); }
  const l = await db.prepare('SELECT * FROM libs WHERE id = ?').bind(k.lib).first();
  return J({ id: k.lib, name: l ? l.name : k.lib, role: k.role, key: String(b.code).startsWith('O-') ? String(b.code).trim() : normCode(b.code).replace(/^(.{4})/, '$1-') });
};
R.get = async (env, b) => {
  const db = env.DB; await ensureImported(env, b.id);
  const l = await db.prepare('SELECT * FROM libs WHERE id = ?').bind(b.id).first(); if (!l) return bad('bibliothèque introuvable', 404);
  const role = await roleOf(db, b.id, b.key);
  if (!role && !(b.legacy && l.legacy)) return bad('accès refusé', 403);
  if (b.since && b.since >= l.version) return J({ version: l.version, same: true });
  const S = await db.prepare('SELECT data FROM songs WHERE lib = ?').bind(b.id).all();
  const D = await db.prepare('SELECT id FROM removed WHERE lib = ?').bind(b.id).all();
  return J({ version: l.version, songs: S.results.map(r => JSON.parse(r.data)), removed: D.results.map(r => r.id), meta: libMeta(l) });
};
R.new = async (env, b) => {
  const db = env.DB; const f = fiche(b.fiche); if (!f.name) return bad('il manque le nom');
  let id = slug(f.name), n = 2; while (await db.prepare('SELECT id FROM libs WHERE id = ?').bind(id).first() || (await ghJSON('bibliotheques/index.json') || { libs: [] }).libs.some(l => l.id === id)) id = slug(f.name) + '-' + n++;
  const key = 'O-' + rnd(24), now = Date.now();
  await db.batch([
    db.prepare('INSERT INTO libs(id,name,church,lang,style,descr,version,updated,legacy,count) VALUES (?,?,?,?,?,?,1,?,0,0)').bind(id, f.name, f.church || '', f.lang || '', f.style || '', f.descr || '', now),
    db.prepare('INSERT INTO keys(h, lib, role, name, code, created) VALUES (?,?,?,?,?,?)').bind(await keyHash(key), id, 'creator', 'Créateur', null, now)
  ]);
  return J({ id, key, name: f.name });
};
const needOwner = async (env, b) => { const r = await roleOf(env.DB, b.id, b.key); return isOwner(r) ? r : null; };
R.edit = async (env, b) => {
  if (!await needOwner(env, b)) return bad('accès refusé', 403);
  const f = fiche(b.fiche); const sets = Object.keys(f); if (!sets.length) return J({ ok: true });
  await env.DB.prepare(`UPDATE libs SET ${sets.map(k => k + ' = ?').join(', ')}, updated = ? WHERE id = ?`).bind(...sets.map(k => f[k]), Date.now(), b.id).run();
  return J({ ok: true });
};
R.drop = async (env, b) => {
  if (b.id === 'gco') return bad('Gospel Center Oron ne peut pas être supprimée', 403);
  if (await roleOf(env.DB, b.id, b.key) !== 'creator') return bad('seul le créateur peut supprimer', 403);
  const db = env.DB; await db.batch(['libs WHERE id', 'songs WHERE lib', 'removed WHERE lib', 'keys WHERE lib', 'sugs WHERE lib'].map(t => db.prepare(`DELETE FROM ${t} = ?`).bind(b.id)));
  return J({ ok: true });
};
R.publish = async (env, b) => {
  if (!await needOwner(env, b)) return bad('accès refusé', 403);
  const db = env.DB, rev = Date.now(); const S = (b.songs || []).filter(s => s && s.id && Array.isArray(s.sections)); const D = (b.del || []).map(String);
  if (!S.length && !D.length) return J({ ok: true, n: 0 });
  const st = [];
  for (const s of S) { const c = cleanSong(s, rev); st.push(db.prepare('INSERT OR REPLACE INTO songs(lib,id,rev,data) VALUES (?,?,?,?)').bind(b.id, c.id, rev, JSON.stringify(c)), db.prepare('DELETE FROM removed WHERE lib = ? AND id = ?').bind(b.id, c.id)); }
  for (const id of D) st.push(db.prepare('DELETE FROM songs WHERE lib = ? AND id = ?').bind(b.id, id), db.prepare('INSERT OR IGNORE INTO removed(lib,id) VALUES (?,?)').bind(b.id, id));
  for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
  const c = await db.prepare('SELECT COUNT(*) AS n FROM songs WHERE lib = ?').bind(b.id).first();
  await db.prepare('UPDATE libs SET version = version + 1, updated = ?, count = ? WHERE id = ?').bind(rev, c.n, b.id).run();
  const l = await db.prepare('SELECT version FROM libs WHERE id = ?').bind(b.id).first();
  if (b.closes) await db.prepare("UPDATE sugs SET state = 'accepted' WHERE n = ? AND lib = ?").bind(+b.closes, b.id).run();
  return J({ ok: true, rev, version: l.version, n: S.length + D.length });
};
/** Accès par personne : add {name, role: 'reader'|'owner'} → code ; del h ; legacy false = couper les anciens connectés. */
R.access = async (env, b) => {
  const role = await needOwner(env, b); if (!role) return bad('accès refusé', 403);
  const db = env.DB;
  if (b.add) {
    const code = newCode(), r = b.add.role === 'owner' ? 'owner' : 'reader';
    await db.prepare('INSERT INTO keys(h, lib, role, name, code, created) VALUES (?,?,?,?,?,?)').bind(await keyHash(code), b.id, r, String(b.add.name || '?').trim().slice(0, 40), code, Date.now()).run();
    return J({ ok: true, code });
  }
  if (b.del) { await db.prepare("DELETE FROM keys WHERE h = ? AND lib = ? AND role != 'creator'").bind(String(b.del), b.id).run(); return J({ ok: true }); }
  if (b.legacy === false) { await db.prepare('UPDATE libs SET legacy = 0 WHERE id = ?').bind(b.id).run(); return J({ ok: true }); }
  return bad('rien à faire');
};
R.suggest = async (env, b) => {
  const db = env.DB; const l = await db.prepare('SELECT legacy FROM libs WHERE id = ?').bind(b.id).first(); if (!l) return bad('bibliothèque introuvable', 404);
  if (!await roleOf(db, b.id, b.key) && !(b.legacy && l.legacy)) return bad('accès refusé', 403);
  if (!b.song || !Array.isArray(b.song.sections)) return bad('chant illisible');
  const r = await db.prepare('INSERT INTO sugs(lib, song, note, who, at) VALUES (?,?,?,?,?)').bind(b.id, JSON.stringify(cleanSong(b.song, Date.now())), String(b.note || '').slice(0, 500), String(b.who || '').slice(0, 40), Date.now()).run();
  return J({ ok: true });
};
R.sugs = async (env, b) => {
  if (!await needOwner(env, b)) return bad('accès refusé', 403);
  const S = await env.DB.prepare("SELECT n, song, note, who, at FROM sugs WHERE lib = ? AND state = 'open' ORDER BY n").bind(b.id).all();
  return J({ list: S.results.map(x => ({ n: x.n, song: JSON.parse(x.song), note: x.note, login: x.who, at: new Date(x.at).toISOString() })) });
};
R.sugclose = async (env, b) => {
  if (!await needOwner(env, b)) return bad('accès refusé', 403);
  await env.DB.prepare('UPDATE sugs SET state = ? WHERE n = ? AND lib = ?').bind(b.accepted ? 'accepted' : 'refused', +b.n, b.id).run();
  return J({ ok: true });
};
/** Récupérer une bibliothèque GitHub : le propriétaire GitHub a déposé l'empreinte de sa clé (bibliotheques/claims.json). */
R.claim = async (env, b) => {
  const db = env.DB; if (!String(b.key || '').startsWith('O-')) return bad('clé invalide');
  const claims = await ghJSON('bibliotheques/claims.json'); const h = await sha('md-claim:' + b.key);
  const ok = claims && claims[b.id] && claims[b.id].includes(h);
  if (!ok) return J({ ok: false, waiting: true });
  if (!await ensureImported(env, b.id)) return bad('bibliothèque introuvable', 404);
  await db.prepare('INSERT OR IGNORE INTO keys(h, lib, role, name, code, created) VALUES (?,?,?,?,?,?)').bind(await keyHash(b.key), b.id, 'creator', 'Créateur', null, Date.now()).run();
  return J({ ok: true });
};

// la base se prépare toute seule (tables créées si besoin) : rien à faire dans le tableau de bord Cloudflare
let ready = false;
async function init(env) { if (ready) return; for (const q of SCHEMA.split(';').map(x => x.trim()).filter(Boolean)) await env.DB.prepare(q).run(); ready = true; }

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!env.DB) return bad('base D1 non reliée (binding DB)', 500);
    await init(env);
    if (req.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' } });
    if (u.pathname === '/' || u.pathname === '/api') return J({ ok: true, app: 'md-bibliotheques' });
    const m = u.pathname.match(/^\/api\/([a-z]+)$/); if (!m || !R[m[1]] || req.method !== 'POST') return bad('inconnu', 404);
    let b; try { b = await req.json(); } catch (e) { return bad('JSON illisible'); }
    if (JSON.stringify(b).length > 4e6) return bad('trop gros', 413);
    try { return await R[m[1]](env, b || {}, req.headers.get('cf-connecting-ip') || ''); }
    catch (e) { return bad('erreur serveur : ' + e.message, 500); }
  }
};
