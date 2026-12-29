# AuraFarm — consignes de réalisation

## Objectif et sources

Livrer le MVP de boutique de bijoux décrit dans `docs/SPECIFICATIONS_FONCTIONNELLES.md`, `docs/SPECIFICATIONS_TECHNIQUES.md` et `docs/COMMANDES_CLI.md`. Lire ces documents et les instructions du dépôt avant toute modification. L'interface et la documentation sont en français ; la devise est EUR. Les fonctionnalités V2 restent hors périmètre.

## Génération et versions

- Utiliser les CLI officiels : Angular CLI pour les composants, services, guards et intercepteurs ; Nest CLI pour modules, contrôleurs, services, guards, filtres et décorateurs ; Prisma CLI pour génération et migrations.
- Compléter les fichiers générés et leurs tests. Les objets de domaine purs, ports, adaptateurs, configurations, scripts et documents peuvent être écrits directement.
- Angular 22, NestJS, Prisma ORM 7 avec adaptateur PostgreSQL, TypeScript strict, Node.js 24 LTS compatible. Épingler les dépendances dans les lockfiles ; ne pas suivre aveuglément `latest` pour Prisma.
- Sous PowerShell avec politique d'exécution restrictive, utiliser `npm.cmd` et `npx.cmd`.
- Chaque composant Angular possède ses fichiers `.ts`, `.html` et `.css` séparés, ainsi que son `.spec.ts`. Générer avec `--style=css --inline-template=false --inline-style=false` et utiliser `templateUrl` / `styleUrl`. Ne pas placer de template ou de styles inline dans les composants ; conserver ces choix par défaut dans `angular.json`.

## Architecture et DDD

- Monolithe modulaire, contextes catalogue, identité, panier, commande, paiement et inventaire. Ne pas introduire de microservices.
- Le domaine contient les règles pures et le vocabulaire métier. Il ne dépend ni de Nest, ni de Prisma, ni de HTTP ou Stripe.
- Les cas d'utilisation orchestrent règles, transactions et ports. Les adaptateurs implémentent persistance PostgreSQL et paiement Stripe. Les contrôleurs valident et délèguent.
- Conserver des frontières explicites et des abstractions utiles ; éviter les couches qui ne font que recopier une méthode.
- Angular : composants standalone, routes lazy, Signals, services HTTP et formulaires validés. PostgreSQL reste la source de vérité.

## Invariants obligatoires

- Montants entiers en centimes, calculés côté serveur ; snapshots de prix et d'adresse immuables dans les commandes.
- Stock disponible = physique − réservé. Réservation atomique transactionnelle ; aucun stock négatif, double paiement ou double décrément.
- Seul un webhook Stripe signé et rapproché avec session, commande, montant et devise peut confirmer le paiement. La redirection et l'administration ne peuvent pas confirmer un paiement.
- Idempotence persistante des événements et tentatives de checkout. Réconciliation avec Stripe avant libération d'une réservation expirée ou ambiguë.
- Transitions logistiques : `PAID → PREPARING → SHIPPED → DELIVERED`. Aucun envoi de commande impayée.
- Ownership serveur des adresses, paniers et commandes ; permissions ADMIN sur toutes les routes de gestion.
- Argon2id, JWT d'accès court en mémoire, refresh opaque haché en base, cookie HttpOnly avec rotation et contrôle d'origine. Aucun token sensible dans localStorage.
- DTO stricts, limites de quantité/pagination, refus des propriétés inconnues, erreurs non sensibles, limitation des tentatives.
- Aucune clé réelle dans les sources. Paiement Stripe test uniquement pour cette démonstration ; absence de configuration signalée clairement.

## Qualité et preuve

La direction AuraFarm privilégie des formes douces, organiques et arrondies, des surfaces aérées et une palette ivoire/rosée. Respecter [le design system](docs/DESIGN_SYSTEM.md). Aucun carrousel façon bandeau, ruban de texte défilant ou rail horizontal pour les bijoux. Le studio présente une grille et des choix réels de produit, variante et panier. Anime.js reste discret, accessible et compatible avec la réduction des animations.

- Tests unitaires des règles métier et de l'état frontend, intégration sur un vrai PostgreSQL, tests HTTP des permissions et validations, E2E navigateur du parcours principal.
- Couvrir concurrence dernière unité, doublon de webhook, signature/montant invalides, ordre d'événements, expiration, échec Stripe, IDOR et escalade de rôle.
- Exécuter les builds, contrôles de types, lint et tests adaptés ; corriger les échecs. Ne jamais annoncer un contrôle réussi s'il n'a pas été exécuté.
- Préserver les tests utiles des CLI. Les doubles de paiement sont limités aux tests et explicitement identifiés.
- Vérifier les écrans desktop et mobile, clavier, états vide/chargement/erreur ; capturer uniquement l'application réellement exécutée.
- Documenter honnêtement les limites externes (Docker arrêté, clés Stripe absentes, accès réseau) et distinguer une intégration simulée d'un paiement Stripe test réel.

## Livraison

Maintenir les commandes reproductibles, `.env.example`, migrations, seed idempotent, Docker Compose et CI. Aucun déploiement commercial ni texte juridique inventé. Terminer le code et la vérification, puis réécrire **en dernier** le `README.md` avec démarrage, comptes de démonstration, architecture, commandes réellement disponibles et guide illustré. Ne pas affirmer que le MVP est entièrement validé si un critère d'acceptation reste sans preuve.
