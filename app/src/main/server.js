// Client du serveur des bibliothèques (Cloudflare) : plus de GitHub pour créer, publier, partager, suggérer.
'use strict';
const C = require('./config');

class LibServer {
  /** @param {{fetch:Function, base?:string}} o */
  constructor({ fetch, base }) { this.fetch = fetch; this.base = (base || C.SRV || '').replace(/\/$/, ''); }
  get ready() { return !!this.base; }
  /** POST /api/<route> → réponse JSON, ou { error } (jamais d'exception). */
  async call(route, body) {
    if (!this.base) return { error: 'serveur non configuré' };
    try {
      const r = await this.fetch(`${this.base}/api/${route}`, { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
      let j = null; try { j = await r.json(); } catch (e) { /* pas du JSON */ }
      if (!r.ok) return Object.assign({ error: (j && j.error) || ('serveur : ' + r.status) }, { status: r.status });
      return j || {};
    } catch (e) { return { error: 'pas de connexion (' + e.message + ')', offline: true }; }
  }
}

module.exports = { LibServer };
