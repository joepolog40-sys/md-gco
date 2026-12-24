# App MD

Application de bureau (Mac + Windows) du MD du Gospel Center Oron : setlists, bibliothèque de chants,
feuille MD avec live (clic, guide vocal, percus, pad) et synchronisation des musiciens sur leur téléphone.

## Commandes

| Commande | Rôle |
|---|---|
| `npm install` | installe Electron et l'outil d'installeurs |
| `npm start` | assemble la feuille puis lance l'app |
| `npm test` | tests automatiques (stockage, mises à jour, import, contenu livré) |
| `npm run build` | assemble la feuille MD → `src/renderer/sheet/sheet.html` |
| `npm run build:live` | idem + page musiciens → `../live/index.html` |
| `npm run dist:win` / `dist:mac` | installeurs (faits automatiquement par GitHub à chaque envoi) |

## Organisation

```
app/
├─ src/
│  ├─ main/                 processus principal (Node / Electron)
│  │  ├─ index.js           démarrage : stockage, fenêtre, canaux
│  │  ├─ config.js          adresses et réglages fixes (+ variables de test)
│  │  ├─ store.js           dossier « MD » : bibliothèque, setlists, sauvegardes, corbeille
│  │  ├─ library.js         règles pures : mise à jour de la bibliothèque, tri des setlists
│  │  ├─ windows.js         fenêtre : accueil ou feuille, liens externes vers le navigateur
│  │  ├─ ipc.js             tous les canaux page ↔ app, au même endroit
│  │  ├─ transfer.js        import / export de fichiers (fenêtres Ouvrir / Enregistrer)
│  │  ├─ import-format.js   reconnaissance des fichiers importés (pur)
│  │  ├─ updater.js         vérification et installation des mises à jour (GitHub Releases)
│  │  ├─ versions.js        comparaison de versions, choix de l'installeur (pur)
│  │  └─ fsx.js             lecture JSON tolérante, écriture atomique
│  ├─ preload/index.js      pont sécurisé : seules ces fonctions sont visibles des pages
│  └─ renderer/
│     ├─ home/              accueil (modules ES)
│     │  ├─ index.html, styles.css
│     │  └─ js/  main · core · setlists · picker · library · arc · importer · updates
│     └─ sheet/sheet.html   feuille MD assemblée (générée, non versionnée)
├─ sheet/                   sources de la feuille MD (partagées app + page musiciens)
│  ├─ src/head.html, body.html, css/
│  ├─ src/js/NN-*.js        27 modules, assemblés dans l'ordre de leur numéro
│  └─ assets/               sons (percus, pad, voix du guide), bibliothèque MQTT
├─ resources/defaults/      bibliothèque livrée + setlist d'exemple
├─ scripts/
│  ├─ build-sheet.js        assemblage de la feuille
│  └─ library/              préparation de la bibliothèque (voir son README)
├─ test/                    tests `node --test`
└─ build/icon.png
```

## Principes

- **Sécurité** : `contextIsolation`, aucune API Node dans les pages ; liens web ouverts dans le navigateur.
  La clé MD reste dans le dossier de données de l'ordinateur : seule son empreinte va dans la feuille (testé).
- **Données** : tout est en JSON dans le dossier « MD » des données de l'app ; écriture atomique,
  sauvegarde complète chaque jour (30 jours), setlists supprimées → corbeille.
- **Mises à jour de la bibliothèque** : on augmente `version` ; les chants modifiés par Jo (`edited`) ne sont jamais écrasés.
- **Feuille MD** : un seul code pour l'app et la page musiciens (`/live`). `const VER` (dans `16-musicians-sync.js`)
  augmente à chaque livraison : les pages musiciens ouvertes se rechargent seules.
- **Livraison** : chaque envoi sur GitHub lance les tests, puis fabrique les installeurs et publie une Release ;
  l'app la détecte (bouton ⟳ Mises à jour). La Release est créée dans le dépôt public `md-gco`, voir le README à la racine.

## Tests manuels avec un dossier jetable

`MD_DATA_DIR=/tmp/md-test MD_MQTT=ws://127.0.0.1:9001 npm start` (relais local), `MD_UPD_URL=…` (faux serveur de versions).
