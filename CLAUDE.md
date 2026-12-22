# CLAUDE.md — Règles permanentes du projet LABSSA

Ce fichier fixe les règles durables du projet (stack, parcours, architecture, conventions, sécurité). À lire avant toute modification. La **source de vérité de l'architecture** est le modèle C4 dans [`README.md`](README.md) et les parcours dans `diagrams/flows/*.mmd`.

---

## 1. Overview

**LABSSA** est une application web e-commerce **monolithique** : un storefront public (navigation invité + compte client) et une interface d'administration.

### Acteurs (C4 L1) — ne pas en ajouter ni en séparer sans mettre à jour le modèle C4

- **User** — acteur **unique** : visiteur invité et utilisateur authentifié ne sont pas séparés. Il navigue en invité, crée un compte au checkout, commande et suit ses commandes.
- **Admin** — **super admin disposant de tous les privilèges** (accès & rôles, stock, articles, commandes, dashboard). Il n'y a **pas** de distinction Admin / Super Admin.
- **Delivery Driver** — livreur : reçoit la commande dispatchée, remet le colis, met à jour le statut après livraison.

> Les acteurs **Guest** et **Super Admin** ont été retirés du modèle. Ne jamais les réintroduire (code, rôles, vocabulaire, diagrammes).

### Systèmes externes

- **Email Service** (Resend) — e-mails transactionnels de confirmation de commande.
- **Cloudinary** — stockage et diffusion des images produits.

### Conteneurs (C4 L2)

- **Web Frontend** (`frontend-lebssa/`) — storefront, panier, checkout, UI admin.
- **Backend API** (`backend_lebssa/`) — API, permissions, validation et logique métier.
- **LABSSA Database** (PostgreSQL) — articles, stock, commandes, comptes, données de ventes.

### Documentation et diagrammes

- Le modèle C4 est maintenu dans **IcePanel** ; `README.md` et `diagrams/` en sont les exports. Toute modification d'architecture se fait dans IcePanel puis ré-export : **ne pas éditer les PNG ni les `.mmd` à la main**.
- `labssa-workflow/` est **généré** par `labssa-workflow/build.py` / `build_simple.py` : modifier les scripts, pas les SVG/HTML produits. Si un générateur utilise un vocabulaire obsolète (ex. « Super Admin »), l'aligner sur le design actuel.
- Les fichiers `.miro_*.svg` et `.miro_dsl_spec.md` à la racine concernent la board Miro (DSL Canvas Composer), pas l'application.
- Tout changement de code qui modifie l'architecture, les composants ou un parcours doit être répercuté dans `README.md` / les flux.

---

## 2. Tech-Stack

| Partie | Dossier | Stack |
|---|---|---|
| Web Frontend | `frontend-lebssa/` | Next.js 16.5.3 (App Router), React 19.3, TypeScript strict, Tailwind CSS 4.3 (`@tailwindcss/turbopack`), ESLint 10 (flat config, `eslint-config-next`) |
| Backend API | `backend_lebssa/` | Node.js, Express 5, TypeScript strict (CommonJS), Prisma 7 + PostgreSQL (`@prisma/adapter-pg`), Zod 4, `jsonwebtoken`, `bcrypt`, `resend`, `cloudinary`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `morgan`, `dotenv`, `redis` + `rate-limit-redis` (optionnel — compteurs de débit partagés/cache éphémère, `REDIS_URL`) |
| Modèle C4 + parcours | `diagrams/` + `README.md` | Exports IcePanel (PNG) + diagrammes de séquence Mermaid |
| Diagrammes de workflow | `labssa-workflow/` | Générateurs Python (`build.py`, `build_simple.py`) → SVG/HTML |

- Frontend : `http://localhost:3000` — Backend : `http://localhost:4000` (`GET /health` = sonde de disponibilité).
- Base PostgreSQL : `DATABASE_URL` (ex. `postgresql://USER:PASSWORD@localhost:5432/lebssa?schema=public`).
- Librairies front déjà installées à privilégier avant d'en ajouter : `gsap`, `motion`, `three`, `@react-three/fiber`, `@react-three/drei`.
- Outils : Node.js 26, npm 11 — `tsx` (dev backend), `tsc` (build backend), `prisma` CLI.

### Variables d'environnement (backend uniquement — voir `backend_lebssa/.env.example`)

`NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN` (`15m`), `JWT_REFRESH_EXPIRES_IN` (`7d`), `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CORS_ORIGIN` (`http://localhost:3000`), `LOW_STOCK_THRESHOLD` (`5` — seuil « stock faible » du Dashboard), `REDIS_URL` (optionnelle — `redis://` ou `rediss://` ; absente = Redis désactivé : limiteurs en mémoire, aucun cache). Redis n'est jamais une source de vérité : les données métier restent en PostgreSQL ; seuls les compteurs de limitation de débit et un cache éphémère y vivent.

Règles : toute nouvelle variable est ajoutée à `src/config/env.ts` **et** à `.env.example` (sans valeur réelle). Ne jamais committer `.env`. Aucun secret ne doit apparaître dans une variable `NEXT_PUBLIC_*` ni dans le code frontend.

### Commandes utiles

```bash
# Backend (backend_lebssa/)
npm run dev          # tsx watch src/server.ts
npm run typecheck    # tsc --noEmit
npm run build        # prisma generate && tsc
npm run start        # node dist/server.js
npm run db:generate  # génère le client Prisma
npm run db:migrate   # migration en dev
npm run db:deploy    # applique les migrations (prod)
npm run db:studio    # Prisma Studio

# Frontend (frontend-lebssa/)
npm run dev          # next dev (port 3000)
npm run build
npm run lint
```

---

## 3. WorkFlow

Quatre parcours de référence (fichiers `diagrams/flows/*.mmd`). Le code doit rester fidèle à ces enchaînements.

### 3.1 User journey — vue contexte (`01-user-journey-context.mmd`)

1. Le User navigue en invité sur la boutique.
2. Il crée un compte au checkout pour commander.
3. La commande est confirmée → e-mail de confirmation envoyé par l'Email Service (livraison sous 2 jours).
4. La commande est dispatchée au Delivery Driver, qui appelle le User et lui remet le colis.
5. Le livreur met à jour le statut de la commande ; le User consulte ce statut dans son compte.
6. L'Admin (super admin) gère la boutique : accès, rôles, stock, articles, commandes.
7. Les images produits sont stockées et diffusées par Cloudinary.

### 3.2 User places an order — invité → authentifié (`02-user-places-order.mmd`)

1. Le User parcourt la boutique en invité (sans compte).
2. Web Frontend → **Catalog** : recherche, filtres par catégorie, fiche article.
3. Web Frontend → **Cart & Checkout** : ajout au panier, modification des quantités, suppression d'articles.
4. Web Frontend → **Auth & Roles** : au checkout, création de compte **ou** connexion (**obligatoire**).
5. Web Frontend → **Cart & Checkout** : saisie des coordonnées et de l'adresse de livraison, confirmation de la commande.
6. **Cart & Checkout → Order Management** : enregistre la commande confirmée → écrite dans la base.
7. **Cart & Checkout → Inventory** : met à jour le stock → quantité enregistrée dans la base.
8. **Cart & Checkout → Notification** : déclenche l'e-mail → **Email Service** envoie l'e-mail de confirmation (commande confirmée, livraison sous 2 jours) → livré au User.
9. **Dashboard & Analytics** lit la base : statistiques (revenus & stock) rafraîchies.

### 3.3 Delivery & status update (`03-delivery-status-update.mmd`)

1. **Order Management → Delivery Driver** : la commande est dispatchée pour livraison.
2. Le livreur appelle le User et lui remet le colis.
3. **Delivery Driver → Order Management** : confirme la livraison → nouveau statut enregistré en base.
4. Le User ouvre l'historique de ses commandes → Web Frontend demande le statut à **Order Management** → lit la base → le User voit le statut « livré ».

### 3.4 Admin manages the store (`04-admin-manage-store.mmd`)

1. **Admin → Auth & Roles** : gère les comptes, rôles & permissions.
2. L'Admin se connecte au Dashboard et pilote la boutique depuis le Web Frontend.
3. **Dashboard & Analytics** : consultation des métriques (revenus, commandes, stock) — lecture de la base.
4. **Order Management** : consultation et mise à jour des commandes clients — statuts enregistrés en base.
5. **Catalog** : gestion des articles, catégories et informations produit.
6. **Inventory** : mise à jour des quantités disponibles — stock enregistré en base.

### 3.5 Règles métier permanentes

1. **Navigation en invité** : catalogue, recherche, filtres par catégorie et fiche article accessibles sans compte.
2. **Compte obligatoire au checkout** : un invité peut remplir son panier, mais doit créer un compte ou se connecter pour confirmer sa commande.
3. **Ordre du parcours de commande** (immuable) : panier → checkout (compte obligatoire) → coordonnées + adresse de livraison → confirmation → enregistrement de la commande → mise à jour du stock → déclenchement de l'e-mail de confirmation → rafraîchissement des statistiques.
4. **E-mail de confirmation** : envoyé automatiquement après chaque commande ; il annonce une **livraison sous 2 jours**.
5. **Suivi de livraison** : la commande est dispatchée au livreur, qui met à jour son statut après remise ; le User consulte l'historique et le statut de ses commandes dans son compte.
6. **Stock** : toute commande confirmée décrémente les quantités disponibles ; un article épuisé est en **rupture** et n'est plus commandable.
7. **Admin** : gère comptes, rôles & permissions, dashboard, commandes, articles/catégories et stock.
8. **Images produits** : uniquement via **Cloudinary**. Aucune image produit sur le disque du backend ni dans `public/`. *Dérogation temporaire en cours* : les 21 variantes coloris (noir, rouge, bleu) des 7 visuels Higgsfield sont posées dans `frontend-lebssa/public/images/products/coloris/` (voir §4) en attendant l'upload Cloudinary et l'intégration en base ; à retirer de `public/` dès que l'API sert les URLs Cloudinary.

---

## 4. Architecture front-end (`frontend-lebssa/`)

### Arborescence cible

> Actuellement le projet est encore à la racine (`app/`, `public/`, alias `@/*` → `./*`). Pour passer à la structure ci-dessous : déplacer `app/` dans `src/app/`, regrouper le code dans `src/`, et pointer l'alias `@/*` vers `./src/*` dans `tsconfig.json`. `next.config.ts` / `eslint.config.mjs` restent à la racine.

```
frontend-lebssa/
│
├── public/
│   ├── images/                 # assets d'UI uniquement (jamais les images produits → Cloudinary)
│   │   └── products/           # ⚠ dérogation temporaire : coloris/ (21 variantes) + apercu-coloris.png, en attente Cloudinary/DB
│   └── icons/
│
├── src/
│   ├── app/                    # routing + pages uniquement (composition, pas de logique métier)
│   │   ├── (store)/            # storefront public, accessible en invité
│   │   │   ├── page.tsx
│   │   │   ├── products/       # catalogue, recherche, filtres
│   │   │   ├── categories/
│   │   │   └── cart/           # panier + checkout
│   │   │
│   │   ├── (auth)/             # login / register (création de compte aussi au checkout)
│   │   │   ├── login/
│   │   │   └── register/
│   │   │
│   │   ├── (account)/          # authentifié : profil, historique & statut des commandes
│   │   │   ├── profile/
│   │   │   └── orders/
│   │   │
│   │   ├── admin/              # réservé Admin (rôle revérifié par le Backend API)
│   │   │   ├── products/
│   │   │   ├── categories/
│   │   │   └── orders/
│   │   │
│   │   ├── layout.tsx
│   │   └── globals.css
│   │
│   ├── features/               # un dossier par domaine : components/ hooks/ services/ schemas/ types/
│   │   ├── auth/
│   │   ├── products/
│   │   ├── categories/
│   │   ├── cart/
│   │   ├── orders/
│   │   └── admin/
│   │
│   ├── components/
│   │   ├── ui/                 # primitives d'UI génériques
│   │   ├── layout/             # header, footer, nav, shells
│   │   └── shared/             # composants partagés entre features
│   │
│   ├── lib/
│   │   ├── api-client.ts       # SEUL point d'appel du Backend API
│   │   ├── utils.ts
│   │   └── constants.ts
│   │
│   ├── hooks/                  # hooks transverses
│   ├── types/                  # types transverses
│   └── config/                 # configuration front (pas de secrets)
│
├── package.json
└── tsconfig.json
```

### Correspondance avec le C4 — compléments obligatoires

L'arborescence ci-dessus doit couvrir **tous** les composants du design. À ajouter au fur et à mesure (mêmes conventions de dossiers) :

| Composant C4 | Emplacement frontend attendu |
|---|---|
| **Cart & Checkout** | `features/cart` (+ `features/checkout` si séparé) ; `app/(store)/cart` ; création de compte au checkout via `features/auth` |
| **Inventory** | `app/admin/stock/` + `features/inventory` (quantités, ruptures) |
| **Dashboard & Analytics** | `app/admin/page.tsx` (dashboard) + `features/dashboard` |
| **Auth & Roles** (comptes, rôles & permissions) | `app/admin/accounts/` + `features/users` |
| **Notification** | aucun code front : l'e-mail est déclenché côté serveur |

- `admin/` ne contient aujourd'hui que products / categories / orders : ajouter **stock**, **dashboard** et **accounts** (requis C4 L3).
- Il n'existe **pas** de feature `payments` : le design C4 ne comporte aucune étape de paiement (voir § 5).

### Règles front-end

- **Next.js 16.5 + React 19 + App Router**. Cette version comporte des ruptures d'API : avant d'écrire du code Next, **lire le guide concerné dans `frontend-lebssa/node_modules/next/dist/docs/`** et respecter `frontend-lebssa/AGENTS.md`. Les blocs `<!-- BEGIN/END:nextjs-* -->` de `AGENTS.md` sont gérés par `next dev` : ne pas les éditer.
- **TypeScript strict** ; alias `@/*` → `src/*` (cible).
- **Tailwind CSS v4** via `@tailwindcss/turbopack` : configuration CSS-first dans `src/app/globals.css`, **pas** de `tailwind.config.js`.
- `next.config.ts` active `cacheComponents` et `partialPrefetching` : en tenir compte pour la séparation composants serveur / client.
- **Server Components par défaut** ; `"use client"` uniquement quand l'interactivité l'exige (état, effets, événements). Ne pas marquer des arbres entiers comme client.
- **ESLint 10** (flat config, `eslint-config-next`) : `npm run lint` doit passer.
- **Feature-based** : chaque `features/<domaine>/` contient `components/`, `hooks/`, `services/`, `schemas/`, `types/`. Une feature n'importe pas les fichiers internes d'une autre feature (les partages vont dans `components/shared`, `lib/`, `hooks/`, `types/`).
- **`app/` ne contient que du routing et de la composition** ; la logique métier vit dans `features/`.
- **Accès données** : les `services/` appellent uniquement `lib/api-client.ts`, qui parle au **Backend API** (HTTP/JSON, base `http://localhost:4000`, préfixe `/api`, `credentials: "include"`). Aucun composant ne fait de `fetch` direct. **Jamais** d'accès direct à PostgreSQL, Cloudinary ou Resend ; **pas** de Route Handlers `app/api/*` servant de proxy vers la base ou les services externes.
- **Validation** : les formulaires sont validés par des schémas Zod dans `features/<domaine>/schemas/`, miroir de la validation backend (Zod est à installer côté frontend s'il n'y est pas encore).
- **Auth navigateur** : tokens portés par des cookies `httpOnly` posés par l'API ; jamais de token dans `localStorage` / `sessionStorage`. Les gardes de routes (masquer `admin/`, rediriger `(account)/`) sont du confort : la **seule autorité** est le Backend API, qui revérifie rôle/permission à chaque requête.
- **Images produits** : servies par Cloudinary (URL distantes ; déclarer `res.cloudinary.com` dans `next.config.ts` → `images.remotePatterns` quand `next/image` est utilisé). `public/images` ne contient que des assets d'interface — **seule exception temporaire** : `public/images/products/coloris/` (21 variantes noir / rouge / bleu des visuels Higgsfield, + `apercu-coloris.png` et `CREDITS.md`), posées avant l'intégration Cloudinary / DB ; aucun composant ne les référence pour l'instant, et le dossier sera supprimé de `public/` quand l'API servira les URLs Cloudinary.
- **Secrets** : aucun secret serveur dans le bundle client ; pas de secret en `NEXT_PUBLIC_*`. `src/config/` ne contient que de la configuration publique.
- UI admin : mêmes règles que le storefront (composants, `lib/api-client.ts`, cookies).

---

## 5. Architecture back-end (`backend_lebssa/`)

### Arborescence cible

> Structure en place : `src/app.ts` (construction de l'app) + `src/server.ts` (listen + shutdown), `src/config/env.ts`, `src/config/database.ts`, `src/middlewares/` (`authenticate`, `authorize`, `validate`, `error-handler`), `src/utils/api-response.ts`, `src/integrations/` (`cloudinary`, `resend`) et les modules sous `src/modules/` (squelettes : routeurs montés sous `/api/<module>`, logique métier à implémenter avec les modèles Prisma). `payments` / `integrations/payment` ne sont pas créés (hors design C4).

```
backend_lebssa/
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│
├── src/
│   ├── modules/                    # un dossier par domaine : *.routes / *.controller / *.service / *.validation / *.types
│   │   ├── auth/                   # Auth & Roles : register, login, refresh, logout
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.validation.ts  # schémas Zod
│   │   │   └── auth.types.ts
│   │   ├── users/                  # Auth & Roles : comptes, rôles & permissions (admin)
│   │   ├── products/               # Catalog : articles (+ upload images via integrations/cloudinary)
│   │   ├── categories/             # Catalog : catégories
│   │   ├── cart/                   # Cart & Checkout : panier + confirmation de commande
│   │   ├── orders/                 # Order Management : commandes, statuts, suivi, dispatch livreur
│   │   └── payments/               # ⚠ hors design C4 — voir « Correspondance C4 »
│   │
│   ├── middlewares/
│   │   ├── authenticate.ts         # vérifie le JWT access (cookie httpOnly)
│   │   ├── authorize.ts            # vérifie rôle / permission
│   │   ├── validate.ts             # valide body / params / query avec un schéma Zod
│   │   └── error-handler.ts        # réponses d'erreur JSON uniformes
│   │
│   ├── integrations/
│   │   ├── cloudinary/             # utilisé UNIQUEMENT par products (Catalog)
│   │   ├── resend/                 # utilisé UNIQUEMENT par notifications/orders (Notification)
│   │   └── payment/                # ⚠ hors design C4
│   │
│   ├── config/
│   │   ├── env.ts                  # SEUL accès à process.env (schéma Zod)
│   │   └── database.ts             # singleton PrismaClient
│   │
│   ├── utils/
│   │   └── api-response.ts         # enveloppe de réponse succès / erreur
│   │
│   ├── generated/prisma/           # client Prisma généré, ignoré par git
│   ├── app.ts                      # construction de l'app Express (middlewares, routes, /health)
│   └── server.ts                   # listen(env.PORT) + arrêt propre SIGINT/SIGTERM
│
├── prisma7.config.ts               # connexion DATABASE_URL pour la CLI Prisma
├── .env                            # local uniquement — jamais commité
├── .env.example
├── package.json
└── tsconfig.json
```

### Correspondance modules ↔ composants C4 (L3)

| Module | Composant C4 | Rôle / frontière |
|---|---|---|
| `auth`, `users` | **Auth & Roles** | Comptes, login, rôles & permissions. Seul à gérer comptes et rôles |
| `products`, `categories` | **Catalog** | Articles, catégories, recherche & filtres. **Seul** à appeler Cloudinary (via `integrations/cloudinary`) |
| `cart` | **Cart & Checkout** | Panier, quantités, checkout. **Orchestre** la confirmation : commande (`orders`) → stock (`inventory`) → e-mail (`notifications`) |
| `orders` | **Order Management** | Commandes, statuts, historique & suivi ; reçoit les mises à jour du livreur. **Seul** à écrire les commandes et statuts |
| `inventory` *(à créer)* | **Inventory** | Quantités en stock & ruptures. **Seul** à modifier le stock |
| `notifications` *(à créer)* | **Notification** | E-mail de confirmation automatique. **Seul** à appeler Resend (via `integrations/resend`) |
| `dashboard` *(à créer)* | **Dashboard & Analytics** | Statistiques de revenus & de stock. **Lecture seule** sur la base |
| `payments`, `integrations/payment` | ⚠ **absent du design C4** | Ne pas implémenter sans d'abord mettre à jour IcePanel + `README.md` : les parcours ne comportent aucune étape de paiement |

Modules à créer pour couvrir le C4 : `inventory`, `notifications`, `dashboard` (mêmes conventions : `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.validation.ts`, `*.types.ts`). Chaque module est monté sous `/api/<module>`.

### Règles back-end

- **Séparation des couches par module** : `*.routes.ts` déclare les routes et la chaîne de middlewares (`authenticate`, `authorize`, `validate`) ; `*.controller.ts` ne fait que HTTP (req → service → `utils/api-response`) ; `*.service.ts` porte la logique métier et l'accès Prisma ; `*.validation.ts` contient les schémas Zod ; `*.types.ts` les types du module.
- **`app.ts` / `server.ts`** : `app.ts` construit l'app (middlewares globaux, montage `/api`, `/health`) ; `server.ts` se contente de `listen(env.PORT)` et de l'arrêt propre (`server.close` sur `SIGINT` / `SIGTERM`).
- **Middlewares globaux déjà en place — ne pas les retirer ni les affaiblir** : `helmet`, `cors({ origin: env.CORS_ORIGIN, credentials: true })`, `express.json` / `urlencoded` limité à `10kb`, `cookie-parser`, `rateLimit` sur `/api` (300 req / 15 min), `app.disable("x-powered-by")`, `app.set("trust proxy", 1)`, `morgan` (format `combined` en production, `dev` sinon).
- **Express 5**, projet **CommonJS** (imports relatifs sans extension, comme dans le code existant).
- **Configuration** : toute variable d'environnement passe par `src/config/env.ts` (Zod). **Interdit** d'utiliser `process.env` ailleurs que dans `src/config/env.ts` et `prisma7.config.ts`.
- **Prisma 7** :
  - Importer le client depuis `generated/prisma/client` (chemin relatif au fichier) — **jamais** `@prisma/client`.
  - Toujours passer par le singleton `src/config/database.ts` (adaptateur `PrismaPg`).
  - La connexion (`DATABASE_URL`) est lue par `prisma7.config.ts` ; le bloc `datasource` de `schema.prisma` n'a **pas** d'`url`.
  - Toute évolution du schéma passe par une migration (`npm run db:migrate` en dev, `db:deploy` en prod). Chaque modèle métier est ajouté avec son module.
- **Validation** : toute entrée externe (body, params, query) passe par le middleware `validate` avec un schéma **Zod** du module avant d'atteindre le contrôleur ; les types sont inférés des schémas.
- **Auth** : JWT **access** court (`15m`) + **refresh** long (`7d`), avec **deux secrets distincts** (≥ 32 caractères) ; mots de passe hachés avec **bcrypt** ; refresh token en cookie `httpOnly` (CORS `credentials: true` + `cookie-parser`). Chaque route protégée enchaîne `authenticate` puis `authorize` (rôle/permission) **côté serveur**.
- **Erreurs** : toutes les erreurs passent par `middlewares/error-handler.ts` → réponse JSON uniforme (`utils/api-response.ts`), sans stack trace ni détail interne en production.
- **Intégrations** : `integrations/resend` (Resend) appelé uniquement par `notifications` ; `integrations/cloudinary` (Cloudinary) appelé uniquement par `products`. Aucun autre module n'importe ces dossiers.
- **Langue** : identifiants, fichiers, types et messages d'erreur d'environnement en anglais ; commentaires et documentation en français.
- **TypeScript strict** (`noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noEmitOnError`) : valider avec `npm run typecheck` et `npm run build`.

### À ne jamais faire

- Réintroduire **Guest** ou **Super Admin** comme acteurs, rôles ou concepts.
- Implémenter `payments` / `integrations/payment` sans mise à jour préalable du modèle C4 (IcePanel + `README.md`).
- Faire appeler PostgreSQL, Cloudinary ou Resend directement par le frontend.
- Appeler Cloudinary hors de `products` (Catalog), Resend hors de `notifications` (Notification), écrire le stock hors d'`inventory` ou les commandes hors d'`orders`.
- Lire `process.env` hors de `src/config/env.ts` et `prisma7.config.ts`, ou importer `@prisma/client` directement.
- Committer `.env` ou écrire de vraies valeurs dans `.env.example`.
- Éditer à la main les exports de diagrammes (PNG, `.mmd`, SVG de `labssa-workflow/`).
- Retirer ou affaiblir les middlewares de sécurité globaux (helmet, cors, rate-limit, limite de payload).

---

## État d'avancement (à tenir à jour)

- **Backend** : infrastructure en place (`src/app.ts` + `src/server.ts`, middlewares de sécurité, CSRF, `/health`, error-handler uniforme, `config/env.ts`, `config/database.ts`, intégrations). **Tous les modules C4 sont implémentés** : `auth` & `users` (inscription, connexion, refresh/logout, mot de passe oublié/réinitialisé, cookies `httpOnly`, rotation des refresh tokens, RBAC ; comptes, rôles & permissions Admin : `GET/POST/PATCH/DELETE /api/users`, `PATCH /api/users/:id/role`, garde du dernier Admin), `categories` (`GET /api/categories[/:id]` public, CRUD Admin, slug unique, anti-cycle), `products` (catalogue public `PUBLISHED` : recherche, filtre catégorie par slug/UUID, tri, pagination ; CRUD Admin, variantes ; images via Cloudinary `POST /api/products/:id/images` multipart et suppression — jamais de fichier sur disque), `cart` (panier invité par cookie `httpOnly` `lebssa_cart` fusionné dans le panier du compte à la connexion, quantités bornées par le stock ; `POST /api/cart/checkout` exige le compte et orchestre en transaction `inventory` (décrément atomique conditionnel) → `orders` → suppression du panier, puis e-mail de confirmation `notifications` hors transaction), `orders` (commandes, historique des statuts, transitions contrôlées, annulation qui rend le stock, dispatch au Delivery Driver, remise confirmée par le livreur assigné), `inventory` (`GET /api/inventory`, `PATCH /api/inventory/:productId`), `dashboard` (`GET /api/dashboard/metrics` : revenus hors commandes annulées, commandes par statut, stock actif / ruptures / stock faible), `notifications` (e-mails de réinitialisation, de confirmation de commande et de changement de statut rendus ; Resend exclusif au module). Script ADMIN `npm run admin:create`. Lecture Admin : `GET /api/products` honore `?status=` (`all` inclus) et `GET /api/products/:id` renvoie aussi les articles non publiés ; `GET /api/categories?includeHidden=true` renvoie aussi les catégories masquées (ignoré pour un non-Admin) ; le détail de commande expose `deliveryDriver`. Suite `npm test` : 144 tests (141 passent, 3 Redis ignorés sans `REDIS_URL`), voir `backend_lebssa/TESTING.md`. `orders` déclenche l'e-mail de changement de statut (`notifications`) à chaque transition (dispatch, remise, annulation, note reprise) hors transaction — un échec d'e-mail n'annule pas la transition.
- **Frontend** : arborescence cible `src/` en place (alias `@/*` → `./src/*`, `proxy.ts` pour la langue, `cacheComponents` + `partialPrefetching` + `globalNotFound`). **Français uniquement** depuis décision produit (URL `/{fr}`, `src/proxy.ts` redirige `/en`, `/ar` et les chemins sans langue vers `/fr`, sélecteur de langue retiré ; dictionnaires EN/AR conservés dans `src/i18n/dictionaries/` mais non servis). Design system calqué sur Icebug dans `src/app/globals.css` (jetons `@theme` : encre #262626, bordures #ececec, orange #cf7a52, vert forêt #3c4c3d, gris #878787 ; police Mona Sans partout (l’ancien mono JetBrains est aliasé sur Mona Sans) / Alexandria pour l’arabe) : chrome fixe (bandeau annonce gris clair + en-tête mono centré, transparent sur le hero d'accueil via `body:has(#hero-title)`), hero en deux colonnes (texte éditorial + photo, sans bascule 3D), slider produit carré façon Icebug, highlight éditorial plein écran, footer vert forêt en mono. Pas de `usePathname` ni de `transform` sur le wrapper global (bloquerait le prerender `cacheComponents` et piégerait le chrome fixe). **Écrans livrés** (aucune donnée d’exemple : les écrans adossés à l’API affichent squelettes, états vides / indisponibles / erreur ; les modules backend sont désormais implémentés) : accueil composé de (chrome et pied portés par le layout `(store)` : Announcement Bar, Header, Footer) : Hero, Remises (`#promotions`, ticker défilant −50 %, 3 coloris du sweat badgés −50 %, révélés par `motion` au défilement, pastille tournante et pulsation des badges gated `prefers-reduced-motion`) ; cartes cliquables → fiche promo `/promotions/sweat?color=noir|rouge|bleu` (`features/products/components/promo-sweat-detail.tsx` : coloris, tailles et stock lus dans les variantes réelles du Catalog via l'API, ajout au panier partagé, prix catalogue affiché), Shop by Category (`#categories`, tuiles catégories API, `useCategories`), New Arrivals (`#new-arrivals`, `ProductRail` 4 tuiles `GET /api/products?sort=newest&pageSize=4`), Editorial / Lookbook (`#lookbook`, planches coloris en quinconce), « La pièce » (`#piece`, `PieceGallery`, photos mannequins), Best Sellers (`#best-sellers`, `ProductRail` 4 tuiles API — pas encore de tri par ventes, même requête que le catalogue), Promotional Banner (`#promo`, aplat encre + visuel sweat bleu, promesse de service réelle), Newsletter (`#newsletter`, champ e-mail validé par Zod, service pas encore branché → état « à venir », jamais de fausse confirmation) ; les anciens blocs `ManifestoSection`, `StepsSection`, `CtaBand` et `FeaturedProducts` restent dans le code mais ne sont plus montés sur l'accueil, PLP `/products` + `/categories/[slug]` (recherche, filtres, tri, pagination dans l’URL), PDP `/products/[slug]` (galerie photo + visionneuse 3D, variantes réelles, stock, panier), panier (tiroir + page), checkout (compte obligatoire, coordonnées, adresse, récapitulatif, confirmation), auth (connexion, inscription, mot de passe oublié / réinitialisation), compte (profil, commandes, détail + suivi), admin `/admin/*` (garde ADMIN + 6 écrans branchés sur l'API, chaque feature portant ses schémas Zod, services et hooks : dashboard `features/dashboard` métriques lecture seule ; articles `features/products` filtres statut/catégorie, recherche, pagination, création/édition, variantes, upload/suppression d'images Cloudinary ; catégories `features/categories` CRUD, parent, position, visibilité ; commandes `features/orders` liste/filtre, détail, dispatch au livreur, remise, annulation motivée, historique ; stock `features/inventory` quantités par variante avec recherche et pagination ; comptes & rôles `features/users` CRUD, rôles, garde du dernier Admin), `/atelier` (référence design system, noindex), 404 localisé + `global-not-found`. **API** : `src/lib/api-client.ts` seul point d’appel (enveloppe, 401 → refresh unique, erreurs `ApiError`), services + schémas Zod par feature, jetons en cookies `httpOnly`. **3D** : React Three Fiber + drei, vêtements GLB réels CC0 Grab3D (`public/models/` — veste, baskets ; `hoodie.glb` et `tshirt.glb` ne sont plus référencés par le registre ; crédits dans `CREDITS.md`) + pièces procédurales générées par code, aucun fichier (`src/components/three/procedural/` : socle surfaces / tissu / imprimés canvas maison ; `hoodie`, `tshirt`, `shorts`, `cap` — silhouettes streetwear inspirées du concept Hellstar, imprimés Lebssa originaux sans reprise de logo ou d'asset tiers ; doudoune `puffer` de `puffer-geometry.ts` / `puffer-jacket.tsx`, listée sur `/atelier` ; clés `puffer`, `hoodie`, `tshirt`, `shorts`, `cap` dans `PROCEDURAL_MODELS`, à côté de `GARMENT_MODELS` pour les GLB ; hero sur le hoodie en teinte écru `HERO_ECRU`, `/atelier` liste les 7 modèles), éclairage studio procédural, teintes calculées à la volée, chargement différé + pause hors écran, repli textuel, `prefers-reduced-motion` respecté. `npm run lint`, `npx tsc --noEmit` et `npm run build` passent. **Visuels produits temporaires** : les 21 variantes coloris (noir / rouge / bleu) des 7 photos Higgsfield sont copiées dans `public/images/products/coloris/` (+ `apercu-coloris.png`, `CREDITS.md`, cf. `docs/higgsfield-product-media.md`) en attendant l'upload Cloudinary et l'intégration DB/API — référencées uniquement par la section Promotions (3 coloris du sweat), le Lookbook, le Promotional Banner et les tuiles « Shop by category » de l'accueil (photo par slug : chaussures, t-shirt, veste) ; les 14 photos studio fond blanc de `public/images/products/studio-white/` (+ `apercu-studio-white.png`, `CREDITS.md`) sont référencées par la tuile « Pantalon » (jean indigo) et par les fiches produits du seed (veste bomber, sweat demi-zip, jean droit, hoodie zippé, veste zippée col montant, veste en velours côtelé) ; les 4 photos mannequins de « La pièce » sont dans `public/images/products/mannequins/` (+ `CREDITS.md`) ; les 6 photos de baskets détourées sur fond blanc `#FFFFFF` sont dans `public/images/products/chaussures/` (+ `CREDITS.md`, sources dans `media/chaussures/`), référencées par 6 fiches « Baskets … Lebssa » de la catégorie Chaussures et par la tuile « Chaussures » ; les 3 photos t-shirt / polo détourées sur fond blanc `#ffffff` sont dans `public/images/products/tshirts/` (+ `CREDITS.md`, sources dans `media/tshirts-white/`, générées par `tools/process_tshirt_photos.py`), référencées chacune par une fiche produit de la catégorie T-shirts (« T-shirt coton noir Lebssa », « T-shirt coton écru Lebssa », « Polo gris chiné Lebssa ») (dérogation temporaire à la règle « images produits hors `public/` ») ; les 4 photos de doudounes détourées sur fond blanc `#FFFFFF` sont dans `public/images/products/doudounes/` (+ `CREDITS.md`, sources dans `media/doudounes/`, générées par `tools/process_doudoune_photos.py`), référencées chacune par une fiche de la catégorie Doudounes et par la tuile « Doudounes ».
- **Git** : seul `frontend-lebssa/` est un dépôt git (son propre `.git`) ; la racine et `backend_lebssa/` n'en ont pas.
- **Environnement local de dev** : `backend_lebssa/.env` (non commité) pointe vers un cluster PostgreSQL dédié au projet dans `backend_lebssa/.pgdata` (port 55432, ignoré par git ; `pg_ctl`/`psql` fournis par PostgreSQL 18), bases `lebssa` et `lebssa_test` migrées. `npm run seed:fake` insère 6 catégories, 25 articles (23 publiés, 1 brouillon, 1 archivé), 6 commandes et 4 comptes de démo (`admin@`, `driver@`, `client@`, `client2@lebssa.test`, mot de passe `Lebssa2026!`). La clé Resend du `.env` est réelle (envois transactionnels actifs, expéditeur `onboarding@resend.dev` en attendant un domaine vérifié dans Resend) ; les clés Cloudinary restent factices (upload d'images via l'admin en échec tant que de vraies clés ne sont pas fournies).
