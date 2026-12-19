# 0003 — Caisse hors ligne et synchronisation idempotente

## Contexte

Dans les commerces visés, la connexion internet est intermittente. Une vente
encaissée ne doit jamais être perdue parce que le réseau est coupé au moment
de l'encaissement. La caisse doit aussi continuer à fonctionner après un
rechargement de page.

## Décision

- La caisse est une PWA : un service worker met en cache la coque de
  l'application, et un cache local IndexedDB (Dexie) conserve les produits et
  les ventes non encore synchronisées.
- Chaque encaissement génère un `clientId` (UUID v4) sur le poste de caisse.
  Le serveur impose l'unicité `(tenantId, clientId)` : rejouer une vente déjà
  reçue renvoie la vente existante sans créer de doublon.
- Le serveur fait foi sur les prix et les totaux : il recalcule chaque ligne à
  partir du produit en base. Le panier envoyé ne fournit que produits et
  quantités.
- La création d'une vente, la décrémentation du stock et l'écriture des
  mouvements se font dans une transaction.
- Une vente n'est jamais rejetée parce que le stock deviendrait négatif : une
  vente encaissée est un fait. Le stock négatif est un signal d'inventaire.

## Conséquences

- Synchroniser deux fois le même panier est sans effet côté serveur.
- Deux caisses hors ligne peuvent vendre le même dernier article : le serveur
  accepte les deux ventes et le stock peut devenir négatif.
- Les prix affichés hors ligne peuvent être obsolètes ; le total qui fait foi
  est celui recalculé par le serveur. L'interface affiche le total serveur
  après synchronisation.
- Une vente en attente peut être refusée si un produit est inconnu de la
  boutique (par exemple après changement de boutique ou produit supprimé de la
  base) ; elle reste alors visible avec l'erreur pour être traitée.
