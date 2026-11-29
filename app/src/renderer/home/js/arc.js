// Graphique « structure & intensité » d'un chant (même rendu que la feuille MD), réglable à la souris.
import { $, KCOL, esc } from './core.js';
import { libSave } from './library.js';

const SHORT = { intro: 'Intro', couplet: 'Couplet', prerefrain: 'Pré-ref.', refrain: 'Refrain', pont: 'Pont', tag: 'Tag', fin: 'Fin' };
export function drawArc(s) {
  const box = $('#gArc'); if (!box) return;
  const S = s.sections || [], tot = S.reduce((a, q) => a + (+q.bars || 1), 0) || 1;
  const W = 1000, H = 190, top = 16, base = H - 34, X = b => 10 + b / tot * (W - 20), Y = v => base - (v / 10) * (base - top);
  let g = '', x = 0;
  [0, 5, 10].forEach(v => g += `<line x1="10" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="#343a47" stroke-dasharray="${v ? '3 4' : ''}"/><text x="${W - 8}" y="${Y(v) - 3}" text-anchor="end" font-size="10" fill="#9aa3b2">${v}</text>`);
  S.forEach((q, i) => {
    const b = +q.bars || 1, x0 = X(x), x1 = X(x + b), c = KCOL[q.kind] || '#888', a = +q.i0 || 0, z = +q.i1 || 0;
    g += `<rect x="${x0}" y="${base + 3}" width="${Math.max(1, x1 - x0 - 1)}" height="7" rx="2" fill="${c}"/>`;
    g += `<path d="M${x0},${base}L${x0},${Y(a)}L${x1},${Y(z)}L${x1},${base}Z" fill="${c}" opacity=".32"/><path d="M${x0},${Y(a)}L${x1},${Y(z)}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>`;
    if (i) g += `<line x1="${x0}" x2="${x0}" y1="${top - 8}" y2="${base}" stroke="#9aa3b2" stroke-dasharray="3 3" opacity=".5"/>`;
    const nm = String(q.name || SHORT[q.kind] || ''), room = (x1 - x0) / 6.2;
    if (room >= 3) g += `<text x="${(x0 + x1) / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#c9cfda">${esc(nm.length > room ? nm.slice(0, Math.max(2, Math.floor(room) - 1)) + '…' : nm)}</text>`;
    g += `<rect x="${x0}" y="0" width="${x1 - x0}" height="${H}" fill="transparent" data-go="${i}" style="cursor:pointer"><title>${esc(nm)} · ${b} mes. · ${a === z ? a : a + '→' + z}</title></rect>`;
    if (x1 - x0 > 14) g += `<circle cx="${x0 + Math.min(7, (x1 - x0) / 4)}" cy="${Y(a)}" r="7" fill="#14161b" stroke="${c}" stroke-width="3" data-h="${i}:0" style="cursor:ns-resize"/><circle cx="${x1 - Math.min(7, (x1 - x0) / 4)}" cy="${Y(z)}" r="7" fill="${c}" stroke="#14161b" stroke-width="2" data-h="${i}:1" style="cursor:ns-resize"/>`;
    x += b;
  });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="arcsvg">${g}</svg>`;
  const svg = box.firstChild;
  svg.querySelectorAll('[data-go]').forEach(r => r.onclick = () => { const el = $('#sec' + r.dataset.go); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } });
  svg.querySelectorAll('[data-h]').forEach(h => h.onpointerdown = ev => {
    ev.preventDefault(); const [i, w] = h.dataset.h.split(':').map(Number), q = S[i], k = w ? 'i1' : 'i0';
    const mv = e2 => { const r = $('#gArc svg').getBoundingClientRect(), y = (e2.clientY - r.top) * (H / r.height); let v = Math.round(((base - y) / (base - top)) * 10 * 2) / 2; v = Math.max(0, Math.min(10, v)); if (q[k] !== v) { q[k] = v; const inp = document.querySelector(`[data-f="${k}"][data-i="${i}"]`); if (inp) inp.value = v; libSave(); drawArc(s); } };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  });
}
