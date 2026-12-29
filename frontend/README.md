# Interface AuraFarm

Boutique Angular 22 générée avec Angular CLI, TypeScript strict, composants standalone, Signals et routes chargées à la demande. Chaque composant sépare `.ts`, `.html` et `.css`. Le guide complet et les captures d'utilisation se trouvent dans le [README racine](../README.md).

L'identité visuelle, les interactions et les animations Anime.js sont décrites dans le [design system](../docs/DESIGN_SYSTEM.md). Les animations respectent la préférence système de mouvement réduit.

## Démarrage

Utiliser Node.js 24.15 ou ultérieur dans la branche 24 LTS et installer le dépôt depuis la racine :

```sh
npm ci
npm run setup
```

Copier `.env.example` vers `.env` à la racine. Démarrer PostgreSQL dans un terminal avec `npm run db:local`. Depuis un autre terminal à la racine :

```sh
npm run db:prepare
npm run dev
```

La boutique est accessible sur `http://localhost:4200`. L'API NestJS doit tourner sur `3000` ; le proxy Angular transmet les appels `/api` au backend. Sous PowerShell, utiliser `npm.cmd` et `npx.cmd` si les scripts `.ps1` sont bloqués.

## Commandes propres au frontend

Depuis `frontend/` :

| Commande | Effet |
| --- | --- |
| `npm start` | Serveur Angular avec proxy API |
| `npm test -- --watch=false` | Tests unitaires Angular |
| `npm run lint` | Analyse ESLint TypeScript et templates Angular |
| `npm run build` | Build Angular de production, assets et serveur SSR |
| `npm run serve:ssr:frontend` | Serveur du build SSR sur le port `4000` par défaut |

Les parcours navigateur se lancent depuis la racine avec `npm run test:e2e`. Installer Chromium au préalable avec `npx playwright install chromium`.

## Parcours

- `/` : accueil ; `/catalogue` : recherche, filtres et tri ; `/bijoux/:slug` : choix de variante.
- `/panier` : panier visiteur persistant puis panier serveur après connexion.
- `/connexion`, `/inscription`, `/compte` : authentification, adresses et historique.
- `/commande` : adresse et récapitulatif avant Stripe Checkout test.
- `/admin`, `/admin/produits`, `/admin/commandes` : administration réservée au rôle `ADMIN`.

L'access token reste en mémoire ; seul le panier visiteur utilise le stockage local. Les guards Angular orientent la navigation, tandis que NestJS garantit les permissions. Le [contrat API](../backend/API_CONTRACT.md) décrit les données échangées.

Le rendu SSR utilise `API_BASE_URL` côté serveur, par exemple `http://api:3000/api/v1` dans Compose. Le navigateur conserve des URL relatives `/api/v1`. Les pages de paiement affichent le statut provenant de l'API et ne marquent jamais une commande comme payée.
