// Stockage local : dossier « MD » (bibliothèque, setlists, sauvegardes, corbeille, config).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { rid, readJSON, writeJSON } = require('./fsx');
const { summarize, bySetlistDate } = require('./library');
const { mergeSource, importSong, migrateLegacy, srcOf, GCO } = require('./libs');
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
    this.refDir = path.join(this.dir, 'references');
    fs.mkdirSync(this.refDir, { recursive: true });
    // ancienne référence unique (bibliothèque partagée) = celle de GCO
    const old = path.join(this.dir, 'reference.json');
    if (fs.existsSync(old) && !fs.existsSync(this.refFile(GCO.id))) { try { fs.renameSync(old, this.refFile(GCO.id)); } catch (e) { /* pas bloquant */ } }
    if (fs.existsSync(this.libFile)) {
      // 1.14 : chaque chant venant de l'ancienne bibliothèque partagée suit désormais GCO (rien n'est ajouté ni supprimé)
      const cur = readJSON(this.libFile, { songs: [] });
      const gco = this.getRef(GCO.id) || readJSON(path.join(this.defaultsDir, 'bibliotheque.json'), { songs: [] });
      const { lib, changed } = migrateLegacy(cur, gco);
      if (changed) { try { fs.copyFileSync(this.libFile, path.join(this.backupDir, 'bibliotheque-avant-1.14.json')); } catch (e) { /* pas bloquant */ } writeJSON(this.libFile, lib); }
    } else {
      // nouvelle installation : bibliothèque vide (Jo, 06.12.2026) ; on importe depuis 🌐 Explorer
      writeJSON(this.libFile, { version: 1, songs: [], libsMigrated: true });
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

  // ---- bibliothèque (la mienne) ----
  getLibrary() { return readJSON(this.libFile, { songs: [] }); }
  saveLibrary(lib) { writeJSON(this.libFile, lib); return true; }

  // ---- bibliothèques en ligne : réglages, copies locales (références), fusion ----
  libCfg() { return Object.assign({ github: '', mine: '' }, readJSON(path.join(this.dir, 'bibliotheques.json'), {})); }
  setLibCfg(c) { const n = Object.assign(this.libCfg(), c || {}); writeJSON(path.join(this.dir, 'bibliotheques.json'), n); return n; }
  refFile(id) { return path.join(this.refDir || path.join(this.dir, 'references'), String(id).replace(/[^a-z0-9_-]/gi, '') + '.json'); }
  getRef(id) { this._refs = this._refs || {}; if (!(id in this._refs)) this._refs[id] = readJSON(this.refFile(id), null); return this._refs[id]; }
  setRef(id, lib) {
    if (!lib || !Array.isArray(lib.songs)) return; const cur = this.getRef(id);
    if (cur && (lib.version || 0) < (cur.version || 0)) return;
    this._refs[id] = lib; writeJSON(this.refFile(id), lib);
  }
  /** Version de référence d'un chant de ma bibliothèque (celle de sa source), ou null (chant perso). */
  refSongOf(song) { const r = srcOf(song); if (!r) return null; const L = this.getRef(r.lib); return (L && L.songs.find(x => x.id === r.id)) || null; }
  /** Applique une bibliothèque en ligne à la mienne. Sauvegarde l'ancienne avant tout changement. */
  applySource(id, lib, own) {
    this.setRef(id, lib);
    const r = mergeSource(this.getLibrary(), id, lib, own);
    if (!r.changed) return r;
    try { fs.copyFileSync(this.libFile, path.join(this.backupDir, 'bibliotheque-avant-' + id + '-v' + lib.version + '.json')); } catch (e) { /* pas bloquant */ }
    writeJSON(this.libFile, r.lib); return r;
  }
  importSong(id, name, song, verId) { const r = importSong(this.getLibrary(), id, name, song, verId); if (r.mode !== 'already') writeJSON(this.libFile, r.lib); return r; }
  /** Après une publication : le chant suit MA bibliothèque en ligne et n'est plus « modifié ». */
  adoptPublished(localId, libId, pubId, rev, song) {
    const lib = this.getLibrary(); const i = lib.songs.findIndex(s => s.id === localId); if (i < 0) return lib;
    const s = Object.assign({}, song || lib.songs[i], { id: localId, src: { lib: libId, id: pubId }, rev });
    delete s.edited; delete s.refUpdate; lib.songs[i] = s;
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
