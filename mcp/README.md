# Serveur MCP Duka

Serveur [Model Context Protocol](https://modelcontextprotocol.io) en **lecture
seule** pour interroger une boutique Duka depuis un agent (Claude Desktop,
Claude Code, Codex, etc.).

Il s'authentifie sur l'API HTTP de Duka comme n'importe quel client, avec un
email et un mot de passe fournis par variables d'environnement. Aucun accès
direct à la base de données, aucune écriture : il ne peut ni encaisser une
vente, ni modifier un produit ou un stock.

## Outils exposés

| Outil | Rôle |
| --- | --- |
| `search_products` | Recherche des produits actifs par nom ou SKU |
| `get_stock` | Stock d'un produit par SKU ou identifiant |
| `list_low_stock_products` | Produits au seuil d'alerte ou en dessous |
| `get_daily_sales` | Résumé des ventes d'une journée (heure de Moroni) |
| `list_recent_sales` | Dernières ventes avec leur détail |
| `get_shop_summary` | Ventes du jour, alertes, valeur du stock |

## Installation

Depuis la racine du dépôt :

```bash
npm run mcp:install    # installe les dépendances de mcp/
npm run mcp:build      # compile TypeScript vers mcp/dist/
```

## Configuration

| Variable | Obligatoire | Défaut |
| --- | --- | --- |
| `DUKA_BASE_URL` | non | `http://localhost:3000` |
| `DUKA_EMAIL` | oui | — |
| `DUKA_PASSWORD` | oui | — |

Exemple de configuration pour un client MCP au format JSON (Claude Desktop,
Claude Code, etc.) :

```json
{
  "mcpServers": {
    "duka": {
      "command": "node",
      "args": ["/chemin/absolu/vers/duka/mcp/dist/index.js"],
      "env": {
        "DUKA_BASE_URL": "http://localhost:3000",
        "DUKA_EMAIL": "patron@duka.demo",
        "DUKA_PASSWORD": "duka1234"
      }
    }
  }
}
```

Ne commitez jamais de vraies identifiants : utilisez les comptes de
démonstration ci-dessus uniquement avec les données de démonstration.

## Exemples de questions

- « Quels produits sont en alerte de stock ? »
- « Combien ai-je vendu aujourd'hui et par quel moyen de paiement ? »
- « Donne-moi le stock du riz 5 kg. »
- « Quelles sont les 5 dernières ventes ? »

## Limites

- Lecture seule : pas de création de vente ni d'ajustement de stock.
- `get_daily_sales` agrège au maximum les 200 ventes les plus récentes de la
  journée (l'outil le signale lorsque la limite est atteinte).
- Les dates de journée sont calculées dans le fuseau `Indian/Comoro` (UTC+3).
