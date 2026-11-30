// Chant de setlist -> référence de la bibliothèque : liste des différences (cochables) et application.
// Ce qui décrit le chant (structure, mesures, grilles, intensités, appels…) part dans la référence ;
// ce qui est propre à un dimanche (tonalité du jour, BPM du jour, lead, enchaînement…) reste décoché par défaut.
'use strict';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const clone = o => JSON.parse(JSON.stringify(o));

// champs du chant jamais envoyés (identité, setlist, état de synchro)
const SKIP = new Set(['id', 'libId', 'n', 'slot', 'edited', 'refUpdate', 'rev', 'mt', 'barsSrc', 'sections', 'cin', 'suggest', 'pcStructure', 'fromFiche', 'refSrc']);
// propres à un dimanche : proposés mais décochés
const SUNDAY = new Set(['key', 'bpm', 'lead', 'next']);
const SONG_LABEL = {
  title: 'Titre', orig: 'Titre original', ref: 'Version de référence', key: 'Tonalité', bpm: 'BPM', meter: 'Chiffrage',
  dur: 'Durée', lead: 'Lead', next: 'Enchaînement vers le chant suivant', bass: 'Grille basse', drums: 'Batterie',
  tips: 'Conseils', intro: 'Intro spécifique (pêches)'
};
// champs de section jamais comparés (position dans l'enregistrement de référence)
const SEC_SKIP = new Set(['t']);
const SEC_LABEL = {
  bars: 'mesures', nash: 'grille', i0: 'intensité début', i1: 'intensité fin', call: 'appel', cue: 'repère paroles',
  note: 'note', mark: 'marque', dropAt: 'drop', perc: 'percussions', name: 'nom', kind: 'type'
};

const short = v => {
  if (v == null || v === '') return '—';
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ') : JSON.stringify(v);
  return s.length > 40 ? s.slice(0, 39) + '…' : s;
};
const shape = secs => (secs || []).map(q => (q.kind || '') + '|' + (q.name || ''));
// « Refrain », « Refrain (2e) »… pour distinguer les sections de même nom
function secNames(secs) {
  const seen = {};
  return (secs || []).map(q => { const n = q.name || q.kind || 'Section'; seen[n] = (seen[n] || 0) + 1; return seen[n] > 1 ? `${n} (${seen[n]}e)` : n; });
}

/** Différences entre la référence `lib` (peut être null : nouveau chant) et le chant de setlist `s`. */
function refDiff(lib, s) {
  const items = [];
  if (!lib) {
    items.push({ id: 'new', group: 'ref', label: `Nouveau chant dans la bibliothèque (${(s.sections || []).length} sections)`, on: true });
    return items;
  }
  for (const k of Object.keys(Object.assign({}, lib, s))) {
    if (SKIP.has(k) || same(lib[k], s[k]) || s[k] === undefined) continue;
    const label = SONG_LABEL[k] || k;
    const simple = typeof s[k] !== 'object' || s[k] === null;
    items.push({ id: 'f:' + k, group: SUNDAY.has(k) ? 'sunday' : 'ref', on: !SUNDAY.has(k),
      label: simple ? `${label} : ${short(lib[k])} → ${short(s[k])}` : `${label} : modifié` });
  }
  const A = lib.sections || [], B = s.sections || [];
  if (!same(shape(A), shape(B))) {
    const nb = B.reduce((t, q) => t + (+q.bars || 0), 0), na = A.reduce((t, q) => t + (+q.bars || 0), 0);
    items.push({ id: 'struct', group: 'ref', on: true,
      label: `Structure : ${A.length} sections (${na} mes.) → ${B.length} sections (${nb} mes.) — ${secNames(B).join(', ')}` });
    return items;
  }
  const names = secNames(B);
  B.forEach((q, i) => {
    const a = A[i] || {};
    for (const k of Object.keys(Object.assign({}, a, q))) {
      if (SEC_SKIP.has(k) || same(a[k], q[k]) || q[k] === undefined) continue;
      const lab = SEC_LABEL[k] || k;
      const label = k === 'bars' ? `${names[i]} : ${a[k]} → ${q[k]} mesures`
        : k === 'nash' ? `${names[i]} : grille modifiée (${short(q[k])})`
        : `${names[i]} : ${lab} ${short(a[k])} → ${short(q[k])}`;
      items.push({ id: `s:${i}:${k}`, group: 'ref', on: true, label });
    }
  });
  return items;
}

/** Nouvelle référence : la référence `lib` + les lignes cochées `ids` venues du chant `s`. */
function refApply(lib, s, ids, libId) {
  const pick = new Set(ids || []);
  if (!lib) {
    const c = clone(s); c.id = libId || s.libId; for (const k of ['libId', 'n', 'slot', 'cin', 'refUpdate', 'rev']) delete c[k];
    (c.sections || []).forEach(q => { q.t = null; });
    for (const k of SUNDAY) if (k !== 'key' && k !== 'bpm' && !pick.has('f:' + k)) delete c[k];
    c.edited = true; return c;
  }
  const c = clone(lib);
  let bars = false;
  for (const id of pick) {
    if (id.startsWith('f:')) { const k = id.slice(2); c[k] = clone(s[k]); }
    else if (id === 'struct') {
      const old = c.sections || [];
      c.sections = clone(s.sections || []).map((q, i) => { const o = old.find(x => x.name === q.name && x.kind === q.kind); q.t = o ? o.t ?? null : null; return q; });
      bars = true;
    } else if (id.startsWith('s:')) {
      const [, i, k] = id.split(':'); if (c.sections[+i]) { c.sections[+i][k] = clone(s.sections[+i][k]); if (k === 'bars') bars = true; }
    }
  }
  if (bars) c.barsSrc = 'releve';
  delete c.refUpdate; c.edited = true;
  return c;
}

module.exports = { refDiff, refApply };
