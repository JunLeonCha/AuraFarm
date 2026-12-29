# Architecture AuraFarm

## Organisation et dépendances

Le dépôt contient deux applications générées par leurs CLI officiels : Angular pour l'interface et NestJS pour l'API REST. PostgreSQL est la source de vérité ; Prisma décrit le schéma et applique des migrations SQL versionnées. Le monolithe modulaire reste déployable en un seul service API.

```mermaid
flowchart LR
  UI[Angular · composants standalone et Signals] --> HTTP[Adaptateur HTTP NestJS · DTO et guards]
  HTTP --> APP[Cas d'utilisation applicatifs]
  APP --> DOMAIN[Domaine · règles pures]
  APP --> PORTS[Ports applicatifs]
  PG[Adaptateur Prisma et PostgreSQL] --> PORTS
  STRIPE[Adaptateur Stripe Checkout] --> PORTS
```

La logique métier doit rester indépendante des composants Angular et des contrôleurs. Les valeurs monétaires sont des centimes entiers ; les quantités, stocks et transitions de commande sont validés côté serveur. Les adaptations HTTP et SQL traduisent les données sans déplacer les invariants dans l'interface.

La frontière par ports concerne le parcours de commande et de paiement : `OrderStore` et `PaymentGateway` n'exposent aucun type Prisma ou Stripe. Les services de catalogue, identité, adresses et panier gardent leur orchestration CRUD près de Prisma dans les modules Nest. Cette organisation est volontairement pragmatique ; il ne s'agit pas d'une séparation intégrale de chaque opération CRUD en plusieurs couches abstraites.

## Contextes métier

| Contexte | Responsabilités |
| --- | --- |
| Identité | Inscription, Argon2id, JWT courts, rotation et révocation des refresh tokens, rôles |
| Catalogue | Catégories, produits publiés, variantes vendables, images et prix |
| Panier | Quantités, panier serveur du client, fusion du panier visiteur plafonnée au stock |
| Vente | Snapshot de commande, adresse historique, montants, stock réservé |
| Paiement | Stripe Checkout test, rapprochement et traitement idempotent des événements signés |
| Exécution | Transitions `PAID → PREPARING → SHIPPED → DELIVERED`, audit |

Le découpage suit un DDD pragmatique : langage métier, règles explicites et frontières fonctionnelles. Il ne nécessite ni microservices, ni bus d'événements distribué, ni repository générique reproduisant chaque méthode Prisma.

Chaque composant Angular conserve trois fichiers séparés : `.ts`, `.html` et `.css`. Les templates et styles inline sont interdits ; les paramètres de génération du CLI maintiennent cette règle. Le test d'architecture racine vérifie l'ensemble des composants et les paramètres des schematics.

## Décisions structurantes

1. **Deux applications indépendantes.** Les dépendances et lockfiles restent séparés. Les scripts racine orchestrent l'installation, les tests et les builds.
2. **Authentification.** L'access token ne vit qu'en mémoire navigateur. Le refresh token opaque voyage dans un cookie HttpOnly et est renouvelé atomiquement. Le serveur vérifie les rôles et l'appartenance des ressources.
3. **Autorité serveur.** Le navigateur transmet une variante, une quantité et une adresse ; les prix et totaux sont relus depuis PostgreSQL.
4. **Stock concurrent.** Le checkout réserve dans une transaction ; les opérations concurrentes ne doivent jamais produire de stock disponible négatif. Les contraintes SQL complètent les validations applicatives.
5. **Paiement.** Une redirection vers la page de succès n'est pas une preuve. Seul un événement Stripe signé et rapproché peut confirmer la commande. Les événements dupliqués et les statuts terminaux ne consomment pas une seconde fois le stock.
6. **Démonstration locale.** Un PostgreSQL 18 réel embarqué est fourni pour les machines sans Docker. Il écoute uniquement sur `127.0.0.1`, persiste dans `.local/postgres` ignoré par Git et conserve le même protocole PostgreSQL que Docker. Ce mode n'est pas destiné à l'hébergement public.
7. **Infrastructure.** Compose sépare DB, migrations, API, frontend SSR et Caddy. PostgreSQL reste privé ; seul le proxy publie un port. L'override de production active les ports TLS et nécessite un domaine configuré, des secrets renouvelés et HTTPS.

## Exécution et configuration

`npm run db:local` lance le PostgreSQL de développement sur le port `54329`. `npm run db:prepare` génère le client Prisma, applique les migrations et exécute le seed. `npm run dev` lance simultanément l'API sur `3000` et Angular sur `4200`.

Pour utiliser PostgreSQL dans Docker avec les applications sur l'hôte :

```sh
docker compose -f compose.yaml -f compose.dev.yaml up -d db
```

Pour tout exécuter dans Docker :

```sh
docker compose up -d --build
docker compose exec api npm run db:seed
```

Dans ce cas, définir `WEB_ORIGIN` et `PUBLIC_APP_URL` sur `http://localhost:8080`. Le réseau interne emploie `db:5432` et `api:3000`, indépendamment des ports de développement.

L'override `compose.production.yaml` requiert Docker Compose 2.24.4 ou ultérieur pour la directive `!override`. Définir un domaine public dans `SITE_ADDRESS`, ajouter ce domaine à la liste `NG_ALLOWED_HOSTS`, configurer les deux origines HTTPS correspondantes et des secrets propres à l'environnement avant de l'utiliser. Caddy gère alors le certificat du domaine configuré. La liste explicite des hôtes protège le SSR Angular contre les en-têtes Host inattendus.

Les clés Stripe sont facultatives pour consulter la boutique. Sans clé de test configurée, l'API refuse explicitement le checkout. Les tests peuvent injecter un adaptateur Stripe déterministe sans créer une fausse confirmation dans l'application.

## Vérification et limites

La matrice et les résultats observés sont consignés dans [VALIDATION.md](VALIDATION.md). Les diagrammes et décisions de ce document ne constituent pas, à eux seuls, une preuve d'exécution des scénarios. Les emails transactionnels, transporteurs, remboursements automatisés et fonctionnalités V2 restent hors périmètre.

Sources : [Playwright — serveurs de test](https://playwright.dev/docs/test-webserver), [PostgreSQL — documentation](https://www.postgresql.org/docs/18/), [Embedded Postgres — dépôt officiel](https://github.com/leinelissen/embedded-postgres).
