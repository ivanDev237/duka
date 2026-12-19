# 0005 — Serveur MCP en lecture seule branché sur l'API

## Contexte

Les agents IA sont plus utiles lorsqu'ils peuvent interroger les données
métier réelles (stock, ventes) plutôt que des exports. L'offre d'emploi
attend une pratique du Model Context Protocol (MCP) et des connecteurs.

## Décision

- Un paquet séparé `mcp/` expose un serveur MCP en transport stdio.
- Il s'authentifie par email/mot de passe (variables d'environnement) sur
  l'API HTTP de Duka et réutilise le cookie de session.
- Les outils sont **en lecture seule** : rechercher des produits, consulter le
  stock, lister les produits en alerte, résumer les ventes d'un jour, lister
  les dernières ventes.
- Aucun outil ne crée, modifie ou supprime de donnée.

## Conséquences

- Le serveur MCP n'a pas besoin d'accès direct à la base : il respecte les
  mêmes contrôles d'accès et d'isolation que l'interface.
- L'agent qui l'utilise ne peut pas encaisser une vente ni modifier un stock.
- Les limites de débit et les erreurs HTTP de l'API sont remontées telles
  quelles dans les réponses d'outil.
