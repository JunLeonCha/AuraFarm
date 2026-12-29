# AuraFarm — instructions Claude

Appliquer intégralement les consignes de [AGENT.md](AGENT.md), qui constitue la référence commune aux agents travaillant sur ce dépôt.

Avant de développer, lire les trois spécifications dans `docs/`, puis examiner le code et les lockfiles. Réaliser le MVP Angular 22 / NestJS / PostgreSQL / Prisma 7 / Stripe test selon une clean architecture et un DDD pragmatique. Respecter l'utilisation obligatoire des CLI et les invariants métier, de paiement, de stock et d'autorisation décrits dans `AGENT.md`.

Travailler jusqu'à un résultat concret et testé, en corrigeant les erreurs observées. Préserver les changements existants, ne pas inventer de résultats de tests et ne pas exposer de secrets. Une dépendance externe manquante doit être signalée sans transformer silencieusement la boutique en simulation.

Le `README.md` applicatif est réécrit après l'implémentation et la recette ; il inclut des étapes d'utilisation et de véritables captures de l'application. Consigner les décisions d'architecture et les preuves de validation dans `docs/`.
