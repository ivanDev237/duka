# 0002 — MariaDB, Prisma et montants en unités mineures

## Contexte

Le produit vise des commerces comoriens et africains. MariaDB est une base
éprouvée, largement hébergée et connue des équipes ; Prisma apporte un schéma
typé, des migrations et un client TypeScript. Les prix et totaux ne doivent pas
utiliser de nombres flottants.

## Décision

- Base de données MariaDB, accédée via Prisma (`provider = "mysql"`).
- Tous les montants sont des entiers en **unités mineures** de la devise
  (`priceMinor`, `totalMinor`, `unitPriceMinor`), stockés en `Int`.
- Chaque boutique porte sa devise (`KMF` par défaut) et le formatage applique
  l'exposant de cette devise (`KMF` : 0 décimale, `EUR`/`USD` : 2).

## Conséquences

- Aucune erreur d'arrondi en additionnant des prix : les totaux sont des
  sommes d'entiers.
- L'interface convertit saisie et affichage avec `toMinor` / `formatMoney`.
- Les montants restent limités à ~2,1 milliards d'unités mineures en `Int` ;
  c'est suffisant pour les prix unitaires et totaux d'une boutique. Si le
  besoin dépasse cette limite, une migration vers `BigInt` sera nécessaire.
