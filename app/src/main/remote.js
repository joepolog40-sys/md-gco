// Bibliothèque partagée sur GitHub : lecture pour tout le monde, publication pour l'admin (jeton GitHub).
// Le jeton est chiffré par le système (trousseau macOS / DPAPI Windows) et ne quitte jamais l'ordinateur.
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('./config');
const { publishSong } = require('./library');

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

  /** Publie un chant comme nouvelle référence. Réessaie une fois si quelqu'un a publié en même temps. */
  async publish(song) {
    const tok = this.token(); if (!tok) return { error: 'aucun jeton admin enregistré (Réglages → Administration)', auth: true };
    const auth = Object.assign({ Authorization: 'Bearer ' + tok }, HDR);
    for (let essai = 0; essai < 2; essai++) {
      try {
        const g = await this.fetch(`${this.url}?ref=${C.LIB_BRANCH}`, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, auth) });
        if (g.status === 401 || g.status === 403) { this.clearToken(); return { error: 'jeton refusé par GitHub (' + g.status + ')', auth: true, cleared: true }; }
        if (!g.ok) return { error: 'GitHub a répondu ' + g.status };
        const meta = await g.json();
        let text = meta.content ? Buffer.from(meta.content, 'base64').toString('utf8') : null;
        if (!text) { const raw = await this.fetch(`${this.url}?ref=${C.LIB_BRANCH}`, { headers: Object.assign({ Accept: 'application/vnd.github.raw+json' }, auth) }); text = await raw.text(); }
        const { lib, song: clean } = publishSong(JSON.parse(text), song);
        const body = { message: `Bibliothèque : « ${clean.title} » publié comme référence (app MD)`, content: Buffer.from(JSON.stringify(lib, null, 1)).toString('base64'), sha: meta.sha, branch: C.LIB_BRANCH };
        const p = await this.fetch(this.url, { method: 'PUT', headers: Object.assign({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, auth), body: JSON.stringify(body) });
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
