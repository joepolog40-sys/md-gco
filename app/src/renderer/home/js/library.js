// Onglet Bibliothèque : liste des chants et fiche d'un chant (réglages, sections).
import { $, KCOL, KEYS, KINDS, clone, ctx, durOf, esc, isAdmin, libFilter, publishRef, pubDone, pendingCount, reloadLib, loadLibCfg, rid, saveLib, slug, toast, totalBars, versionsOf, activeVer, defVer, switchVer, addVer, delVer } from './core.js';
import { fromLib, saveCur } from './setlists.js';
import { drawArc } from './arc.js';
import { openMeasure, initMeasure } from './measure.js';
import { renderExplore, loadIndex, srcName, loadSugs, renderSugs, exploreState } from './explore.js';

// ================= BIBLIOTHÈQUE =================
ctx.lm = 'mine';
document.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => { ctx.lm = b.dataset.lm; $('#libQ').value = ''; if (ctx.lm === 'web') { exploreState.libs = null; exploreState.songs = null; if (exploreState.lib) exploreState.lib = null; } renderLib(); });
document.addEventListener('md:openSong', e => { ctx.lm = 'mine'; ctx.song = ctx.lib.songs.find(x => x.id === e.detail) || null; renderLib(); });
document.addEventListener('md:sugs', () => paintSugBtn());
document.addEventListener('md:connected', () => { ctx.lm = 'mine'; ctx.song = null; exploreState.lib = null; exploreState.sugs = null; sugAt = 0; renderLib(); });
const paintSugBtn = () => {
  const b = $('#bSugs'); const n = (exploreState.sugs || []).length; b.hidden = !(ctx.lm === 'mine' && isAdmin() && n); b.textContent = '📬 ' + n;
  const p = $('#bPubAll'), k = isAdmin() ? pendingCount() : 0; p.hidden = !(ctx.lm === 'mine' && k); p.textContent = '☁️ ' + k;
  $('#lmMine').textContent = '📚 ' + (ctx.libCfg.connName || '—');
};
$('#bPubAll').onclick = async () => { const b = $('#bPubAll'); b.disabled = true; await saveLib(); const r = await API.libsPublishAll(); b.disabled = false; if (pubDone(r)) renderLib(); };
$('#bSugs').onclick = () => { ctx.song = null; renderLibListOnly(); renderSugs(); };
let sugAt = 0;
export function renderLib() {
  document.querySelectorAll('[data-lm]').forEach(b => b.classList.toggle('on', b.dataset.lm === ctx.lm));
  $('#bNewSong').hidden = ctx.lm !== 'mine' || !isAdmin();
  document.body.classList.toggle('libro', !isAdmin());
  if (!exploreState.libs) loadIndex().then(() => { if (ctx.lm === 'mine' && ctx.song) renderSong(); });
  if (isAdmin() && Date.now() - sugAt > 120000) { sugAt = Date.now(); loadSugs().then(paintSugBtn); }
  paintSugBtn();
  if (ctx.lm === 'web') { renderExplore(); return; }
  const L = libFilter($('#libQ').value);
  $('#libCount').textContent = `${L.length} / ${ctx.lib.songs.length} chants`;
  $('#libList').innerHTML = L.map(s => `<button class="libcard${ctx.song && ctx.song.id === s.id ? ' on' : ''}" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM · ${(s.sections || []).length} sect.${(s.versions || []).length > 1 ? ' · ' + s.versions.length + ' versions' : ''}${s.fromFiche ? ' · fiche' : ''}</span></button>`).join('');
  document.querySelectorAll('.libcard').forEach(b => b.onclick = () => { ctx.song = ctx.song && ctx.song.id === b.dataset.id ? null : ctx.lib.songs.find(x => x.id === b.dataset.id); renderLib(); });
  renderSong(); paintLibStatus();
}
// ---------- ✓ identique à la référence / ✎ modifié / perso ----------
export const RST = { ref: ['✓', 'Publié', 'Identique à la version en ligne'], mod: ['✎', 'À publier', 'Modifié ici, pas encore publié'], new: ['＋', 'À publier', 'Nouveau, pas encore publié'], perso: ['★', 'Perso', 'Pas dans la bibliothèque'] };
export const rstChip = (r, full) => r && RST[r.st] ? `<span class="rst st-${r.st}" title="${esc(RST[r.st][2] + (r.items.length ? ' :\n• ' + r.items.slice(0, 12).join('\n• ') + (r.items.length > 12 ? '\n…' : '') : ''))}">${RST[r.st][0]}${full ? ' ' + RST[r.st][1] : ''}</span>` : '';
export async function paintLibStatus() {
  if (!API.libStatus || !isAdmin()) return;
  const cards = [...document.querySelectorAll('.libcard')], songs = cards.map(b => ctx.lib.songs.find(x => x.id === b.dataset.id)).filter(Boolean);
  let R; try { R = await API.libStatus(JSON.parse(JSON.stringify(songs)), false); } catch (e) { return; }
  cards.forEach((b, i) => { const old = b.querySelector('.rst'); if (old) old.remove(); const h = b.querySelector('b'); if (h && R[i]) h.insertAdjacentHTML('beforeend', ' ' + rstChip(R[i])); });
  const s = ctx.song, box = $('#gRefSt'); if (!s || !box) return;
  const [r] = await API.libStatus([JSON.parse(JSON.stringify(s))], false);
  box.innerHTML = r ? `${rstChip(r, true)}${s.from ? ` <span class="srcchip">⬇ ${esc(s.from.name || srcName(s.from.lib))}</span>` : ''}${r.st === 'mod' ? ` <span class="muted aide">${esc(r.items.slice(0, 4).join(' · ')) + (r.items.length > 4 ? ` · +${r.items.length - 4}` : '')}</span>` : ''}` : '';
}
$('#libQ').oninput = renderLib;
$('#bLibSync').onclick = async () => {
  const b = $('#bLibSync'); b.disabled = true; const r = await API.syncLib(); b.disabled = false;
  if (r.error) { toast('Mise à jour impossible : ' + r.error); return; }
  exploreState.libs = null; exploreState.songs = null; exploreState.lib = null; await loadLibCfg(); reloadLib();
  if (r.disconnected) { ctx.lm = 'web'; renderLib(); toast('« ' + (r.name || r.disconnected) + ' » n\'est plus disponible'); return; }
  renderLib();
  sugAt = 0; refreshStatus();
  if (!r.changed) { toast('✓ À jour'); return; }
  reloadLib(); renderLib(); toast(libMsg(r));
};
/** Recalcule partout les pastilles ✓ Référence / ✎ Modifié / ★ Perso. */
export function refreshStatus() { paintLibStatus(); document.dispatchEvent(new Event('md:refstatus')); }
export const libMsg = r => '📚 ' + [r.added ? '+' + r.added + ' chant(s)' : '', r.updated ? r.updated + ' mis à jour' : '', r.removed ? r.removed + ' retiré(s)' : '', r.proposed ? r.proposed + ' à revoir' : ''].filter(Boolean).join(' · ');
$('#bNewSong').onclick = () => { const s = { edited: true, isNew: true, id: 'lib-nouveau-' + rid(), title: 'Nouveau chant', orig: '', key: 'G', bpm: '72', meter: '4/4', sections: [{ name: 'Intro', kind: 'intro', bars: 4, nash: '1', i0: 2, i1: 3, call: '', cue: '', note: '', mark: 'none', t: null }], bass: [], drums: [], tips: [], next: '' }; ctx.lib.songs.push(s); ctx.song = s; saveLib(); $('#libQ').value = ''; renderLib(); setTimeout(() => $('#gTitle') && $('#gTitle').select(), 30); };
// ✎ Avant de modifier la structure d'une version existante : la modifier, ou en faire une nouvelle version (Jo, 07.12.2026)
let snap = null; const fresh = new Set();
const structOf = s => JSON.stringify([s.sections || [], s.dur ?? null]);
function takeSnap(s) { snap = s ? { song: s, ver: activeVer(s), st: structOf(s), sections: clone(s.sections || []), dur: s.dur, ok: !!s.isNew || fresh.has(s.id + '|' + activeVer(s)) } : null; }
function askVersion(s) {
  const m = $('#verAsk'); if (!m) return; const V = versionsOf(s), cur = V.find(v => v.id === activeVer(s)) || V[0];
  $('#verAskT').textContent = 'Modifier « ' + cur.label + ' » ?'; $('#verAskName').value = cur.label + ' (2)'; m.hidden = false; $('#verAskEdit').focus();
  const done = () => { m.hidden = true; };
  $('#verAskEdit').onclick = () => { done(); snap.ok = true; libSave(); paintPub(); };
  $('#verAskNew').onclick = () => { done(); const mod = s.sections, dur = s.dur; s.sections = snap.sections; s.dur = snap.dur; addVer(s, $('#verAskName').value.trim() || undefined); s.sections = mod; if (dur !== undefined) s.dur = dur; fresh.add(s.id + '|' + activeVer(s)); takeSnap(s); libSave(); renderSong(); renderLibListOnly(); toast('＋ ' + versionsOf(s).find(v => v.id === activeVer(s)).label); };
  $('#verAskX').onclick = () => { done(); s.sections = snap.sections; s.dur = snap.dur; takeSnap(s); renderSong(); };
  $('#verAskName').onkeydown = e => { if (e.key === 'Enter') $('#verAskNew').click(); if (e.key === 'Escape') $('#verAskX').click(); };
}
const paintPub = () => { const b = $('#gPub'), s = ctx.song; const o = $('#gOrigTake'); if (o && s) o.hidden = !s.edited; if (b && s) { b.disabled = !s.edited; b.textContent = s.edited ? '☁️ Publier' : '✓ Publié'; } };
let libT = null; export const libSave = () => { if (!isAdmin()) return;
  const s0 = ctx.song; if (s0) { if (!snap || snap.song !== s0 || snap.ver !== activeVer(s0)) takeSnap(s0); else if (!snap.ok && structOf(s0) !== snap.st) { if ($('#verAsk') && !$('#verAsk').hidden) return; askVersion(s0); return; } }
  if (ctx.song) { if (!ctx.song.edited) ctx.song.baseRev = ctx.song.rev || 0; ctx.song.edited = true; } paintSugBtn(); paintPub(); clearTimeout(libT); libT = setTimeout(async () => { await saveLib(); clearTimeout(stT); stT = setTimeout(paintLibStatus, 300); }, 400); };
let stT = null;
export function renderSong() {
  const el = $('#songDetail'); const s = ctx.song;
  if (!s) { el.innerHTML = `<div class="hero"><h2>📚 Ta bibliothèque</h2><p>${ctx.lib.songs.length} chants. Choisis-en un à gauche pour le voir ou le modifier.</p><p class="muted aide">Ce que tu changes ici sert de point de départ quand tu ajoutes le chant à une setlist. Les setlists déjà faites ne bougent pas.</p></div>`; return; }
  el.innerHTML = `
  <div class="sethead">
    <input class="title" id="gTitle" value="${esc(s.title)}">
    <div class="row">
      <label>Titre original <input id="gOrig" value="${esc(s.orig || '')}"></label>
      <label>Tona <select id="gKey">${KEYS.map(k => `<option${k === s.key ? ' selected' : ''}>${k}</option>`).join('')}${KEYS.includes(s.key) || !s.key ? '' : `<option selected>${esc(s.key)}</option>`}</select></label>
      <label>BPM <input id="gBpm" value="${esc(s.bpm || '')}" size="5"></label>
      <label>Mesure <input id="gMeter" value="${esc(s.meter || '4/4')}" size="4"></label>
    </div>
    ${verBar(s)}
    <div class="actions">
      ${ctx.cur ? `<button class="primary" id="gToSet">＋ Ajouter à « ${esc(ctx.cur.name)} »</button>` : ''}
      <button id="gMeasure" title="Écouter la version de référence et taper chaque début de section">🎯 Relever les mesures</button>
      ${isAdmin() ? `<button id="gPub"${s.edited ? '' : ' disabled'}>${s.edited ? '☁️ Publier' : '✓ Publié'}</button>` : ''}
      ${!s.isNew ? `<button id="gOrigTake"${s.edited ? '' : ' hidden'}>↺ Original</button>` : ''}
      <button id="gDup">⧉ Dupliquer</button>
      <button id="gExp">⬇ Exporter</button>
      <button id="gDel" class="danger">🗑 Supprimer</button>
    </div>
  </div>
  ${s.refUpdate ? `<div class="refupd">☁️ L'original a changé <span class="muted">(${(s.refUpdate.sections || []).length} sections, ${totalBars(s.refUpdate)} mes.)</span> <button id="gRefTake" class="primary">Prendre l'original</button><button id="gRefKeep" class="ghost">Garder la mienne</button></div>` : ''}
  <p class="refst" id="gRefSt"></p>
  ${s.ref ? `<p class="muted refl">📖 ${esc(s.ref)}</p>` : ''}
  ${barsInfo(s)}
  <div class="arcbox"><div class="archead"><b>Structure &amp; intensité</b><span class="muted aide">glisse les points ○ début / ● fin pour régler · clique une section pour la retrouver</span></div><div id="gArc"></div><div class="arcleg">${KINDS.map(([k, n]) => `<span><i style="background:${KCOL[k]}"></i>${n}</span>`).join('')}</div></div>
  <div class="songshead"><h3>Sections <small>${totalBars(s)} mes. ${durOf(s)}</small></h3><button id="gAddSec">＋ Section</button></div>
  <div class="secs">${(s.sections || []).map((q, i) => `
    <div class="sec" id="sec${i}" data-si="${i}" style="--c:${KCOL[q.kind] || '#888'}"><span class="sgrip" data-grip="${i}" title="Glisser pour déplacer la section">⋮⋮</span>
      <div class="secl">
        <select data-f="kind" data-i="${i}">${KINDS.map(([k, n]) => `<option value="${k}"${k === q.kind ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <input data-f="name" data-i="${i}" value="${esc(q.name)}" placeholder="Nom">
        <div class="minis"><label class="mini">Mes. <input data-f="bars" data-i="${i}" value="${esc(q.bars)}" size="3"></label><label class="mini">Intensité <span class="ii"><input data-f="i0" data-i="${i}" value="${esc(q.i0)}" size="2" title="début (0 à 10)">→<input data-f="i1" data-i="${i}" value="${esc(q.i1)}" size="2" title="fin (0 à 10)"></span></label></div>
      </div>
      <textarea data-f="nash" data-i="${i}" rows="${Math.max(1, String(q.nash || '').split('\n').length)}" placeholder="Degrés Nashville (Entrée = nouvelle ligne · _5 = accent souligné)">${esc(q.nash || '')}</textarea>
      <input data-f="call" data-i="${i}" value="${esc(q.call || '')}" placeholder="Remarque MD (ex. COUPLET · doux)">
      <div class="secr"><button data-sdup="${i}" title="Dupliquer">⧉</button><button data-sdel="${i}" class="danger" title="Supprimer">✕</button></div>
    </div>`).join('')}</div>`;
  if (!snap || snap.song !== s || snap.ver !== activeVer(s)) takeSnap(s);
  drawArc(s);
  const f = (id, k) => $(id).oninput = e => { s[k] = e.target.value; libSave(); if (k === 'title') renderLibListOnly(); };
  bindVer(s);
  f('#gTitle', 'title'); f('#gOrig', 'orig'); f('#gBpm', 'bpm'); f('#gMeter', 'meter');
  $('#gKey').onchange = e => { s.key = e.target.value; libSave(); renderLibListOnly(); };
  if ($('#gToSet')) $('#gToSet').onclick = () => { ctx.cur.state.songs.push(fromLib(s)); saveCur(); toast('Ajouté à « ' + ctx.cur.name + ' »'); };
  $('#gMeasure').onclick = () => openMeasure(s, () => { libSave(); renderSong(); renderLibListOnly(); });
  if ($('#gPub')) $('#gPub').onclick = async () => { const b = $('#gPub'); b.disabled = true; await saveLib(); if (await publishRef(s)) renderLib(); else b.disabled = false; };
  if ($('#gRefTake')) $('#gRefTake').onclick = () => { const i = ctx.lib.songs.indexOf(s); const n = s.refUpdate; ctx.lib.songs[i] = n; ctx.song = n; saveLib(); renderLib(); toast('Original repris'); };
  if ($('#gRefKeep')) $('#gRefKeep').onclick = () => { s.rev = s.refUpdate.rev; delete s.refUpdate; saveLib(); renderSong(); toast('Tu gardes ta version'); };
  const ot = $('#gOrigTake'); if (ot) ot.onclick = async () => {
    if (!ot.classList.contains('arm')) { ot.classList.add('arm'); ot.textContent = '↺ Confirmer ?'; setTimeout(() => { ot.classList.remove('arm'); ot.textContent = '↺ Original'; }, 3000); return; }
    const o = API.libRefSong ? await API.libRefSong(s.id) : null; if (!o) { toast('Original introuvable'); return; }
    const i = ctx.lib.songs.indexOf(s); ctx.lib.songs[i] = o; ctx.song = o; takeSnap(o); await saveLib(); renderLib(); toast('↺ Original repris');
  };
  $('#gExp').onclick = async () => { if (await API.exportSong(JSON.parse(JSON.stringify(s)))) toast('⬇ « ' + s.title + ' » exporté'); };
  $('#gDup').onclick = () => { const c = clone(s); c.id = 'lib-' + slug(s.title) + '-' + rid(); c.title = s.title + ' (copie)'; c.edited = true; c.isNew = true; delete c.baseRev; ctx.lib.songs.push(c); ctx.song = c; saveLib(); renderLib(); };
  const del = $('#gDel'); del.onclick = () => { if (!del.classList.contains('arm')) { del.classList.add('arm'); del.textContent = '🗑 Confirmer ?'; setTimeout(() => { del.classList.remove('arm'); del.textContent = '🗑 Supprimer'; }, 3000); return; } ctx.lib.songs = ctx.lib.songs.filter(x => x !== s); if (!s.isNew) ctx.lib.pendingDel = [...new Set([...(ctx.lib.pendingDel || []), s.id])]; ctx.song = null; saveLib(); renderLib(); toast('Chant retiré'); };
  $('#gAddSec').onclick = () => { s.sections.push({ name: 'Refrain', kind: 'refrain', bars: 8, nash: '', i0: 5, i1: 5, call: '', cue: '', note: '', mark: 'none', t: null }); libSave(); renderSong(); };
  document.querySelectorAll('[data-f]').forEach(e => { const ev = e.tagName === 'SELECT' ? 'onchange' : 'oninput'; e[ev] = () => { const q = s.sections[+e.dataset.i], k = e.dataset.f; if (k === 'i0' || k === 'i1') { const v = parseFloat(String(e.value).replace(',', '.')); if (isNaN(v)) return; q[k] = Math.max(0, Math.min(10, v)); } else q[k] = k === 'bars' ? Math.max(1, parseInt(e.value) || 1) : e.value; if (k === 'kind' || k === 'bars' || k === 'i0' || k === 'i1' || k === 'name') drawArc(s); if (k === 'kind') { e.closest('.sec').style.setProperty('--c', KCOL[q.kind]); } if (k === 'nash') e.rows = Math.max(1, e.value.split('\n').length); libSave(); }; });
  bindSectionDrag(s);
  document.querySelectorAll('[data-sdup]').forEach(b => b.onclick = () => { const i = +b.dataset.sdup; s.sections.splice(i + 1, 0, clone(s.sections[i])); libSave(); renderSong(); });
  document.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => { if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = '?'; setTimeout(() => { b.classList.remove('arm'); b.textContent = '✕'; }, 2500); return; } s.sections.splice(+b.dataset.sdel, 1); libSave(); renderSong(); });
  if (!isAdmin()) { const el2 = $('#songDetail'); el2.querySelectorAll('input,select,textarea').forEach(x => { x.disabled = true; }); el2.querySelectorAll('#gMeasure,#gDup,#gDel,#gAddSec,#gVerAdd,#gVerDel,#gVerDef,[data-sdup],[data-sdel],[data-grip],#gRefTake,#gRefKeep').forEach(x => x.remove()); }
}
// ---------- d'où viennent les mesures ----------
const BARS_SRC = {
  songmap: ['ok', '✅ Mesures exactes : song map officielle MultiTracks (temps de chaque section)'],
  releve: ['ok', '✅ Mesures relevées à l\'écoute'],
  duree: ['warn', '⚠️ Mesures recalées sur la durée totale de la version de référence : à vérifier (🎯 Relever)'],
  ok: ['warn', '⚠️ Mesures estimées, cohérentes avec la durée de la version de référence : à vérifier (🎯 Relever)']
};
function barsInfo(s) {
  const [c, t] = BARS_SRC[s.barsSrc] || ['warn', '⚠️ Mesures estimées depuis ta fiche (1 chiffre ≈ 1 mesure) : à relever (🎯 Relever)'];
  return `<p class="barsrc ${c}">${t}</p>`;
}

// ---------- glisser-déposer des sections (poignée ⋮⋮) ----------
function bindSectionDrag(s) {
  const list = document.querySelector('.secs'), scroller = document.querySelector('#songDetail');
  document.querySelectorAll('[data-grip]').forEach(g => g.onpointerdown = ev => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    const from = +g.dataset.grip, rows = [...list.querySelectorAll('.sec')], row = rows[from];
    const ghost = row.cloneNode(true); ghost.classList.add('ghost');
    const r0 = row.getBoundingClientRect(), dy = ev.clientY - r0.top;
    Object.assign(ghost.style, { width: r0.width + 'px', left: r0.left + 'px', top: r0.top + 'px' });
    document.body.appendChild(ghost); row.classList.add('lifted');
    const line = document.createElement('div'); line.className = 'dropline'; list.appendChild(line);
    let to = from, raf = 0, lastY = ev.clientY;
    const place = y => {
      ghost.style.top = (y - dy) + 'px';
      // position d'insertion : avant la première section dont le milieu est sous le pointeur
      let k = rows.findIndex(r => { const b = r.getBoundingClientRect(); return y < b.top + b.height / 2; });
      if (k < 0) k = rows.length;
      to = k;
      const lr = list.getBoundingClientRect(), ref = rows[Math.min(k, rows.length - 1)].getBoundingClientRect();
      line.style.top = ((k < rows.length ? ref.top - 5 : ref.bottom + 3) - lr.top) + 'px';
      line.hidden = (k === from || k === from + 1);
    };
    const auto = () => { // défilement automatique près des bords
      const b = scroller.getBoundingClientRect();
      const z = 48, v = lastY < b.top + z ? -Math.ceil((b.top + z - lastY) / 4) : lastY > b.bottom - z ? Math.ceil((lastY - b.bottom + z) / 4) : 0;
      if (v) { scroller.scrollTop += v; place(lastY); }
      raf = requestAnimationFrame(auto);
    };
    const move = e => { lastY = e.clientY; place(e.clientY); };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      cancelAnimationFrame(raf); ghost.remove(); line.remove(); row.classList.remove('lifted');
      let j = to > from ? to - 1 : to;
      if (j !== from) { const [m] = s.sections.splice(from, 1); s.sections.splice(j, 0, m); libSave(); renderSong(); requestAnimationFrame(() => { const el = document.querySelector('#sec' + j); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }); }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    place(ev.clientY); raf = requestAnimationFrame(auto);
  });
}

export function renderLibListOnly() { const L = libFilter($('#libQ').value); $('#libList').innerHTML = L.map(x => `<button class="libcard${ctx.song && ctx.song.id === x.id ? ' on' : ''}" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><span>${esc(x.key || '?')} · ${esc(x.bpm || '–')} BPM · ${(x.sections || []).length} sect.</span></button>`).join(''); document.querySelectorAll('.libcard').forEach(b => b.onclick = () => { ctx.song = ctx.lib.songs.find(y => y.id === b.dataset.id); renderLib(); }); paintLibStatus(); }

initMeasure();

// ---------- versions de structure (Planning Center par défaut, MultiTracks, versions perso) ----------
function verBar(s) {
  const V = versionsOf(s), a = activeVer(s), d = defVer(s), cur = V.find(v => v.id === a) || V[0];
  return `<div class="vers"><span class="muted">Structure :</span>${V.map(v => `<button class="vchip${v.id === a ? ' on' : ''}" data-ver="${esc(v.id)}" title="${v.id === a ? 'Version affichée' : 'Afficher / modifier cette structure'}${v.id === d ? ' · ★ version par défaut (prise quand on ajoute le chant à une setlist)' : ''}${v.url ? ' — ' + esc(v.url) : ''}">${v.id === d && V.length > 1 ? '★ ' : ''}${esc(v.label)}${v.id === a ? '' : ` <small>${(v.sections || []).length} sect.</small>`}</button>`).join('')}
    ${V.length > 1 ? (a === d ? `<span class="muted vdef" title="Un chant ajouté à une setlist reçoit cette structure">★ par défaut</span>` : `<button class="vchip" id="gVerDef" title="Les chants ajoutés à une setlist recevront cette structure">★ Mettre par défaut</button>`) : ''}
    <button class="vchip add" id="gVerAdd" title="Nouvelle version : copie de la structure affichée, que tu peux modifier">＋ Version</button>
    ${cur && !['pc', 'mt'].includes(cur.id) ? `<input id="gVerName" value="${esc(cur.label)}" size="16" title="Nom de cette version"><button class="vchip del" id="gVerDel" title="Supprimer cette version">✕</button>` : ''}</div>`;
}
function bindVer(s) {
  document.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { if (switchVer(s, b.dataset.ver)) { libSave(); renderSong(); toast('Structure : ' + b.textContent.replace(/\d+ sect\./, '').trim()); } });
  if ($('#gVerDef')) $('#gVerDef').onclick = () => { s.def = activeVer(s); libSave(); renderSong(); toast('★ « ' + ((versionsOf(s).find(v => v.id === s.def) || {}).label || '') + ' » = version par défaut' + (isAdmin() ? ' · publie le chant comme référence pour la donner à tout le monde' : '')); };
  if ($('#gVerAdd')) $('#gVerAdd').onclick = () => { addVer(s); fresh.add(s.id + '|' + activeVer(s)); libSave(); renderSong(); toast('Nouvelle version créée (copie) : modifie-la librement'); };
  if ($('#gVerName')) $('#gVerName').oninput = e => { const v = versionsOf(s).find(x => x.id === activeVer(s)); if (v) { v.label = e.target.value; libSave(); } };
  if ($('#gVerDel')) $('#gVerDel').onclick = () => { if (delVer(s, activeVer(s))) { libSave(); renderSong(); toast('Version supprimée'); } };
}
