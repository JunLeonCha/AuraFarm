# AuraFarm — l’éclat se cultive

AuraFarm est une boutique de bijoux fictive conçue pour explorer un parcours e-commerce complet : catalogue, variantes, panier, comptes clients, commandes et administration. Son identité visuelle associe une direction éditoriale à des interactions et animations **Anime.js**.

![Accueil de la boutique AuraFarm](docs/screenshots/01-accueil.png)

La boutique utilise **Angular 22**, **NestJS 12**, **PostgreSQL**, **Prisma 7** et **Stripe Checkout en mode test**. Les bijoux et comptes chargés par défaut sont des données de démonstration. Les photographies actuelles pourront être remplacées par des visuels avec des modèles lorsque ceux-ci seront disponibles.

## Démarrer en local

Prérequis : **Node.js 24 LTS à partir de 24.15**, npm et une connexion Internet pour installer les dépendances. Le projet fournit un vrai PostgreSQL local pour le développement ; Docker est facultatif.

Les commandes suivantes utilisent PowerShell sous Windows. Si `npm` fonctionne directement sur votre machine, `npm` peut remplacer `npm.cmd`.

**Terminal 1 — installation et base de données**

```powershell
cd C:\Project\web\AuraFarm
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run setup
npm.cmd run db:local
```

Laisser ce terminal ouvert : PostgreSQL écoute sur `127.0.0.1:54329`. Si le fichier `.env` existe déjà, conserver vos réglages et ne pas le recopier par-dessus.

**Terminal 2 — préparation et lancement**

```powershell
cd C:\Project\web\AuraFarm
npm.cmd run db:prepare
npm.cmd run dev
```

La commande `db:prepare` génère le client Prisma, applique les migrations et ajoute les données de démonstration. Ouvrir ensuite **http://localhost:4200**. L'API est disponible sur `http://localhost:3000/api/v1` et sa documentation sur `http://localhost:3000/api/docs`.

Pour les démarrages suivants, lancer `npm.cmd run db:local` dans un terminal puis `npm.cmd run dev` dans un autre. Les données locales persistent dans `.local/postgres` ; le seed préserve les données existantes.

## Comptes de démonstration

| Rôle | Adresse | Mot de passe |
| --- | --- | --- |
| Client | `camille@aura.local` | `AuraClient2026!` |
| Administrateur | `admin@aura.local` | `AuraAdmin2026!` |

Ces identifiants servent uniquement au développement local. Le seed crée les comptes manquants sans réinitialiser le mot de passe d'un compte existant.

## Utiliser la boutique

1. Depuis l'accueil, cliquer sur **Explorer la collection**. La section **Votre aura du jour** propose aussi trois ambiances ; chacune mène vers une catégorie du catalogue.
2. Rechercher ou filtrer les bijoux, ouvrir une fiche, sélectionner une variante disponible et l'ajouter au panier.
3. Ouvrir le panier, ajuster les quantités puis créer un compte ou se connecter. Le panier visiteur est fusionné avec celui du compte.
4. Renseigner une adresse et vérifier le récapitulatif avant de poursuivre vers Stripe. Le montant est recalculé par le serveur.
5. Dans **Mon compte**, retrouver les adresses et les commandes. Avec le compte administrateur, ouvrir **Administration** pour gérer catégories, produits, variantes, stocks et commandes.

![Choix interactif de l'aura](docs/screenshots/11-inspiration.png)

![Catalogue et filtres](docs/screenshots/02-catalogue.png)

![Récapitulatif de commande](docs/screenshots/06-commande.png)

![Gestion des produits](docs/screenshots/08-administration.png)

Le [guide d'utilisation illustré](docs/UTILISATION.md) détaille chaque étape avec les captures de la fiche produit, du panier, de la connexion, des adresses, de l'administration et de la version mobile.

## Paiement Stripe en mode test

Le catalogue, les comptes et le panier fonctionnent sans clé Stripe. Pour ouvrir le paiement hébergé :

1. Renseigner votre clé secrète **de test** `STRIPE_SECRET_KEY=sk_test_...` dans le `.env` racine.
2. Installer et connecter le Stripe CLI, puis lancer dans un autre terminal :

   ```powershell
   stripe listen --forward-to localhost:3000/api/v1/webhooks/stripe
   ```

3. Copier le secret `whsec_...` fourni par cette commande dans `STRIPE_WEBHOOK_SECRET` du `.env`, puis redémarrer l'API avec `npm.cmd run dev`.
4. Passer une commande depuis la boutique et utiliser une carte de test Stripe. Le serveur vérifie la signature du webhook, la session, le montant et la devise avant de confirmer le paiement.

La page de retour est informative : elle ne rend pas une commande payée à elle seule. Les tests automatisés couvrent les webhooks signés, les événements dupliqués, les réservations et les échecs simulés. **Un paiement sur le service Stripe hébergé n'a pas été exécuté ici**, faute de clés de test ; il reste à valider avec votre compte Stripe. Les clés réelles ne doivent pas être ajoutées au dépôt.

## Identité visuelle et animations

La palette vert forêt, sauge et crème, la typographie et les règles d'interaction sont décrites dans le [design system](docs/DESIGN_SYSTEM.md). Anime.js anime l'entrée de l'accueil, les révélations au défilement, le ruban, le sceau et les réactions au pointeur. L'expérience **Votre aura du jour** permet de changer d'ambiance et d'accéder à une collection.

Le réglage système `prefers-reduced-motion` désactive ces mouvements, y compris s'il change pendant la visite. Les contenus et les commandes restent accessibles au clavier. Les photographies de démonstration et leurs sources sont listées dans [ASSETS.md](docs/ASSETS.md).

## Architecture et génération

```text
frontend/       Angular : composants, templates HTML et styles CSS séparés
backend/        API NestJS, domaine, ports de commande/paiement et adaptateurs
backend/prisma/ Schéma, migration PostgreSQL et données de démonstration
infra/          Images et configuration du proxy pour Docker Compose
docs/           Spécifications, design system, validation et captures
```

Le domaine regroupe les règles pures de montants, de stock et de transition de commande. Le parcours commande/paiement utilise des ports et des adaptateurs ; les autres services CRUD restent proches de Prisma. PostgreSQL garantit les contraintes et les réservations transactionnelles. Les prix sont stockés en centimes, les commandes conservent leurs snapshots et les contrôles de rôle et de propriété sont effectués côté serveur. Voir [ARCHITECTURE.md](docs/ARCHITECTURE.md).

Les 16 composants Angular ont été générés avec le CLI et disposent chacun d'un `.ts`, d'un `.html`, d'un `.css` et d'un test. Pour en créer un nouveau :

```powershell
cd frontend
npx.cmd ng generate component features/exemple/exemple --style=css --inline-template=false --inline-style=false
```

Utiliser aussi les générateurs Nest pour les structures qu'ils prennent en charge. Les commandes et conventions sont détaillées dans [COMMANDES_CLI.md](docs/COMMANDES_CLI.md). Les documents `AGENT.md`, `AGENTS.md` et `Claude.md` regroupent les consignes de travail.

## Vérifications

Depuis la racine, avec la base de développement démarrée :

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run test:integration
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

`npm.cmd run verify` regroupe lint, tests unitaires et builds. Les tests d'intégration utilisent PostgreSQL ; les tests navigateur utilisent le catalogue de démonstration et Chromium. `npm.cmd run docs:screenshots` recrée les captures avec les serveurs démarrés.

La dernière recette a validé **63 tests unitaires backend**, **47 tests unitaires frontend**, **4 contrôles d'architecture**, **24 tests d'intégration**, ainsi que **16 scénarios navigateur desktop/mobile** et **2 contrôles supplémentaires** du changement de préférence de mouvement. Les résultats et leurs limites figurent dans [VALIDATION.md](docs/VALIDATION.md).

Docker Compose est également fourni (`compose.yaml`, `compose.dev.yaml`, `compose.production.yaml`). Ses configurations ont été vérifiées, mais les images et conteneurs n'ont pas été exécutés dans cet environnement car le moteur Docker était arrêté. Voir les commandes et réglages dans [ARCHITECTURE.md](docs/ARCHITECTURE.md).
