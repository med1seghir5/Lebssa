# LABSSA — Web App e-commerce

**LABSSA** est une application web e-commerce monolithique composée d'un **storefront public** (navigable en invité, commande avec compte obligatoire) et d'une **interface d'administration** complète. Le dépôt regroupe trois dossiers :

```
.
├── frontend-lebssa/   # Storefront + back-office (Next.js 16, React 19, TypeScript, Tailwind v4)
├── backend_lebssa/    # API REST, authentification, logique métier (Express 5, Prisma 7, PostgreSQL)
└── diagrams/          # Design system : modèle C4, parcours, workflows, médias, maquettes
```

Le modèle d'architecture de référence (C4) et les parcours sont documentés dans [`diagrams/README.md`](diagrams/README.md) ; les règles de développement permanentes du projet sont dans [`CLAUDE.md`](CLAUDE.md).

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Variables d'environnement](#variables-denvironnement)
- [Base de données](#base-de-données)
- [Scripts npm](#scripts-npm)
- [API REST (aperçu)](#api-rest-aperçu)
- [Tests](#tests)
- [Design system & diagrammes](#design-system--diagrammes)
- [Déploiement](#déploiement)
- [Sécurité](#sécurité)

---

## Fonctionnalités

### Storefront (public)

- **Navigation invité** : catalogue, recherche, filtres par catégorie, tri, pagination, fiche produit (galerie photo + visionneuse 3D).
- **Panier** : tiroir + page panier, quantités bornées par le stock ; panier invité (cookie `httpOnly`) fusionné dans le panier du compte à la connexion.
- **Checkout avec compte obligatoire** : création de compte ou connexion au moment de confirmer, coordonnées, adresse de livraison, récapitulatif.
- **Commande** : enregistrement en transaction (décrément du stock atomique + création de la commande), e-mail de confirmation automatique (livraison annoncée sous 2 jours), numéro de commande.
- **Compte client** : profil, historique des commandes, détail et suivi de statut.
- **Auth** : inscription, connexion, mot de passe oublié / réinitialisation ; jetons JWT en cookies `httpOnly` (access 15 min, refresh 7 jours, rotation).
- **Langue** : français uniquement (`/{fr}`) ; les URL sans langue, `/en` et `/ar` redirigent vers `/fr`.
- **Pages spéciales** : `/atelier` (référence du design system, noindex), 404 localisée.

### Back-office Admin (`/admin`)

Réservé au rôle **ADMIN** (revérifié côté API à chaque requête) :

| Écran | Rôle |
|---|---|
| Dashboard | Métriques lecture seule : revenus (hors commandes annulées), commandes par statut, stock actif / ruptures / stock faible |
| Articles | CRUD produits, variantes, statut (publié / brouillon / archivé), recherche, filtres, upload & suppression d'images Cloudinary |
| Catégories | CRUD, hiérarchie (parent), position, visibilité |
| Commandes | Liste filtrée, détail, dispatch au livreur, confirmation de remise, annulation motivée (rend le stock), historique |
| Stock | Quantités par variante, recherche, pagination |
| Comptes & rôles | CRUD utilisateurs, attribution des rôles, garde du dernier Admin |

### Livreur (Delivery Driver)

Le livreur assigné reçoit la commande dispatchée, la remet, puis confirme la livraison (`PATCH` statut) ; le client voit le statut « livré » dans son compte.

---

## Architecture

```
┌──────────────┐      HTTP/JSON /api      ┌────────────────┐      Prisma       ┌──────────────┐
│   Navigateur │ ◄──────────────────────► │  Backend API   │ ◄───────────────► │ PostgreSQL   │
│  (Next.js)   │    cookies httpOnly      │  Express 5     │                   │ (LABSSA DB)  │
└──────────────┘                          └───────┬────────┘                   └──────────────┘
                                                  │
                                   ┌──────────────┴───────────────┐
                                   ▼                              ▼
                            Resend (e-mails)              Cloudinary (images)
```

- **`frontend-lebssa`** — Next.js 16 (App Router), Server Components par défaut, features isolées (`src/features/<domaine>`), appels API centralisés dans `src/lib/api-client.ts` (seul point d'appel ; 401 → tentative unique de refresh).
- **`backend_lebssa`** — Express 5 en TypeScript strict (CommonJS), modules par domaine (`auth`, `users`, `products`, `categories`, `cart`, `orders`, `inventory`, `dashboard`, `notifications`), validation Zod sur chaque entrée, middlewares globaux de sécurité, enveloppe de réponse uniforme.
- **`diagrams`** — modèle C4 (IcePanel), flux Mermaid, workflows, médias et captures.

Règles d'architecture détaillées (couches, correspondance C4, interdictions) : voir `CLAUDE.md` §4 et §5.

---

## Stack technique

| Partie | Technologies |
|---|---|
| Frontend | Next.js 16.5.3 (App Router), React 19.3, TypeScript strict, Tailwind CSS 4.3 (`@tailwindcss/turbopack`), ESLint 10, Zod 4, `motion`, `gsap`, React Three Fiber + drei + three (3D) |
| Backend | Node.js 26, Express 5, TypeScript strict, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Zod 4, `jsonwebtoken`, `bcrypt`, `resend`, `cloudinary`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit` (+ `rate-limit-redis` optionnel), `morgan`, `multer` |
| Design system | Exports IcePanel (PNG), diagrammes Mermaid, générateurs Python → SVG/HTML |

Ports par défaut : **frontend `http://localhost:3000`**, **backend `http://localhost:4000`** (sonde `GET /health`).

---

## Démarrage rapide

### Prérequis

- Node.js 26 et npm 11
- PostgreSQL (base `lebssa` ; une base `lebssa_test` est utilisée par les tests)
- Comptes externes (optionnels en dev) : Resend (e-mails), Cloudinary (images produits)

### 1. Backend

```bash
cd backend_lebssa
cp .env.example .env          # renseigner DATABASE_URL, les deux secrets JWT, etc.
npm install
npm run db:generate
npm run db:migrate            # ou npm run db:deploy
npm run seed:fake             # jeu de données de démo (optionnel)
npm run dev                   # http://localhost:4000 — GET /health
```

Comptes de démonstration créés par `seed:fake` (mot de passe `Lebssa2026!`) : `admin@lebssa.test` (ADMIN), `driver@lebssa.test` (DELIVERY_DRIVER), `client@lebssa.test` et `client2@lebssa.test` (CUSTOMER). Un compte Admin peut aussi être créé avec `npm run admin:create`.

### 2. Frontend

```bash
cd frontend-lebssa
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                   # http://localhost:3000 → redirige vers /fr
```

Le frontend n'accède **jamais** directement à PostgreSQL, Cloudinary ou Resend : tout passe par l'API.

---

## Variables d'environnement

### Backend (`backend_lebssa/.env` — modèle : `.env.example`)

| Variable | Rôle |
|---|---|
| `NODE_ENV`, `PORT` | Environnement (`development`/`production`) et port HTTP (4000) |
| `DATABASE_URL` | Connexion PostgreSQL (`postgresql://USER:PASSWORD@localhost:5432/lebssa?schema=public`) |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Deux secrets distincts (≥ 32 caractères) |
| `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | Durées (`15m`, `7d`) |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Émetteur / audience des jetons |
| `FRONTEND_URL` | URL publique du frontend (liens dans les e-mails, redirection reset) |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | Validité du jeton de réinitialisation (15–30 min) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Envoi des e-mails transactionnels |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Stockage des images produits |
| `CORS_ORIGIN` | Origine autorisée du frontend (`http://localhost:3000`) |
| `LOW_STOCK_THRESHOLD` | Seuil « stock faible » du dashboard (5) |
| `REDIS_URL` *(optionnel)* | Limiteurs de débit partagés / cache éphémère ; absent = limiteurs en mémoire |

Toute variable passe par `lebssa-backend/src/config/env.ts` (schéma Zod). Ne jamais committer `.env`.

### Frontend (`frontend-lebssa/.env.local` — modèle : `.env.example`)

| Variable | Rôle |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base de l'API (`http://localhost:4000`) — aucune valeur secrète dans `NEXT_PUBLIC_*` |

---

## Base de données

- Schéma Prisma : `lebssa-backend/prisma/schema.prisma` ; migrations dans `prisma/migrations/`.
- La connexion est lue par `prisma7.config.ts` ; le client généré est importé depuis `generated/prisma/client` (jamais `@prisma/client` directement) via le singleton `src/config/database.ts`.
- Toute évolution passe par une migration (`npm run db:migrate` en dev, `npm run db:deploy` en production).

---

## Scripts npm

### `backend_lebssa`

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur en watch (`tsx watch src/server.ts`) |
| `npm run build` | `prisma generate && tsc` |
| `npm run start` | Serveur compilé (`node dist/server.js`) |
| `npm run typecheck` | Vérification TypeScript sans émission |
| `npm run db:generate` / `db:migrate` / `db:deploy` / `db:studio` | Prisma |
| `npm run admin:create` | Crée un compte Admin |
| `npm run seed:fake` | Insère un jeu de données de démonstration |
| `npm test` | Suite de tests (Node test runner + supertest) — voir `TESTING.md` |

### `frontend-lebssa`

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement Next.js (port 3000) |
| `npm run build` | Build de production |
| `npm run start` | Serveur de production |
| `npm run lint` | ESLint |

---

## API REST (aperçu)

Base : `/api`. Enveloppe uniforme `{ success: true, data }` ou `{ success: false, error }`. Authentification par cookies `httpOnly` ; chaque route protégée enchaîne `authenticate` puis `authorize` (rôle / permission) côté serveur.

| Module | Endpoints principaux |
|---|---|
| `auth` | `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password` ; `GET /api/auth/me` |
| `users` (Admin) | `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:id`, `PATCH /api/users/:id/role` |
| `categories` | `GET /api/categories[/:id]` (public ; `includeHidden` pour Admin), CRUD Admin |
| `products` | `GET /api/products`, `GET /api/products/:id` (UUID ou slug ; public = publiés) ; CRUD Admin, variantes, `POST /api/products/:id/images`, `DELETE /api/products/:id/images/:imageId` |
| `cart` | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:itemId`, `POST /api/cart/checkout` (compte requis) |
| `orders` | `GET /api/orders`, `GET /api/orders/:id` (selon le rôle) ; `PATCH /api/orders/:id/status` (Admin), `PATCH /api/orders/:id/dispatch` (Admin), `PATCH /api/orders/:id/delivery` (livreur assigné) |
| `inventory` (Admin) | `GET /api/inventory` (`?search=`, pagination), `PATCH /api/inventory/:productId` |
| `dashboard` (Admin) | `GET /api/dashboard/metrics` |

Le détail complet des routes, schémas Zod et réponses figure dans les modules `lebssa-backend/src/modules/*/*.routes.ts`.

---

## Tests

```bash
cd backend_lebssa
npm test
```

Suite Node test runner + supertest (144 tests : 141 passent, 3 ignorés sans `REDIS_URL`). Détails et prérequis (base `lebssa_test`) : [`backend_lebssa/TESTING.md`](backend_lebssa/TESTING.md).

---

## Design system & diagrammes

Tout est regroupé dans **`diagrams/`** :

| Chemin | Contenu |
|---|---|
| `diagrams/README.md` | Modèle C4 complet (L1 contexte, L2 conteneurs, L3 composants) |
| `diagrams/LABSSA-C4-*.png` | Exports IcePanel (ne pas éditer à la main) |
| `diagrams/flows/*.mmd` | Parcours de référence en diagrammes de séquence Mermaid |
| `diagrams/workflows/` | Diagrammes de workflow générés (SVG/HTML/PNG) par `build.py` / `build_simple.py` |
| `diagrams/docs/` | Documents de conception (`docs/implementation/`, notes média) |
| `diagrams/media/` | Photos produits sources et archives locales (`local-product-images/`) |
| `diagrams/tools/` | Scripts Python de traitement d'images |
| `diagrams/miro/` | Spécification et SVG de la board Miro |
| `diagrams/screenshots/` | Captures d'écran de référence |
| `diagrams/references/` | Maquette conceptuelle `hellstar-store-concept` |

Design system du frontend (jetons de couleur, typographie, composants) : implémenté dans `frontend-lebssa/src/app/globals.css` et documenté sur la page `/atelier`.

---

## Déploiement

- **Frontend** : Vercel (projet `lebssa-frontend`), variable `NEXT_PUBLIC_API_URL` = URL publique de l'API.
- **Backend** : service Node (ex. Render), variables d'environnement complètes, `npm run db:deploy` au déploiement, `FRONTEND_URL` et `CORS_ORIGIN` = origine publique du frontend.
- En production (HTTPS cross-site), les cookies d'authentification sont émis avec `SameSite=None; Secure` ; en développement local ils restent en `SameSite=Lax`.

---

## Sécurité

- Mots de passe hachés (bcrypt) ; jetons JWT access court + refresh long avec rotation ; stockage uniquement en cookies `httpOnly` (jamais `localStorage`).
- Validation Zod de toute entrée externe ; en-têtes `helmet`, CORS restreint, rate limiting sur `/api`, payload limité à 10 kb, `x-powered-by` désactivé.
- Erreurs normalisées par le middleware `error-handler` (pas de stack trace en production).
- Aucun secret dans le code frontend ni dans une variable `NEXT_PUBLIC_*`.
- Images produits servies exclusivement par Cloudinary ; e-mails exclusivement via Resend côté serveur.
