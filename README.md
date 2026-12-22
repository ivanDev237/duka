# Duka — caisse et stock pour boutiques

**Encaissez et gérez votre stock, même sans réseau.**

Duka est une application de caisse (POS) et de gestion de stock pour les
commerces. Elle est pensée pour les boutiques d'Afrique, où la connexion
internet est intermittente : la caisse continue de fonctionner hors ligne et
synchronise les ventes dès que le réseau revient, sans jamais les compter deux
fois.

![Tableau de bord](docs/screenshots/dashboard.png)

## Fonctionnalités

- **Caisse hors ligne (PWA)** : catalogue mis en cache dans IndexedDB, ventes
  encaissées localement, file d'attente synchronisée automatiquement.
- **Synchronisation idempotente** : chaque encaissement porte un identifiant
  unique ; rejouer un envoi ne crée pas de doublon.
- **Catalogue et stock** : prix, seuil d'alerte, mouvements tracés
  (vente, réapprovisionnement, inventaire), produits actifs ou inactifs.
- **Reçus** : chaque vente fige le nom, le SKU et le prix des articles ;
  le reçu s'imprime depuis le navigateur.
- **Tableau de bord** : ventes du jour, produits en alerte, valeur du stock,
  dernières ventes.
- **Multi-boutique et rôles** : propriétaire, gérant, caissier, avec des
  droits distincts et une isolation stricte des données.
- **API HTTP** et **serveur MCP en lecture seule** pour interroger la boutique
  depuis un agent IA.
- **Qualité** : TypeScript strict, validation Zod, tests unitaires,
  d'intégration et de bout en bout, CI GitHub Actions, Docker.

## Aperçu

| Caisse (hors ligne) | Produits |
| --- | --- |
| ![Caisse](docs/screenshots/pos.png) | ![Produits](docs/screenshots/products.png) |

| Ventes | Reçu |
| --- | --- |
| ![Ventes](docs/screenshots/sales.png) | ![Reçu](docs/screenshots/receipt.png) |

## Stack

| Couche | Technologies |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| État et données | Zustand (panier), TanStack Query (cache serveur), Dexie/IndexedDB (hors ligne) |
| Backend | Route Handlers Next.js (BFF), Prisma, MariaDB, Redis (cache + limitation de débit) |
| Sécurité | bcrypt, sessions opaques en base, cookie `HttpOnly`, RBAC |
| Offline | Service worker, manifest PWA, file d'attente IndexedDB |
| Tests | Node.js test runner (`node:test` + tsx) pour l'unitaire et l'intégration, Playwright (E2E) |
| Outillage | ESLint, Docker, Docker Compose, GitHub Actions |
| MCP | `@modelcontextprotocol/sdk` (transport stdio) |

## Démarrage rapide

Prérequis : Node.js 20.19+ (testé avec Node 24), npm, Docker (pour MariaDB et
Redis).

```bash
# 1. Dépendances
npm install

# 2. Base de données et cache
docker compose up -d db redis
cp .env.example .env

# 3. Schéma + données de démonstration
npx prisma migrate deploy
npm run db:seed

# 4. Application
npm run dev
```

L'application est disponible sur <http://localhost:3000>.

> Les ports exposés par Docker Compose sont `3307` (MariaDB) et `6380`
> (Redis) pour éviter les conflits avec une installation locale. Ils
> correspondent au fichier `.env.example`.

### Comptes de démonstration

| Rôle | Email | Mot de passe |
| --- | --- | --- |
| Propriétaire | `patron@duka.demo` | `duka1234` |
| Gérant | `gerant@duka.demo` | `duka1234` |
| Caissier | `caisse@duka.demo` | `duka1234` |
| Propriétaire (2ᵉ boutique) | `patron2@duka.demo` | `duka1234` |

Deux boutiques sont créées : **Boutique Mlimani** (27 produits, ventes du jour
et d'hier) et **Épicerie Moroni Centre** (5 produits). La seconde permet de
vérifier l'isolation des données.

## Scripts

| Commande | Description |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` / `npm run start` | Build et démarrage en production |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sans émission |
| `npm test` | Tous les tests unitaires et d'intégration (`node:test`) |
| `npm run test:unit` | Tests unitaires uniquement |
| `npm run test:integration` | Tests d'intégration (MariaDB requise) |
| `npm run test:db:setup` | Crée/actualise la base de test (`duka_test`) |
| `npm run test:e2e` | Tests Playwright (nécessite un build préalable) |
| `npm run db:migrate` | Crée une migration Prisma (développement) |
| `npm run db:deploy` | Applique les migrations |
| `npm run db:seed` | Réinitialise les données de démonstration |
| `npm run mcp:install` / `mcp:build` | Installe et compile le serveur MCP |

## Architecture

```mermaid
flowchart LR
  subgraph Navigateur["Navigateur (PWA)"]
    UI["Pages Next.js / React"]
    IDB[("IndexedDB<br/>produits + ventes en attente")]
    SW["Service worker<br/>coque applicative"]
  end

  MCP["Serveur MCP<br/>(lecture seule, stdio)"]

  subgraph Serveur["Next.js (BFF)"]
    API["Route Handlers /api/*<br/>auth, RBAC, règles métier"]
    SERVICES["src/lib/services<br/>auth, produits, ventes, reporting"]
  end

  DB[("MariaDB")]
  REDIS[("Redis<br/>cache, rate limit")]

  UI --> IDB
  UI -->|fetch| API
  SW -.-> UI
  MCP -->|HTTP + session| API
  API --> SERVICES
  SERVICES --> DB
  API --> REDIS
```

- **Un monolithe Next.js** : les pages et l'API vivent dans le même déploiement.
  La logique métier est isolée dans `src/lib/services`, testable sans HTTP.
- **Le BFF fait foi** : il recalcule les totaux d'une vente à partir des prix
  en base, contrôle les rôles et filtre chaque requête par boutique.
- **Hors ligne** : le navigateur garde le catalogue et les ventes en attente
  dans IndexedDB ; le service worker met en cache la coque de l'application.
- **Redis est optionnel** : sans `REDIS_URL`, le cache et la limitation de débit
  basculent en mémoire, l'application reste fonctionnelle.

Arborescence résumée :

```
duka/
├─ prisma/               schéma, migrations, seed
├─ src/
│  ├─ app/               pages (App Router) et routes /api
│  ├─ components/        UI et coquille applicative
│  └─ lib/
│     ├─ domain/         règles pures (montants, stock, ventes, jour)
│     ├─ services/       cas d'usage (auth, produits, ventes, reporting)
│     ├─ offline/        IndexedDB, file d'attente, panier, synchronisation
│     └─ client/         client HTTP côté navigateur
├─ tests/                unitaires et intégration
├─ e2e/                  Playwright
├─ mcp/                  serveur MCP (paquet séparé)
├─ docs/                 glossaire, ADR, captures
└─ docker/               initialisation MariaDB
```

### La caisse hors ligne, étape par étape

1. À l'ouverture de la caisse, le catalogue serveur est chargé et copié dans
   IndexedDB. Hors ligne, c'est cette copie qui est affichée.
2. Un encaissement crée un `clientId` (UUID) sur le poste, enregistre la vente
   dans la file IndexedDB et décrémente le stock local.
3. Si le réseau est disponible, la vente part immédiatement vers
   `POST /api/sales` ; sinon elle reste « en attente ».
4. Au retour du réseau (ou toutes les 20 secondes), la file est envoyée dans
   l'ordre chronologique. Pour chaque vente, le serveur :
   - renvoie la vente existante si `(boutique, clientId)` est déjà connu ;
   - sinon recalcule les lignes et les totaux, crée la vente, décrémente le
     stock et écrit un mouvement `SALE`, le tout dans une transaction.
5. Une erreur réseau laisse la vente en attente. Une erreur métier (produit
   inconnu, par exemple) la marque « en échec » avec un message, et l'utilisateur
   peut réessayer ou la supprimer.

**Stock négatif accepté** : si deux caisses vendent le même dernier article
hors ligne, les deux ventes sont acceptées. Le stock peut devenir négatif et
déclenche l'alerte de réapprovisionnement ; une vente encaissée est un fait.

Détails et compromis : [ADR 0003](docs/adr/0003-caisse-hors-ligne-idempotente.md).

## Sécurité et multi-boutique

- Mots de passe hachés avec bcrypt (10 rounds).
- Sessions opaques : un jeton aléatoire est envoyé dans un cookie `HttpOnly`,
  `SameSite=Lax`, `Secure` en production ; seule son empreinte SHA-256 est
  stockée en base (table `sessions`), ce qui permet une révocation immédiate.
- Chaque route authentifiée recharge l'utilisateur et sa boutique depuis le
  jeton. Le `tenantId` n'est jamais lu dans le corps de la requête.
- Contrôles de rôle côté serveur : un caissier ne peut pas créer, modifier ou
  réapprovisionner un produit, et seul le propriétaire modifie le nom de la
  boutique.
- Toutes les requêtes Prisma filtrent par `tenantId`, y compris les lectures
  par identifiant.
- La connexion est limitée à 10 tentatives par minute et par adresse (Redis,
  avec repli en mémoire).

## API

Toutes les réponses d'erreur ont la forme
`{ "error": { "code": "…", "message": "…", "details": … } }`.

| Méthode | Route | Rôles | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | public | Connexion, pose le cookie de session |
| `POST` | `/api/auth/logout` | authentifié | Révoque la session |
| `GET` | `/api/auth/me` | authentifié | Utilisateur et boutique courants |
| `GET` | `/api/products` | tous | Catalogue (`search`, `includeInactive=1`) |
| `POST` | `/api/products` | propriétaire, gérant | Crée un produit |
| `GET` | `/api/products/:id` | tous | Détail d'un produit |
| `PATCH` | `/api/products/:id` | propriétaire, gérant | Modifie un produit |
| `POST` | `/api/products/:id/stock` | propriétaire, gérant | Réapprovisionnement ou inventaire |
| `GET` | `/api/sales` | tous | Ventes (`from`, `to`, `limit` ≤ 200) |
| `POST` | `/api/sales` | tous | Crée (ou rejoue) une vente idempotente |
| `GET` | `/api/sales/:id` | tous | Détail d'une vente |
| `GET` | `/api/dashboard` | tous | Agrégats du jour, alertes, dernières ventes |
| `GET` | `/api/settings` | tous | Nom, devise, équipe |
| `PATCH` | `/api/settings` | propriétaire | Modifie le nom de la boutique |
| `GET` | `/api/health` | public | État de la base et de Redis |

Exemple de création de vente :

```bash
curl -i -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"caisse@duka.demo","password":"duka1234"}' \
  http://localhost:3000/api/auth/login

curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"clientId":"7f1c0a9e-4b0d-4e3a-9d07-2f2a6a1e5c11","paymentMethod":"CASH","items":[{"productId":"<id>","quantity":2}]}' \
  http://localhost:3000/api/sales
```

## Tests

```bash
npm run test:db:setup   # base duka_test (MariaDB de docker compose)
npm test                # 27 tests unitaires + 30 tests d'intégration
npm run build
npx playwright install chromium   # une seule fois
npm run test:e2e        # 5 scénarios navigateur
```

Les tests unitaires et d'intégration utilisent le test runner natif de Node
(`node:test` + `tsx`, sans framework de test supplémentaire). Ils lisent
`.env.test` (base `duka_test`, Redis désactivé), les variables déjà définies
dans l'environnement ayant la priorité.

Ce qui est couvert :

- **Unitaires** : conversion et formatage des montants (KMF sans décimale,
  EUR en centimes), règles de stock (seuil, stock négatif, inventaire), calcul
  des paniers (fusion de lignes, produit inconnu), bornes de journée par fuseau
  horaire.
- **Intégration** : connexion et sessions (jeton non stocké en clair,
  expiration, révocation), catalogue (SKU unique par boutique, stock initial
  tracé, réapprovisionnement, inventaire), ventes (totaux recalculés côté
  serveur, rejeu sans doublon, deux synchronisations concurrentes, stock
  négatif, isolation entre boutiques), tableau de bord.
- **Bout en bout** : encaissement hors ligne puis synchronisation au retour du
  réseau, création de produit et réapprovisionnement, rôle caissier en lecture
  seule, isolation entre deux boutiques, erreur d'identifiants.

La CI (`.github/workflows/ci.yml`) exécute lint, types, tests, build et E2E sur
MariaDB et Redis, ainsi qu'une compilation du serveur MCP.

## Serveur MCP

Le dossier [`mcp/`](mcp/README.md) contient un serveur MCP en **lecture seule**
qui s'authentifie sur l'API Duka : recherche de produits, stock, alertes,
résumé des ventes d'une journée, dernières ventes, résumé de la boutique.
Il ne peut ni encaisser ni modifier le stock.

```bash
npm run mcp:install
npm run mcp:build
DUKA_BASE_URL=http://localhost:3000 DUKA_EMAIL=patron@duka.demo DUKA_PASSWORD=duka1234 \
  node mcp/dist/index.js
```

La configuration complète pour un client MCP (Claude Desktop, Claude Code,
Codex…) est décrite dans [mcp/README.md](mcp/README.md).

## Déploiement

### Docker Compose

```bash
docker compose --profile full up --build
```

Le service `app` applique les migrations puis démarre Next.js sur le port 3000.
Pour un déploiement réel, retirez le seed et définissez des mots de passe
solides.

### Variables d'environnement

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `DATABASE_URL` | oui | URL MariaDB, ex. `mysql://user:pass@host:3306/duka` |
| `REDIS_URL` | non | Cache et limitation de débit ; sans elle, repli mémoire |
| `SESSION_COOKIE_SECURE` | non | `true` derrière HTTPS en production |
| `NEXT_PUBLIC_APP_URL` | non | URL publique (documentation, MCP) |
| `BUSINESS_TIME_ZONE` | non | Fuseau de la journée métier (défaut `Indian/Comoro`) |

### Observabilité

- Journaux structurés JSON (`src/lib/logger.ts`) : connexions, ventes créées ou
  rejouées, erreurs non gérées avec pile.
- `GET /api/health` vérifie la base et Redis (200 si tout va bien, 503 sinon).
- Les erreurs API sont centralisées dans `src/lib/api-utils.ts`.

## Décisions d'architecture

- [0001 — Monolithe Next.js avec BFF](docs/adr/0001-monolithe-nextjs-avec-bff.md)
- [0002 — MariaDB, Prisma et montants en unités mineures](docs/adr/0002-mariadb-prisma-et-montants-en-unites-mineures.md)
- [0003 — Caisse hors ligne et synchronisation idempotente](docs/adr/0003-caisse-hors-ligne-idempotente.md)
- [0004 — Sessions opaques et isolation par boutique](docs/adr/0004-sessions-opaques-et-isolation-par-boutique.md)
- [0005 — Serveur MCP en lecture seule](docs/adr/0005-serveur-mcp-en-lecture-seule.md)

Le vocabulaire métier est fixé dans [docs/GLOSSARY.md](docs/GLOSSARY.md).

## Limites connues et pistes

- **Pas de temps réel** : le stock affiché en caisse peut être légèrement
  obsolète si une autre caisse vend en même temps. Le serveur reste la source
  de vérité et accepte les ventes en stock négatif.
- **Pas d'interface d'administration des utilisateurs** : les comptes sont
  créés par le seed ou en base ; la page Réglages liste l'équipe.
- **Pas de facturation ni de comptabilité** : le reçu est un justificatif simple.
- **Pas de suppression de produit** : un produit se désactive pour préserver
  l'historique des ventes.
- **Purge des sessions expirées** : une fonction existe
  (`purgeExpiredSessions`) mais aucune tâche planifiée ne l'appelle encore.
- **Sentry** : les erreurs sont journalisées en JSON et le health check est en
  place ; le branchement d'un collecteur externe est la prochaine étape
  d'observabilité.
