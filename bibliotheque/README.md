# Bibliothèque partagée de l'app MD

`bibliotheque.json` est la bibliothèque de référence : chaque app MD la relit au démarrage (puis toutes les 6 h, ou avec le bouton ⟳ de l'onglet Bibliothèque).

- Nouveaux chants : ajoutés chez tout le monde.
- Chants corrigés : remplacés, sauf chez ceux qui ont modifié leur copie (la nouvelle référence leur est alors proposée).
- Les setlists ne changent jamais : chaque setlist garde sa propre copie des chants.
- `version` doit augmenter à chaque modification (l'app le fait toute seule quand l'admin publie un chant).
