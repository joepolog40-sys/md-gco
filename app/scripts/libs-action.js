#!/usr/bin/env node
// Action GitHub « Bibliothèques » : applique une demande envoyée par l'app MD (issue préremplie).
// Entrées (variables d'environnement) : BODY (texte de l'issue), LOGIN (auteur), ROOT (racine du dépôt).
// Sortie : /tmp/libs-result.json = { ok, msg, close, label?, closes? }
'use strict';
const fs = require('fs');
const path = require('path');
const { readReq, applyRequest } = require('../src/main/libs');

const ROOT = process.env.ROOT || path.join(__dirname, '..', '..');
const safe = p => { const f = path.normalize(path.join(ROOT, p)); if (!f.startsWith(path.join(ROOT, 'bibliotheque')) ) throw new Error('chemin refusé : ' + p); return f; };
const io = {
  read: p => { try { return JSON.parse(fs.readFileSync(safe(p), 'utf8')); } catch (e) { return null; } },
  write: (p, o) => { const f = safe(p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 1)); },
  remove: p => { try { fs.unlinkSync(safe(p)); } catch (e) { /* déjà absent */ } }
};
let res;
try { res = applyRequest(readReq(process.env.BODY), process.env.LOGIN, io); }
catch (e) { res = { ok: false, msg: 'demande illisible (' + e.message + ')', close: true }; }
fs.writeFileSync(process.env.OUT || '/tmp/libs-result.json', JSON.stringify(res));
console.log(res.msg);
