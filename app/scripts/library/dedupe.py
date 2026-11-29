# Enlève les doublons de la bibliothèque : versions dans d'autres tonalités (« — version A/E/G… ») et paires FR/EN du même chant.
import json,re
L=json.load(open('resources/defaults/bibliotheque.json'))
def base(t):return re.sub(r'\s*—\s*(autre\s+)?(version\s+extraite|version\s+[A-G][#b]?(\s+simplifi\w*)?)\s*$','',t,flags=re.I).strip()
groups={};order=[]
for s in L['songs']:
  b=base(s['title'])
  if b not in groups:groups[b]=[];order.append(b)
  groups[b].append(s)
PAIRS={'1000 Alléluia':'A Thousand Hallelujahs','De tout mon cœur':'À toi seul mon adoration'}
keep=[];removed=[]
for b in order:
  v=groups[b]
  if b in PAIRS.values():continue
  if len(v)>1:
    best=[s for s in v if s['key']=='G' and 'autre' not in s['title']] or [s for s in v if 'autre' not in s['title']] or v
    k=best[0];k['title']=b;removed+=[s['id'] for s in v if s is not k];v=[k]
  s=v[0]
  if b in PAIRS:
    other=groups.get(PAIRS[b],[])
    s['orig']=PAIRS[b];removed+=[o['id'] for o in other]
  keep.append(s)
L['songs']=keep;L['removed']=sorted(set(L.get('removed',[])+removed));L['version']=max(4,L.get('version',1)+1)
json.dump(L,open('resources/defaults/bibliotheque.json','w'),ensure_ascii=False)
print(len(keep),'chants ·',len(removed),'doublons retirés')
