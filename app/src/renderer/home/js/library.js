// Onglet Bibliothèque : liste des chants et fiche d'un chant (réglages, sections).
import { $, KCOL, KEYS, KINDS, clone, ctx, durOf, esc, libFilter, rid, saveLib, slug, toast, totalBars } from './core.js';
import { fromLib, saveCur } from './setlists.js';
import { drawArc } from './arc.js';

// ================= BIBLIOTHÈQUE =================
export function renderLib() {
  const L = libFilter($('#libQ').value);
  $('#libCount').textContent = `${L.length} / ${ctx.lib.songs.length} chants`;
  $('#libList').innerHTML = L.map(s => `<button class="libcard${ctx.song && ctx.song.id === s.id ? ' on' : ''}" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM · ${(s.sections || []).length} sect.${s.fromFiche ? ' · fiche' : ''}</span></button>`).join('');
  document.querySelectorAll('.libcard').forEach(b => b.onclick = () => { ctx.song = ctx.lib.songs.find(x => x.id === b.dataset.id); renderLib(); });
  renderSong();
}
$('#libQ').oninput = renderLib;
$('#bNewSong').onclick = () => { const s = { id: 'lib-nouveau-' + rid(), title: 'Nouveau chant', orig: '', key: 'G', bpm: '72', meter: '4/4', lead: '', sections: [{ name: 'Intro', kind: 'intro', bars: 4, nash: '1', i0: 2, i1: 3, call: '', cue: '', note: '', mark: 'none', t: null }], bass: [], drums: [], tips: [], next: '' }; ctx.lib.songs.push(s); ctx.song = s; saveLib(); $('#libQ').value = ''; renderLib(); setTimeout(() => $('#gTitle') && $('#gTitle').select(), 30); };
let libT = null; export const libSave = () => { if (ctx.song) ctx.song.edited = true; clearTimeout(libT); libT = setTimeout(saveLib, 400); };
export function renderSong() {
  const el = $('#songDetail'); const s = ctx.song;
  if (!s) { el.innerHTML = `<div class="hero"><h2>📚 Ta bibliothèque</h2><p>${ctx.lib.songs.length} chants. Choisis-en un à gauche pour le voir ou le modifier.</p><p class="muted">Ce que tu changes ici sert de point de départ quand tu ajoutes le chant à une setlist. Les setlists déjà faites ne bougent pas.</p></div>`; return; }
  el.innerHTML = `
  <div class="sethead">
    <input class="title" id="gTitle" value="${esc(s.title)}">
    <div class="row">
      <label>Titre original <input id="gOrig" value="${esc(s.orig || '')}"></label>
      <label>Tona <select id="gKey">${KEYS.map(k => `<option${k === s.key ? ' selected' : ''}>${k}</option>`).join('')}${KEYS.includes(s.key) || !s.key ? '' : `<option selected>${esc(s.key)}</option>`}</select></label>
      <label>BPM <input id="gBpm" value="${esc(s.bpm || '')}" size="5"></label>
      <label>Mesure <input id="gMeter" value="${esc(s.meter || '4/4')}" size="4"></label>
      <label>Lead <input id="gLead" value="${esc(s.lead || '')}" size="8"></label>
    </div>
    <div class="actions">
      ${ctx.cur ? `<button class="primary" id="gToSet">＋ Ajouter à « ${esc(ctx.cur.name)} »</button>` : ''}
      <button id="gDup">⧉ Dupliquer</button>
      <button id="gDel" class="danger">🗑 Supprimer</button>
    </div>
    ${s.fromFiche ? '<p class="muted">Créé depuis ta fiche Nashville : les mesures sont estimées (1 chiffre ≈ 1 mesure). Vérifie-les.</p>' : ''}
  </div>
  ${s.ref ? `<p class="muted refl">📖 ${esc(s.ref)}</p>` : ''}
  <div class="arcbox"><div class="archead"><b>Structure &amp; intensité</b><span class="muted">glisse les points ○ début / ● fin pour régler · clique une section pour la retrouver</span></div><div id="gArc"></div><div class="arcleg">${KINDS.map(([k, n]) => `<span><i style="background:${KCOL[k]}"></i>${n}</span>`).join('')}</div></div>
  <div class="songshead"><h3>Sections <small>${totalBars(s)} mes. ${durOf(s)}</small></h3><button id="gAddSec">＋ Section</button></div>
  <div class="secs">${(s.sections || []).map((q, i) => `
    <div class="sec" id="sec${i}" style="--c:${KCOL[q.kind] || '#888'}">
      <div class="secl">
        <select data-f="kind" data-i="${i}">${KINDS.map(([k, n]) => `<option value="${k}"${k === q.kind ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <input data-f="name" data-i="${i}" value="${esc(q.name)}" placeholder="Nom">
        <div class="minis"><label class="mini">Mes. <input data-f="bars" data-i="${i}" value="${esc(q.bars)}" size="3"></label><label class="mini">Intensité <span class="ii"><input data-f="i0" data-i="${i}" value="${esc(q.i0)}" size="2" title="début (0 à 10)">→<input data-f="i1" data-i="${i}" value="${esc(q.i1)}" size="2" title="fin (0 à 10)"></span></label></div>
      </div>
      <textarea data-f="nash" data-i="${i}" rows="${Math.max(1, String(q.nash || '').split('\n').length)}" placeholder="Degrés Nashville (Entrée = nouvelle ligne)">${esc(q.nash || '')}</textarea>
      <input data-f="call" data-i="${i}" value="${esc(q.call || '')}" placeholder="Remarque MD (ex. COUPLET · doux)">
      <div class="secr"><button data-sup="${i}" title="Monter">↑</button><button data-sdn="${i}" title="Descendre">↓</button><button data-sdup="${i}" title="Dupliquer">⧉</button><button data-sdel="${i}" class="danger" title="Supprimer">✕</button></div>
    </div>`).join('')}</div>`;
  drawArc(s);
  const f = (id, k) => $(id).oninput = e => { s[k] = e.target.value; libSave(); if (k === 'title') renderLibListOnly(); };
  f('#gTitle', 'title'); f('#gOrig', 'orig'); f('#gBpm', 'bpm'); f('#gMeter', 'meter'); f('#gLead', 'lead');
  $('#gKey').onchange = e => { s.key = e.target.value; libSave(); renderLibListOnly(); };
  if ($('#gToSet')) $('#gToSet').onclick = () => { ctx.cur.state.songs.push(fromLib(s)); saveCur(); toast('Ajouté à « ' + ctx.cur.name + ' »'); };
  $('#gDup').onclick = () => { const c = clone(s); c.id = 'lib-' + slug(s.title) + '-' + rid(); c.title = s.title + ' (copie)'; ctx.lib.songs.push(c); ctx.song = c; saveLib(); renderLib(); };
  const del = $('#gDel'); del.onclick = () => { if (!del.classList.contains('arm')) { del.classList.add('arm'); del.textContent = '🗑 Confirmer ?'; setTimeout(() => { del.classList.remove('arm'); del.textContent = '🗑 Supprimer'; }, 3000); return; } ctx.lib.songs = ctx.lib.songs.filter(x => x !== s); ctx.song = null; saveLib(); renderLib(); toast('Chant retiré de la bibliothèque (les setlists le gardent)'); };
  $('#gAddSec').onclick = () => { s.sections.push({ name: 'Refrain', kind: 'refrain', bars: 8, nash: '', i0: 5, i1: 5, call: '', cue: '', note: '', mark: 'none', t: null }); libSave(); renderSong(); };
  document.querySelectorAll('[data-f]').forEach(e => { const ev = e.tagName === 'SELECT' ? 'onchange' : 'oninput'; e[ev] = () => { const q = s.sections[+e.dataset.i], k = e.dataset.f; if (k === 'i0' || k === 'i1') { const v = parseFloat(String(e.value).replace(',', '.')); if (isNaN(v)) return; q[k] = Math.max(0, Math.min(10, v)); } else q[k] = k === 'bars' ? Math.max(1, parseInt(e.value) || 1) : e.value; if (k === 'kind' || k === 'bars' || k === 'i0' || k === 'i1' || k === 'name') drawArc(s); if (k === 'kind') { e.closest('.sec').style.setProperty('--c', KCOL[q.kind]); } if (k === 'nash') e.rows = Math.max(1, e.value.split('\n').length); libSave(); }; });
  const mv = (i, d) => { const S = s.sections, j = i + d; if (j < 0 || j >= S.length) return; [S[i], S[j]] = [S[j], S[i]]; libSave(); renderSong(); };
  document.querySelectorAll('[data-sup]').forEach(b => b.onclick = () => mv(+b.dataset.sup, -1));
  document.querySelectorAll('[data-sdn]').forEach(b => b.onclick = () => mv(+b.dataset.sdn, 1));
  document.querySelectorAll('[data-sdup]').forEach(b => b.onclick = () => { const i = +b.dataset.sdup; s.sections.splice(i + 1, 0, clone(s.sections[i])); libSave(); renderSong(); });
  document.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => { if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = '?'; setTimeout(() => { b.classList.remove('arm'); b.textContent = '✕'; }, 2500); return; } s.sections.splice(+b.dataset.sdel, 1); libSave(); renderSong(); });
}
export function renderLibListOnly() { const L = libFilter($('#libQ').value); $('#libList').innerHTML = L.map(x => `<button class="libcard${ctx.song && ctx.song.id === x.id ? ' on' : ''}" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><span>${esc(x.key || '?')} · ${esc(x.bpm || '–')} BPM · ${(x.sections || []).length} sect.</span></button>`).join(''); document.querySelectorAll('.libcard').forEach(b => b.onclick = () => { ctx.song = ctx.lib.songs.find(y => y.id === b.dataset.id); renderLib(); }); }
