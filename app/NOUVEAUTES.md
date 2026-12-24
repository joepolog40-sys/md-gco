# Nouveautés de l'app MD

Une section par version, la plus récente en haut. Le texte de la version publiée s'affiche dans l'app (« Voir les détails » de la mise à jour).
Lignes : « ✨ » = nouveauté, « 🐞 » = correction, « 🔧 » = amélioration.

## 1.21.3
- 🔧 Nouvelle façon de publier les mises à jour. Rien ne change dans l'app.

## 1.21.2
- 🔧 Moteur de l'app remis à jour (Electron 45) : les failles connues de l'ancien sont corrigées.
- 🔧 Sur Mac, il faut maintenant macOS 13 ou plus récent. Avec un Mac plus ancien, garde la version 1.21.1.

## 1.21.1
- 🔧 6/8 : 6 pastilles (3 + 3) qui s'allument avec chaque croche du clic, en live et dans le métronome.
- 🐞 6/8 : en fin de section, la voix compte « 1 2 3 4 5 6 » (elle disait « 1, 2 »).

## 1.21.0
- 🐞 6/8 comme MultiTracks : le BPM est celui de la noire (avant, les 6/8 partaient 1,5× trop vite).
- ✨ 6/8 : le clic joue les 6 croches (le 1 fort, le 4 moyen) et la voix compte « 1 2 3 4 5 6 ».
- 🔧 Les mesures des chants en 6/8 de la bibliothèque sont recalculées (même durée, vraies mesures de 6/8).

## 1.20.6
- 🐞 Réglages → 🌐 Bibliothèque : « Ton nom » est vraiment enregistré (le champ n'était relié à rien).

## 1.20.5
- 🔧 Au démarrage, l'app s'ouvre toujours sur 🗂 Setlists, sur la prochaine setlist (la plus proche à venir).
- 🐞 Réglages → 🌐 Bibliothèque : « Ton nom » est enregistré dès qu'on l'écrit (il se vidait).

## 1.20.4
- 🔧 La touche L sert uniquement à boucler la section : plus de raccourci « Lancer le chant » (▶ Play ou Entrée pour partir).

## 1.20.3
- 🔧 Bibliothèque : le bouton « ＋ Ajouter à la setlist » est retiré. On ajoute les chants depuis la setlist (＋ Ajouter des chants).

## 1.20.2
- 🔧 **Accords : Normal ou Basse** seulement. L'affichage Simplifié est retiré ; le petit bouton passe de l'un à l'autre.

## 1.20.1
- ✨ **3 affichages des accords** avec un seul petit bouton : **Normal** (accords complets), **Simplifié** (accords de base, renversements gardés : C/E reste C/E) et **🎸 Basse** (seulement la note que joue la basse : 1/3 → 3, ou E en accords).

## 1.20.0
- ✨ **Accords complets** : renversements (1/3), sus, 7e, maj7, add9, 2 majeur… sont reconnus et affichés correctement, en degrés comme en accords.
- ✨ **Normal / Simplifié** : petit bouton à côté de « 1 4 5 ⇄ G C D ». Simplifié montre seulement les accords de base. Chacun choisit sur son écran, les musiciens aussi.
- 🐞 2/♯4 s'affiche maintenant D/F♯ (et plus Dm/F♯), et 6m9 ou 1⁹sus4 ne donnent plus d'accord faux.

## 1.19.2
- 🔧 **Standby : une seule touche, Entrée.** Entrée met le chant en Standby et le fait repartir (aussi depuis Panic pour remettre le clic). La touche F ne fait plus rien.
- 🐞 Avec Entrée, le départ « sur l'appui » est maintenant calé sur l'instant exact où tu appuies, comme avec les autres touches.

## 1.19.1
- 🐞 **Mise à jour : un seul téléchargement à la fois.** Cliquer sur « Installer » dans la bande puis dans le popup (ou l'inverse) lançait deux téléchargements en même temps, et l'installeur pouvait s'ouvrir deux fois. Maintenant le 2e clic attend simplement le premier, et le popup ne revient plus pendant le téléchargement.

## 1.19.0
- ✨ **⬇ Exporter un chant** : depuis la bibliothèque, un petit fichier .mdsong (toutes ses versions) à envoyer par WhatsApp ou mail.
- ✨ **⬆︎ Importer un chant** (.mdsong) : il rejoint ta bibliothèque, prêt à publier ; s'il existe déjà, tu choisis : ajouter comme version, remplacer, ou garder les deux.

## 1.18.2
- 🐞 **Guide vocal : les indications MD sont toujours dites.** Avant, une indication nouvelle ou modifiée restait muette pendant le live tant que sa voix n'était pas prête : maintenant la voix de l'ordi la lit en attendant (pareil pour le titre du chant suivant).
- 🐞 Allumer 💬 Indic. MD prépare tout de suite les voix des indications.
- 🔧 Quand une section est refaite (↻1 / boucle) sans les annonces de changement, l'indication est redite.

## 1.18.1
- ✨ **Modifier ou créer une version** : dès que tu changes la structure d'une version existante, l'app demande si tu la modifies ou si tu en fais une nouvelle version (copie nommée), l'originale restant intacte.
- 🔧 **☁️ Publier** toujours en haut du chant de la bibliothèque (✓ Publié quand tout est à jour), et il s'allume dès la première modification.
- ✨ **↺ Original** sur un chant modifié : reprend la version publiée de la bibliothèque (le ⟳ général reste là).
- 🔧 Une nouvelle version ne devient pas la version par défaut : l'originale reste ★ tant que tu ne choisis pas.
- 🐞 ＋ Code accepte aussi une clé de propriétaire entière.

## 1.18.0
- ✨ **Plus de GitHub pour les bibliothèques** : elles sont sur le serveur MD. Créer, publier, partager, retirer un accès, proposer et accepter une correction : tout se fait dans l'app, tout de suite, sans compte ni page qui s'ouvre.
- ✨ **Vraiment privé** : seuls ceux qui ont un code (ou une clé de propriétaire) peuvent lire une bibliothèque.
- ✨ **Co-propriétaires** par code (＋ 👑), **🔑 clé de propriétaire** à garder (Réglages → 🌐), et **Ton nom** pour signer tes suggestions.
- 🔧 Jo : bouton « ↩︎ GitHub » (une seule fois) pour récupérer tes bibliothèques sur le serveur.

## 1.17.0
- ✨ **Accès par personne** : dans 🌐 Explorer → ta bibliothèque, ajoute un nom → un code pour cette personne (copié). 🗑 retire l'accès à une seule personne, sans toucher aux autres. « 👥 Connectés avant » : ceux qui étaient connectés avant le partage.

## 1.16.1
- ✨ **Dé-partager une bibliothèque** (🌐 Explorer → ta bibliothèque) : **↻** nouveau code (l'ancien ne marche plus) ou **🚫** ne plus partager du tout. Chez ceux qui perdent l'accès, la bibliothèque disparaît (leurs setlists restent) et l'app leur propose d'en choisir une autre.

## 1.16.0
- ✨ **Bibliothèques partagées par code** : dans 🌐 Explorer tu ne vois plus que tes bibliothèques, celle où tu es connecté et celles qu'on t'a partagées (＋ Code). Le propriétaire obtient le code avec 🔗 Partager (copié tout seul, à envoyer par WhatsApp).

## 1.15.1
- 🐞 Plus besoin de redémarrer pour voir une nouvelle bibliothèque : 🌐 Explorer relit la liste à chaque ouverture, avec ⟳ et quand tu reviens sur l'app. Après « ＋ Créer » ou « ✎ Fiche », l'app guette la nouvelle bibliothèque et la montre dès qu'elle est prête.
- ✨ **🗑 Supprimer une bibliothèque** : Réglages → 🌐 → ✎ Fiche (seulement celui qui l'a créée ; Gospel Center Oron est protégée).

## 1.15.0
- ✨ **Toujours connecté à une bibliothèque** (la tienne ou celle d'une autre église), nom en haut de 📚 Bibliothèque. Tes setlists piochent seulement dedans. 🌐 Explorer → 🔌 Me connecter pour en changer.
- ✨ **Lecture seule sans autorisation** : seuls les propriétaires et co-propriétaires modifient une bibliothèque. Les autres ajustent leur dimanche dans la setlist, et peuvent ↗ Proposer une correction depuis la feuille MD.
- ✨ **Modifications en attente** (✎ / ＋ À publier) et **☁️ Publier tout** d'un coup. L'import depuis une autre bibliothèque arrive aussi « à publier ».
- 🔧 Tes anciens chants perso ou modifiés sont gardés dans **📦 Mes anciens chants** (🌐 Explorer).

## 1.14.2
- 🐞 Les chants identiques à l'original sont de nouveau ✓ (vert). Depuis la 1.14, le lien vers l'original (🔗) était pris pour une modification et tout passait en ✎.

## 1.14.1
- 🔧 Plus de bouton ❓ ni de carte « Aide », et plus aucune explication dans les Réglages : tout est dans le 📖 Tutoriel.

## 1.14.0
- ✨ **Chaque MD a sa bibliothèque.** 📚 Bibliothèque → **🌐 Explorer** : toutes les bibliothèques en ligne (église, langue, style). Ouvre un chant et **⬇ Importe**-le, entier ou une seule version, dans ta bibliothèque.
- ✨ Un chant importé reste relié à l'original (🔗) : il se met à jour tout seul, ou « L'original a changé » si tu l'as modifié.
- ✨ **Ta bibliothèque en ligne** (Réglages → 🌐, avec un compte GitHub) : ＋ Créer, ✎ Fiche, co-propriétaires, ☁️ Publier. Seuls ses propriétaires la modifient.
- ✨ **↗ Proposer** une correction au propriétaire d'un chant importé ; il la reçoit dans **📬** et l'accepte en un clic.
- 🔧 Une nouvelle installation commence avec une bibliothèque vide. Tes chants actuels restent, reliés à Gospel Center Oron.

## 1.13.0
- ✨ **⌨️ Raccourcis personnalisables** : Réglages → Raccourcis du live. Clique une action, appuie sur la nouvelle touche ; « ↺ Touches d'origine » pour revenir en arrière.
- ✨ **❓ Aide** (bouton en haut de l'accueil et de la feuille MD, ou dans Réglages) : affiche les petites explications. Elles sont cachées par défaut.
- 🔧 Écrans épurés : plus de liste de raccourcis au-dessus du titre ni en bas du panneau live, plus de « (accords) / (Nashville) » à côté de « Grille basse », plus de remarques explicatives dans le live, le standby, le métronome, les setlists, la bibliothèque et les réglages (elles reviennent avec ❓).

## 1.12.4
- 🔧 Métronome : il part **immédiatement**. Le premier clic tombe sur l'appui (dès que tu enfonces le bouton ou la touche Espace, sans attendre le relâchement), et le son est préparé dès que tu ouvres l'onglet.

## 1.12.3
- 🐞 Standby : choisir une section ne change plus les percus. Elles restent celles de la section que tu as quittée jusqu'à la reprise.

## 1.12.2
- 🔧 Boucle ∞ : seulement la touche **L** (Maj+Espace ne fait plus rien). Re-appui sur L = sortir de la boucle.
- 🔧 Les flèches ← → ne changent plus de section en live (ni en standby) : pour aller à une section, clique sa case (ou R / C / P).

## 1.12.1
- 🔧 Saut vers une section (R, C, P…) : le guide ne dit plus « À la fin de la section, on part sur… », juste le nom de la section ; l'écran affiche « ⤳ SAUT → Refrain · dans 2 mes. ».

## 1.12.0
- ✨ Onglet **🥁 Métronome** dans la feuille MD (à côté de Vue d'ensemble) : juste le clic, avec tempo (−/+, barre, tap), mesure, son, accent, dédoublé, volume, et en option un **🎹 pad** dans la tonalité choisie et des **🥁 percus**. Un clic sur un chant reprend son tempo et sa tonalité.
- ✨ Onglet **📖 Tutoriel** sur l'écran d'accueil : « Le live » et « Setlists et chants », pas à pas.
- 🔧 Standby plus pratique : infos sur une seule ligne, ▶ Repartir et ⛔ Panic en premier, et les grilles d'accords en grandes cases (plus jamais coupées).
- 🐞 Impro : le pavé s'ouvre maintenant en haut du panneau (il était caché sous les grilles) et les **chiffres du clavier tapent les degrés** (1–7, B = ♭, / , M, ⌫, Suppr). Avant, la touche 1 recalait le clic au lieu de taper le degré.
- 🔧 Déboucler une section ne fait plus dire « Changement, on part sur… » au guide : la suite est annoncée normalement.

## 1.11.4
- 🐞 Clic et percus vraiment séparés : couper le clic (🔇) ne coupait pas que le clic, les percus s'arrêtaient aussi. Maintenant clic + guide (gauche) et percus + drops (droite) s'allument et se coupent chacun de leur côté.
- ✨ Un seul bouton **⏭ Chant suivant** dans la barre live (touche N, à tout moment) : la page passe au chant suivant, le clic part seul à son tempo et le pad passe dans sa tonalité. Entrée, L ou ▶ Play = départ avec le décompte.
- 🔧 Les boutons « ⤳ Enchaîner » et « ⤳ Suivant en fin de section » (touches G et Maj+G) sont retirés.

## 1.11.3
- 🐞 Clic seul : les percus ne démarrent plus, seul le clic tourne (elles reviennent avec le chant).
- 🔧 Standby et Panic : le pad continue de jouer (et se lance s'il est activé mais pas encore parti).

## 1.11.2
- ✨ Bouton **🔊 Clic seul** dans la barre live, à côté de ▶ Play : le clic démarre seul au tempo du chant. Ensuite ▶ Play (ou L / Entrée) : on finit la mesure, puis le décompte habituel, puis le chant. ■ = arrêter le clic.
- 🔧 Le choix « starter » du décompte est retiré : il est remplacé par le bouton Clic seul.

## 1.11.1
- ✨ « Voir les détails » d'une mise à jour affiche maintenant dans l'app la liste des nouveautés et des corrections (toutes les versions depuis la tienne).
- ✨ (Rappel de la 1.11.0) Départ « starter » : le clic tourne seul avant le chant, Entrée = la 1re section part au prochain 1.
- ✨ (Rappel de la 1.11.0) Relance depuis le standby : la voix annonce la section qui part au prochain 1.

## 1.11.0
- ✨ Départ « starter » : nouveau choix du décompte (2 mes. → 1 mes. → aucun → starter). Le clic tourne seul avant le chant ; Entrée = la 1re section part au prochain 1, X = tout de suite sur ton appui. Réglable aussi par chant, par section et dans les Réglages.
- ✨ Relance depuis le standby (Entrée / F) : la voix annonce quand même la section qui part au prochain 1 (aussi après « Fin du chant » et au départ du starter).
