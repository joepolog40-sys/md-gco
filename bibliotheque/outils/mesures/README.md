# Mesures par section depuis les song maps MultiTracks

MultiTracks publie, pour chaque version d'un chant, le début et la fin de chaque section
(`/ws/rehearsalmix/songmap.aspx?songID=…`, compte MultiTracks connecté). Avec le tempo, on en tire
le nombre de mesures exact. Les mesures ne dépendent pas du tempo : elles sont comptées au tempo de la version MultiTracks (sauf comptage en double / moitié, ex. 192 contre 96), en noires comme MultiTracks (le BPM d’un 6/8 est celui de la noire : 1 mesure de 6/8 = 3 noires).

1. `python3 liste.py ../../bibliotheque.json` → `liste.json`
2. Dans le navigateur, sur multitracks.com (connecté) : `window.__L = <liste.json>`, coller `collect.js`,
   puis `await __collect(0, __L.length)` ; exporter `JSON.stringify(__R)` dans `R.json`.
3. `python3 apparier.py ../../bibliotheque.json R.json rapport.json`
   - version choisie : titre (ou traduction : même artiste + même BPM + même structure), artiste, tempo
     (le plus proche = bonus, pas un filtre), ressemblance de structure ; sans artiste confirmé et tempo très différent, structure identique exigée ;
   - les sections de l'arrangement (Planning Center) sont alignées sur la song map ; « Chorus, Chorus »
     peut former un seul « Refrain » si la somme correspond ;
   - une section n'est reprise que si sa durée tombe sur un nombre entier de mesures.
4. `python3 appliquer.py ../../bibliotheque.json rapport.json JJ.MM.AAAA` : seulement les chants « ok »,
   puis augmenter la version (fait par le script) et pousser.

Contrôle (30.11.2026) : sur les 30 chants déjà relevés à la main depuis la song map, 618 sections sur 621 identiques.

## Versions de structure (depuis le 30.11.2026)
`python3 versions.py ../../bibliotheque.json R.json rapport.json` ajoute à chaque chant « ok » dont la structure
diffère une version `mt` (« MultiTracks · artiste ») : toutes les sections de la song map, mesures exactes, temps `t`,
grilles et intensités reprises de la section correspondante. Depuis le 01.12.2026, la version MultiTracks est active par défaut (`ver: "mt"`, ses sections sont dans `sections`) ;
la structure Planning Center reste dans `versions[0]`.

## Accents (depuis le 01.12.2026)
Dans les fiches Word de Jo, les degrés accentués sont **soulignés**. Dans la bibliothèque, un accent s'écrit
`_` devant le degré (`4 5 _1 _3 _6 _5`) ; l'app les souligne (trait continu pour des accents qui se suivent),
en degrés comme en accords. `python3 accents.py ../../bibliotheque.json` (fiches stagées dans
`/mnt/user-data/uploads/.../Partitions Basse`) recopie les soulignés de chaque ligne de fiche sur la ligne
identique de la bibliothèque.
