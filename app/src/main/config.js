// Réglages fixes de l'app (adresses, relais) — les variables d'environnement servent aux tests.
'use strict';
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

module.exports = {
  ROOT,
  DEFAULTS_DIR: path.join(ROOT, 'resources', 'defaults'),
  RENDERER_DIR: path.join(ROOT, 'src', 'renderer'),
  PRELOAD: path.join(ROOT, 'src', 'preload', 'index.js'),
  ICON: path.join(ROOT, 'build', 'icon.png'),
  /** page « musiciens » publiée sur GitHub Pages */
  VIEWER_BASE: 'https://joepolog40-sys.github.io/md-gco/live/',
  /** relais publics MQTT (WebSocket sécurisé) ; MD_MQTT = relais local pour les tests */
  MQTT: process.env.MD_MQTT ? [process.env.MD_MQTT] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'],
  /** dernière version publiée ; MD_UPD_URL = faux serveur pour les tests */
  UPDATE_URL: process.env.MD_UPD_URL || 'https://api.github.com/repos/joepolog40-sys/md-gco/releases?per_page=30',
  /** bibliothèque partagée (dépôt GitHub) ; MD_LIB_URL = faux serveur pour les tests */
  LIB_REPO: 'joepolog40-sys/md-gco',
  LIB_PATH: 'bibliotheque/bibliotheque.json',
  LIB_BRANCH: 'main',
  LIB_API: process.env.MD_LIB_URL || 'https://api.github.com',
  /** serveur des bibliothèques (Cloudflare Worker) ; MD_SRV = serveur local pour les tests */
  SRV: process.env.MD_SRV || 'https://md-bibliotheques.jonathanmartin-prof.workers.dev',
  /** dossier des données ; MD_DATA_DIR = dossier jetable pour les tests */
  DATA_DIR_OVERRIDE: process.env.MD_DATA_DIR || null,
  BACKUPS_KEPT: 30,
  SAVE_DEBOUNCE_MS: 300
};
