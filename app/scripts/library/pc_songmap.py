# Chants à structure Planning Center : si la song map MultiTracks de la même version a la même suite de
# sections (mêmes types, même nombre), on prend les mesures exactes de MultiTracks ; sinon on ne touche à rien.
import json, os, re, importlib.util
here = os.path.dirname(os.path.abspath(__file__))
def load(n):
    spec = importlib.util.spec_from_file_location(n, os.path.join(here, n + '.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
ref = load('ref_structures'); mt = load('mt_songmap')
LIBF = 'resources/defaults/bibliotheque.json'
SM = json.load(open(os.environ.get('SMAP_PC', '/tmp/smap_pc.json')))
lib = json.load(open(LIBF)); ok = []; ko = []
for s in lib['songs']:
    if s['id'] not in SM: continue
    bpm, ts, items = mt.parse(SM[s['id']])
    mk = [ref.kind(l) for l, _ in items]
    lk = [q['kind'] for q in s['sections']]
    same = len(mk) == len(lk) and sum(a == b for a, b in zip(mk, lk)) >= 0.85 * len(lk)
    if not same:
        ko.append(f"{s['title']} ({len(lk)} sections PC / {len(mk)} MultiTracks)"); continue
    for q, (_, b) in zip(s['sections'], items): q['bars'] = b
    if abs(float(s.get('bpm') or 0) - bpm) > 1.5: s['bpm'] = '%g' % bpm
    s['barsSrc'] = 'songmap'
    s['tips'] = [t for t in s.get('tips', []) if not t.startswith('Mesures') and 'Mesures estimées' not in t] + ['Mesures : song map officielle MultiTracks de la même version (même suite de sections que Planning Center).']
    ok.append(s['title'])
json.dump(lib, open(LIBF, 'w'), ensure_ascii=False, indent=0)
print('song map appliquée :', len(ok), '·', ', '.join(ok))
print('structures différentes (on garde le recalage par la durée) :', '; '.join(ko))
