#!/usr/bin/env node
// Assemble la feuille MD (une seule page HTML autonome) à partir de sheet/src + sheet/assets.
// Sorties :
//   par défaut      → src/renderer/sheet/sheet.html (feuille de l'app, sans données)
//   --live <fichier> → page musiciens (même feuille, titre « Live · »)
//   --data <json> --cfg <site-config.json> --out <fichier> → page de test locale avec données et relais
// La clé MD (ownerKey) n'est JAMAIS écrite : seule son empreinte SHA-256 l'est, et le script vérifie qu'elle est absente.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'sheet', 'src');
const ASSETS = path.join(ROOT, 'sheet', 'assets');
const read = f => fs.readFileSync(f, 'utf8');
const inlineSafe = s => s.replace(/<\/script/gi, '<\\/script');

function args(argv) {
  const a = {};
  for (let i = 2; i < argv.length; i++) { const k = argv[i]; if (k.startsWith('--')) a[k.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
  return a;
}

/** Code de la feuille : les modules de sheet/src/js, dans l'ordre de leur numéro. */
function sheetScript() {
  const dir = path.join(SRC, 'js');
  return fs.readdirSync(dir).filter(f => /^\d+-.+\.js$/.test(f)).sort().map(f => read(path.join(dir, f))).join('\n');
}

/**
 * @param {object} o
 * @param {object} [o.data]  état de la feuille (défaut : vide)
 * @param {object} [o.cfg]   { mqtt, topic, ownerKey } pour une page de test autonome
 * @param {boolean} [o.mqtt=true] inclure la bibliothèque MQTT
 */
function buildSheet(o = {}) {
  const data = o.data || { meta: { date: '' }, songs: [], rev: 0 };
  const head = read(path.join(SRC, 'head.html')).replace(/<(meta|title|link)\b/g, '<$1 data-md');
  const css = read(path.join(SRC, 'css', 'base.css')) + read(path.join(SRC, 'css', 'extra.css'));
  const assets = ['samples.js', 'guide.js', 'gnotes.js', 'fx.js', 'pad.js'].map(f => `<script data-md>${read(path.join(ASSETS, f))}</script>\n`).join('');
  let pre = '';
  if (o.mqtt !== false) pre += `<script data-md>${inlineSafe(read(path.join(ASSETS, 'mqtt.min.js')))}</script>\n`;
  if (o.cfg) {
    const c = { mqtt: o.cfg.mqtt, topic: o.cfg.topic, ownerHash: crypto.createHash('sha256').update(o.cfg.ownerKey).digest('hex') };
    pre += `<script data-md>window.MDCFG=${JSON.stringify(c)}</script>\n`;
  }
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = head + '<style data-md>' + css + '</style>\n</head>\n<body>\n<div id="mdroot" data-md>\n' + read(path.join(SRC, 'body.html')) + '\n</div>\n'
    + pre + `<script id="data" data-md type="application/json">${json}</script>\n` + assets
    + '<script data-md>' + sheetScript() + '</script>\n</body>\n</html>\n';
  if (o.cfg && o.cfg.ownerKey && html.includes(o.cfg.ownerKey)) throw new Error('clé MD présente dans la page : arrêt');
  return html;
}

function write(f, s) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); console.log('  ✓', path.relative(process.cwd(), f) || f, Math.round(s.length / 1024) + ' Ko'); }

if (require.main === module) {
  const a = args(process.argv);
  if (a.data) {
    const html = buildSheet({ data: JSON.parse(read(a.data)), cfg: a.cfg ? JSON.parse(read(a.cfg)) : null });
    write(a.out || 'sheet-test.html', html);
  } else {
    const html = buildSheet();
    write(path.join(ROOT, 'src', 'renderer', 'sheet', 'sheet.html'), html);
    if (a.live) write(path.resolve(a.live), html.replace('<title>', '<title>Live · '));
  }
}
module.exports = { buildSheet, sheetScript };
