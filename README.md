# Corvées de la maison

Petite appli web (une page HTML) qui répartit les corvées entre Papa, Maman, Ilyan et Ines.

- Tirage au sort chaque lundi, identique sur tous les téléphones (calculé à partir du numéro de la semaine).
- Charge équilibrée, jamais la même corvée deux semaines de suite.
- Cases cochées et réglages enregistrés sur chaque téléphone.

## Modifier les corvées, les personnes, les jours

Tout est en haut du `<script>` de `index.html`, dans `CONFIG`.
Ne pas changer `epoch` ni `seed`, sinon tout le planning est retiré au sort.

## Mettre en ligne (GitHub Pages)

1. Sur github.com → **New repository** → nom `corvees`, **Public** → Create.
2. **uploading an existing file** → glisser tous les fichiers de ce dossier → **Commit changes**.
3. **Settings → Pages** → Source : *Deploy from a branch*, Branch : `main` / `(root)` → Save.
4. Une minute plus tard : https://ilyandinally.github.io/corvees/

## Base partagée (Firebase)

- Projet Firebase `corvees-maison`, Realtime Database (europe-west1). Config dans `CONFIG.firebase`.
- Règles de sécurité : `database.rules.json` (à recoller dans Firebase → Realtime Database → Règles si on les change).
- Chaque téléphone entre une fois le **code famille** dans Réglages → Famille connectée. Le code n'est jamais écrit dans le dépôt.
- Partagé : cases cochées et profil de chacun (prénom, couleur, avatar). Le reste de la personnalisation (fond, thème, verre…) reste sur chaque téléphone.

## Notifications

- `notifs.js` est lancé toutes les 5 minutes par GitHub Actions (`.github/workflows/notifs.yml`), à l'heure de Paris.
  Il relit le tirage directement dans `index.html` (blocs `// <logique>`), lit la base Firebase et envoie :
  - 18 h : ce qu'il reste à faire aujourd'hui (lave-vaisselle, lessive, sacs, bac la veille des ramassages) ;
  - lundi 8 h : les corvées de la semaine ;
  - « tu peux commencer » quand la corvée d'avant est faite (`ready` dans `CONFIG` : sèche-linge → repassage, aspirateur → serpillière).
- Secrets du dépôt (Settings → Secrets and variables → Actions) : `VAPID_PRIVATE_KEY` et `FAMILY_CODE`. La clé publique est dans `CONFIG.vapidPublicKey`.
- Test : Actions → Notifications → **Run workflow** envoie une notification de test à tous les téléphones abonnés.
- `sw.js` affiche les notifications sur le téléphone. Chacun les active dans Réglages → Notifications (iPhone : iOS 16.4+, appli ouverte depuis l'écran d'accueil).
- Tests en local : `DRY=1 DATA_FILE=donnees.json NOW=2026-12-21T18:05 node notifs.js`.

## Ajouter sur l'iPhone

Ouvrir le lien dans **Safari** → bouton **Partager** → **Sur l'écran d'accueil** → Ajouter.
