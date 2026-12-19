# 0001 — Monolithe Next.js avec BFF dans les API Routes

## Contexte

Duka doit livrer une interface de caisse (PWA) et une API pour le tableau de
bord, l'application et un futur serveur MCP. Une équipe réduite doit pouvoir
développer, tester et déployer l'ensemble rapidement.

## Décision

L'application est un monolithe Next.js (App Router, TypeScript) :

- les pages et composants React sont rendus par Next.js ;
- les routes `/api/*` servent de BFF (authentification, agrégation, règles
  métier) et appellent MariaDB via Prisma ;
- la logique métier vit dans `src/lib/services`, indépendante des routes, pour
  pouvoir être testée et réutilisée.

## Conséquences

- Un seul déploiement et un seul dépôt, ce qui simplifie la CI et le recrutement.
- Les routes API et les pages partagent les types TypeScript et les schémas Zod.
- Le BFF ne peut pas être réutilisé tel quel par une autre application : le
  serveur MCP passe par l'API HTTP, comme un client.
- Un futur découpage (workers, service de synchronisation) extraira des services
  de `src/lib/services` sans réécrire les règles métier.
