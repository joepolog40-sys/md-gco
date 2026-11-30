"""Applique le rapport d'appariement à bibliotheque.json (chants « ok » seulement)."""
import json, re, sys

lib_path, rap_path, date = sys.argv[1], sys.argv[2], sys.argv[3]
lib = json.load(open(lib_path))
rap = {r[0]: r for r in json.load(open(rap_path))}
n_songs = n_secs = n_full = 0
for s in lib['songs']:
    r = rap.get(s['id'])
    if not r or r[2] != 'ok':
        continue
    d = r[3]
    new = {int(k): v for k, v in d['new'].items()}
    if not new:
        continue
    changed = 0
    for k, v in new.items():
        if s['sections'][k]['bars'] != v:
            s['sections'][k]['bars'] = v
            changed += 1
    full = len(new) == len(s['sections'])
    src = f"Mesures : song map officielle MultiTracks ({d['url'].strip('/').split('/')[1].replace('-', ' ')}, {d['mt_bpm']:g} BPM), relevée automatiquement le {date}"
    if full:
        s['barsSrc'] = 'songmap'
        src += '.'
    else:
        manque = [s['sections'][k]['name'] for k in range(len(s['sections'])) if k not in new]
        src += f" — à vérifier : {', '.join(dict.fromkeys(manque))} (absentes de la song map ou pas en mesures entières)."
    tips = [t for t in s.get('tips', []) if not re.match(r'(Mesures|Structure et mesures)\s*:', t) and not t.startswith('Mesures recalées')]
    tips = [t.replace(' Mesures estimées : à vérifier.', '') if full else t for t in tips]
    s['tips'] = tips + [src]
    s['mt'] = {'songID': d['songID'], 'url': 'https://www.multitracks.com' + d['url'], 'bpm': int(d['mt_bpm']) if d['mt_bpm'] == int(d['mt_bpm']) else d['mt_bpm']}
    n_songs += 1; n_secs += changed; n_full += full
lib['version'] = lib.get('version', 0) + 1
json.dump(lib, open(lib_path, 'w'), ensure_ascii=False, indent=1)
print(f"{n_songs} chants mis à jour ({n_full} complets), {n_secs} sections changées, version {lib['version']}")
