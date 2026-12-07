// Mises à jour : vérifie la dernière version publiée sur GitHub, télécharge l'installeur et l'ouvre.
'use strict';
const fs = require('fs');
const path = require('path');
const { app, net, shell } = require('electron');
const C = require('./config');
const { describeLatest } = require('./versions');

class Updater {
  constructor({ beforeInstall } = {}) { this.info = null; this.busy = null; this.beforeInstall = beforeInstall || (() => {}); }

  async check() {
    try {
      const r = await net.fetch(C.UPDATE_URL, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'MD-app' } });
      if (!r.ok) return { error: 'GitHub a répondu ' + r.status };
      this.info = describeLatest(await r.json(), app.getVersion(), process.platform);
      return this.info;
    } catch (e) { return { error: 'pas de connexion (' + e.message + ')' }; }
  }

  downloadDir() {
    try { const d = app.getPath('downloads'); fs.mkdirSync(d, { recursive: true }); return d; } catch (e) { return app.getPath('temp'); }
  }

  /** Un seul téléchargement à la fois : un 2e appel (bande + popup) reçoit le même résultat.
   *  @param {(p:number)=>void} onProgress fraction 0…1 */
  download(onProgress) {
    if (this.busy) return this.busy;
    this.busy = this._download(onProgress).then(r => { if (r.error) this.busy = null; return r; });
    return this.busy;
  }

  async _download(onProgress) {
    const u = this.info;
    if (!u || !u.url) return { error: 'rien à télécharger' };
    const dest = path.join(this.downloadDir(), u.name), tmp = dest + '.part';
    try {
      const r = await net.fetch(u.url, { headers: { 'User-Agent': 'MD-app' } });
      if (!r.ok) return { error: 'téléchargement refusé (' + r.status + ')' };
      const total = +r.headers.get('content-length') || u.size || 0;
      const out = fs.createWriteStream(tmp);
      let werr = null; out.on('error', x => { werr = x; out.emit('drain'); });
      const reader = r.body.getReader(); let got = 0, last = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        if (werr) throw werr;
        got += value.length;
        if (!out.write(Buffer.from(value))) await new Promise(ok => out.once('drain', ok));
        if (Date.now() - last > 150) { last = Date.now(); onProgress(total ? got / total : 0); }
      }
      await new Promise(ok => out.end(ok)); if (werr) throw werr;
      fs.renameSync(tmp, dest); onProgress(1);
      this.beforeInstall();
      // ouverture différée : la réponse part d'abord vers la page
      setTimeout(() => shell.openPath(dest), 300);
      if (process.platform === 'win32') { setTimeout(() => app.quit(), 2500); return { ok: true, file: dest, quit: true }; }
      return { ok: true, file: dest };
    } catch (err) { try { fs.unlinkSync(tmp); } catch (e) { /* rien */ } return { error: err.message }; }
  }

  openPage() { if (this.info && this.info.page) shell.openExternal(this.info.page); }
}

module.exports = { Updater };
