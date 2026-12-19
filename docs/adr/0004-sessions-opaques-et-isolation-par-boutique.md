# 0004 — Sessions opaques en base et isolation par boutique

## Contexte

Duka héberge plusieurs boutiques (multi-tenant). Chaque requête doit être
limitée aux données de la boutique de l'utilisateur connecté, et les rôles
doivent être vérifiés côté serveur.

## Décision

- Authentification par email et mot de passe (hachage `bcryptjs`).
- À la connexion, le serveur génère un jeton aléatoire de 32 octets, stocke
  uniquement son empreinte SHA-256 dans la table `sessions` et place le jeton
  brut dans un cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production.
- Chaque requête authentifiée charge l'utilisateur et sa boutique depuis le
  jeton ; le `tenantId` n'est jamais accepté depuis le corps de la requête.
- Les routes déclarent les rôles autorisés ; un caissier ne peut pas modifier
  le catalogue ni les réglages.
- Les requêtes Prisma filtrent toujours par `tenantId`, y compris pour les
  opérations par identifiant.

## Conséquences

- Révoquer une session est immédiat (suppression de la ligne).
- Le coût d'une requête inclut une lecture `sessions` + `users` ; le cookie
  n'est pas un JWT et ne contient aucune donnée métier.
- La table `sessions` doit être purgée périodiquement (tâche d'exploitation).
- Une erreur d'isolation serait critique ; chaque service reçoit `tenantId`
  en paramètre explicite plutôt que de le déduire d'un objet utilisateur.
