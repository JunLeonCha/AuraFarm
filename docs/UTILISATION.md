# Utiliser AuraFarm

La boutique Docker est accessible sur [http://localhost:8080](http://localhost:8080). Pour le développement avec les CLI locaux, l’interface utilise [http://localhost:4200](http://localhost:4200). Le [README](../README.md) décrit le démarrage et la configuration.

Les produits, les comptes et les montants de ce guide sont des données de démonstration. Le paiement utilise exclusivement le mode test Stripe.

## 1. Découvrir l’accueil

Le premier écran affiche **Votre aura, naturellement.** Cliquer sur **Lumière brute** ou **Geste libre** change le regard photographique sur la collection. **Explorer la collection** ouvre le catalogue ; **Composer mon aura** descend directement vers le studio.

![Accueil AuraFarm : photographies organiques, choix du regard et accès au studio](screenshots/01-accueil.png)

## 2. Composer son aura dans le studio

Dans **Le studio d’aura**, les bijoux disponibles sont présentés dans une grille sous le visuel : quatre colonnes sur ordinateur, deux sur mobile.

1. Cliquer sur une pièce dans **Choisissez votre pièce**. Son nom, sa matière, son prix et ses variantes apparaissent dans le panneau d’achat.
2. Essayer les fonds **Sable**, **Sauge** et **Papier**. Le fond change en conservant le bijou choisi.
3. Glisser horizontalement sur le visuel pour l’incliner, ou déplacer le curseur **Tourner la composition**. L’inclinaison est limitée à −24° et +24° ; le réglage agit sur la composition affichée.
4. Choisir une taille ou une finition dans **Votre variante**. Le prix et le stock correspondent à cette variante. Une variante épuisée ne peut pas être ajoutée.
5. Cliquer sur **Ajouter au panier**. Le message confirme le bijou et la variante ajoutés, et le compteur du panier se met à jour. Cliquer sur **Voir mon panier** pour retrouver la sélection.

![Studio AuraFarm : fond, inclinaison, variantes et ajout au panier](screenshots/11-studio.png)

Changer de pièce remet l’inclinaison à zéro et sélectionne sa première variante disponible. Le fond choisi reste en place. **Tous les détails de la pièce** ouvre sa fiche complète, avec la description et les informations d’entretien.

[Voir la démonstration des interactions du studio et de l’accueil (vidéo WebM)](videos/aurafarm-interactions.webm).

## 3. Chercher et comparer dans le catalogue

Ouvrir **Tous les bijoux** ou **Explorer la collection**. Rechercher un nom, choisir une catégorie, une matière, une fourchette de prix ou un tri. Les cartes ouvrent les fiches produit.

![Catalogue et filtres](screenshots/02-catalogue.png)

Sur une fiche, consulter les images et les informations, choisir la taille ou la finition, puis utiliser **Ajouter au panier**. La disponibilité est liée à la variante choisie.

![Fiche produit et variantes](screenshots/03-produit.png)

## 4. Vérifier le panier et se connecter

Ouvrir le panier depuis l’icône en haut à droite. Modifier les quantités avec les boutons **−** et **+**, ou supprimer une ligne avec **Retirer**. Les montants du panier sont des estimations ; l’API recalcule les montants définitifs avant paiement.

![Panier](screenshots/04-panier.png)

Cliquer sur **Passer commande**. Une connexion est nécessaire pour poursuivre. Créer un compte ou utiliser le compte client de démonstration :

| Adresse email        | Mot de passe      |
| -------------------- | ----------------- |
| `camille@aura.local` | `AuraClient2026!` |

Le panier visiteur reste dans le navigateur. À la connexion, il est fusionné avec le panier du compte ; les quantités peuvent être ajustées au stock disponible.

![Connexion](screenshots/05-connexion.png)

## 5. Adresse, commande et paiement de test

Choisir une adresse de livraison ou cliquer sur **+ Ajouter une adresse**, remplir le formulaire puis enregistrer. Vérifier le bijou, sa quantité, les frais de livraison et le total avant d’utiliser **Continuer vers Stripe**.

![Récapitulatif avant Stripe](screenshots/06-commande.png)

La redirection Stripe nécessite une clé de test et un webhook configurés selon le README. Si cette configuration manque, l’application affiche une erreur explicite. Après un paiement de test, ouvrir **Mon compte → Mes commandes** pour suivre le statut confirmé par le serveur après réception d’un webhook valide.

Les adresses sont aussi modifiables depuis **Mon compte → Mes adresses**. Chaque commande conserve une copie de l’adresse utilisée lors de sa création.

![Adresses du compte](screenshots/07-adresses.png)

## 6. Gérer la boutique

Se connecter avec le compte administrateur de démonstration, puis ouvrir **Mon compte → Administration** ou le lien **Administration** du pied de page.

| Adresse email      | Mot de passe     |
| ------------------ | ---------------- |
| `admin@aura.local` | `AuraAdmin2026!` |

Dans **Produits & stocks**, créer ou modifier les bijoux, leurs variantes et leurs informations de catalogue. Un ajustement de stock demande un motif.

![Gestion des produits](screenshots/08-administration.png)

![Modification d’un produit](screenshots/09-edition-produit.png)

Dans **Commandes**, consulter le détail et faire évoluer une commande payée vers la préparation, l’expédition puis la livraison. La confirmation du paiement provient du webhook Stripe.

## 7. Utiliser la boutique sur mobile et au clavier

Sur mobile, l’icône en haut à gauche ouvre le menu. L’accueil réorganise les photographies sous le texte et le studio empile le visuel puis les options d’achat.

![Accueil AuraFarm sur mobile](screenshots/10-mobile.png)

Les huit bijoux du studio restent accessibles dans une grille de deux colonnes. Faire défiler verticalement la page pour atteindre la grille et le panneau d’achat ; glisser horizontalement dans le visuel pour régler sa composition.

![Studio AuraFarm sur mobile, avec contrôles et sélection des bijoux](screenshots/12-studio-mobile.png)

Au clavier, utiliser **Tab** pour atteindre les actions, **Entrée** ou **Espace** pour activer un bouton, puis les **flèches gauche et droite** lorsque le curseur d’inclinaison a le focus. Les champs de variante sont des listes natives.

Le réglage système de réduction des animations arrête les mouvements décoratifs. Les choix de bijou, de scène, de variante et l’ajout au panier restent utilisables.
