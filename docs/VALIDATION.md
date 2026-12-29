# Validation AuraFarm

Recette du **4 novembre 2026**, sur les applications réellement exécutées.

| Vérification | Résultat observé |
| --- | --- |
| Backend | **63 tests unitaires réussis** ; lint et build réussis |
| Angular | **60 tests unitaires réussis**, 26 fichiers ; lint et contrôle des types réussis |
| Architecture | **4 contrôles réussis** : domaine pur, ports indépendants, fichiers TS/HTML/CSS séparés et réglages Angular CLI |
| Production | Builds Nest et Angular SSR réussis ; budget CSS respecté sans avertissement sur la nouvelle interface |
| Intégration Docker / PostgreSQL | **24 tests réussis**, 2 fichiers, dans une base temporaire isolée |
| HTTP via Caddy / Docker | **25 contrôles réussis**, rejoués après reconstruction du frontend |
| Navigateur desktop et mobile | **28 scénarios réussis en un passage**, 55,4 s, sur Angular4200/API3000/PostgreSQL réel |

Les tests navigateur n'interceptent pas les réponses de l'API. Le projet mobile utilise Chromium avec l'émulation iPhone 13 ; ce résultat n'atteste pas un passage sur un iPhone physique ou Safari.

## Parcours navigateur

Les 14 scénarios sont exécutés chacun sur desktop et mobile :

- Recherche, filtres, URL du catalogue et état vide.
- Panier visiteur persistant, fusion à la connexion et restauration de session ; cookie refresh HttpOnly et aucun access token dans localStorage.
- Mot de passe invalide et accès administrateur refusé au visiteur.
- Connexion administrateur et accès aux écrans de gestion.
- Accueil sans débordement et page 404.
- Changement manuel du visuel de l'accueil et accès au studio avec focus.
- Choix d'un vrai produit et d'une variante dans le studio, prix correspondant et ajout réel au panier persistant.
- Curseur au clavier, rotation bornée à ±24°, glisser souris et défilement tactile vertical préservé.
- Parallaxe liée au défilement.
- Mouvement réduit dès le chargement, sans perdre les commandes.
- Changement de préférence de mouvement en cours de visite, nettoyage puis navigation sans erreur.
- Navigation depuis le pied de page et restauration de position au retour arrière.
- Recherche depuis la navbar et fermeture du menu mobile après navigation.
- Affichage à 320, 390, 768 et 1440 px, sans débordement ni chevauchement du logo et des actions.

Le test de retour arrière a révélé une restauration avant le chargement des produits. Le resolver Angular de l'accueil attend maintenant le catalogue avant l'activation : le layout est complet au moment où le routeur rétablit le scroll. Deux tests de navigation vérifient l'attente des données et la conservation d'une page avec réessai en cas d'erreur. La recette navigateur complète a ensuite réussi.

## Invariants de commerce

Les tests unitaires et d'intégration couvrent les montants en centimes, quantités, transitions logistiques, permissions et ownership, snapshots, stock concurrent, réservations, idempotence et erreurs de checkout, signatures et doublons de webhooks, rapprochement des montants et expirations.

Les tests de paiement remplacent **l'appel réseau Stripe uniquement** par une passerelle de test. HTTP, PostgreSQL et la vérification cryptographique des signatures sont réels. **Aucun paiement sur Stripe Checkout hébergé n'a été effectué**, faute de clés de test configurées. Le déploiement public HTTPS et une exécution GitHub Actions ne sont pas attestés par cette recette locale.

## Reproduire

Après installation des dépendances avec `npm.cmd ci` et `npm.cmd run setup` :

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Les tests d'architecture sont inclus dans `npm test`. La base locale doit tourner pour `npm.cmd run test:integration` ; cette commande applique les migrations avant les tests. Utiliser une base de développement ou le projet Docker temporaire, jamais une base de production.

Avec la boutique Docker déjà disponible et seedée sur8080 :

```powershell
npx.cmd playwright install chromium
$env:E2E_EXTERNAL_SERVER = '1'
$env:E2E_BASE_URL = 'http://localhost:8080'
npm.cmd run test:e2e
node scripts/docker-smoke.mjs
npm.cmd run docs:screenshots
node scripts/capture-motion.mjs
```

Les commandes Docker, versions réellement exécutées, healthchecks et résultats d'intégration isolée figurent dans [DOCKER_VALIDATION.md](DOCKER_VALIDATION.md). La stack `aura-qa` conserve ses données ; la base des tests d'intégration utilise un conteneur séparé en `tmpfs`.

Les captures et leur manifeste sont dans `docs/screenshots/`. La vidéo et son manifeste sont dans `docs/videos/`. Ils montrent l'application servie localement, avec les illustrations de démonstration et les parcours réels. Le [guide illustré](UTILISATION.md) indique les gestes à reproduire.
