// Outils communs de l'accueil : sélecteurs, formats, couleurs des sections, état partagé.


export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const clone = o => JSON.parse(JSON.stringify(o));
export const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const KEYS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const KINDS = [['intro', 'Intro / instru'], ['couplet', 'Couplet'], ['prerefrain', 'Pré-refrain'], ['refrain', 'Refrain'], ['pont', 'Pont'], ['tag', 'Tag'], ['fin', 'Fin']];
export const KCOL = { intro: '#00BFC6', couplet: '#92BB32', prerefrain: '#5a5fd0', refrain: '#23852B', pont: '#ED8800', tag: '#9AA9A6', fin: '#E60000' };
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
export const longDate = iso => { if (!iso) return ''; const d = new Date(iso + 'T12:00'); return isNaN(d) ? iso : `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };
export const rid = () => Math.random().toString(36).slice(2, 8);
export const slug = t => norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'chant';
export function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }
export const BPB = m => { const [a, b] = String(m || '4/4').split('/').map(x => parseInt(x)); return b === 8 && a % 3 === 0 && a > 3 ? a / 3 : (a || 4); };
export const totalBars = s => (s.sections || []).reduce((a, q) => a + (+q.bars || 0), 0);
/** Noires par mesure : le BPM est celui de la noire, comme MultiTracks (6/8 = 3 noires). */
export const QPB = m => { const [a, b] = String(m || '4/4').split('/').map(x => parseInt(x)); return b === 8 ? a / 2 : (a || 4); };
export const durOf = s => { const b = totalBars(s), bpm = parseFloat(s.bpm) || 0, m = QPB(s.meter); if (!b || !bpm) return ''; const sec = Math.round(b * m * 60 / bpm); return `≈ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
export const strip = s => s.replace(/\(\d+×\)/g, '');

/** État partagé de l'accueil (modifié par les différents modules). */
export const ctx = {
  lib: API.lib(),
  sets: [],
  cur: null,   // setlist ouverte
  song: null,  // chant ouvert dans la bibliothèque
  tab: 'sets' // au démarrage : toujours 🗂 Setlists (Jo, 07.12.2026)
};
if (!Array.isArray(ctx.lib.songs)) ctx.lib.songs = [];
export const saveLib = () => API.saveLib(ctx.lib);
/** 🌐 bibliothèques en ligne : mon compte GitHub et MA bibliothèque en ligne (Réglages). */
ctx.libCfg = { github: '', conn: '', connName: '', canEdit: false };
export async function loadLibCfg() {
  // 1.14 : l'ancien « mode admin » (publier dans la bibliothèque partagée) = Jo, propriétaire de GCO
  try { if (JSON.parse(localStorage.getItem('md29:admin') || 'false') === true) { await API.libsSetCfg({ github: 'joepolog40-sys', mine: 'gco' }); localStorage.removeItem('md29:admin'); } } catch (e) { /* rien */ }
  try { ctx.libCfg = await API.libsCfg(); } catch (e) { /* hors app */ } try { localStorage.setItem('md29:online', JSON.stringify(!!ctx.libCfg.canEdit)); } catch (e) { /* rien */ } return ctx.libCfg; }
/** J'ai le droit de modifier la bibliothèque connectée (propriétaire ou co-propriétaire). */
export const isAdmin = () => !!(ctx.libCfg && ctx.libCfg.canEdit);
export const canEdit = isAdmin;
/** Nombre de modifications en attente de publication. */
export const pendingCount = () => ctx.lib.songs.filter(s => s.edited).length + (ctx.lib.pendingDel || []).length;
/** Recharge la bibliothèque depuis le disque (après une mise à jour venue de GitHub). */
export const reloadLib = () => { const id = ctx.song && ctx.song.id; ctx.lib = API.lib(); if (!Array.isArray(ctx.lib.songs)) ctx.lib.songs = []; ctx.song = id ? ctx.lib.songs.find(s => s.id === id) || null : null; };
/** ☁️ Publie un chant de ma bibliothèque dans MA bibliothèque en ligne. */
export async function publishRef(song) {
  await API.saveLib(ctx.lib);
  const r = await API.publishWeb(JSON.parse(JSON.stringify(song)));
  return pubDone(r);
}
export function pubDone(r) {
  if (!r || !r.ok) { toast('Publication impossible : ' + ((r && r.error) || '?')); return false; }
  reloadLib(); toast(r.mode === 'none' ? '✓ Rien à publier' : '✓ Publié'); return true;
}
export function libFilter(q) { const n = norm(q).trim(); const L = ctx.lib.songs.slice().sort((a, b) => norm(a.title).localeCompare(norm(b.title))); if (!n) return L; return L.filter(s => norm(s.title + ' ' + (s.orig || '') + ' ' + (s.key || '') + ' ' + (s.tags || []).join(' ')).includes(n)); }


// ---------- versions de structure d'un chant ----------
// `sections` = version active ; `versions[]` = {id, label, sections (null pour l'active), dur?} ; `ver` = id actif.
export function versionsOf(s) {
  if (Array.isArray(s.versions) && s.versions.length) return s.versions;
  const tips = (s.tips || []).join(' ');
  return [{ id: 'pc', label: s.pcStructure || /Planning Center/.test(tips) ? 'Planning Center' : 'Version de base', sections: null }];
}
export const activeVer = s => s.ver || versionsOf(s)[0].id;
/** Version par défaut (★) : celle que reçoit un chant ajouté à une setlist. Sans choix : la version affichée. */
export const defVer = s => (s.def && versionsOf(s).some(v => v.id === s.def)) ? s.def : activeVer(s);
/** Passe à la version `id` : la structure en cours est rangée dans sa version, la nouvelle devient active. */
export function switchVer(s, id) {
  const V = versionsOf(s); s.versions = V;
  const cur = V.find(v => v.id === activeVer(s)), to = V.find(v => v.id === id);
  if (!to || to === cur) return false;
  if (cur) { cur.sections = s.sections; if (to.dur !== undefined) { cur.dur = s.dur; } }
  s.sections = to.sections || []; to.sections = null;
  if (to.dur !== undefined) s.dur = to.dur;
  s.ver = id; return true;
}
/** Nouvelle version = copie de la structure active. */
export function addVer(s, label) {
  const V = versionsOf(s); s.versions = V;
  if (!s.def) s.def = activeVer(s); // la version d'origine reste celle des setlists tant qu'on ne choisit pas ★
  const id = 'v' + Date.now().toString(36);
  V.push({ id, label: label || 'Version ' + (V.length + 1), sections: clone(s.sections || []) });
  switchVer(s, id); return id;
}
export function delVer(s, id) {
  const V = versionsOf(s); if (V.length < 2 || id === 'pc') return false;
  if (activeVer(s) === id) switchVer(s, V.find(v => v.id !== id).id);
  s.versions = V.filter(v => v.id !== id); if (s.def === id) delete s.def; return true;
}
