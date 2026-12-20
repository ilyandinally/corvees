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

## Ajouter sur l'iPhone

Ouvrir le lien dans **Safari** → bouton **Partager** → **Sur l'écran d'accueil** → Ajouter.
