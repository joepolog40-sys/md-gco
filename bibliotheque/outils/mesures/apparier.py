"""Song maps MultiTracks -> mesures par section de la bibliothèque MD.

Pour chaque chant : choisit la version MultiTracks (artiste + BPM + ressemblance de structure),
convertit la durée de chaque section en mesures (tempo + chiffrage), puis aligne la suite de sections
MultiTracks sur celle de la bibliothèque (arrangement Planning Center) et propose les mesures.
"""
import json, re, sys, unicodedata

def norm(s):
    s = (s or '').replace('\u2019', "'").replace('\u2018', "'")
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def secs(t):
    m, s, ms = t.split(':')
    return int(m) * 60 + int(s) + int(ms) / 1000

# famille de section : bibliothèque (fr) et MultiTracks (en)
def fam_lib(q):
    n = norm(q['name'])
    for k, f in [('pre refrain', 'pre'), ('post refrain', 'post'), ('refrain', 'cho'), ('couplet', 'ver'), ('pont', 'bri'),
                 ('bridge', 'bri'), ('breakdown', 'brk'), ('intro', 'int'), ('instru', 'ins'), ('interlude', 'itl'),
                 ('turnaround', 'itl'), ('transition', 'itl'), ('vamp', 'vmp'), ('tag', 'tag'), ('outro', 'end'), ('fin', 'end')]:
        if n.startswith(k):
            return f
    return {'refrain': 'cho', 'couplet': 'ver', 'pont': 'bri', 'intro': 'int', 'tag': 'tag', 'fin': 'end', 'prerefrain': 'pre'}.get(q.get('kind'), '?')

def fam_mt(title):
    n = norm(title)
    for k, f in [('pre chorus', 'pre'), ('post chorus', 'post'), ('chorus', 'cho'), ('refrain', 'cho2'), ('verse', 'ver'),
                 ('bridge', 'bri'), ('breakdown', 'brk'), ('intro', 'int'), ('instrumental', 'ins'), ('interlude', 'itl'),
                 ('turnaround', 'itl'), ('transition', 'itl'), ('vamp', 'vmp'), ('tag', 'tag'), ('outro', 'end'), ('ending', 'end'),
                 ('exhortation', 'itl'), ('spontaneous', 'vmp'), ('rap', 'ver'), ('hook', 'cho'), ('solo', 'ins')]:
        if n.startswith(k):
            return f
    return '?'

def num(s):
    m = re.search(r'(\d+)\s*$', s or '')
    return int(m.group(1)) if m else None

# ressemblance entre une section de la bibliothèque et une section MultiTracks
SIM = {('cho', 'cho'): 3, ('cho', 'cho2'): 2, ('cho', 'post'): 1, ('post', 'post'): 3, ('post', 'cho2'): 2, ('ver', 'ver'): 3,
       ('pre', 'pre'): 3, ('bri', 'bri'): 3, ('bri', 'brk'): 2, ('brk', 'brk'): 3, ('brk', 'bri'): 2, ('int', 'int'): 3,
       ('ins', 'ins'): 3, ('ins', 'itl'): 2, ('ins', 'int'): 1, ('itl', 'itl'): 3, ('itl', 'ins'): 2, ('itl', 'vmp'): 1,
       ('itl', 'int'): 1, ('int', 'itl'): 1, ('int', 'ins'): 1, ('vmp', 'vmp'): 3, ('vmp', 'tag'): 1, ('vmp', 'itl'): 1,
       ('tag', 'tag'): 3, ('tag', 'vmp'): 1, ('tag', 'cho2'): 1, ('end', 'end'): 3, ('end', 'tag'): 1, ('end', 'ins'): 1,
       ('end', 'int'): 1}

def sim(q, m):
    s = SIM.get((fam_lib(q), m['fam']), 0)
    if s and num(q['name']) and m['num'] and num(q['name']) == m['num']:
        s += 1
    return s

def align(L, M):
    """Alignement global : chaque section de la bibliothèque prend 1 à 4 sections MultiTracks identiques consécutives
    (fusion « Chorus, Chorus » -> « Refrain 16 »), ou aucune. Renvoie (score, paires) avec paires[i] = [indices MT]."""
    n, k = len(L), len(M)
    G = -1.2
    NEG = -1e9
    D = [[NEG] * (k + 1) for _ in range(n + 1)]
    B = [[None] * (k + 1) for _ in range(n + 1)]
    D[0][0] = 0
    for j in range(1, k + 1): D[0][j] = j * G * 0.5; B[0][j] = ('skipM',)
    for i in range(1, n + 1):
        D[i][0] = i * G; B[i][0] = ('skipL',)
        for j in range(1, k + 1):
            best = (D[i - 1][j] + G, ('skipL',))
            if D[i][j - 1] + G * 0.5 > best[0]: best = (D[i][j - 1] + G * 0.5, ('skipM',))
            for m in range(1, 5):
                if j - m < 0: break
                grp = M[j - m:j]
                if m > 1 and any(norm(x['title']) != norm(grp[0]['title']) for x in grp): break
                s0 = sim(L[i - 1], grp[0])
                if not s0:
                    if m == 1 and D[i - 1][j - 1] - 2 > best[0]: best = (D[i - 1][j - 1] - 2, ('bad',))
                    break
                tot = sum(x['bars'] for x in grp)
                sc = D[i - 1][j - m] + s0 + (1.5 if tot == L[i - 1]['bars'] else 0) - 0.4 * (m - 1)
                if m > 1 and tot != L[i - 1]['bars']: sc -= 3  # ne fusionner que si ça confirme la bibliothèque
                if sc > best[0]: best = (sc, ('pair', m))
            D[i][j], B[i][j] = best
    i, j, pairs = n, k, [None] * n
    while i or j:
        mv = B[i][j]
        if mv[0] == 'pair':
            m = mv[1]; pairs[i - 1] = list(range(j - m, j)); i -= 1; j -= m
        elif mv[0] == 'bad':
            i -= 1; j -= 1
        elif mv[0] == 'skipL':
            i -= 1
        else:
            j -= 1
    return D[n][k], pairs

def BPB(m):
    a, b = (list(map(int, str(m or '4/4').split('/'))) + [4])[:2]
    return a / 2 if b == 8 else (a or 4)  # noires par mesure : BPM = noire comme MultiTracks (6/8 = 3 noires)

def lib_bpm(song):
    m = re.match(r'[\d.]+', str(song.get('bpm') or ''))
    return float(m.group()) if m else None

def mt_sections(c, song):
    """Sections MultiTracks (sans décompte) en mesures TELLES QUE L'APP LES JOUE (tempo et chiffrage de la bibliothèque)."""
    try:
        mtb = float(re.match(r'[\d.]+', c.get('bpm') or '').group())
    except Exception:
        return None, None, None
    raw = [(t, secs(a), secs(b)) for t, a, b, ty in c.get('map') or [] if ty != 7 and not re.match(r'count', t, re.I)]
    if not raw:
        return None, None, None
    lb = lib_bpm(song) or mtb
    # les mesures ne dépendent pas du tempo : on compte au tempo de la version MultiTracks,
    # sauf si la bibliothèque compte en double / moitié (192 contre 96)
    import math
    ratio = min([1, 2, 0.5], key=lambda r: abs(math.log(mtb * r / lb)))
    if abs(math.log(mtb * ratio / lb)) > math.log(1.25):
        ratio = 1
    eff = mtb * ratio
    bpb = BPB(song.get('meter'))
    out = []
    for t, a, b in raw:
        x = (b - a) * eff / 60 / bpb
        out.append({'title': t, 'fam': fam_mt(t), 'num': num(t), 'bars': round(x), 'exact': abs(x - round(x)) < 0.15, 'raw': round(x, 2)})
    return out, mtb, ratio

JUNK = re.compile(r'original|planning|gco|arr |conf|aimg|harvest seul|ordre', re.I)

def artist_ok(hint, url):
    u = norm(url.split('/')[2]) if url.count('/') > 3 else ''
    h = [w for w in norm(hint).split() if len(w) > 2 and w not in ('the', 'music', 'live', 'worship', 'and', 'feat', 'vol', 'part', 'from')]
    return bool(h) and any(w in u or (len(w) > 5 and w[:6] in u) for w in h)

def title_ok(q, t):
    a, b = norm(q), norm(t)
    b2 = re.sub(r' (live|studio version|radio version|acoustic|feat .*)$', '', b)
    return a == b or a == b2 or b.startswith(a + ' ') and len(a) > 6

def choose(song, rec):
    hint = '' if JUNK.search(rec.get('art') or '') else (rec.get('art') or '')
    best = None
    for c in rec.get('cands') or []:
        M, mtb, ratio = mt_sections(c, song)
        if not M:
            continue
        sc, pairs = align(song['sections'], M)
        art = artist_ok(hint, c['url'])
        tok = title_ok(rec['q'], c['title'])
        if not tok:
            # traduction (titre français) : même artiste, même tempo exact, structure très proche
            lb = lib_bpm(song) or 0
            fr = sum(1 for p in pairs if p) / max(1, len(song['sections']))
            if not (art and fr >= 0.75):
                continue
        import math
        lb = lib_bpm(song) or mtb
        dt = abs(math.log(mtb * ratio / lb))
        score = sc + (6 if art else 0) + (3 if tok else 0) + (4 if dt <= 0.02 else 2 if dt <= 0.06 else 0)
        if best is None or score > best['score']:
            best = dict(score=score, c=c, M=M, bpm=mtb, ratio=ratio, pairs=pairs, art=art, hint=hint, tok=tok)
    return best

def main():
    lib = json.load(open(sys.argv[1]))
    R = json.load(open(sys.argv[2]))
    rep = []
    for s in lib['songs']:
        rec = R.get(s['id'])
        if s.get('barsSrc') == 'releve':
            rep.append((s['id'], s['title'], 'relevé à l oreille (gardé)', None)); continue
        if not rec or not rec.get('cands'):
            rep.append((s['id'], s['title'], 'pas sur MultiTracks', None)); continue
        b = choose(s, rec)
        if not b:
            rep.append((s['id'], s['title'], 'pas de version au même tempo', None)); continue
        matched = sum(1 for p in b['pairs'] if p)
        frac = matched / max(1, len(s['sections']))
        exact = all(b['M'][p]['exact'] for P in b['pairs'] if P for p in P)
        nonex = sum(1 for P in b['pairs'] if P and not all(b['M'][p]['exact'] for p in P)) / max(1, sum(1 for P in b['pairs'] if P))
        import math
        lb = lib_bpm(s) or 0
        dt = abs(math.log(b['bpm'] * b['ratio'] / lb)) if lb else 0
        conf = ((b['art'] or not b['hint']) and frac >= 0.6 and nonex <= 0.3 and (b['art'] or (frac >= 0.8 and (dt <= 0.06 or frac == 1)))) or (abs(b['bpm'] * b['ratio'] - lb) <= 0.5 and frac == 1 and nonex == 0)
        new = {}
        for k, (q, P) in enumerate(zip(s['sections'], b['pairs'])):
            if P and all(b['M'][p]['exact'] for p in P):
                v = sum(b['M'][p]['bars'] for p in P)
                if v > 0: new[k] = v
        # section de l'arrangement absente de la song map : même nom ailleurs, même valeur partout -> on la reprend
        by = {}
        for k, v in new.items():
            by.setdefault(norm(s['sections'][k]['name']), set()).add(v)
        for k, q in enumerate(s['sections']):
            if k not in new and not b['pairs'][k] and len(by.get(norm(q['name']), ())) == 1:
                new[k] = next(iter(by[norm(q['name'])]))
        changes = [(s['sections'][k]['name'], s['sections'][k]['bars'], v) for k, v in sorted(new.items()) if v != s['sections'][k]['bars']]
        rep.append((s['id'], s['title'], 'ok' if conf else 'douteux',
                    dict(url=b['c']['url'], songID=b['c']['songID'], mt_bpm=b['bpm'], ratio=b['ratio'], lib_bpm=s['bpm'], art=b['art'], hint=b['hint'],
                         frac=round(frac, 2), exact=exact, new=new, changes=changes,
                         pairs=[(q['name'], q['bars'], [(b['M'][p]['title'], b['M'][p]['raw']) for p in P] if P else None) for q, P in zip(s['sections'], b['pairs'])])))
    json.dump(rep, open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
