# Étage 1 « mesures justes » : song map officielle MultiTracks (RehearsalMix → songmap.aspx).
# Chaque section a son temps de début et de fin : mesures = durée × BPM ÷ 60 ÷ temps par mesure.
# Entrée : SMAP (id bibliothèque → "BPM mesure | Abr:durée …"), fiches d'origine (grilles).
import json, os, re, sys, importlib.util
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ref', os.path.join(here, 'ref_structures.py')); ref = importlib.util.module_from_spec(spec); spec.loader.exec_module(ref)
LIBF = 'resources/defaults/bibliotheque.json'
SMAP = json.load(open(os.environ.get('SMAP', '/tmp/smap.json')))
FICHES = {s['id']: s for s in json.load(open(os.environ.get('FICHES', '/tmp/pc/biblio.before.json')))['songs']}
AB = {'I': 'Intro', 'V': 'Verse', 'C': 'Chorus', 'It': 'Interlude', 'Tg': 'Tag', 'Is': 'Instrumental', 'B': 'Bridge', 'Rf': 'Refrain',
      'E': 'Ending', 'Vp': 'Vamp', 'Pc': 'Pre Chorus', 'Ta': 'Turnaround', 'O': 'Outro', 'Bd': 'Breakdown'}

def bpb(ts):
    a, b = map(int, ts.split('/'))
    return a / 2 if b == 8 else a  # noires par mesure : BPM = noire comme MultiTracks (6/8 = 3 noires)

def parse(v):
    head, body = v.split(' | ')
    bpm, ts = head.split()
    items = []
    for tok in body.split():
        ab, d = tok.split(':')
        m = re.match(r'^([A-Za-z]+)(\d*)$', ab)
        lab = AB[m.group(1)] + (' ' + m.group(2) if m.group(2) else '')
        items.append((lab, max(1, round(float(d) * float(bpm) / 60 / bpb(ts)))))
    return float(bpm), ts, items

def main():
    lib = json.load(open(LIBF)); n = 0
    for s in lib['songs']:
        if s['id'] not in SMAP: continue
        bpm, ts, items = parse(SMAP[s['id']])
        src = FICHES.get(s['id'], s)
        # groupes de sections identiques consécutives
        groups = []
        for lab, b in items:
            if groups and groups[-1][0] == lab: groups[-1][1].append(b)
            else: groups.append([lab, [b]])
        secs = []
        for lab, bars in groups:
            k = ref.kind(lab); fq = ref.pick(src['sections'], lab, k)
            nash = fq['nash'] if fq else ('1' if k == 'fin' else '')
            mul = [int(x) for x in re.findall(r'\((\d+)\s*×\)', nash)]
            kx = max(mul) if mul else 1
            copies = max(1, round(len(bars) / kx)) if len(bars) > 1 and kx > 1 else len(bars)
            # répartit les passages MultiTracks entre les copies (la grille de la fiche compte déjà ses tours)
            size = [len(bars) // copies + (1 if i < len(bars) % copies else 0) for i in range(copies)]
            pos = 0
            for c in size:
                secs.append({'name': ref.fr(lab), 'kind': k, 'bars': sum(bars[pos:pos + c]), 'nash': nash, 'i0': 0, 'i1': 0, 'call': '', 'cue': '', 'note': '', 'mark': 'none', 't': None, '_lab': lab, '_flag': ''})
                pos += c
        ref.arc(secs)
        s['sections'] = secs; s['bpm'] = ('%g' % bpm); s['meter'] = ts
        s['barsSrc'] = 'songmap'
        s['tips'] = [t for t in s.get('tips', []) if not t.startswith('Mesures') and 'Mesures estimées' not in t] + [
            'Structure et mesures : song map officielle MultiTracks (temps de chaque section) — mesures exactes pour cette version.',
            'Intensités en arc : suggestion, à ajuster.']
        n += 1
    json.dump(lib, open(LIBF, 'w'), ensure_ascii=False, indent=0)
    print(n, 'chants calés sur la song map MultiTracks')

if __name__ == '__main__':
    main()
