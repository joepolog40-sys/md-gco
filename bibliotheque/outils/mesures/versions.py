"""Ajoute à chaque chant une version « MultiTracks » (structure complète de la song map, mesures exactes),
à côté de la structure par défaut (Planning Center). Grilles / intensités reprises de la section correspondante."""
import json, re, sys, math
sys.path.insert(0, '/home/claude/mesures')
from apparier import choose, mt_sections, norm, fam_lib, secs, JUNK

lib_path, R_path, rap_path = sys.argv[1:4]
lib = json.load(open(lib_path)); R = json.load(open(R_path)); rap = {r[0]: r for r in json.load(open(rap_path))}

# nom et type (couleur) d'une section MultiTracks dans la bibliothèque
NOMS = [('pre chorus', 'Pré-refrain', 'prerefrain'), ('post chorus', 'Post-refrain', 'refrain'), ('chorus', 'Refrain', 'refrain'),
        ('refrain', 'Refrain B', 'refrain'), ('verse', 'Couplet', 'couplet'), ('bridge', 'Pont', 'pont'), ('breakdown', 'Breakdown', 'pont'),
        ('intro', 'Intro', 'intro'), ('instrumental', 'Instrumental', 'intro'), ('interlude', 'Interlude', 'intro'),
        ('turnaround', 'Turnaround', 'intro'), ('transition', 'Transition', 'intro'), ('vamp', 'Vamp', 'tag'), ('tag', 'Tag', 'tag'),
        ('outro', 'Outro', 'intro'), ('ending', 'Fin', 'fin'), ('exhortation', 'Exhortation', 'intro'), ('spontaneous', 'Spontané', 'tag'),
        ('solo', 'Solo', 'intro'), ('rap', 'Rap', 'couplet'), ('hook', 'Refrain', 'refrain')]
def nom(title):
    n = norm(title); m = re.search(r'(\d+)\s*$', title or '')
    for k, fr, kind in NOMS:
        if n.startswith(k):
            return (fr + (' ' + m.group(1) if m else '')), kind
    return title, 'intro'

def BPB(m):
    a, b = (list(map(int, str(m or '4/4').split('/'))) + [4])[:2]
    return a / 2 if b == 8 else (a or 4)  # noires par mesure : BPM = noire comme MultiTracks (6/8 = 3 noires)

COPY_FULL = ('nash', 'i0', 'i1', 'call', 'cue', 'note', 'mark', 'dropAt', 'perc')
n_add = 0
for s in lib['songs']:
    r = rap.get(s['id'])
    tips = ' '.join(s.get('tips') or [])
    base = 'Planning Center' if (s.get('pcStructure') or 'Planning Center' in tips) else ('MultiTracks' if 'Structure : song map MultiTracks' in tips else 'Fiche')
    s.pop('versions', None); s.pop('ver', None)
    if not r or r[2] != 'ok' or base == 'MultiTracks':
        continue
    b = choose(s, R[s['id']])
    if not b or b['c']['url'] != r[3]['url']:
        continue
    c = b['c']; M = b['M']
    raw = [(t, secs(a), secs(e)) for t, a, e, ty in c['map'] if ty != 7 and not re.match(r'count', t, re.I)]
    t0 = next((secs(e) for t, a, e, ty in c['map'] if ty == 7 or re.match(r'count', t, re.I)), 0)
    # section de la bibliothèque associée à chaque section MultiTracks (alignement), sinon même famille
    owner = {}
    for k, P in enumerate(b['pairs']):
        for p in P or []:
            owner.setdefault(p, k)
    out = []
    for j, (m, (title, a, e)) in enumerate(zip(M, raw)):
        name, kind = nom(title)
        q = {'name': name, 'kind': kind, 'bars': max(1, m['bars']), 'nash': '', 'i0': None, 'i1': None, 'call': '', 'cue': '', 'note': '', 'mark': 'none', 't': round(a - t0, 2)}
        src = s['sections'][owner[j]] if j in owner else None
        if src:
            for f in COPY_FULL:
                if f in src: q[f] = src[f]
        else:
            fam = fam_lib({'name': name, 'kind': kind})
            same = next((x for x in s['sections'] if fam_lib(x) == fam), None)
            if same:
                for f in ('nash', 'i0', 'i1'): q[f] = same.get(f)
        out.append(q)
    # intensités manquantes : celles de la section précédente
    prev = 3
    for q in out:
        if q['i0'] is None: q['i0'] = prev
        if q['i1'] is None: q['i1'] = q['i0']
        prev = q['i1']
    if [(q['name'], q['bars']) for q in out] == [(q['name'], q['bars']) for q in s['sections']]:
        continue  # même structure que la version par défaut
    artist = c['url'].strip('/').split('/')[1].replace('-', ' ')
    dur = raw[-1][2] - t0 if raw else 0
    s['versions'] = [
        {'id': 'pc', 'label': base, 'sections': None},
        {'id': 'mt', 'label': f'MultiTracks · {artist}', 'sections': out, 'dur': f'≈ {int(dur // 60)}:{int(dur % 60):02d}', 'url': 'https://www.multitracks.com' + c['url'], 'bpm': b['bpm']},
    ]
    # Jo (01.12.2026) : la version MultiTracks est sélectionnée par défaut ; Planning Center reste à un clic
    s['versions'][0]['sections'] = s['sections']; s['versions'][0]['dur'] = s.get('dur', '')
    s['sections'] = out; s['versions'][1]['sections'] = None; s['dur'] = s['versions'][1]['dur']
    s['ver'] = 'mt'
    n_add += 1
lib['version'] = lib.get('version', 0) + 1
json.dump(lib, open(lib_path, 'w'), ensure_ascii=False, indent=1)
print(n_add, 'chants avec une version MultiTracks ; version', lib['version'])
