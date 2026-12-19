# Glossaire du domaine

Ce fichier fixe le vocabulaire métier de Duka. Il ne décrit pas l'implémentation.

## Boutique (Tenant)

Espace de travail isolé d'un commerce. Toutes les données (produits, ventes,
utilisateurs) appartiennent à une seule boutique. Deux boutiques ne partagent
jamais de données, même lorsqu'elles utilisent la même instance de Duka.

## Utilisateur

Personne qui se connecte à une boutique. Un utilisateur appartient à une seule
boutique et possède un rôle :

- **Propriétaire (OWNER)** : gère la boutique, les produits et les utilisateurs.
- **Gérant (MANAGER)** : gère les produits, les stock et les ventes.
- **Caissier (CASHIER)** : encaisse les ventes et consulte l'historique.

## Produit

Article vendu par la boutique. Il possède un nom, un SKU unique dans la
boutique, un prix unitaire, un stock courant et un seuil d'alerte.

## Seuil d'alerte

Quantité de stock à partir de laquelle un produit est considéré comme « en
alerte » (stock courant inférieur ou égal au seuil). Le seuil ne déclenche
aucune commande automatique.

## Stock

Quantité disponible d'un produit dans la boutique. Le stock ne se modifie
jamais directement : il évolue uniquement par l'ajout d'un **mouvement de
stock**.

## Mouvement de stock

Trace d'une variation du stock d'un produit : `+` pour un réapprovisionnement
ou un ajustement positif, `-` pour une vente ou un ajustement négatif. Un
mouvement de vente référence la vente qui l'a produit.

### Stock négatif

Un stock peut devenir négatif lorsqu'une vente encaissée hors ligne arrive au
serveur après que le stock a été épuisé par un autre canal. Une vente
physiquement encaissée n'est jamais rejetée pour cette raison : le stock
négatif signale une incohérence à corriger par un inventaire ou un
réapprovisionnement.

## Vente

Ensemble de lignes de vente réglées par un client à un instant donné
(`occurredAt`). Une vente comprend au moins une ligne, un mode de paiement
(`CASH` ou `MOBILE_MONEY`), un total et la boutique concernée.

Une vente est identifiée de façon stable par un **identifiant d'encaissement**
(`clientId`) généré par la caisse. Cet identifiant permet de rejouer l'envoi
d'une vente sans la créer deux fois.

## Ligne de vente

Association d'un produit, d'une quantité positive et du prix unitaire appliqué
au moment de la vente. Le nom, le SKU et le prix sont recopiés dans la ligne :
modifier un produit plus tard ne change pas une vente passée.

## Encaissement (Caisse / POS)

Action par laquelle un utilisateur de la boutique transforme un panier en
vente. L'encaissement peut se dérouler hors ligne ; la vente est alors stockée
localement puis synchronisée.

## Vente en attente

Vente enregistrée localement, pas encore confirmée par le serveur. Elle est
visible dans la caisse et sera renvoyée automatiquement dès que la connexion
revient.

## Synchronisation

Envoi au serveur des ventes en attente. Une vente dont l'identifiant
d'encaissement a déjà été traité n'est pas recréée : le serveur renvoie la
vente existante. La synchronisation est donc sûre à rejouer.

## Devise

Monnaie de la boutique, par défaut le franc comorien (`KMF`). Les montants sont
enregistrés en unités mineures de la devise : pour le KMF (zéro décimale),
l'unité mineure est le franc ; pour l'euro, c'est le centime. Le nombre de
décimales est porté par la devise, jamais par le produit.

## Tableau de bord

Vue synthétique de l'activité : ventes du jour, nombre de ventes, produits en
alerte, valeur du stock et dernières ventes.
