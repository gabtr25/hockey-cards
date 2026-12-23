# Ma collection

Suivi de collection de cartes de hockey (listes de contrôle, paquets ouverts, doubles, échanges).
Fonctionne hors ligne, données dans le navigateur (IndexedDB), installable comme application.

```bash
npm install
npm run dev      # développement (Réglages → « Charger des données de démo »)
npm test         # Vitest
npm run build    # production dans dist/
```

- Stack : Vite + React + TypeScript + Tailwind, Dexie derrière `src/data/repository.ts`, HashRouter.
- Textes : `src/i18n/fr.ts` (français du Québec, au « tu »).
- Icônes : `npm run icons` (à partir de `assets/icon-artwork.svg`).

- Ajouter un set : Collections → Nouveau set, puis coller la liste « numéro;joueur;équipe;détails » (une carte par ligne, tabulation acceptée).

## Version 1.0.0

- Premier lancement : les sets Tim Hortons 2025-26 sont déjà chargés. Commence par
  **Ajouter mes cartes** (tes cartes déjà en main, sans paquet), puis **Ouvrir un paquet** au fil des achats.
- Les corrections de données des sets fournis (`src/data/presets/`) passent par `PRESET_PATCHES`
  (voir `src/data/presets/index.ts`) : ajouter une ligne (version + 1, sets touchés) à chaque correction.

## Déployer (GitHub Pages)

1. Pousser le dépôt sur GitHub (branche `main`).
2. Une seule fois : **Settings → Pages → Build and deployment → Source : « GitHub Actions »**.
3. Chaque push sur `main` lance `.github/workflows/deploy.yml` (Node 22) : `npm ci`, `npm test`,
   `npm run build`, puis publication de `dist/`. L’adresse apparaît dans l’onglet **Actions**
   (ex. `https://<compte>.github.io/hockey-cards/`).
4. Vérifier en local avant de pousser : `npm run build && npm run preview`.

Les chemins sont relatifs (`base: './'`) et le routage utilise `#/` : aucune configuration de serveur.

## Installer l’application (ordinateur de l’utilisateur)

1. Ouvrir l’adresse publiée dans **Chrome** ou **Edge**.
2. Cliquer sur l’icône d’installation à droite de la barre d’adresse (un petit écran avec une flèche),
   puis **Installer**. Sur Mac avec **Safari** : menu **Fichier → Ajouter au Dock**.
3. L’application s’ouvre dans sa propre fenêtre et fonctionne sans Internet (après un premier chargement).
4. Mises à jour : un bandeau « Nouvelle version disponible » apparaît; cliquer sur **Mettre à jour**
   (jamais pendant la saisie d’un paquet ou de cartes).
5. Sauvegarde : **Réglages → Sauvegarder mes données** de temps en temps (clé USB, courriel).
   Les données restent dans le navigateur de cet ordinateur.

