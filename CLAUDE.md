# App MD — consignes pour Claude Code

**Toujours répondre à Jo en français.** Jo est bassiste et batteur worship au Gospel Center Oron (et à l'AIMG), et MD (directeur musical). Il développe avec Claude l'app ordi **MD** (Electron, Mac + Windows). Tout ce qui concerne la direction musicale se fait dans cette app. L'ancienne feuille HTML du 29 novembre 2026 (`index.html` à la racine) est une archive : ne pas la modifier.

**Deux dépôts** : le code est dans `md-gco-code` (privé) ; `md-gco` (public) reçoit les installeurs et les pages web, copiés par les workflows `app.yml` et `pages.yml`. Ne jamais renommer `md-gco`, le rendre privé, ni y mettre du code ou un fichier à la main. Voir README.md.

## Où est quoi
- `app/` : l'app Electron
  - `src/main` : processus principal (index, config, store, ipc, server, libs, transfer, import-format, updater, versions…)
  - `src/preload/index.js` : pont `window.API`
  - `src/renderer/home` : accueil (Setlists, Bibliothèque, Réglages, 📖 Tutoriel), modules ES
  - `sheet/src` (head.html, body.html, css/, js/NN-*.js) : feuille MD et page musiciens, assemblées par `scripts/build-sheet.js` en un seul bloc `{…}`
  - `test/` : `npm test` doit passer (60+ tests)
  - `NOUVEAUTES.md` : notes de version affichées dans l'app
- `live/index.html` : page musiciens (GitHub Pages) https://joepolog40-sys.github.io/md-gco/live/ — mode répétition, repasse en live quand le MD lance la louange.
- `server/worker.js` : serveur des bibliothèques (Cloudflare Worker `md-bibliotheques` + base D1, binding `DB`), URL `https://md-bibliotheques.jonathanmartin-prof.workers.dev` (`SRV` dans `app/src/main/config.js`). Tests : `server/worker.test.mjs`, `app/test/serveur-app.test.mjs`. Le Worker crée ses tables tout seul. Mise en ligne : tableau de bord Cloudflare (éditeur du Worker → Deploy) ; `serveur.yml` = lancement manuel seulement, aucun secret dans le dépôt.
- `admin/index.html` : 🛡 page admin master de Jo (https://joepolog40-sys.github.io/md-gco/admin/), route serveur `admin` protégée par la clé master (seule son empreinte `MASTER_H` est dans worker.js ; la clé est chez Jo, hors du dépôt). Bloquer/débloquer un code, changer son rôle, donner un code, geler une bibliothèque (lecture seule / fermée), journal (`log`) et anciennes versions des chants (`hist`) avec ↩ Restaurer.
- `bibliotheques/` (index.json, claims.json) et `bibliotheque/bibliotheque.json` : anciennes bibliothèques GitHub, reprises par le serveur à la première lecture. Copiées dans `md-gco`, où les anciennes versions de l'app les lisent encore. Les demandes par issue GitHub ne sont plus traitées.

## Livrer une version (à chaque fois)
1. Monter `version` dans `app/package.json`, `VER` dans `app/sheet/src/js/16-musicians-sync.js`, `TUTO_VERSION` dans `app/src/renderer/home/js/tuto.js` (= version de package.json, sinon le test échoue).
2. Ajouter en haut de `app/NOUVEAUTES.md` une section `## x.y.z` avec des lignes `- ✨` nouveauté / `- 🐞` correction / `- 🔧` amélioration, en français simple.
3. **Mettre à jour le tutoriel** (`tuto.js`) dès qu'un bouton, une touche ou un écran change.
4. Dans `app/` : `npm run build`, `npm run build:live` (sinon /live garde l'ancien VER), `npm test`.
5. Commit, `git pull --rebase` (la bibliothèque bouge souvent), push sur `main`.
6. Vérifier : workflow « Installeurs app MD » réussi ; Release `app-vN` dans `md-gco`, avec les 3 fichiers (`MD.Setup.x.y.z.exe`, `MD-x.y.z-win.zip`, `MD-x.y.z-universal.dmg`) ; workflow « Pages web » réussi et page /live en ligne avec le nouveau `VER`. Donner à Jo le numéro de version de l'app.

## Règles
- **Aucun texte d'explication dans les écrans** (ni sous les boutons, ni dans les Réglages, ni liste de raccourcis) : la personne lit le 📖 Tutoriel. Libellés courts, icônes. Toute nouveauté s'explique dans `tuto.js`.
- Ne jamais écrire la clé MD (`site-config.json`), une clé de bibliothèque (`O-…`) ni un jeton en clair dans un fichier poussé sur GitHub. Le serveur ne stocke que des empreintes SHA-256.
- Ne pas accepter de licence ou de conditions à la place de Jo.
- **6/8 comme MultiTracks** : le BPM est celui de la noire (noire pointée = BPM × 2/3) ; une mesure de 6/8 = 3 noires (`b2p`/`QF` dans la feuille, `QPB` dans l'accueil et les outils de relevé). Clic sur les 6 croches (1 fort, 4 moyen), décompte vocal 1 à 6.
- Mesures des sections : la song map MultiTracks d'abord, sinon un calcul à partir de la durée. Intensités : suggestions d'arc (Jo : « laisse comme ça »).
- Bug ou remarque de Jo : corriger, livrer, puis mettre à jour ce fichier si une règle ou un fonctionnement change.

## Repères techniques
- Bibliothèques : chaque MD est connecté à une seule bibliothèque (Réglages → 🌐). Propriétaire = clé `O-` + 24 caractères ; accès par personne = codes `XXXX-XXXX` (lecteur ou co-propriétaire 👑), retirables un par un. Les setlists ont leur propre copie des chants et ne changent jamais.
- Chant de la bibliothèque : ☁️ Publier, ↺ Original (reprend le chant publié), ⬇ Exporter (.mdsong). Avant de modifier la structure d'une version existante : fenêtre « Modifier cette version / Nouvelle version / Annuler ».
- Guide vocal : voix Piper pré-générées ; une indication pas encore prête est lue par la voix du système (`speakTxt`), jamais de génération pendant le live (ça bloquerait le clic).
- Tester la feuille : insérer `window.__T={…}` juste avant le `}` final du bloc (après `idleDraw();`). Tester l'accueil : le servir en http avec un faux `window.API` (`API.lib` est synchrone).
- Réglages de Jo sur son PC : `%APPDATA%\MD\MD\` (bibliotheques.json contient sa clé : ne jamais l'afficher).
