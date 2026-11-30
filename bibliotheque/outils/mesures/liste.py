"""Liste des chants à chercher sur MultiTracks : [id, titre (original), artiste, bpm] -> liste.json"""
import json, re, sys
S = json.load(open(sys.argv[1] if len(sys.argv) > 1 else '../../bibliotheque.json'))['songs']
L = []
for s in S:
    art = s['ref'].split('·')[-1].strip()
    m = re.search(r'RehearsalMix\s*:\s*([^·]+)', s['ref'])
    art = m.group(1).strip() if m else art
    art = re.sub(r'^(plan|arr\.)\s*:?\s*', '', art)
    art = re.sub(r'Planning Center\s*«\s*([^»]+)».*', r'\1', art).strip()
    if re.search(r'Default Arrangement|forme standard|fiche|YouTube', art, re.I): art = ''
    q = re.sub(r'\s*\(version[^)]*\)', '', (s.get('orig') or s['title'])).split(' — ')[0].strip()
    b = re.match(r'[\d.]+', str(s['bpm']))
    L.append([s['id'], q, art, float(b.group()) if b else None])
json.dump(L, open('liste.json', 'w'), ensure_ascii=False)
print(len(L), 'chants')
