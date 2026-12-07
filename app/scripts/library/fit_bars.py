# Étage 2 « mesures justes » : recale le nombre de mesures des sections sur la durée totale connue
# (Planning Center : durée de l'arrangement ; MultiTracks : durée de la version de référence).
# Règles : sections de même nom = même longueur ; longueurs « musicales » (4, 8, 16… de préférence) ;
# on s'écarte le moins possible de l'estimation tirée de la fiche.
# Entrées : PCLEN (export PC : id → arrangements [nom, durée s, bpm, mesure]), MTLEN (id bibliothèque → [durée, bpm, mesure])
import json, math, os, re, sys
LIBF = 'resources/defaults/bibliotheque.json'
PCLEN = json.load(open(os.environ.get('PCLEN', '/tmp/pclen.json')))
MTLEN = json.load(open(os.environ.get('MTLEN', '/tmp/mtlen.json')))
MAP = json.load(open(os.environ.get('PC_DIR', '/tmp/pc') + '/map.json'))
lib = json.load(open(LIBF))

def bpb(m):
    a, b = (list(map(int, str(m or '4/4').split('/'))) + [4])[:2]
    return a / 2 if b == 8 else (a or 4)  # noires par mesure : BPM = noire comme MultiTracks (6/8 = 3 noires)
def secs(t):
    m, s = t.split(':'); return int(m) * 60 + int(s)
# longueurs plausibles par type de section (en mesures)
CAND = {'couplet': [4, 6, 8, 12, 16, 24, 32], 'refrain': [4, 6, 8, 12, 16, 24, 32], 'pont': [4, 6, 8, 12, 16, 24, 32],
        'prerefrain': [2, 4, 6, 8, 12, 16], 'intro': [2, 4, 6, 8, 12, 16], 'tag': [2, 4, 8, 16], 'fin': [1, 2, 4, 8]}

def fit(sections, T):
    r = T / max(1, sum(int(q['bars']) for q in sections))  # facteur global : chaque section grandit/rétrécit pareil
    groups = {}
    for q in sections: groups.setdefault(q['name'], []).append(q)
    G = list(groups.items())
    # options par groupe : (longueur, coût)
    opts = []
    for name, qs in G:
        est = max(1, int(qs[0]['bars'])) * r
        o = []
        for L in CAND.get(qs[0]['kind'], CAND['intro']):
            c = abs(math.log2(L / est)) + (0 if L % 4 == 0 or (L <= 2 and qs[0]['kind'] in ('intro', 'tag', 'fin')) else 0.3)
            o.append((L, c))
        opts.append(o or [(max(1, round(est)), 0)])
    # programmation dynamique sur le total
    best = {0: (0.0, [])}
    for (name, qs), o in zip(G, opts):
        nb = {}
        for tot, (c, ch) in best.items():
            for L, cl in o:
                t2 = tot + L * len(qs)
                if t2 > T * 1.6: continue
                v = c + cl
                if t2 not in nb or v < nb[t2][0]: nb[t2] = (v, ch + [L])
        best = nb
    tot, (c, ch) = min(best.items(), key=lambda kv: kv[1][0] + 25 * abs(kv[0] - T) / T)
    return {name: L for (name, _), L in zip(G, ch)}, tot

report = []
for s in lib['songs']:
    if s['id'].endswith('-29nov'): continue
    # fiche : une remarque prise pour une grille (« 2 : uniquement au dernier ■ ») → grille de la section du même type
    for i, q in enumerate(s['sections']):
        if re.match(r'^\d\s*:', str(q.get('nash', ''))):
            prev = next((p for p in s['sections'][:i] if p['kind'] == q['kind']), None)
            if prev: q['nash'] = prev['nash']; q['bars'] = prev['bars']
    src = None
    if s.get('refSrc') == 'mt' and s['id'] in MTLEN:
        t, bpm, met = MTLEN[s['id']]; src = ('MultiTracks', secs(t), float(bpm), met)
    else:
        pid = MAP.get(s['id'])
        arrs = PCLEN.get(str(pid)) if pid else None
        if arrs and (s.get('pcStructure') or s.get('refSrc') == 'pc'):
            want = re.sub(r'^.*?«\s*|\s*».*$', '', s['ref'].split('·', 1)[-1]).strip()
            a = next((x for x in arrs if x[0].strip() == want and x[1]), None) or next((x for x in arrs if x[1]), None)
            if a: src = ('Planning Center', a[1], float(a[2] or s['bpm'] or 0), a[3] or s.get('meter'))
    if not src or not src[2]:
        report.append((s['title'], 'pas de durée connue', None)); continue
    who, dur, bpm, met = src
    T = round(dur * bpm / 60 / bpb(s.get('meter') or met))
    cur = sum(int(q['bars']) for q in s['sections'])
    if abs(cur - T) / T <= 0.08:
        report.append((s['title'], f'déjà juste ({cur} / {T})', None)); s['barsSrc'] = 'ok'; continue
    lens, tot = fit(s['sections'], T)
    for q in s['sections']: q['bars'] = lens[q['name']]
    s['barsSrc'] = 'duree'
    m, sec = divmod(dur, 60)
    tip = f"Mesures recalées sur la durée {who} ({m}:{sec:02d} à {bpm:g} BPM) : à vérifier (mode Relever)."
    s['tips'] = [t for t in s.get('tips', []) if not t.startswith('Mesures recalées')] + [tip]
    report.append((s['title'], f'{cur} → {tot} mesures (cible {T})', who))
lib['version'] = max(6, lib.get('version', 0))
json.dump(lib, open(LIBF, 'w'), ensure_ascii=False, indent=0)
for r in report: print(' ·', r[0], ':', r[1], '(' + r[2] + ')' if r[2] else '')
print(sum(1 for r in report if r[2]), 'chants recalés')
