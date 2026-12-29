# API AuraFarm

API NestJS 12 générée avec Nest CLI, TypeScript strict, PostgreSQL et Prisma 7. Le guide complet et les captures d'utilisation se trouvent dans le [README racine](../README.md).

## Démarrage local

Prérequis : Node.js 24.15 ou ultérieur dans la branche 24 LTS, npm et PostgreSQL. Copier `.env.example` vers `.env` à la racine. Depuis cette racine :

```sh
npm ci
npm run setup
npm run db:local
```

Conserver PostgreSQL ouvert dans ce terminal. Dans un second terminal à la racine :

```sh
npm run db:prepare
npm run dev
```

L'API écoute sur `http://localhost:3000/api/v1`. Santé : `/api/v1/health`. Documentation OpenAPI : `http://localhost:3000/api/docs`. Angular utilise le proxy local pour éviter de coder l'adresse de l'API dans ses composants.

Sous PowerShell si l'exécution de `npm.ps1` est bloquée, utiliser `npm.cmd` et `npx.cmd`.

## Commandes propres au backend

Depuis `backend/` :

| Commande | Effet |
| --- | --- |
| `npm run start:dev` | Serveur avec recompilation |
| `npm run prisma:generate` | Génération du client Prisma typé |
| `npm run db:migrate` | Application des migrations versionnées |
| `npm run db:seed` | Données de démonstration idempotentes |
| `npm run lint` | Analyse statique |
| `npm test` | Tests unitaires Vitest |
| `npm run test:integration` | Tests HTTP, PostgreSQL et webhooks de test |
| `npm run build` | Compilation de production |
| `npm run start:prod` | Démarrage du build `dist/main.js` |

Les tests d'intégration exigent une base dédiée. Leurs fichiers `*.e2e-spec.ts` sont séparés des tests unitaires `*.spec.ts` ; un passage des tests unitaires ne valide pas les transactions SQL.

## Contrat et architecture

Le [contrat API](API_CONTRACT.md) décrit les payloads, filtres et réponses attendus par Angular. Les prix sont des centimes EUR, les contrôleurs valident des DTO et les routes privées vérifient le rôle ou le propriétaire côté serveur.

Le domaine pur réside dans `src/domain/`. Les ports de commande et paiement sont dans `src/application/` ; Prisma et Stripe fournissent leurs adaptations. Le découpage et ses limites sont décrits dans [l'architecture](../docs/ARCHITECTURE.md). Le contrôle `npm run test:architecture` à la racine protège les dépendances du domaine et des ports.

Le seed fournit `admin@aura.local` / `AuraAdmin2026!` et `camille@aura.local` / `AuraClient2026!`, exclusivement pour la démonstration locale. Sans `STRIPE_SECRET_KEY` de test, le checkout est refusé explicitement. Une page de retour navigateur ne confirme jamais un paiement ; seul le webhook signé le fait.
