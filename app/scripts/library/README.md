# Bibliothèque de chants : chaîne de préparation

Ces scripts fabriquent `resources/defaults/bibliotheque.json` (la bibliothèque livrée avec l'app).
On les lance depuis le dossier `app/`, dans cet ordre, à partir d'une copie de la bibliothèque d'origine :

| Étape | Script | Rôle |
|---|---|---|
| 1 | `fiches.py` | lit les fiches Nashville de Jo (grilles par section) |
| 2 | `pc_structures.py` | structures Planning Center (séquence de l'arrangement) ; `PC_DIR` = dossier de l'export PC |
| 3 | `split_repeats.js` | une section répétée = deux sections à la suite (plus de « ×2 ») |
| 4 | `dedupe.py` | enlève les doublons (versions A/B/C = seulement des tonalités) |
| 5 | `ref_structures.py` | chants sans séquence PC : modèle YouTube / version de référence (song map MultiTracks), intensités en arc |

Après une modification : augmenter `version` dans la bibliothèque (l'app met alors à jour les chants que Jo n'a pas modifiés),
puis `npm test` (contrôle de cohérence de la bibliothèque).
