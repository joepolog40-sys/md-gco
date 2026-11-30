// Remettre un chant de setlist à partir de la bibliothèque (« reset ») : copie fraîche de la référence,
// dans la version choisie, en gardant au choix les réglages du dimanche (tona, BPM, lead, enchaînement…).
'use strict';
const clone = o => JSON.parse(JSON.stringify(o));
const KEEP = ['key', 'bpm', 'lead', 'next'];

function switchVer(s, id) {
  const V = Array.isArray(s.versions) && s.versions.length ? s.versions : null; if (!V) return false;
  const curId = s.ver || V[0].id; const cur = V.find(v => v.id === curId), to = V.find(v => v.id === id);
  if (!to || to === cur) return false;
  if (cur) { cur.sections = s.sections; if (to.dur !== undefined) cur.dur = s.dur; }
  s.sections = to.sections || []; to.sections = null; if (to.dur !== undefined) s.dur = to.dur; s.ver = id; return true;
}

/** Chant de setlist remis à neuf depuis `lib` (chant de la bibliothèque). `keep` = champs du dimanche à garder. */
function resetFromLib(setSong, lib, verId, keep = KEEP) {
  const c = clone(lib);
  for (const k of ['edited', 'refUpdate', 'rev']) delete c[k];
  if (verId) switchVer(c, verId);
  c.id = setSong.id; c.libId = lib.id;
  for (const k of ['n', 'slot', 'cin']) if (setSong[k] !== undefined) c[k] = setSong[k];
  for (const k of keep) if (setSong[k] !== undefined) c[k] = setSong[k];
  return c;
}
module.exports = { resetFromLib, KEEP };
