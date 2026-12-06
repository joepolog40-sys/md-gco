// Onglet Réglages : réglages généraux du live (clic, guide, percus, pad, décompte…).
// Ce sont les mêmes réglages que ceux de la feuille MD (même stockage) : ce qui est réglé ici
// s'applique à toutes les setlists, et un changement fait pendant le live se retrouve ici.
import { $, esc, toast, ctx, loadLibCfg, reloadLib } from './core.js';

const KEY = k => 'md29:' + k;
const read = (k, d) => { try { const v = localStorage.getItem(KEY(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(KEY(k), JSON.stringify(v)); } catch (e) { /* rien */ } };

/** Valeurs d'origine (identiques à celles de la feuille MD). */
const DEF = {
  clk: { type: 'bois', accent: true, vol: 0.8 },
  guide: { on: true, vol: 0.9, cnt: true, voice: 'tom', notes: false, vcAll: true, d2: 1 },
  perc2: { on: true, vol: 0.7, fx: 0.9 },
  pad: { on: false, vol: 0.45, when: 'count', bright: 0.5 },
  sep: { on: true },
  countin2: 2,
  chords: false
};
// ⌨️ raccourcis du live (Jo, 06.12.2026) : mêmes actions et touches d'origine que la feuille MD (sheet/src/js/32-keys.js)
export const KEYDEF = { play: 'l', loop: 'l', rep1: ' ', standby: 'f', restart: 'enter', panic: 'x', stop: 'escape', next: 'n', impro: 'i', msg: 'm', fade: 'b', refrain: 'r', couplet: 'c', pont: 'p', debut: 'd', resync: '1', tap: 't', tplus: '+', tminus: '-' };
const KEYLBL = { play: '▶ Lancer le chant (hors live) / départ après Clic seul', loop: '∞ Boucler la section', rep1: '↻ Refaire la section 1×', standby: '⏸ Standby', restart: 'Standby / repartir', panic: '⛔ Panic', stop: '■ Tout arrêter', next: '⏭ Chant suivant', impro: '🎹 Impro', msg: '📣 Message aux musiciens', fade: '🥁 Fondu des percus', refrain: 'Aller au refrain', couplet: 'Aller au couplet', pont: 'Aller au pont', debut: '⤒ Début de la section', resync: '⤓ Caler le clic sur le 1', tap: 'Tap tempo', tplus: 'Tempo +1', tminus: 'Tempo −1' };
const kName = k => k === ' ' ? 'Espace' : k === 'enter' ? 'Entrée' : k === 'escape' ? 'Échap' : k === '' ? '—' : k.length === 1 ? k.toUpperCase() : k.replace(/^arrow/, 'Flèche ');
const RESERVED = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'pageup', 'pagedown', 'home', 'tab', 'shift', 'control', 'alt', 'meta', 'capslock', 's'];
const CLKS = { bip: 'Bip', bois: 'Bois', clave: 'Clave', rim: 'Baguettes', hat: 'Charley', cloche: 'Cloche' };
const get = k => (typeof DEF[k] === 'object' ? Object.assign({}, DEF[k], read(k, {}) || {}) : read(k, DEF[k]));

const pct = v => Math.round(v * 100) + ' %';
const slider = (k, f, v, label, max = 1) => `<label class="srow2"><span>${label}</span><input type="range" min="0" max="${max}" step="0.05" value="${v}" data-s="${k}.${f}"><b>${pct(v)}</b></label>`;
const toggle = (k, f, v, label, hint) => `<label class="srow2 tg"><span>${label}</span><input type="checkbox" data-s="${k}.${f}" ${v ? 'checked' : ''}></label>`;
const select = (k, f, v, label, opts) => `<label class="srow2"><span>${label}</span><select data-s="${k}.${f}">${Object.entries(opts).map(([o, l]) => `<option value="${o}" ${String(o) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;

const keys = () => Object.assign({}, KEYDEF, read('keys', {}) || {});
export function renderSettings() {
  const c = get('clk'), g = get('guide'), p = get('perc2'), d = get('pad'), s = get('sep'), cin = get('countin2'), ch = get('chords');
  $('#settings').innerHTML = `
  <div class="sethead"><h2 class="stitle">⚙️ Réglages généraux</h2></div>
  <div class="sgrid">
    <div class="scard"><h3>🔊 Clic</h3>
      ${slider('clk', 'vol', c.vol, 'Volume')}
      ${select('clk', 'type', c.type, 'Son', CLKS)}
      ${toggle('clk', 'accent', c.accent, 'Accent sur le 1')}
    </div>
    <div class="scard"><h3>🗣 Guide vocal</h3>
      ${toggle('guide', 'on', g.on, 'Guide activé', 'annonce la section suivante')}
      ${slider('guide', 'vol', g.vol, 'Volume')}
      ${select('guide', 'voice', g.voice, 'Voix', { tom: 'Homme', siwis: 'Femme' })}
      ${toggle('guide', 'cnt', g.cnt, '1-2-3-4 au début des chants')}
      ${toggle('guide', 'vcAll', g.vcAll, '1-2-3-4 avant chaque section')}
      ${toggle('guide', 'notes', g.notes, 'Lire les indications MD')}
    </div>
    <div class="scard"><h3>🥁 Percus</h3>
      ${toggle('perc2', 'on', p.on, 'Percus activées')}
      ${slider('perc2', 'vol', p.vol, 'Volume')}
      ${slider('perc2', 'fx', p.fx, 'Sons des drops')}
    </div>
    <div class="scard"><h3>🎹 Pad</h3>
      ${toggle('pad', 'on', d.on, 'Pad activé')}
      ${slider('pad', 'vol', d.vol, 'Volume')}
      ${slider('pad', 'bright', d.bright, 'Brillance')}
      ${select('pad', 'when', d.when, 'Démarre', { count: 'dès le décompte', first: 'sur le 1 du chant' })}
    </div>
    <div class="scard"><h3>🎧 Sorties &amp; décompte</h3>
      ${toggle('sep', 'on', s.on, 'Clic + guide à gauche, percus + pad à droite', 'pour la sortie stéréo séparée (in-ears / façade)')}
      ${select('countin2', '', cin, 'Décompte au début du chant', { 2: '2 mesures', 1: '1 mesure', 0: 'aucun' })}
      ${select('chords', '', ch ? 1 : 0, 'Affichage des grilles', { 0: 'Degrés Nashville (1 4 5)', 1: 'Accords (G C D)' })}
    </div>
    <div class="scard" id="sOnline"><h3>🌐 Bibliothèque en ligne</h3>
      <label class="srow2"><span>Compte GitHub</span><input id="sGh" placeholder="pseudo" autocomplete="off" spellcheck="false"></label>
      <label class="srow2"><span>Connectée à</span><select id="sMine"><option value="">—</option></select></label>
      <div class="actions"><button id="sLibNew">＋ Créer</button><button id="sLibEdit" hidden>✎ Fiche</button></div>
      <div id="sLibForm" hidden>
        <label class="srow2"><span>Nom</span><input id="fName"></label>
        <label class="srow2"><span>Église</span><input id="fChurch"></label>
        <label class="srow2"><span>Langue</span><input id="fLang" placeholder="FR"></label>
        <label class="srow2"><span>Style</span><input id="fStyle"></label>
        <label class="srow2"><span>Description</span><input id="fDesc"></label>
        <label class="srow2" id="fOwnRow"><span>Co-propriétaires</span><input id="fOwners" placeholder="pseudo1, pseudo2"></label>
        <div class="actions"><button class="primary" id="fGo">Envoyer</button><button class="ghost" id="fCancel">Annuler</button><button class="danger" id="fDrop" hidden>🗑 Supprimer</button></div>
      </div>
      <details class="small"><summary class="muted">Jeton GitHub</summary>
        <p class="muted small" id="sTokState">…</p>
        <label class="srow2"><span>Jeton</span><input type="password" id="sTok" placeholder="github_pat_…" autocomplete="off"></label>
        <div class="actions"><button id="sTokSave">Enregistrer</button><button id="sTokDel" class="ghost">Effacer</button><button id="sTokHelp" class="ghost">Créer…</button></div>
      </details>
    </div>
  </div>
  <div class="sgrid" style="margin-top:14px"><div class="scard keys"><h3>⌨️ Raccourcis du live</h3>
    <div class="kgrid">${Object.keys(KEYDEF).map(a => { const k = keys()[a]; return `<div class="keyrow"><span>${KEYLBL[a]}</span><button class="kbtn${k !== KEYDEF[a] ? ' chg' : ''}" data-key="${a}">${esc(kName(k))}</button></div>`; }).join('')}</div>
    <div class="actions"><button id="sKeysReset" class="ghost">↺ Touches d'origine</button></div></div></div>
  <div class="actions" style="margin-top:16px"><button id="sReset" class="danger">↺ Revenir aux réglages d'origine</button></div>`;
  document.querySelectorAll('[data-s]').forEach(el => {
    const ev = el.type === 'range' ? 'oninput' : 'onchange';
    el[ev] = () => {
      const [k, f] = el.dataset.s.split('.');
      let v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
      if (k === 'countin2') { write(k, +v); return; }
      if (k === 'chords') { write(k, v === '1'); return; }
      if (f === 'vol' || f === 'fx' || f === 'bright') v = +v;
      const o = get(k); o[f] = v; write(k, o);
      if (el.type === 'range') el.nextElementSibling.textContent = pct(v);
    };
  });
  // ⌨️ raccourcis : clic sur une touche, puis appui sur la nouvelle
  let waitK = null;
  document.querySelectorAll('[data-key]').forEach(b => b.onclick = () => {
    document.querySelectorAll('[data-key].wait').forEach(x => { x.classList.remove('wait'); x.textContent = kName(keys()[x.dataset.key]); });
    waitK = b.dataset.key; b.classList.add('wait'); b.textContent = 'Appuie…'; b.focus();
  });
  if (window.__keyCap) window.removeEventListener('keydown', window.__keyCap, true);
  window.__keyCap = e => {
    if (!waitK) return; e.preventDefault(); e.stopPropagation();
    const a = waitK; waitK = null; const k = e.key.toLowerCase();
    if (k === 'escape' && a !== 'stop') { renderSettings(); return; }
    if (['shift', 'control', 'alt', 'meta'].includes(k)) { waitK = a; return; }
    if (RESERVED.includes(k)) { toast('Touche réservée : ' + kName(k)); renderSettings(); return; }
    const K = keys(); const other = Object.keys(K).find(x => x !== a && K[x] === k && !((a === 'play' && x === 'loop') || (a === 'loop' && x === 'play')));
    if (other) { toast(`« ${kName(k)} » est déjà utilisée : ${KEYLBL[other]}`); renderSettings(); return; }
    const saved = read('keys', {}) || {}; if (k === KEYDEF[a]) delete saved[a]; else saved[a] = k; write('keys', saved);
    toast(`${KEYLBL[a]} : ${kName(k)}`); renderSettings();
  };
  window.addEventListener('keydown', window.__keyCap, true);
  $('#sKeysReset').onclick = () => { write('keys', {}); renderSettings(); toast("Touches d'origine rétablies"); };
  // 🌐 bibliothèque en ligne
  const tokState = async () => { const h = await API.hasToken(); const el = $('#sTokState'); if (el) el.textContent = h ? '✓' : '—'; };
  $('#sTokSave').onclick = async () => { const r = await API.setToken($('#sTok').value); $('#sTok').value = ''; toast(r.error ? 'Jeton non enregistré : ' + r.error : 'Jeton enregistré'); tokState(); };
  $('#sTokDel').onclick = async () => { await API.clearToken(); tokState(); toast('Jeton effacé'); };
  $('#sTokHelp').onclick = () => API.openUrl('https://github.com/settings/personal-access-tokens/new');
  tokState(); initOnline();
  const r = $('#sReset');
  r.onclick = () => {
    if (!r.classList.contains('arm')) { r.classList.add('arm'); r.textContent = '↺ Confirmer ?'; setTimeout(() => { r.classList.remove('arm'); r.textContent = "↺ Revenir aux réglages d'origine"; }, 3000); return; }
    Object.keys(DEF).forEach(k => write(k, DEF[k])); renderSettings(); toast("Réglages d'origine rétablis");
  };
}

// ---------- 🌐 bibliothèque en ligne : compte, ma bibliothèque, créer, fiche + co-propriétaires ----------
async function initOnline() {
  const cfg = await loadLibCfg(); let idx = [];
  const gh = $('#sGh'), sel = $('#sMine'), form = $('#sLibForm');
  gh.value = cfg.github || '';
  const fill = () => {
    const me = (gh.value || '').trim().toLowerCase();
    sel.innerHTML = (ctx.libCfg.conn ? '' : '<option value="">—</option>') + idx.map(l => `<option value="${esc(l.id)}"${l.id === ctx.libCfg.conn ? ' selected' : ''}>${esc(l.name)}${me && (l.owners || []).map(o => o.toLowerCase()).includes(me) ? ' ★' : ''}</option>`).join('');
    $('#sLibEdit').hidden = !ctx.libCfg.canEdit;
  };
  try { idx = (await API.libsIndex(true)).libs || []; } catch (e) { idx = []; }
  fill();
  gh.onchange = async () => { await API.libsSetCfg({ github: gh.value }); await loadLibCfg(); fill(); };
  sel.onchange = async () => {
    const id = sel.value; if (!id || id === ctx.libCfg.conn) return;
    const n = ctx.lib.songs.filter(s => s.edited).length;
    if (n && !sel.dataset.arm) { sel.dataset.arm = id; toast(`${n} ✎ non publié(s) → 📦 · choisis encore pour confirmer`); sel.value = ctx.libCfg.conn; return; }
    delete sel.dataset.arm; sel.disabled = true;
    const r = await API.libsConnect(id, false); sel.disabled = false;
    if (!r.ok) { toast(r.error || '?'); fill(); return; }
    await loadLibCfg(); reloadLib(); fill(); toast('🔌 ' + (r.connName || id));
  };
  let mode = 'new';
  const open = m => {
    mode = m; form.hidden = false; $('#fOwnRow').hidden = m === 'new';
    const me = (gh.value || '').trim().toLowerCase(), cur = idx.find(x => x.id === ctx.libCfg.conn) || {};
    $('#fDrop').hidden = !(m === 'edit' && ctx.libCfg.conn !== 'gco' && ((cur.owners || [])[0] || '').toLowerCase() === me);
    const l = m === 'edit' ? idx.find(x => x.id === ctx.libCfg.conn) || {} : {};
    $('#fName').value = l.name || ''; $('#fChurch').value = l.church || ''; $('#fLang').value = l.lang || 'FR'; $('#fStyle').value = l.style || ''; $('#fDesc').value = l.desc || '';
    $('#fOwners').value = (l.owners || []).join(', '); $('#fName').focus();
  };
  $('#sLibNew').onclick = () => { if (!gh.value.trim()) { toast('Compte GitHub d\'abord'); gh.focus(); return; } open('new'); };
  $('#sLibEdit').onclick = () => open('edit');
  $('#fCancel').onclick = () => { form.hidden = true; };
  $('#fDrop').onclick = async () => {
    const b = $('#fDrop'); if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = '🗑 Confirmer ?'; setTimeout(() => { b.classList.remove('arm'); b.textContent = '🗑 Supprimer'; }, 3000); return; }
    await API.libsDrop(); form.hidden = true; toast('🌐 GitHub s\'ouvre : clique « Create »');
    const gone = ctx.libCfg.conn; let n = 0; clearInterval(window.__libPoll);
    window.__libPoll = setInterval(async () => { if (++n > 15) { clearInterval(window.__libPoll); return; } let L; try { L = (await API.libsIndex(true)).libs || []; } catch (e) { return; } if (!L.some(l => l.id === gone)) { clearInterval(window.__libPoll); idx = L; await loadLibCfg(); fill(); toast('🗑 Supprimée · connecte-toi à une autre bibliothèque'); } }, 20000);
  };
  $('#fGo').onclick = async () => {
    const f = { name: $('#fName').value, church: $('#fChurch').value, lang: $('#fLang').value, style: $('#fStyle').value, desc: $('#fDesc').value };
    if (!f.name.trim()) { $('#fName').focus(); return; }
    if (mode === 'new') await API.libsNew(f); else await API.libsEdit(f, $('#fOwners').value.split(/[,\s]+/).filter(Boolean));
    form.hidden = true; toast('🌐 GitHub s\'ouvre : clique « Create »');
    // on guette l'arrivée (création ou fiche) pendant 5 min
    const known = new Set(idx.map(l => l.id + '|' + l.name + '|' + (l.owners || []).join(','))); let n = 0;
    clearInterval(window.__libPoll); window.__libPoll = setInterval(async () => {
      if (++n > 15) { clearInterval(window.__libPoll); return; }
      let L; try { L = (await API.libsIndex(true)).libs || []; } catch (e) { return; }
      const fresh = L.find(l => !known.has(l.id + '|' + l.name + '|' + (l.owners || []).join(',')));
      if (fresh) { clearInterval(window.__libPoll); idx = L; fill(); toast('✓ ' + fresh.name); }
    }, 20000);
  };
}
