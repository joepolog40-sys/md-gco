# Structures « de référence » pour les chants sans séquence Planning Center
# Ordre de Jo : 1) Planning Center  2) modèle YouTube lié dans Planning Center  3) version la plus connue (song map MultiTracks)
# + intensités en arc (toute la bibliothèque sauf les versions du 29 nov.).
import json,re,sys
LIBF=sys.argv[1] if len(sys.argv)>1 else 'resources/defaults/bibliotheque.json'
# id : (source, libellé, séquence, bpm, mesure)
#  source : 'pc' = ordre écrit dans l'arrangement Planning Center (avec ses ×2) ;
#           'mt' = song map MultiTracks de la version de référence ; 'std' = forme standard reconstituée
R={
 'lib-alleluia-jesus-culture':('mt','Jesus Culture – Live From New York','Intro,Verse 1,Chorus,Interlude,Verse 2,Chorus*2,Tag*2,Instrumental,Bridge*4,Instrumental,Refrain*5,Instrumental*2,Bridge*4,Ending','70','4/4'),
 'lib-battle-belongs':('mt','Phil Wickham – Hymn of Heaven','Intro,Verse 1,Verse 2,Chorus,Vamp,Verse 3,Verse 4,Chorus,Vamp,Bridge*3,Vamp,Chorus,Tag,Outro,Ending','81','4/4'),
 'lib-de-tout-mon-cur':('std','Planning Center « David Ruis » (YouTube joint) – forme standard','Intro,Verse 1,Chorus,Verse 2,Chorus,Chorus,Ending','80','4/4'),
 'lib-dieu-sauveur':('std','Planning Center « Horizon Louange » (YouTube joint) – forme standard','Intro,Verse 1,Chorus,Verse 2,Chorus 2,Instrumental,Bridge*2,Chorus,Chorus 2,Ending','126','4/4'),
 'lib-dieu-tout-puissant':('pc','Planning Center « Carl Boberg »','Verse 1,Chorus 1,Verse 2,Chorus 2,Verse 3,Chorus 3,Chorus 4,Ending','60','4/4'),
 'lib-dieu-tu-regnes':('std','forme standard (refrain seul sur la fiche)','Intro,Chorus*4,Ending','72','4/4'),
 'lib-do-it-again':('mt','Elevation Worship – There Is A Cloud','Intro*2,Verse 1,Verse 2,Chorus,Interlude,Verse 3,Verse 4,Chorus*2,Interlude,Instrumental*2,Bridge*3,Instrumental*2,Breakdown,Chorus*2,Outro*3,Ending','86','4/4'),
 'lib-echoes':('mt','Hillsong United – People','Refrain*2,Verse 1,Verse 2,Chorus 1,Verse 1,Interlude*2,Chorus 1,Verse 1,Interlude,Bridge*3,Interlude*2,Chorus 2,Verse 1,Chorus 2*2,Verse 1,Interlude*2,Refrain,Ending','142','4/4'),
 'lib-even-though-i-walk':('mt','Bethel Music – We Must Respond (Live)','Intro,Verse 1,Verse 2,Chorus*2,Verse 3,Chorus*2,Interlude,Bridge*6,Chorus*2,Bridge*2,Vamp*4,Instrumental*2,Bridge*2,Outro,Ending','67.5','4/4'),
 'lib-feu-du-fondeur':('std','Planning Center « Brian Doerksen » (YouTube joint) – forme standard','Verse 1,Chorus,Verse 2,Chorus,Chorus,Ending','85','4/4'),
 'lib-forever':('mt','Kari Jobe – Majestic (Live)','Intro*2,Verse 1,Turnaround,Verse 2,Pre Chorus,Chorus,Pre Chorus,Chorus*2,Instrumental*2,Bridge*6,Vamp,Chorus*2,Ending','72','4/4'),
 'lib-gloire-gloire-gloire':('std','Planning Center « Larry Dempsey » (YouTube joint) – forme standard','Verse,Chorus,Verse,Chorus,Chorus,Ending','65','4/4'),
 'lib-good-grace':('mt','Hillsong United – People','Intro,Verse 1,Chorus,Refrain*2,Verse 2,Chorus,Refrain*2,Instrumental,Bridge*3,Refrain,Bridge,Verse 2,Outro','71','4/4'),
 'lib-graves-into-gardens':('mt','Elevation Worship – Graves Into Gardens','Intro,Verse 1,Verse 2,Chorus,Vamp,Verse 3,Verse 4,Chorus*2,Interlude,Bridge 1*2,Bridge 2,Tag,Chorus*2,Bridge 2*2,Tag*2,Ending','70','6/8'),
 'lib-i-speak-jesus':('mt','Charity Gayle – Endless Praise','Intro,Verse 1,Verse 2,Chorus,Verse 3,Chorus,Chorus,Bridge,Bridge,Chorus,Chorus,Verse 1,Interlude,Interlude,Bridge,Bridge,Bridge,Ending','74','4/4'),
 'lib-il-est-la-vie':('pc','Planning Center « Dan Luiten & Ben Poulet »','Intro,Verse,Chorus,Tag*2,Chorus,Tag*2|acap,Chorus|soft,Chorus|build,Tag*4,Ending','120','4/4'),
 'lib-je-louerai-leternel':('std','forme standard (chant en canon)','Intro,Verse,Verse,Verse,Ending','72','4/4'),
 'lib-je-ne-peux-que-louer':('pc','Planning Center (ordre de l’arrangement)','Chorus,Verse,Chorus*2,Bridge*2,Chorus,Chorus,Ending','72','4/4'),
 'lib-je-te-suis-reconnaissant':('pc','Planning Center « Elevation Worship » (God I’m Just Grateful)','Intro,Verse 1,Chorus 1,Verse 2,Chorus 2,Instrumental,Bridge*2,Chorus 1,Chorus 3,Ending','72','4/4'),
 'lib-jesus-be-the-name':('pc','Planning Center « Gilbert Chellembrom » (Jésus est son nom)','Intro,Verse 1,Chorus 1,Verse 2,Instrumental*2,Bridge 1,Bridge 2,Bridge 3,Bridge 4,Chorus 2*2|stabs,Interlude*2,Instrumental,Chorus 3,Chorus 4,Ending','64','4/4'),
 'lib-la-joie-du-seigneur':('pc','Planning Center « Dan Luiten »','Intro,Tag,Chorus,Tag,Verse,Chorus,Tag*2,Bridge*4,Chorus,Tag*2,Ending','150','4/4'),
 'lib-le-ciel-est-ton-trone':('std','forme standard (refrain seul sur la fiche)','Intro,Chorus*4,Ending','72','4/4'),
 'lib-lion':('mt','Elevation Worship – LION','Intro,Verse 1,Pre Chorus,Vamp,Chorus*2,Refrain,Verse 2,Pre Chorus,Chorus*2,Refrain,Interlude,Bridge 1,Bridge 2*3,Refrain,Chorus*3,Bridge 2*3,Ending','67','4/4'),
 'lib-look-to-the-son':('mt','Hillsong Worship – Let There Be Light','Chorus,Instrumental,Verse 1,Pre Chorus,Chorus,Instrumental,Verse 2,Pre Chorus,Chorus,Instrumental,Pre Chorus,Pre Chorus,Instrumental,Chorus,Instrumental,Ending','122','4/4'),
 'lib-love-so-great':('mt','Hillsong Worship – Let There Be Light','Intro,Verse 1,Pre Chorus,Chorus,Verse 2,Pre Chorus,Chorus,Chorus,Instrumental,Bridge,Bridge,Chorus,Chorus,Bridge,Bridge,Chorus,Chorus,Ending','94','4/4'),
 'lib-make-room':('mt','Community Music – Make Room','Verse,Chorus,Verse,Chorus,Chorus,Interlude,Bridge*5,Chorus,Interlude,Refrain*2,Refrain 2,Tag,Instrumental,Ending','72','4/4'),
 'lib-o-praise-the-name':('mt','Hillsong Worship – Open Heaven / River Wild','Intro,Verse 1,Vamp,Verse 2,Vamp,Chorus,Vamp,Verse 3,Vamp,Chorus,Vamp,Verse 4,Vamp,Instrumental,Instrumental,Chorus,Chorus,Tag,Ending','72.5','4/4'),
 'lib-on-the-move':('std','ordre de ta fiche (pas de séquence Planning Center ni de version de référence trouvée)',None,'','4/4'),
 'lib-one-way':('std','Planning Center « Hillsong Worship » (YouTube joint) – forme standard','Verse 1,Chorus,Verse 2,Chorus,Bridge*2,Chorus,Chorus,Ending','135','4/4'),
 'lib-our-father':('mt','Bethel Music – For The Sake Of The World','Vamp,Intro*2,Verse,Chorus,Turnaround,Verse,Chorus,Refrain*3,Bridge,Instrumental,Bridge,Instrumental*2,Bridge,Instrumental,Refrain,Outro,Ending','70','4/4'),
 'lib-praise-version-g':('mt','Elevation Worship – Praise','Intro,Verse 1,Verse 2,Pre Chorus,Chorus 1,Verse 3,Verse 4,Pre Chorus,Chorus 1,Chorus 2,Interlude,Bridge*2,Chorus 1*2,Chorus 2*2,Refrain*3,Ending','127','4/4'),
 'lib-promises':('mt','Maverick City Music – Vol. 3 Part 1','Intro*2,Verse 1,Pre Chorus,Chorus,Turnaround*2,Verse 2,Pre Chorus,Chorus,Interlude*4,Bridge*4,Tag,Vamp,Chorus,Bridge*4,Tag,Vamp,Chorus,Tag*5,Chorus,Refrain,Instrumental*3,Chorus,Tag*2,Chorus,Ending','86','6/8'),
 'lib-qui-dautre-est-digne-autre-ver':('mt','Gateway Worship – Who Else (Live) (YouTube joint à Planning Center)','Verse 1,Chorus,Verse 2,Chorus*2,Interlude*2,Bridge*2,Chorus,Tag*2,Breakdown,Chorus,Tag*2,Instrumental*2,Chorus,Bridge*3,Chorus,Tag*2,Ending','68','4/4'),
 'lib-room':('pc','Planning Center « Tiffany Hudson »','Verse 1,Pre Chorus*2,Verse 2,Pre Chorus*2,Chorus,Instrumental,Bridge 1,Bridge 2,Bridge 1,Bridge 2,Ending','65','4/4'),
 'lib-so-so-good':('mt','Phil Wickham – Song Of The Saints','Intro,Verse 1,Verse 2,Refrain,Interlude,Verse 3,Verse 4,Refrain,Chorus,Interlude,Bridge,Bridge,Refrain,Chorus,Tag,Interlude,Interlude,Refrain,Refrain,Ending','116','4/4'),
 'lib-this-is-amazing-grace':('mt','Phil Wickham – The Ascension','Intro,Verse 1,Pre Chorus,Chorus,Intro,Verse 2,Pre Chorus,Chorus,Bridge,Bridge,Chorus,Outro,Ending','98','4/4'),
 'lib-with-everything':('std','Hillsong – forme standard de la version studio','Intro,Verse 1,Pre Chorus,Chorus,Verse 2,Pre Chorus,Chorus,Bridge*2,Chorus,Chorus,Outro,Ending','69','4/4'),
 'lib-worthy-of-it-all-version-g':('mt','CeCe Winans – Believe For It','Intro*2,Verse 1,Chorus,Turnaround,Verse 1,Pre Chorus,Chorus,Chorus,Interlude*2,Bridge*2,Vamp,Chorus,Chorus,Ending','71','4/4'),
 'lib-worthy':('mt','Elevation Worship – Hallelujah Here Below','Intro,Verse 1,Vamp,Chorus,Interlude,Verse 2,Chorus,Chorus,Instrumental,Bridge*6,Instrumental*2,Chorus,Chorus,Ending','67.5','4/4'),
 'lib-yahweh-rafa':('std','forme standard (pas de version de référence trouvée)','Verse 1,Chorus,Verse 2,Chorus,Bridge*2,Chorus,Chorus,Ending','72','4/4'),
 'lib-a-lagneau-de-dieu':('std','Planning Center « Gerald Duverney » – forme standard','Verse 1,Chorus,Verse 2,Chorus,Verse 3,Chorus,Chorus,Ending','72','4/4'),
}
def kind(l):
  x=l.lower()
  if re.match(r'pre',x):return 'prerefrain'
  if re.match(r'verse',x):return 'couplet'
  if re.match(r'chorus|refrain',x):return 'refrain'
  if re.match(r'bridge|breakdown',x):return 'pont'
  if re.match(r'tag|vamp',x):return 'tag'
  if re.match(r'ending|outro',x):return 'fin'
  return 'intro'
FR={'intro':'Intro','verse':'Couplet','pre chorus':'Pré-refrain','chorus':'Refrain','refrain':'Post-refrain','bridge':'Pont','tag':'Tag','vamp':'Vamp','interlude':'Interlude','instrumental':'Instrumental','turnaround':'Turnaround','breakdown':'Breakdown','outro':'Outro','ending':'Fin'}
def fr(l):
  m=re.match(r'^(.*?)\s*(\d*)$',l.strip());b,n=m.group(1).lower(),m.group(2)
  return FR.get(b,l.strip())+(' '+n if n else '')
def pick(src,lab,k):
  """grille de la fiche pour cette étiquette"""
  n=lab.lower()
  def by(p):return [q for q in src if re.match(p,q['name'].lower())]
  if k=='intro':
    if re.match(r'instru|interl|turn',n):c=by(r'instru|interl') or by(r'intro')
    else:c=by(r'intro')
    c=c or by(r'outro') or [q for q in src if q['kind']=='refrain']
  elif k=='fin':
    c=by(r'outro') if n.startswith('outro') else []
    c=c or [q for q in src if q['kind']=='fin'] or by(r'outro')
    if not c:return None
  elif k=='tag':
    c=[q for q in src if q['kind']=='tag'] or (by(r'intro') if n.startswith('vamp') else []) or [q for q in src if q['kind']=='refrain']
  elif k=='pont' and n.startswith('breakdown'):
    c=[q for q in src if q['kind']=='refrain']
  else:
    c=[q for q in src if q['kind']==k] or ([q for q in src if q['kind']=='refrain'] if k in('prerefrain',) else [])
  if not c:return None
  dig=re.search(r'(\d+)$',lab)
  i=int(dig.group(1))-1 if dig else 0
  if k=='refrain' and n.startswith('refrain') and len(c)>1:i=len(c)-1
  return c[min(max(i,0),len(c)-1)]
def build(s,seqs):
  src=s['sections'];out=[]
  for tok in seqs.split(','):
    tok=tok.strip();flag=''
    if '|' in tok:tok,flag=tok.split('|')
    m=re.match(r'^(.*?)\*(\d+)$',tok);lab,n=(m.group(1),int(m.group(2))) if m else (tok,1)
    k=kind(lab);fq=pick(src,lab,k)
    if fq:nash,b=fq['nash'],int(fq.get('bars') or 4)
    elif k=='fin':nash,b='1',2
    else:nash,b='',4
    if k=='tag' and lab.lower().startswith('vamp'):b=min(b,4)
    if k=='tag' and fq and fq['kind']!='tag':b=min(b,8)
    if k=='intro' and lab.lower().startswith('turn'):b=min(b,4)
    mul=[int(x) for x in re.findall(r'\((\d+)\s*×\)',nash)]
    kx=max(mul) if mul else 1
    if n>1 and kx>1:n=max(1,round(n/kx))
    for j in range(n):
      out.append({'name':fr(lab),'kind':k,'bars':b,'nash':nash,'i0':0,'i1':0,'call':'','cue':'','note':'','mark':'none','t':None,'_lab':lab,'_flag':flag})
  return out
def arc(secs):
  """intensités : couplets bas, refrains qui montent, ponts en montée, retombée finale"""
  N=len(secs);nv=nc=0;prev=3;after_b=False
  for i,q in enumerate(secs):
    lab=q.get('_lab',q['name']).lower();k=q['kind'];fl=q.get('_flag','')
    nxt=secs[i+1]['kind'] if i+1<N else None
    if k=='couplet':
      v=[3,3.5,4.5,5,5][min(nv,4)];nv+=1
      if after_b:v=4
      a=b=v
    elif k=='prerefrain':a=max(prev,3.5);b=min(a+1.5,8)
    elif k=='refrain':
      if re.match(r'refrain|post',lab):a=b=max(prev,5)
      else:
        v=[5.5,6.5,7,7.5][min(nc,3)];nc+=1
        if after_b:v=8
        a=b=v
    elif k=='pont':
      if re.match(r'breakdown',lab):a=b=3
      else:
        j=i;st=i
        while st>0 and secs[st-1]['kind']=='pont' and not re.match('breakdown',secs[st-1].get('_lab','').lower()):st-=1
        en=i
        while en+1<N and secs[en+1]['kind']=='pont':en+=1
        m=en-st+1;s0=5 if not after_b else 6
        a=round((s0+(8-s0)*(i-st)/m)*2)/2;b=round((s0+(8-s0)*(i-st+1)/m)*2)/2
        if m==1:a,b=s0,7.5
        if i==en:after_b=True
    elif k=='tag':
      pk=secs[i-1]['kind'] if i else None
      a=b=prev if pk=='tag' else max(4,prev-1)
      if i>=N-2:a,b=4,3
    elif k=='fin':a,b=(4,3) if lab.startswith('outro') else (3,2)
    else:  # intro / interlude / instrumental / turnaround
      if i==0 or (i<=2 and all(x['kind']=='intro' for x in secs[:i])):a=b=3
      elif lab.startswith('instru') and nxt=='pont':a=b=max(5,prev-1.5)
      elif i and secs[i-1]['kind']=='intro' and secs[i-1].get('_lab','')[:4].lower()==lab[:4]:a=b=prev
      else:a=b=max(4,prev-1.5)
    if fl=='acap':a=b=1
    if fl=='soft':a=b=3
    if fl=='build':a,b=4,8
    if fl=='stabs':q['note']='1× stabs';a=b=7
    # dernier refrain juste avant la fin : on garde le sommet puis retombée
    q['i0'],q['i1']=float(a),float(b);prev=b
  for q in secs:
    q.pop('_lab',None);q.pop('_flag',None)
    for f in ('i0','i1'):
      if q[f]==int(q[f]):q[f]=int(q[f])
  return secs
def main():
  lib=json.load(open(LIBF))
  done=[]
  for s in lib['songs']:
    if s['id'].endswith('-29nov'):continue
    if s['id'] in R:
      srcn,lbl,seq,bpm,met=R[s['id']]
      if seq:s['sections']=build(s,seq)
      else:
        for q in s['sections']:q['_lab']=q['name']
      if bpm:s['bpm']=bpm
      s['meter']=met
      s['ref']={'pc':'Planning Center · ','mt':'Version de référence · ','std':'Forme standard · '}[srcn]+lbl
      s['refSrc']=srcn
      s['tips']=[{'pc':'Structure : ordre écrit dans l’arrangement Planning Center.','mt':'Structure : song map MultiTracks de la version de référence (pas de séquence dans Planning Center).','std':'Structure : forme standard reconstituée (ni séquence Planning Center ni song map trouvée).'}[srcn],
                 'Grilles de ta fiche. Intensités en arc (couplets bas, refrains qui montent, pont en montée) : **suggestion, à ajuster.** Mesures estimées : à vérifier.']
      arc(s['sections']);done.append(s['title'])
    else:
      for q in s['sections']:q['_lab']=re.sub(r'^Couplet','Verse',re.sub(r'^Pont','Bridge',re.sub(r'^Refrain B','Refrain',re.sub(r'^Refrain(?! B)','Chorus',q['name']))))
      arc(s['sections'])
      if s.get('pcStructure'):
        s['tips']=[t.replace('Mesures estimées','Intensités en arc : suggestion, à ajuster. Mesures estimées') if 'Mesures' in t and 'Intensités' not in t else t for t in s.get('tips',[])]
  missing=[s['title'] for s in lib['songs'] if not s['id'].endswith('-29nov') and not s.get('pcStructure') and s['id'] not in R]
  lib['version']=max(5,lib.get('version',0))
  json.dump(lib,open(LIBF,'w'),ensure_ascii=False,indent=0)
  print('références',len(done),'| sans rien',missing)

if __name__=='__main__':
  main()
