"""Accents (degrés soulignés dans les fiches Word) -> notation `_` dans la bibliothèque MD."""
import json, re, sys, glob, os, unicodedata
from docx import Document
F = '/mnt/user-data/uploads/4_Personnel/Musique/Partitions Basse'
def norm(s):
    s = (s or '').replace('’', "'")
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()
# ---- 1. lignes des fiches avec, pour chaque caractère, souligné ou non
fiches = {}
for f in sorted(glob.glob(F + '/*.docx')):
    b = os.path.basename(f)[:-5]
    if b.startswith(('Modèle', 'Test')): continue
    d = Document(f); lines = []
    paras = list(d.paragraphs) + [p for t in d.tables for r in t.rows for c in r.cells for p in c.paragraphs]
    for p in paras:
        chars = [(ch, bool(r.underline)) for r in p.runs for ch in r.text]
        if chars: lines.append(chars)
    fiches[b] = lines
DEG = re.compile(r'[♭♯b#]?[1-7](?![eèéEr0-9])')
def key(text):  # ligne comparable : espaces normalisés
    return re.sub(r'\s+', ' ', text.replace(' ', ' ')).strip()
def marked(chars):
    """Texte de la ligne avec `_` devant chaque degré souligné."""
    out = ''; i = 0; n = len(chars)
    txt = ''.join(c for c, _ in chars)
    while i < n:
        m = DEG.match(txt, i)
        if m and (i == 0 or not txt[i - 1].isalnum() and txt[i - 1] not in '♭♯/'):
            seg = chars[m.start():m.end()]
            if any(u for c, u in seg if c.isdigit()): out += '_'
            out += txt[m.start():m.end()]; i = m.end(); continue
        # degré après une barre oblique (renversement) : souligné avec le reste du token
        out += txt[i]; i += 1
    return out
fiche_lines = {b: {} for b in fiches}
for b, lines in fiches.items():
    for ch in lines:
        if not any(u for c, u in ch): continue
        t = key(''.join(c for c, _ in ch)); fiche_lines[b].setdefault(t, key(marked(ch)))
# ---- 2. application à la bibliothèque
lib_path = sys.argv[1]; L = json.load(open(lib_path))
def cands(s):
    names = [norm(s['title']), norm(s.get('orig') or '')]
    out = []
    for b in fiches:
        nb = norm(b)
        if any(n and (nb == n or nb.startswith(n + ' ')) for n in names): out.append(b)
    key_ = (s.get('key') or '').strip()
    out.sort(key=lambda b: (0 if re.search(r'version ' + re.escape(key_) + r'\b', b) else 1, len(b)))
    return out
stats = {'songs': 0, 'lines': 0, 'sections': 0}; report = []
for s in L['songs']:
    C = cands(s)
    if not C: continue
    secs = list(s['sections']) + [q for v in (s.get('versions') or []) for q in (v.get('sections') or [])]
    hit = 0
    for q in secs:
        nash = q.get('nash') or ''
        if not nash or '_' in nash: continue
        new = []
        for line in nash.split('\n'):
            t = key(line); rep = None
            for b in C:
                if t in fiche_lines[b]: rep = fiche_lines[b][t]; break
            new.append(rep if rep else line)
            if rep: stats['lines'] += 1
        nn = '\n'.join(new)
        if nn != nash: q['nash'] = nn; hit += 1
    if hit:
        stats['songs'] += 1; stats['sections'] += hit; report.append((s['title'], C[0], hit))
json.dump(L, open(lib_path, 'w'), ensure_ascii=False, indent=1)
print(stats); [print('  ', r) for r in report]
# lignes soulignées des fiches jamais retrouvées dans la bibliothèque (pour contrôle)
used = set()
for s in L['songs']:
    for q in list(s['sections']) + [q for v in (s.get('versions') or []) for q in (v.get('sections') or [])]:
        for line in (q.get('nash') or '').split('\n'): used.add(key(line.replace('_', '')))
miss = [(b, t) for b in fiche_lines for t in fiche_lines[b] if t not in used]
print('lignes soulignées non retrouvées :', len(miss)); [print('  ', m) for m in miss[:40]]
