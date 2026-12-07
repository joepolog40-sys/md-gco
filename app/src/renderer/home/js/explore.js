// 🌐 Explorer les bibliothèques des autres, importer un chant ou une version ; 📬 suggestions reçues.
// Interface volontairement sans texte d'explication : tout est dans le tutoriel (Jo, 06.12.2026).
import { $, KCOL, ctx, esc, norm, reloadLib, toast, totalBars, durOf, loadLibCfg } from './core.js';

const X = { libs: null, lib: null, songs: null, song: null, sugs: null, mes: 0 };
export const exploreState = X;
const fiche = l => [l.church && l.church !== l.name ? l.church : '', l.lang, l.style].filter(Boolean).join(' · ');
const libName = id => id === '_mes' ? '📦 Mes anciens chants' : ((X.libs || []).find(l => l.id === id) || {}).name || id;
export const srcName = libName;
export async function loadIndex(force) { try { const r = await API.libsIndex(force); X.libs = r.libs || []; X.mes = r.mes || 0; } catch (e) { X.libs = X.libs || []; } return X.libs; }
const mine = () => (ctx.libCfg && ctx.libCfg.conn) || '';
const canEdit = () => !!(ctx.libCfg && ctx.libCfg.canEdit);
const imported = (libId, id) => libId === mine() ? ctx.lib.songs.find(s => s.id === id) : ctx.lib.songs.find(s => s.from && s.from.lib === libId && s.from.id === id);

export async function renderExplore() {
  const q = norm($('#libQ').value).trim(), list = $('#libList'), cnt = $('#libCount');
  if (!X.libs) { list.innerHTML = '<p class="empty">…</p>'; await loadIndex(true); }
  if (!X.lib) {
    const L = X.libs.filter(l => !q || norm(l.name + ' ' + fiche(l) + ' ' + (l.owners || []).join(' ')).includes(q));
    cnt.innerHTML = `${L.length} bibliothèque${L.length > 1 ? 's' : ''} <button class="ghost xback" id="xCode">＋ Code</button>`;
    $('#xCode').onclick = () => { const c = $('#xCode'); c.outerHTML = '<input id="xCodeIn" class="xcode" placeholder="XXXX-XXXX" maxlength="40" autocomplete="off" spellcheck="false">'; const i = $('#xCodeIn'); i.focus();
      i.onkeydown = async ev => { if (ev.key === 'Escape') { renderExplore(); return; } if (ev.key !== 'Enter') return; const r = await API.libsAddCode(i.value); if (!r.ok) { i.classList.add('bad'); toast(r.error || 'Code inconnu'); return; } await loadLibCfg(); await loadIndex(true); reloadLib(); document.dispatchEvent(new Event('md:refstatus')); toast('🔗 ' + r.name); openLib(r.id); }; };
    list.innerHTML = L.map(l => `<button class="libcard xlib${l.id === mine() ? ' mine' : ''}" data-xlib="${esc(l.id)}"><b>${esc(l.name)}${l.id === mine() ? ' <span class="conn">●</span>' : ''}</b><span>${esc(fiche(l))}</span><span>${l.count || 0} chants · ${(l.owners || []).map(o => '@' + esc(o)).join(' ')}</span></button>`).join('')
      + (X.mes ? `<button class="libcard xlib" data-xlib="_mes"><b>📦 Mes anciens chants</b><span>${X.mes} chants</span></button>` : '') || '<p class="empty">—</p>';
    list.querySelectorAll('[data-xlib]').forEach(b => b.onclick = () => openLib(b.dataset.xlib));
    $('#songDetail').innerHTML = `<div class="hero"><h2>🌐</h2></div>`;
    return;
  }
  const S = (X.songs || []).filter(s => !q || norm(s.title + ' ' + (s.orig || '') + ' ' + (s.key || '')).includes(q)).sort((a, b) => norm(a.title).localeCompare(norm(b.title)));
  cnt.innerHTML = `<button class="ghost xback" id="xBack">← ${esc(libName(X.lib))}</button> ${S.length} chants`;
  $('#xBack').onclick = () => { X.lib = null; X.song = null; renderExplore(); };
  list.innerHTML = S.map(s => `<button class="libcard${X.song && X.song.id === s.id ? ' on' : ''}" data-xs="${esc(s.id)}"><b>${esc(s.title)}${imported(X.lib, s.id) ? ' <span class="rst st-ref">✓</span>' : ''}</b><span>${esc(s.key || '?')} · ${esc(s.bpm || '–')} BPM${(s.versions || []).length > 1 ? ' · ' + s.versions.length + ' versions' : ''}</span></button>`).join('');
  list.querySelectorAll('[data-xs]').forEach(b => b.onclick = () => { X.song = X.songs.find(x => x.id === b.dataset.xs); renderExplore(); });
  renderPreview();
}
async function openLib(id) {
  X.lib = id; X.song = null; X.songs = null; $('#libQ').value = '';
  $('#libList').innerHTML = '<p class="empty">…</p>';
  const r = await API.libsOpen(id); if (r.error) { toast(r.error); X.lib = null; renderExplore(); return; }
  X.songs = r.songs; renderExplore();
}
function strip(secs) { return `<div class="xstrip">${(secs || []).map(q => `<span style="--c:${KCOL[q.kind] || '#888'};flex:${Math.max(1, +q.bars || 1)}" title="${esc(q.name)} · ${esc(q.bars)} mes.">${esc(q.name)}</span>`).join('')}</div>`; }
function renderPreview() {
  const el = $('#songDetail'), s = X.song, l = (X.libs || []).find(x => x.id === X.lib) || {};
  if (!s) {
    const isMes = X.lib === '_mes', here = X.lib === mine();
    el.innerHTML = `<div class="xfiche"><h2>${esc(isMes ? libName('_mes') : l.name || X.lib)}</h2>${isMes ? '' : `<p>${esc(fiche(l))}</p>${l.desc ? `<p class="muted">${esc(l.desc)}</p>` : ''}<p class="muted">${l.count || 0} chants · ${(l.owners || []).map(o => '@' + esc(o)).join(' ')}</p>`}
      ${isMes ? '' : here ? '<p class="conn">● Connectée</p>' : '<div class="actions" style="justify-content:center"><button class="primary" id="xConn">🔌 Me connecter</button></div>'}
      ${here && canEdit() ? accessBox(l) : ''}</div>`;
    bindAccess(l);
    if ($('#xConn')) $('#xConn').onclick = async () => {
      const b = $('#xConn'); if (!b.classList.contains('arm') && ctx.lib.songs.some(s => s.edited)) { b.classList.add('arm'); b.textContent = '🔌 Confirmer ? (' + ctx.lib.songs.filter(s => s.edited).length + ' ✎ → 📦)'; return; }
      b.disabled = true; const r = await API.libsConnect(X.lib, false); if (!r.ok) { toast(r.error || '?'); b.disabled = false; return; }
      await loadLibCfg(); reloadLib(); await loadIndex(); toast('🔌 ' + (r.connName || X.lib)); document.dispatchEvent(new Event('md:connected'));
    };
    return;
  }
  const have = imported(X.lib, s.id), V = Array.isArray(s.versions) && s.versions.length > 1 ? s.versions : null, act = s.ver || (V ? V[0].id : null);
  const verSecs = v => (v.id === act ? s.sections : v.sections) || [];
  const haveLabels = new Set(((have && have.versions) || []).map(v => v.label));
  el.innerHTML = `
  <div class="sethead xprev"><h2>${esc(s.title)}</h2>${s.orig ? `<p class="muted">${esc(s.orig)}</p>` : ''}
    <p class="xmeta"><b>${esc(s.key || '?')}</b> · ${esc(s.bpm || '–')} BPM · ${esc(s.meter || '4/4')} · ${totalBars(s)} mes. ${durOf(s)}</p>
    <div class="actions">${have ? `<button id="xOpen">✓ ${esc(ctx.libCfg.connName || '')}</button>` : canEdit() ? `<button class="primary" id="xImp">⬇ Importer</button>` : ''}</div></div>
  ${V ? V.map(v => `<div class="xver"><div class="xvh"><b>${esc(v.label)}</b>${v.id === act ? ' <span class="muted">★</span>' : ''}${canEdit() && X.lib !== mine() ? `<button data-xv="${esc(v.id)}" ${have && (haveLabels.has(v.label) || haveLabels.has(v.label + ' · ' + libName(X.lib))) ? 'disabled' : ''}>⬇ ${have ? 'Ajouter cette version' : 'Seulement cette version'}</button>` : ''}</div>${strip(verSecs(v))}</div>`).join('') : strip(s.sections)}
  <div class="xsecs">${(s.sections || []).map(q => `<div class="xsec" style="--c:${KCOL[q.kind] || '#888'}"><b>${esc(q.name)}</b><span>${esc(q.bars)}</span><code>${esc(String(q.nash || '').replace(/\n/g, ' · '))}</code></div>`).join('')}</div>`;
  const done = (r, msg) => { if (!r.ok) { toast(r.error || '?'); return; } reloadLib(); toast(r.mode === 'already' ? 'Déjà là' : msg); renderExplore(); document.dispatchEvent(new Event('md:sugs')); };
  if ($('#xImp')) $('#xImp').onclick = async () => done(await API.libsImport(X.lib, s.id), '⬇ Importé : ' + s.title);
  if ($('#xOpen')) $('#xOpen').onclick = () => { document.dispatchEvent(new CustomEvent('md:openSong', { detail: have.id })); };
  el.querySelectorAll('[data-xv]').forEach(b => b.onclick = async () => done(await API.libsImport(X.lib, s.id, b.dataset.xv), have ? '⬇ Version ajoutée' : '⬇ Importé (une version)'));
}

// ---------- 🔗 accès par personne (propriétaire de la bibliothèque connectée) ----------
function accessBox(l) {
  const A = l.access || [];
  return `<div class="xacc">${A.map(a => `<div class="xa"><span>${a.role === 'owner' ? '👑' : '👤'} ${esc(a.n)}</span><code>${a.code ? esc(a.code) : '••••-••••'}</code>${a.wait ? '<span class="muted">⏳</span>' : ''}
      ${a.code ? `<button class="ghost" data-acopy="${esc(a.code)}" title="Copier">📋</button>` : ''}<button class="ghost" data-adel="${esc(a.h)}" title="Retirer l'accès">🗑</button></div>`).join('')}
    ${l.legacy ? `<div class="xa"><span>👥 Connectés avant</span><code></code><button class="ghost" data-alegacy="1" title="Retirer l'accès">🗑</button></div>` : ''}
    <div class="xa add"><input id="xAccName" placeholder="Nom" maxlength="40"><button id="xAccAdd" title="Lecteur">＋ 👤</button><button id="xAccOwn" title="Co-propriétaire : peut aussi modifier et publier">＋ 👑</button></div></div>`;
}
function bindAccess(l) {
  const arm = (b, fn) => { if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = '?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('arm'); b.textContent = '🗑'; } }, 3000); return; } fn(); };
  const after = async (r, msg) => { if (!r || !r.ok) return; toast(msg); await loadIndex(true); renderPreview(); };
  const add = async role => { const i = $('#xAccName'); if (!i || !i.value.trim()) { i && i.focus(); return; } const r = await API.libsAccess('add', i.value, role); if (!r.ok) { toast(r.error || '?'); return; } after(r, `🔗 ${r.code} copié`); };
  if ($('#xAccAdd')) { $('#xAccAdd').onclick = () => add('reader'); $('#xAccOwn').onclick = () => add('owner'); $('#xAccName').onkeydown = e => { if (e.key === 'Enter') add('reader'); }; }
  document.querySelectorAll('[data-acopy]').forEach(b => b.onclick = async () => { await API.libsCopy(b.dataset.acopy); toast('📋 ' + b.dataset.acopy); });
  document.querySelectorAll('[data-adel]').forEach(b => b.onclick = () => arm(b, async () => after(await API.libsAccess('del', b.dataset.adel), '🗑 Accès retiré')));
  document.querySelectorAll('[data-alegacy]').forEach(b => b.onclick = () => arm(b, async () => after(await API.libsAccess('legacy'), '🗑 Accès retiré')));
}

// ---------- 📬 suggestions reçues (propriétaire) ----------
export async function loadSugs() { if (!canEdit()) { X.sugs = []; return X.sugs; } try { const r = await API.libsSuggestions(); X.sugs = r.list || []; } catch (e) { X.sugs = []; } return X.sugs; }
export function renderSugs() {
  const el = $('#songDetail'), L = X.sugs || [];
  el.innerHTML = `<div class="sethead"><h2>📬 ${L.length}</h2></div>` + (L.map((g, i) => {
    const cur = ctx.lib.songs.find(s => s.id === g.song.id);
    return `<div class="xsug"><div class="xvh"><b>${esc(g.song.title)}</b><span class="muted">@${esc(g.login || '?')} · ${esc(String(g.at || '').slice(0, 10))}</span>
      <button class="primary" data-sacc="${i}">✓ Accepter</button><button data-sref="${i}" title="Refuser">✕</button></div>
      ${g.note ? `<p>${esc(g.note)}</p>` : ''}${cur ? `<div class="muted small">avant</div>${strip(cur.sections)}<div class="muted small">après</div>` : ''}${strip(g.song.sections)}</div>`;
  }).join('') || '<p class="empty">—</p>');
  el.querySelectorAll('[data-sacc]').forEach(b => b.onclick = async () => {
    b.disabled = true; const g = L[+b.dataset.sacc]; const r = await API.libsAccept(JSON.parse(JSON.stringify(g)));
    if (!r.ok) { toast(r.error || '?'); b.disabled = false; return; }
    reloadLib(); X.sugs = L.filter(x => x !== g); toast('✓ Publié'); renderSugs(); document.dispatchEvent(new Event('md:sugs'));
  });
  el.querySelectorAll('[data-sref]').forEach(b => b.onclick = async () => { const g = L[+b.dataset.sref]; const r = await API.libsRefuse(g.n); if (!r.ok) { toast(r.error || '?'); return; } X.sugs = L.filter(x => x !== g); toast('✕ Refusée'); renderSugs(); document.dispatchEvent(new Event('md:sugs')); });
}
