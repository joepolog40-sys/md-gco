// Onglet Setlists : liste, détail d'une setlist, ordre des chants, copie vers la bibliothèque.
import { $, KCOL, KEYS, clone, ctx, durOf, esc, longDate, rid, saveLib, slug, toast, totalBars, isAdmin, publishRef, versionsOf, activeVer, defVer, switchVer } from './core.js';
import { openPick } from './picker.js';
import { rstChip } from './library.js';

/** Au démarrage (Jo, 07.12.2026) : la prochaine setlist (date d'aujourd'hui ou plus tard, la plus proche), sinon la dernière ouverte. */
const nextSet = sets => { const t = new Date(); const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const up = sets.filter(s => /^d{4}-d{2}-d{2}$/.test(s.date || '') && s.date >= today).sort((a, b) => a.date.localeCompare(b.date)); return up[0] && up[0].id; };
export async function loadSets(selectId, start) {
  ctx.sets = await API.list();
  const want = selectId || (start && nextSet(ctx.sets)) || localStorage.getItem('home:set');
  ctx.cur = want && ctx.sets.find(s => s.id === want) ? API.get(want) : ctx.sets[0] ? API.get(ctx.sets[0].id) : null;
  renderSets();
}
export function renderSets() {
  $('#setList').innerHTML = ctx.sets.length ? ctx.sets.map(s => `
    <button class="setcard${ctx.cur && ctx.cur.id === s.id ? ' on' : ''}" data-id="${s.id}">
      <b>${s.locked ? '🔒 ' : ''}${esc(s.name || 'Sans titre')}</b>
      <span class="d">${esc(longDate(s.date) || 'pas de date')} · ${s.n} chant${s.n > 1 ? 's' : ''}</span>
      <span class="t">${esc(s.titles.slice(0, 6).join(' · '))}</span>
    </button>`).join('') : '<p class="empty">Aucune setlist pour l\'instant.</p>';
  document.querySelectorAll('.setcard').forEach(b => b.onclick = () => { ctx.cur = API.get(b.dataset.id); localStorage.setItem('home:set', ctx.cur.id); renderSets(); });
  renderSetDetail();
}
let saveT = null;
export function saveCur(now) {
  if (!ctx.cur) return;
  const st = ctx.cur.state;
  st.songs.forEach((s, i) => s.n = i + 1);
  st.meta = st.meta || {}; st.meta.date = ctx.cur.date ? longDate(ctx.cur.date) : (st.meta.date || '');
  if (ctx.cur.theme !== undefined) st.meta.theme = ctx.cur.theme;
  st.rev = Date.now();
  clearTimeout(saveT);
  const go = async () => { await API.save(ctx.cur); const i = ctx.sets.findIndex(x => x.id === ctx.cur.id); if (i >= 0) { ctx.sets[i] = Object.assign(ctx.sets[i], { name: ctx.cur.name, date: ctx.cur.date, n: st.songs.length, titles: st.songs.map(x => x.title), locked: !!st.meta.locked }); } renderSetListOnly(); };
  if (now) return go(); saveT = setTimeout(go, 350);
}
export function renderSetListOnly() {
  const keep = ctx.cur && ctx.cur.id; const html = ctx.sets.map(s => `<button class="setcard${keep === s.id ? ' on' : ''}" data-id="${s.id}"><b>${s.locked ? '🔒 ' : ''}${esc(s.name || 'Sans titre')}</b><span class="d">${esc(longDate(s.date) || 'pas de date')} · ${s.n} chant${s.n > 1 ? 's' : ''}</span><span class="t">${esc(s.titles.slice(0, 6).join(' · '))}</span></button>`).join('');
  $('#setList').innerHTML = html;
  document.querySelectorAll('.setcard').forEach(b => b.onclick = () => { ctx.cur = API.get(b.dataset.id); localStorage.setItem('home:set', ctx.cur.id); renderSets(); });
}
export function renderSetDetail() {
  const el = $('#setDetail');
  if (!ctx.cur) { el.innerHTML = '<div class="hero"><h2>Bienvenue 👋</h2><p class="aide">Crée ta première setlist : tu choisis les chants dans ta bibliothèque, tu ajustes, et tu ouvres la feuille MD pour le live.</p><button class="primary" id="bHeroNew">＋ Nouvelle setlist</button></div>'; $('#bHeroNew').onclick = newSet; return; }
  const st = ctx.cur.state, songs = st.songs, lk = !!(st.meta && st.meta.locked);
  // BPM entiers (01.12.2026) : 72.5 → 73
  let rb = false; songs.forEach(x => { const b = String(x.bpm ?? ''), m = /(\d+)[.,](\d+)/.exec(b); if (m) { x.bpm = b.replace(m[0], String(Math.round(+(m[1] + '.' + m[2])))); rb = true; } }); if (rb) saveCur();
  const tot = songs.reduce((a, s) => { const d = durOf(s); if (!d) return a; const [m, x] = d.replace('≈ ', '').split(':'); return a + (+m) * 60 + (+x); }, 0);
  el.innerHTML = `
  <div class="sethead${lk ? ' locked' : ''}">
    <div class="titlerow"><input class="title" id="sName" value="${esc(ctx.cur.name)}" placeholder="Nom de la setlist"${lk ? ' disabled' : ''}><button id="bLockSet" class="lockset${lk ? ' on' : ''}" title="${lk ? 'Setlist verrouillée : cliquer 2× pour déverrouiller' : 'Verrouiller la setlist : plus aucune modification involontaire (ici et dans la feuille MD)'}">${lk ? '🔒 Verrouillée' : '🔓 Verrouiller'}</button></div>
    <div class="row">
      <label>Date <input type="date" id="sDate" value="${esc(ctx.cur.date || '')}"${lk ? ' disabled' : ''}></label>
      <label class="grow">Thème / remarque <input id="sTheme" value="${esc(ctx.cur.theme ?? st.meta.theme ?? '')}" placeholder="ex. Série de Noël · L'espérance"${lk ? ' disabled' : ''}></label>
    </div>
    <div class="actions">
      <button class="primary big" id="bOpen">🎛 Ouvrir la feuille MD</button>
      <button id="bLink" title="Copier le lien à envoyer aux musiciens">📱 Lien musiciens</button>
      <button id="bDup">⧉ Dupliquer</button>
      <button id="bExp">⬇︎ Exporter</button>
      <button id="bDel" class="danger"${lk ? ' disabled title="Setlist verrouillée"' : ''}>🗑 Supprimer</button>
    </div>
  </div>
  <div class="songshead"><h3>Chants <small>${songs.length} · ${tot ? '≈ ' + Math.round(tot / 60) + ' min' : ''}</small></h3>${lk ? '<span class="lockmsg">🔒 Verrouillée · déverrouille en haut pour modifier</span>' : '<button class="primary" id="bAdd">＋ Ajouter des chants</button>'}</div>
  <ol class="songs${lk ? ' locked' : ''}" id="songs">${songs.map((s, i) => songRow(s, i)).join('') || '<li class="empty">Aucun chant. Clique « Ajouter des chants » pour piocher dans ta bibliothèque.</li>'}</ol>`;
  $('#sName').oninput = e => { ctx.cur.name = e.target.value; saveCur(); };
  $('#sDate').onchange = e => { ctx.cur.date = e.target.value; if (!ctx.cur.name || /^Nouvelle setlist/.test(ctx.cur.name)) { ctx.cur.name = longDate(ctx.cur.date); $('#sName').value = ctx.cur.name; } saveCur(); };
  $('#sTheme').oninput = e => { ctx.cur.theme = e.target.value; saveCur(); };
  $('#bOpen').onclick = async () => { await saveCur(true); API.open(ctx.cur.id); };
  $('#bLink').onclick = () => { API.copy(API.viewerUrl(ctx.cur.id)); toast('Lien copié : envoie-le aux musiciens (WhatsApp…)'); };
  $('#bDup').onclick = async () => { const c = clone(ctx.cur); delete c.id; delete c.topic; c.name = ctx.cur.name + ' (copie)'; const n = await API.create(c); await loadSets(n.id); toast('Setlist dupliquée'); };
  $('#bExp').onclick = async () => { if (await API.exportSetlist(ctx.cur.id)) toast('Setlist exportée'); };
  const del = $('#bDel'); del.onclick = async () => { if (!del.classList.contains('arm')) { del.classList.add('arm'); del.textContent = '🗑 Confirmer ?'; setTimeout(() => { del.classList.remove('arm'); del.textContent = '🗑 Supprimer'; }, 3000); return; } await API.remove(ctx.cur.id); localStorage.removeItem('home:set'); await loadSets(); toast('Setlist supprimée (récupérable dans le dossier « corbeille »)'); };
  const lb = $('#bLockSet'); lb.onclick = () => {
    if (!lk) { st.meta = st.meta || {}; st.meta.locked = true; saveCur(); renderSetDetail(); toast('🔒 Setlist verrouillée'); return; }
    if (!lb.classList.contains('arm')) { lb.classList.add('arm'); lb.textContent = '🔓 Encore 1× pour déverrouiller'; setTimeout(() => { if (lb.isConnected) { lb.classList.remove('arm'); lb.textContent = '🔒 Verrouillée'; } }, 3000); return; }
    delete st.meta.locked; saveCur(); renderSetDetail(); toast('🔓 Setlist déverrouillée');
  };
  if (lk) { paintSetStatus(); bindLocked(); return; }
  $('#bAdd').onclick = openPick;
  bindRows();
}
/** Setlist verrouillée : rien ne bouge, on peut seulement ouvrir la feuille, copier le lien, dupliquer, exporter. */
function bindLocked() {
  document.querySelectorAll('#songs select, #songs input').forEach(e => { e.disabled = true; });
  document.querySelectorAll('#songs .srow').forEach(li => { li.draggable = false; });
  document.querySelectorAll('#songs .rbtn, #songs .grip').forEach(e => { e.style.visibility = 'hidden'; e.inert = true; });
  $('#bDel').onclick = () => toast('🔒 Setlist verrouillée · déverrouille en haut pour la supprimer');
}
export function songRow(s, i) {
  const kinds = (s.sections || []).map(q => `<i style="background:${KCOL[q.kind] || '#888'}" title="${esc(q.name)}"></i>`).join('');
  return `<li class="srow" draggable="true" data-i="${i}">
    <span class="grip" title="Glisser pour déplacer">⋮⋮</span>
    <span class="num">${i + 1}</span>
    <div class="sinfo"><b>${esc(s.title)}<span class="rsth" data-rst="${i}"></span></b><span class="secbar">${kinds}</span><small>${durOf(s) ? durOf(s) : ''}<span class="aide"> · ${(s.sections || []).length} sections · ${totalBars(s)} mes.</span>${s.libId ? '' : ' · <em>pas dans la bibliothèque</em>'}${verSel(s, i)}</small></div>
    <label class="mini">Tona <select data-k="${i}">${KEYS.map(k => `<option${k === s.key ? ' selected' : ''}>${k}</option>`).join('')}${KEYS.includes(s.key) || !s.key ? '' : `<option selected>${esc(s.key)}</option>`}</select></label>
    <label class="mini">BPM <input data-b="${i}" value="${esc(s.bpm || '')}" size="4"></label>
    <div class="rbtn">
      ${s.libId ? `<button data-reset="${i}" title="Reprendre ce chant tel qu'il est maintenant dans la bibliothèque (garde tona, BPM, lead, enchaînement de ce dimanche)">⟲</button>` : ''}
      ${isAdmin() ? `<button data-tolib="${i}" title="Enregistrer ce chant (avec tes réglages) dans la bibliothèque">↥ Biblio</button>` : ''}
      <button data-rm="${i}" class="danger" title="Retirer de la setlist">✕</button>
    </div></li>`;
}
document.addEventListener('md:refstatus', () => paintSetStatus());
async function paintSetStatus() {
  if (!API.libStatus || !ctx.cur) return; const songs = ctx.cur.state.songs;
  let R; try { R = await API.libStatus(JSON.parse(JSON.stringify(songs)), true); } catch (e) { return; }
  document.querySelectorAll('[data-rst]').forEach(e => { const r = R[+e.dataset.rst]; e.innerHTML = r ? ' ' + rstChip(r) : ''; });
}
export function bindRows() {
  paintSetStatus();
  const songs = ctx.cur.state.songs;
  const re = () => { renderSetDetail(); saveCur(); };
  document.querySelectorAll('[data-k]').forEach(e => e.onchange = () => { songs[+e.dataset.k].key = e.value; saveCur(); });
  document.querySelectorAll('[data-ver]').forEach(e => e.onchange = () => {
    const i = +e.dataset.ver, lab = e.selectedOptions[0].textContent;
    if (e.dataset.lib) { if (resetRow(i, e.value)) { re(); toast('Structure : ' + lab + ' (reprise de la bibliothèque)'); } return; }
    if (switchVer(songs[i], e.value)) { re(); toast('Structure : ' + lab); }
  });
  document.querySelectorAll('[data-b]').forEach(e => e.oninput = () => { songs[+e.dataset.b].bpm = e.value.trim(); saveCur(); });
  document.querySelectorAll('[data-rm]').forEach(e => e.onclick = () => {
    if (!e.classList.contains('arm')) { e.classList.add('arm'); e.textContent = 'Retirer ?'; setTimeout(() => { e.classList.remove('arm'); e.textContent = '✕'; }, 2500); return; }
    songs.splice(+e.dataset.rm, 1); re();
  });
  document.querySelectorAll('[data-reset]').forEach(e => e.onclick = () => {
    if (!e.classList.contains('arm')) { e.classList.add('arm'); e.textContent = '⟲ Sûr ?'; setTimeout(() => { e.classList.remove('arm'); e.textContent = '⟲'; }, 3000); return; }
    const i = +e.dataset.reset, s = songs[i];
    if (!resetRow(i, s.ver)) { toast('Ce chant n\'est plus dans la bibliothèque'); return; }
    re(); toast('⟲ « ' + songs[i].title + ' » repris de la bibliothèque');
  });
  document.querySelectorAll('[data-tolib]').forEach(e => e.onclick = () => {
    const s = songs[+e.dataset.tolib], c = toLib(s);
    const j = ctx.lib.songs.findIndex(x => x.id === s.libId);
    if (j >= 0) ctx.lib.songs[j] = c; else { ctx.lib.songs.push(c); s.libId = c.id; }
    saveLib(); saveCur(); renderSetDetail(); toast(j >= 0 ? 'Bibliothèque mise à jour avec cette version' : 'Ajouté à la bibliothèque');
    c.edited = true; saveLib();
  });
  // glisser-déposer
  let from = null;
  document.querySelectorAll('.srow').forEach(li => {
    li.ondragstart = e => { from = +li.dataset.i; li.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; };
    li.ondragend = () => li.classList.remove('drag');
    li.ondragover = e => { e.preventDefault(); li.classList.add('over'); };
    li.ondragleave = () => li.classList.remove('over');
    li.ondrop = e => { e.preventDefault(); li.classList.remove('over'); const to = +li.dataset.i; if (from == null || from === to) return; const [m] = songs.splice(from, 1); songs.splice(to, 0, m); from = null; re(); };
  });
}
export function toLib(s) { // copie « propre » d'un chant pour la bibliothèque
  const c = clone(s); c.id = s.libId || ('lib-' + slug(s.title) + '-' + rid()); c.edited = true;
  delete c.libId; delete c.n; delete c.slot; (c.sections || []).forEach(q => { q.t = null; }); return c;
}
export function fromLib(L) { // copie d'un chant de la bibliothèque dans la setlist
  const c = clone(L); c.libId = L.id;
  { const d = defVer(L); if (d !== activeVer(c)) switchVer(c, d); } // ★ version par défaut
  const used = new Set(ctx.cur.state.songs.map(x => x.id)); let id = slug(L.title); while (used.has(id)) id = slug(L.title) + '-' + rid();
  c.id = id; c.n = ctx.cur.state.songs.length + 1; return c;
}
export async function newSet() {
  const prev = ctx.sets[0] && API.get(ctx.sets[0].id);
  const pm = prev && prev.state && prev.state.meta || {};
  const meta = { date: '', theme: '', series: '', services: pm.services || [], schedule: [], team: pm.team || [], run: [], decide: [], signals: pm.signals || [] };
  const n = await API.create({ name: 'Nouvelle setlist', date: '', state: { meta, songs: [], rev: Date.now() } });
  await loadSets(n.id); setTimeout(() => { const i = $('#sDate'); i && i.focus(); }, 50);
}
$('#bNewSet').onclick = newSet;

// ---------- versions : celles de la copie, sinon celles du chant de la bibliothèque ----------
function libOf(s) { return s.libId ? ctx.lib.songs.find(x => x.id === s.libId) : null; }
function verSel(s, i) {
  const own = versionsOf(s);
  if (own.length > 1) return ` <select class="verpill" data-ver="${i}" title="Structure utilisée pour ce chant">${own.map(v => `<option value="${esc(v.id)}"${v.id === activeVer(s) ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select>`;
  const L = libOf(s); const LV = L ? versionsOf(L) : [];
  if (LV.length < 2) return '';
  const cur = own[0].id; // copie faite avant les versions : sa structure correspond à l'ancienne version de base
  return ` <select class="verpill" data-ver="${i}" data-lib="1" title="Structure utilisée — en choisir une autre reprend le chant depuis la bibliothèque (tona, BPM, lead, enchaînement gardés)">${LV.map(v => `<option value="${esc(v.id)}"${v.id === cur ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select>`;
}
/** Remplace le chant n° i de la setlist par sa version actuelle de la bibliothèque (structure `ver`). */
function resetRow(i, ver) {
  const songs = ctx.cur.state.songs, s = songs[i], L = libOf(s); if (!L) return false;
  const c = clone(L); for (const k of ['edited', 'refUpdate', 'rev']) delete c[k];
  if (ver && versionsOf(c).some(v => v.id === ver)) switchVer(c, ver);
  c.id = s.id; c.libId = L.id; for (const k of ['n', 'slot', 'cin', 'key', 'bpm', 'lead', 'next']) if (s[k] !== undefined) c[k] = s[k];
  songs[i] = c; return true;
}
