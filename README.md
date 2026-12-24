# App MD : code

Ce dépôt (`md-gco-code`) est **privé**. Le dépôt public `md-gco` contient seulement ce que les autres utilisent : installeurs, pages web et anciennes bibliothèques. **Ne jamais le renommer ni le rendre privé** : les apps installées et les liens des musiciens passent par son adresse.

| Ce qui part vers `md-gco` | Par |
|---|---|
| Installeurs Windows et Mac (Releases) | `.github/workflows/app.yml`, à chaque envoi sur `main` qui touche `app/` |
| `live/`, `admin/`, `index.html`, `mqtt.min.js`, anciennes bibliothèques, `depot-public/README.md` | `.github/workflows/pages.yml` |

Page des musiciens : https://joepolog40-sys.github.io/md-gco/live/

## La clé de publication

Le secret `PUBLICATION_JETON` (Settings → Secrets and variables → Actions) est un jeton GitHub « fine-grained » limité au dépôt `md-gco`, avec « Contents : Read and write ». Il expire au bout d'un an au plus : en créer un nouveau et remplacer le secret avant cette date. Sans lui, rien ne se publie, mais les apps déjà installées continuent de marcher.

Percussions : échantillons VSCO 2 Community Edition (Versilian Studios), domaine public CC0.
