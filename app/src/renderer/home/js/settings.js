// Onglet Réglages : réglages généraux du live (clic, guide, percus, pad, décompte…).
// Ce sont les mêmes réglages que ceux de la feuille MD (même stockage) : ce qui est réglé ici
// s'applique à toutes les setlists, et un changement fait pendant le live se retrouve ici.
import { $, esc, toast } from './core.js';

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
const CLKS = { bip: 'Bip', bois: 'Bois', clave: 'Clave', rim: 'Baguettes', hat: 'Charley', cloche: 'Cloche' };
const get = k => (typeof DEF[k] === 'object' ? Object.assign({}, DEF[k], read(k, {}) || {}) : read(k, DEF[k]));

const pct = v => Math.round(v * 100) + ' %';
const slider = (k, f, v, label, max = 1) => `<label class="srow2"><span>${label}</span><input type="range" min="0" max="${max}" step="0.05" value="${v}" data-s="${k}.${f}"><b>${pct(v)}</b></label>`;
const toggle = (k, f, v, label, hint) => `<label class="srow2 tg"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" data-s="${k}.${f}" ${v ? 'checked' : ''}></label>`;
const select = (k, f, v, label, opts) => `<label class="srow2"><span>${label}</span><select data-s="${k}.${f}">${Object.entries(opts).map(([o, l]) => `<option value="${o}" ${String(o) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;

export function renderSettings() {
  const c = get('clk'), g = get('guide'), p = get('perc2'), d = get('pad'), s = get('sep'), cin = get('countin2'), ch = get('chords');
  $('#settings').innerHTML = `
  <div class="sethead"><h2 class="stitle">⚙️ Réglages généraux</h2>
    <p class="muted">Valables pour toutes tes setlists. Tu peux toujours les changer pendant le live : la feuille MD garde le dernier réglage.</p></div>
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
      ${select('countin2', '', cin, 'Décompte au début du chant', { 2: '2 mesures', 1: '1 mesure', 0: 'aucun', 3: 'starter (clic seul, Entrée = départ)' })}
      ${select('chords', '', ch ? 1 : 0, 'Affichage des grilles', { 0: 'Degrés Nashville (1 4 5)', 1: 'Accords (G C D)' })}
    </div>
    <div class="scard"><h3>🔑 Administration</h3>
      <label class="srow2 tg"><span>Mode admin<small>publier un chant comme référence de la bibliothèque partagée</small></span><input type="checkbox" id="sAdmin" ${read('admin', false) ? 'checked' : ''}></label>
      <div id="sAdminBox" ${read('admin', false) ? '' : 'hidden'}>
        <p class="muted small">« ☁️ Publier comme référence » ouvre GitHub dans ton navigateur avec le chant déjà rempli : tu cliques sur <b>Create</b> et la bibliothèque est mise à jour pour tout le monde (1 à 2 min). Il faut juste être connecté à GitHub dans ton navigateur.</p>
        <details class="small"><summary class="muted">Avancé : publier directement depuis l'app (jeton GitHub)</summary>
          <p class="muted small" id="sTokState">…</p>
          <label class="srow2"><span>Jeton GitHub</span><input type="password" id="sTok" placeholder="github_pat_…" autocomplete="off"></label>
          <div class="actions"><button id="sTokSave">Enregistrer le jeton</button><button id="sTokDel" class="ghost">Effacer</button><button id="sTokHelp" class="ghost">Créer un jeton…</button></div>
        </details>
      </div>
    </div>
  </div>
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
  // administration
  const tokState = async () => { const h = await API.hasToken(); const el = $('#sTokState'); if (el) el.innerHTML = h ? '✓ Jeton enregistré : publication directe, sans passer par le navigateur.' : 'Pas de jeton : la publication passe par le navigateur (c\'est très bien comme ça).'; };
  $('#sAdmin').onchange = e => { write('admin', e.target.checked); $('#sAdminBox').hidden = !e.target.checked; toast(e.target.checked ? 'Mode admin activé' : 'Mode admin désactivé'); };
  $('#sTokSave').onclick = async () => { const r = await API.setToken($('#sTok').value); $('#sTok').value = ''; if (r.error) toast('Jeton non enregistré : ' + r.error); else toast('Jeton enregistré'); tokState(); };
  $('#sTokDel').onclick = async () => { await API.clearToken(); tokState(); toast('Jeton effacé'); };
  $('#sTokHelp').onclick = () => API.openUrl('https://github.com/settings/personal-access-tokens/new');
  tokState();
  const r = $('#sReset');
  r.onclick = () => {
    if (!r.classList.contains('arm')) { r.classList.add('arm'); r.textContent = '↺ Confirmer ?'; setTimeout(() => { r.classList.remove('arm'); r.textContent = "↺ Revenir aux réglages d'origine"; }, 3000); return; }
    Object.keys(DEF).forEach(k => write(k, DEF[k])); renderSettings(); toast("Réglages d'origine rétablis");
  };
}
