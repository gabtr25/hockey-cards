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
- Déploiement : GitHub Pages via `.github/workflows/deploy.yml` (Settings → Pages → Source : « GitHub Actions »).
- Ajouter un set : Collections → Nouveau set, puis coller la liste « numéro;joueur;équipe;détails » (une carte par ligne, tabulation acceptée).
