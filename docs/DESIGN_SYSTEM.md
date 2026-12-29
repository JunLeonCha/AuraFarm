# Design system AuraFarm

AuraFarm présente des bijoux à travers une interface douce, lumineuse et personnelle. La signature « Votre aura, naturellement. » associe grandes lettres souples, mots en italique, photographies aux contours organiques, fonds ivoire et accents rosés. Les images actuelles servent à la démonstration ; de futures photographies de personnes pourront prendre leur place.

## Couleurs et typographie

Les fondations communes sont déclarées dans [styles.css](../frontend/src/styles.css). Les valeurs suivantes décrivent la direction actuelle de l’accueil, du studio et des composants de boutique.

| Jeton             | Valeur                                           | Rôle                                         |
| ----------------- | ------------------------------------------------ | -------------------------------------------- |
| `--paper`         | `#fcfaf7`                                        | Fond principal ivoire                        |
| `--ink`           | `#302d2c`                                        | Texte principal et boutons d’action          |
| `--muted`         | `#77716d`                                        | Descriptions et informations secondaires     |
| `--line`          | `#e9e2dc`                                        | Séparateurs et bordures discrètes            |
| `--accent`        | `#a26c60`                                        | Accents terracotta et focus visible          |
| `--soft`          | `#f0ebe7`                                        | Surfaces secondaires                         |
| `--rose`          | `#ead0c6`                                        | Survols et touches rosées                    |
| `--lilac`         | `#e4e0ef`                                        | Nuance complémentaire                        |
| `--font-soft`     | Aptos, Segoe UI, Arial                           | Lecture, navigation et grands titres souples |
| `Aura Serif`      | Bodoni MT, Didot, Georgia disponibles localement | Mots en italique et accents éditoriaux       |
| `--motion-quick`  | `250ms`                                          | Retours courts                               |
| `--motion-reveal` | `850ms`                                          | Apparitions de sections                      |
| `--ease-soft`     | `cubic-bezier(0.22, 1, 0.36, 1)`                 | Courbe des transitions CSS                   |

Les polices utilisent des ressources locales et des polices système. Les prix sont affichés en euros ; le studio conserve deux décimales et reçoit les montants en centimes depuis le catalogue.

## Formes et composition

- Les boutons principaux prennent une forme de pilule. Les champs ont des angles arrondis, les visuels produit un rayon de 28 px, et les grandes sections un rayon allant jusqu’à 60 px.
- Le premier écran superpose deux photographies dans des contours organiques. Le texte et les actions restent séparés du contenu des images pour conserver leur lisibilité.
- La sélection de l’accueil utilise quatre colonnes sur ordinateur et deux sur mobile. Les collections sont présentées dans des cartes arrondies accompagnées d’un aperçu du bijou.
- Le studio présente le visuel et la fiche d’achat côte à côte, puis les empile sur mobile. Ses huit références forment une grille de quatre colonnes sur ordinateur et deux sur mobile.
- Les surfaces du studio associent rose pâle, blanc translucide et ombres légères. Les trois fonds sont des dégradés : sable chaud, sauge et papier clair.

Les tailles de titre sont fluides avec `clamp()`. À 700 px et moins, l’accueil réorganise les photographies sous le texte, les grilles passent à deux colonnes et les panneaux d’achat prennent toute la largeur.

## Interactions de l’accueil

Les boutons **Lumière brute** et **Geste libre** changent la photographie principale à la demande. **Composer mon aura** mène au studio, fait défiler la page et place le focus sur sa section. **Explorer la collection** ouvre le catalogue.

Anime.js apporte une entrée échelonnée du texte, un léger décalage du visuel au défilement, des apparitions de sections et une réaction mesurée de la photographie au pointeur sur ordinateur. Les actions principales accompagnent doucement le pointeur. Les liens de collection gardent leur destination réelle et affichent leur aperçu au survol comme au focus.

## Le studio d’aura

Le studio relie l’exploration visuelle à l’achat de la référence sélectionnée :

1. Cliquer sur un bijou de la grille affiche son image, son nom, sa matière et ses variantes actives. La première variante disponible est sélectionnée.
2. Cliquer sur **Sable**, **Sauge** ou **Papier** change le fond et conserve le bijou choisi.
3. Glisser horizontalement dans le visuel ou utiliser **Tourner la composition** règle l’inclinaison entre −24° et +24°. Le curseur natif fonctionne aussi au clavier. Le défilement vertical tactile reste disponible.
4. Changer **Votre variante** met à jour le prix et le stock. Une variante épuisée reste identifiable et son ajout est désactivé.
5. **Ajouter au panier** appelle le service de panier existant. Pendant la requête, le bouton est verrouillé ; le retour nomme le bijou et la variante ajoutés. **Voir mon panier** poursuit le parcours réel.

Changer de bijou remet l’angle à zéro et choisit une variante de ce bijou. Le fond choisi reste en place. Le résumé limite la description à la première phrase et à 220 caractères ; **Tous les détails de la pièce** ouvre la fiche complète.

Le mouvement accompagne le changement de pièce ou de fond, avec une transition Anime.js de 760 ms pour le visuel et 600 ms pour les informations. L’objet garde son point d’ancrage dans la composition.

## Accessibilité et comportement du mouvement

Le focus est visible sur les liens, boutons et champs. Les choix de photographie, de fond et de bijou utilisent `aria-pressed`. Les champs possèdent un label ; les confirmations utilisent un statut annoncé et les erreurs une alerte.

La préférence système `prefers-reduced-motion: reduce` est respectée au chargement et lors d’un changement pendant la visite. Les animations Anime.js et les transitions décoratives sont arrêtées ; la sélection, le réglage direct de l’angle et les actions d’achat restent disponibles. Les contenus sont visibles avant l’activation du mouvement.

Anime.js est chargé à la demande dans le navigateur. Les animations, écouteurs, observateurs et tâches `requestAnimationFrame` sont nettoyés à la sortie du composant. Une indisponibilité du module de mouvement conserve l’interface visible.

## Organisation des sources

- [Accueil](../frontend/src/app/features/home/home/home.ts) : composition et choix de photographie.
- [Studio](../frontend/src/app/features/home/components/aura-studio/aura-studio.ts) : sélection, composition et ajout au panier.
- [Service Motion](../frontend/src/app/core/services/motion.ts) : mouvement de l’accueil.
- [Styles communs](../frontend/src/styles.css) et [composants partagés](../frontend/src/app/shared) : éléments de boutique.

Chaque composant Angular conserve ses fichiers `.ts`, `.html`, `.css` et `.spec.ts` séparés. Toute nouvelle structure Angular est générée avec le CLI selon [COMMANDES_CLI.md](COMMANDES_CLI.md). Les illustrations et photographies sont décrites dans [ASSETS.md](ASSETS.md).
