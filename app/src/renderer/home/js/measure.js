// Mode « Relever » : on écoute la version de référence et on tape à chaque début de section ;
// l'app en déduit le nombre de mesures (durée × BPM ÷ 60 ÷ temps par mesure, arrondi à la mesure).
import { $, QPB, esc, toast } from './core.js';

let M = null; // relevé en cours

const barsOf = (dt, bpm, bpb) => Math.max(1, Math.round(dt * bpm / 60 / bpb));

export function openMeasure(song, onApply) {
  M = { song, onApply, bpm: parseFloat(song.bpm) || 72, bpb: QPB(song.meter), marks: [], skip: new Set(), t0: null, raf: 0 };
  window.__ms = M; // pour les tests
  $('#measure').hidden = false;
  render();
  document.addEventListener('keydown', onKey, true);
  tick();
}

function close() {
  if (!M) return;
  cancelAnimationFrame(M.raf); document.removeEventListener('keydown', onKey, true);
  $('#measure').hidden = true; M = null;
}

function onKey(e) {
  if (!M) return;
  const inField = e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  if (inField) {
    if (e.code === 'Enter') { e.preventDefault(); e.target.blur(); return; }
    if (e.code !== 'Space' && e.code !== 'Escape') return;
    e.target.blur(); // un appui sur Espace dans le champ BPM compte comme un appui de relevé
  }
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); mark(e.timeStamp); }
  else if (e.code === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.code === 'KeyS') { e.preventDefault(); skipNext(); }
  else if (e.code === 'Escape') { e.preventDefault(); close(); }
}

/** index de la prochaine section à marquer (les sections sautées sont passées) */
function nextIdx() { let i = M.marks.length; return i; }

function mark(ts) {
  const t = (ts || performance.now()) / 1000;
  const n = M.song.sections.length;
  if (M.marks.length > n) return;
  M.marks.push(t);
  render();
}
function undo() { M.marks.pop(); render(); }
function skipNext() {
  // la section qui commence maintenant n'existe pas dans la version de référence : on garde ses mesures actuelles
  const i = M.marks.length - 1; if (i < 0 || i >= M.song.sections.length) return;
  if (M.skip.has(i)) M.skip.delete(i); else M.skip.add(i);
  render();
}

function results() {
  const S = M.song.sections, out = [];
  for (let i = 0; i < S.length; i++) {
    const a = M.marks[i], b = M.marks[i + 1];
    out.push(a != null && b != null && !M.skip.has(i) ? barsOf(b - a, M.bpm, M.bpb) : null);
  }
  return out;
}

function tick() {
  if (!M) return;
  const el = $('#msLive');
  if (el) {
    const i = M.marks.length - 1;
    if (i >= 0 && i < M.song.sections.length) {
      const dt = performance.now() / 1000 - M.marks[i], b = dt * M.bpm / 60 / M.bpb;
      el.textContent = `${M.song.sections[i].name} · mesure ${Math.floor(b) + 1}`;
    }
  }
  M.raf = requestAnimationFrame(tick);
}

function render() {
  const s = M.song, S = s.sections, R = results(), i = M.marks.length;
  const done = i > S.length;
  const next = i === 0 ? 'le tout début du chant (1er temps de l’intro)' : i < S.length ? `le début de « ${esc(S[i].name)} »` : i === S.length ? 'la fin du chant' : '';
  $('#msBody').innerHTML = `
    <div class="mshead">
      <label>BPM <input id="msBpm" value="${M.bpm}" size="5"></label>
      <label>Mesure <input id="msMeter" value="${esc(s.meter || '4/4')}" size="4"></label>
      <span class="muted">Lance la vidéo de référence, puis appuie sur <b>Espace</b> à chaque début de section.
      <b>⌫</b> annule le dernier appui · <b>S</b> = cette section n'est pas dans la version (garder les mesures actuelles).</span>
    </div>
    <div class="msnext">${done ? '✅ Relevé terminé : vérifie et applique.' : `Prochain appui : <b>${next}</b>`}<span id="msLive" class="mslive"></span></div>
    <button class="primary big msbig" id="msTap" ${done ? 'disabled' : ''}>${i === 0 ? '▶ Début du chant' : i < S.length ? '⏭ ' + esc(S[i].name) : i === S.length ? '⏹ Fin du chant' : '✓'}</button>
    <table class="mstab"><tr><th></th><th>Section</th><th>Actuel</th><th>Relevé</th></tr>
    ${S.map((q, k) => `<tr class="${k === i - 1 && !done ? 'cur' : ''}"><td>${k + 1}</td><td>${esc(q.name)}</td><td>${q.bars}</td><td>${M.skip.has(k) ? '<em>pas dans la version</em>' : R[k] != null ? `<b class="${R[k] !== +q.bars ? 'chg' : ''}">${R[k]}</b>` : ''}</td></tr>`).join('')}
    </table>`;
  $('#msTap').onmousedown = e => e.preventDefault(); // le bouton ne prend pas le focus (sinon Espace compterait double)
  $('#msTap').onclick = e => mark(e.timeStamp);
  const setBpm = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (v > 20 && v < 600) M.bpm = v; };
  $('#msBpm').oninput = setBpm;
  $('#msBpm').onchange = e => { setBpm(e); render(); };
  $('#msMeter').oninput = e => { M.bpb = QPB(e.target.value); };
  $('#msMeter').onchange = e => { M.bpb = QPB(e.target.value); render(); };
  $('#msApply').disabled = !R.some(x => x != null);
}

export function initMeasure() {
  $('#msX').onclick = close;
  $('#msApply').onclick = () => {
    const R = results(); let n = 0;
    R.forEach((b, k) => { if (b != null) { M.song.sections[k].bars = b; n++; } });
    M.song.barsSrc = 'releve';
    M.song.tips = (M.song.tips || []).filter(t => !/^Mesures (recalées|relevées)/.test(t)).concat(`Mesures relevées à l'écoute (${new Date().toLocaleDateString('fr-CH')}).`);
    const cb = M.onApply; close(); cb && cb(); toast(n + ' section(s) mises à jour');
  };
}
