// Stockage local : dossier « MD » (bibliothèque, setlists, sauvegardes, corbeille, config).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { rid, readJSON, writeJSON } = require('./fsx');
const { mergeLibrary, summarize, bySetlistDate } = require('./library');
const C = require('./config');

class Store {
  /** @param {string} dir dossier des données  @param {string} defaultsDir données livrées avec l'app */
  constructor(dir, defaultsDir = C.DEFAULTS_DIR) {
    this.dir = dir;
    this.defaultsDir = defaultsDir;
    this.slDir = path.join(dir, 'setlists');
    this.backupDir = path.join(dir, 'sauvegardes');
    this.trashDir = path.join(dir, 'corbeille');
    this.libFile = path.join(dir, 'bibliotheque.json');
    this.pending = new Map(); // sauvegardes de la feuille en attente (id → setlist)
    this.timers = new Map();
  }

  init() {
    fs.mkdirSync(this.slDir, { recursive: true });
    fs.mkdirSync(this.backupDir, { recursive: true });
    const cfgFile = path.join(this.dir, 'config.json');
    this.cfg = readJSON(cfgFile, null);
    if (!this.cfg) { this.cfg = { installId: rid(6), ownerKey: rid(12), created: Date.now() }; writeJSON(cfgFile, this.cfg); }
    const def = readJSON(path.join(this.defaultsDir, 'bibliotheque.json'), { songs: [] });
    if (fs.existsSync(this.libFile)) {
      const { lib, changed } = mergeLibrary(readJSON(this.libFile, { songs: [] }), def);
      if (changed) {
        try { fs.copyFileSync(this.libFile, path.join(this.backupDir, 'bibliotheque-avant-v' + def.version + '.json')); } catch (e) { /* pas bloquant */ }
        writeJSON(this.libFile, lib);
      }
    } else {
      writeJSON(this.libFile, def);
      const ex = readJSON(path.join(this.defaultsDir, 'setlist-exemple.json'), null);
      if (ex) { ex.id = ex.id || rid(5); ex.topic = this.topicFor(ex.id); writeJSON(this.slFile(ex.id), ex); }
    }
    return this;
  }

  // ---- identité / relais ----
  topicFor(id) { return `md-app/${this.cfg.installId}/${id}`; }
  ownerHash() { return crypto.createHash('sha256').update(this.cfg.ownerKey).digest('hex'); }
  viewerUrl(id) { return C.VIEWER_BASE + '#t=' + encodeURIComponent(this.topicFor(id)); }
  sheetConfig(id) { return { mqtt: C.MQTT, topic: this.topicFor(id), ownerHash: this.ownerHash() }; }

  // ---- bibliothèque ----
  getLibrary() { return readJSON(this.libFile, { songs: [] }); }
  /** Dernière bibliothèque de référence connue (partagée GitHub, sinon celle livrée avec l'app). */
  getReference() {
    if (this._ref) return this._ref;
    const def = readJSON(path.join(this.defaultsDir, 'bibliotheque.json'), { songs: [] });
    const c = readJSON(path.join(this.dir, 'reference.json'), null);
    this._ref = c && (c.version || 0) >= (def.version || 0) ? c : def; return this._ref;
  }
  setReference(lib) {
    if (!lib || !Array.isArray(lib.songs)) return; const cur = this.getReference();
    if ((lib.version || 0) < (cur.version || 0)) return;
    this._ref = lib; writeJSON(path.join(this.dir, 'reference.json'), lib);
  }
  saveLibrary(lib) { writeJSON(this.libFile, lib); return true; }
  /** Applique la bibliothèque partagée (GitHub). Sauvegarde l'ancienne avant tout changement. */
  applyRemoteLibrary(remote) {
    this.setReference(remote);
    const r = mergeLibrary(this.getLibrary(), remote);
    if (!r.changed) return r;
    try { fs.copyFileSync(this.libFile, path.join(this.backupDir, 'bibliotheque-avant-v' + remote.version + '.json')); } catch (e) { /* pas bloquant */ }
    writeJSON(this.libFile, r.lib); return r;
  }
  /** Après une publication admin : le chant publié devient la référence locale (plus « modifié »). */
  adoptPublished(remote, song) {
    this.setReference(remote);
    const lib = this.getLibrary(); const i = lib.songs.findIndex(s => s.id === song.id);
    if (i >= 0) lib.songs[i] = song; else lib.songs.push(song);
    lib.deleted = (lib.deleted || []).filter(id => id !== song.id);
    if ((lib.version || 1) === remote.version - 1) lib.version = remote.version; // rien d'autre n'a bougé entre-temps
    writeJSON(this.libFile, lib); return lib;
  }

  // ---- setlists ----
  slFile(id) { return path.join(this.slDir, String(id).replace(/[^a-z0-9_-]/gi, '') + '.json'); }
  listSetlists() {
    return fs.readdirSync(this.slDir).filter(f => f.endsWith('.json'))
      .map(f => readJSON(path.join(this.slDir, f), null)).filter(Boolean).map(summarize).sort(bySetlistDate);
  }
  getSetlist(id) { return readJSON(this.slFile(id), null); }
  saveSetlist(s) { s.updated = Date.now(); if (!s.topic) s.topic = this.topicFor(s.id); writeJSON(this.slFile(s.id), s); return s; }
  createSetlist(base) {
    const id = rid(5);
    const blank = { id, created: Date.now(), name: 'Nouvelle setlist', date: '', state: { meta: { date: '' }, songs: [], rev: Date.now() } };
    return this.saveSetlist(Object.assign(blank, base || {}, { id, topic: this.topicFor(id) }));
  }
  /** Va dans la corbeille de l'app, jamais supprimé pour de bon. */
  trashSetlist(id) {
    const f = this.slFile(id); if (!fs.existsSync(f)) return false;
    fs.mkdirSync(this.trashDir, { recursive: true });
    fs.renameSync(f, path.join(this.trashDir, id + '-' + Date.now() + '.json'));
    return true;
  }

  // ---- sauvegardes venant de la feuille (regroupées) ----
  queueSheetSave(id, state) {
    const s = this.pending.get(id) || this.getSetlist(id); if (!s) return;
    s.state = state; this.pending.set(id, s);
    clearTimeout(this.timers.get(id));
    this.timers.set(id, setTimeout(() => { this.saveSetlist(s); this.pending.delete(id); }, C.SAVE_DEBOUNCE_MS));
  }
  flush() {
    for (const [id, s] of this.pending) { clearTimeout(this.timers.get(id)); try { this.saveSetlist(s); } catch (e) { /* on continue */ } }
    this.pending.clear();
  }

  /** Une copie complète par jour, les 30 derniers jours. */
  dailyBackup() {
    try {
      const out = path.join(this.backupDir, new Date().toISOString().slice(0, 10) + '.json');
      if (fs.existsSync(out)) return;
      const setlists = fs.readdirSync(this.slDir).filter(f => f.endsWith('.json')).map(f => readJSON(path.join(this.slDir, f), null));
      writeJSON(out, { library: readJSON(this.libFile, null), setlists });
      const days = fs.readdirSync(this.backupDir).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
      while (days.length > C.BACKUPS_KEPT) fs.unlinkSync(path.join(this.backupDir, days.shift()));
    } catch (e) { /* une sauvegarde ratée ne doit pas empêcher l'app de démarrer */ }
  }
}

module.exports = { Store };
