// Bibliothèque partagée sur GitHub : lecture pour tout le monde, publication pour l'admin (jeton GitHub).
// Le jeton est chiffré par le système (trousseau macOS / DPAPI Windows) et ne quitte jamais l'ordinateur.
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('./config');
const { publishSong } = require('./library');
const { INDEX_PATH, GCO, seedIndex, readReq, cleanSong } = require('./libs');

const HDR = { 'User-Agent': 'MD-app', 'X-GitHub-Api-Version': '2022-11-28' };

class RemoteLibrary {
  /** @param {{dir:string, fetch:Function, safeStorage?:object}} o */
  constructor({ dir, fetch, safeStorage }) {
    this.fetch = fetch; this.safe = safeStorage || null;
    this.tokenFile = path.join(dir, 'admin-jeton.bin');
    this.url = `${C.LIB_API}/repos/${C.LIB_REPO}/contents/${C.LIB_PATH}`;
  }

  // ---- jeton admin ----
  hasToken() { return fs.existsSync(this.tokenFile); }
  setToken(t) {
    t = String(t || '').trim(); if (!t) return { error: 'jeton vide' };
    if (!this.safe || !this.safe.isEncryptionAvailable()) return { error: 'chiffrement indisponible sur cet ordinateur' };
    fs.writeFileSync(this.tokenFile, this.safe.encryptString(t)); return { ok: true };
  }
  clearToken() { try { fs.unlinkSync(this.tokenFile); } catch (e) { /* déjà absent */ } return { ok: true }; }
  token() { try { return this.safe.decryptString(fs.readFileSync(this.tokenFile)); } catch (e) { return null; } }

  /** Un fichier JSON du dépôt (sans jeton). */
  async getPath(p) {
    try {
      const r = await this.fetch(`${C.LIB_API}/repos/${C.LIB_REPO}/contents/${p}?ref=${C.LIB_BRANCH}`, { cache: 'no-store', headers: Object.assign({ Accept: 'application/vnd.github.raw+json', 'Cache-Control': 'no-cache' }, HDR) });
      if (r.status === 404) return { missing: true, error: 'introuvable' };
      if (!r.ok) return { error: 'GitHub a répondu ' + r.status };
      return { data: JSON.parse(await r.text()) };
    } catch (e) { return { error: 'pas de connexion (' + e.message + ')' }; }
  }
  /** Liste des bibliothèques en ligne (index). Sans index : seulement GCO. */
  async getIndex() {
    const g = await this.getPath(INDEX_PATH);
    if (g.data && Array.isArray(g.data.libs)) return { index: g.data };
    if (g.missing) return { index: seedIndex({ songs: [] }) };
    return { error: g.error };
  }
  /** Une bibliothèque en ligne (entrée de l'index). */
  async getLib(entry) {
    const g = await this.getPath((entry && entry.path) || GCO.path);
    if (g.error) return { error: g.error };
    if (!g.data || !Array.isArray(g.data.songs)) return { error: 'bibliothèque illisible' };
    return { lib: g.data };
  }
  /** Suggestions de correction encore ouvertes (issues étiquetées « suggestion »). */
  async suggestions() {
    try {
      const r = await this.fetch(`${C.LIB_API}/repos/${C.LIB_REPO}/issues?state=open&labels=suggestion&per_page=100`, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, HDR) });
      if (!r.ok) return { error: 'GitHub a répondu ' + r.status };
      const out = [];
      for (const i of await r.json()) { let q = null; try { q = readReq(i.body); } catch (e) { /* illisible */ } if (q && q.t === 'suggest') out.push({ n: i.number, url: i.html_url, login: i.user && i.user.login, at: i.created_at, lib: q.lib, song: q.song, note: q.note || '' }); }
      return { list: out };
    } catch (e) { return { error: 'pas de connexion (' + e.message + ')' }; }
  }

  /** Dernière bibliothèque publiée (sans jeton). */
  async get() {
    try {
      const r = await this.fetch(`${this.url}?ref=${C.LIB_BRANCH}`, { headers: Object.assign({ Accept: 'application/vnd.github.raw+json' }, HDR) });
      if (!r.ok) return { error: 'GitHub a répondu ' + r.status };
      const lib = JSON.parse(await r.text());
      if (!lib || !Array.isArray(lib.songs)) return { error: 'bibliothèque illisible' };
      return { lib };
    } catch (e) { return { error: 'pas de connexion (' + e.message + ')' }; }
  }

  /** Publie un lot (chants + retraits) directement avec le jeton. Réessaie une fois en cas de conflit. */
  async publishBatch(batch, libPath) {
    const tok = this.token(); if (!tok) return { error: 'aucun jeton', auth: true };
    const url = `${C.LIB_API}/repos/${C.LIB_REPO}/contents/${libPath}`;
    const auth = Object.assign({ Authorization: 'Bearer ' + tok }, HDR);
    for (let essai = 0; essai < 2; essai++) {
      try {
        const g = await this.fetch(`${url}?ref=${C.LIB_BRANCH}`, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, auth) });
        if (g.status === 401 || g.status === 403) { this.clearToken(); return { error: 'jeton refusé (' + g.status + ')', auth: true, cleared: true }; }
        if (!g.ok) return { error: 'GitHub a répondu ' + g.status };
        const meta = await g.json(); const lib = JSON.parse(Buffer.from(meta.content || '', 'base64').toString('utf8') || '{"songs":[]}');
        const rev = Date.now();
        for (const s of batch.songs || []) { const c = cleanSong(s, rev); const at = lib.songs.findIndex(x => x.id === c.id); if (at < 0) lib.songs.push(c); else lib.songs[at] = c; }
        const D = batch.del || []; if (D.length) { lib.songs = lib.songs.filter(x => !D.includes(x.id)); lib.removed = [...new Set([...(lib.removed || []), ...D])]; }
        lib.version = (lib.version || 1) + 1;
        const body = { message: `Bibliothèque : ${(batch.songs || []).length} chant(s) publié(s) depuis l'app MD`, content: Buffer.from(JSON.stringify(lib, null, 1)).toString('base64'), sha: meta.sha, branch: C.LIB_BRANCH };
        const p = await this.fetch(url, { method: 'PUT', headers: Object.assign({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, auth), body: JSON.stringify(body) });
        if (p.status === 409 && essai === 0) continue;
        if (p.status === 401 || p.status === 403 || p.status === 404) { this.clearToken(); return { error: 'publication refusée par GitHub (' + p.status + ')', auth: true, cleared: true }; }
        if (!p.ok) return { error: 'GitHub a répondu ' + p.status };
        return { ok: true, rev, version: lib.version };
      } catch (e) { return { error: 'pas de connexion (' + e.message + ')' }; }
    }
    return { error: 'conflit de publication, réessaie' };
  }

  /** Publie un chant comme nouvelle référence. Réessaie une fois si quelqu'un a publié en même temps. */
  async publish(song, libPath) {
    const url = libPath ? `${C.LIB_API}/repos/${C.LIB_REPO}/contents/${libPath}` : this.url;
    const tok = this.token(); if (!tok) return { error: 'aucun jeton admin enregistré (Réglages → Administration)', auth: true };
    const auth = Object.assign({ Authorization: 'Bearer ' + tok }, HDR);
    for (let essai = 0; essai < 2; essai++) {
      try {
        const g = await this.fetch(`${url}?ref=${C.LIB_BRANCH}`, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, auth) });
        if (g.status === 401 || g.status === 403) { this.clearToken(); return { error: 'jeton refusé par GitHub (' + g.status + ')', auth: true, cleared: true }; }
        if (!g.ok) return { error: 'GitHub a répondu ' + g.status };
        const meta = await g.json();
        let text = meta.content ? Buffer.from(meta.content, 'base64').toString('utf8') : null;
        if (!text) { const raw = await this.fetch(`${url}?ref=${C.LIB_BRANCH}`, { headers: Object.assign({ Accept: 'application/vnd.github.raw+json' }, auth) }); text = await raw.text(); }
        const { lib, song: clean } = publishSong(JSON.parse(text), song);
        const body = { message: `Bibliothèque : « ${clean.title} » publié comme référence (app MD)`, content: Buffer.from(JSON.stringify(lib, null, 1)).toString('base64'), sha: meta.sha, branch: C.LIB_BRANCH };
        const p = await this.fetch(url, { method: 'PUT', headers: Object.assign({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, auth), body: JSON.stringify(body) });
        if (p.status === 409 && essai === 0) continue;
        if (p.status === 401 || p.status === 403 || p.status === 404) { this.clearToken(); return { error: 'publication refusée : le jeton doit avoir l\'accès « Contents : Read and write » au dépôt md-gco (' + p.status + ')' , auth: true, cleared: true }; }
        if (!p.ok) return { error: 'GitHub a répondu ' + p.status };
        return { ok: true, lib, song: clean };
      } catch (e) { return { error: 'pas de connexion (' + e.message + ')' }; }
    }
    return { error: 'conflit de publication, réessaie' };
  }
}

module.exports = { RemoteLibrary };
