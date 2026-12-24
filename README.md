<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg">
    <img src="assets/banner-dark.svg" alt="LEBASSTI — E-commerce Web App" width="100%">
  </picture>
</p>

<p align="center">
  <a href="frontend-lebssa"><img alt="Next.js" src="https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white"></a>
  <a href="frontend-lebssa"><img alt="React" src="https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white">
</p>
<p align="center">
  <a href="backend_lebssa"><img alt="Node.js" src="https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white"></a>
  <a href="backend_lebssa"><img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white"></a>
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white">
  <img alt="Zod" src="https://img.shields.io/badge/Zod-4-3E67B1?logo=zod&logoColor=white">
</p>
<p align="center">
  <img alt="Resend" src="https://img.shields.io/badge/Resend-emails-000000?logo=resend&logoColor=white">
  <img alt="Cloudinary" src="https://img.shields.io/badge/Cloudinary-media-3448C5?logo=cloudinary&logoColor=white">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-optional-DC382D?logo=redis&logoColor=white">
  <img alt="Vercel" src="https://img.shields.io/badge/Vercel-frontend-000000?logo=vercel&logoColor=white">
  <img alt="Render" src="https://img.shields.io/badge/Render-backend-46E3B7?logo=render&logoColor=white">
</p>

<p align="center">
  <strong>A full-stack e-commerce platform — public storefront, account-gated checkout and admin back-office.</strong>
</p>

<p align="center">
  <sub>
    <a href="#1-overview">1. Overview</a> ·
    <a href="#2-workflow">2. Workflow</a> ·
    <a href="#3-tech-stack">3. Tech Stack</a> ·
    <a href="#4-c4-model-system-design">4. C4 Model</a> ·
    <a href="#5-database-design">5. Database Design</a> ·
    <a href="#6-security-design">6. Security Design</a>
  </sub>
</p>

<p align="center">
  <img src="assets/divider.svg" width="100%" alt="">
</p>

---

## 1. Overview

**LEBASSTI** is a monolith e-commerce web application:

- **Storefront** — guests can browse the catalog, search, filter by category, sort, paginate, open product pages (photo gallery) and fill a cart. An account is required at checkout (create one on the spot or sign in).
- **Ordering** — checkout stores the order in a transaction (atomic stock decrement + order creation), then sends a confirmation e-mail (2-day delivery promise). Customers follow their order status from their account.
- **Admin back-office** — dashboard metrics, products & variants (images stored on Cloudinary), categories, orders (cancellation with stock restore, driver dispatch and delivery confirmation), stock and user accounts & roles.

The architecture is driven by a **C4 model** kept in [`diagrams/`](diagrams/) and permanent engineering rules in [`CLAUDE.md`](CLAUDE.md).

### Features

**Storefront**

- Guest navigation: catalog, search, category filters, sorting, pagination
- Product page with photo gallery
- Shared cart (drawer + page) with stock-bounded quantities; guest cart (httpOnly cookie) merged into the account cart on sign-in
- Checkout: **account required** (register or sign in), contact details, delivery address, summary
- Order confirmation e-mail with 2-day delivery promise
- Customer area: profile, order history, order detail and live status
- Auth: register, login, forgot/reset password
- French-only UI (`/fr`), localized 404

**Admin · `/admin`**

| Screen | What it does |
|---|---|
| **Dashboard** | Read-only metrics: revenue (excluding cancelled orders), orders by status, active stock / out-of-stock / low-stock |
| **Products** | CRUD, variants, publish status (published / draft / archived), search, filters, Cloudinary image upload & delete |
| **Categories** | CRUD, parent hierarchy, ordering, visibility |
| **Orders** | Filtered list, detail, cancel with reason (restores stock), dispatch to a delivery driver, confirm delivery, status history |
| **Inventory** | Stock quantities per variant, search, pagination |
| **Accounts & roles** | User CRUD, role assignment, last-admin guard |

### Repository layout

```
.
├── frontend-lebssa/      # Storefront + admin UI (Next.js App Router)
│   ├── src/app/          # Routes only (layout + page composition)
│   ├── src/features/     # Feature-based domain code (components/hooks/services/schemas)
│   ├── src/components/   # UI primitives, layout, shared
│   ├── src/lib/          # api-client (single API entry point), utils
├── backend_lebssa/       # REST API (Express 5 + Prisma 7)
│   ├── src/modules/      # auth, users, products, categories, cart, orders, inventory, dashboard, notifications
│   ├── src/middlewares/  # authenticate, authorize, csrf, validate, rate-limit, error-handler
│   ├── src/integrations/ # cloudinary (products only), resend (notifications only)
│   ├── src/config/       # env (Zod), database (Prisma singleton), redis
│   ├── src/scripts/      # create-admin, seed-fake-data
│   └── prisma/           # schema + migrations
├── diagrams/             # C4 model PNG exports + diagrams README
├── assets/               # Animated README assets (banners, logo, divider, order flow)
├── CLAUDE.md             # Permanent project rules
└── README.md
```

---

## 2. Workflow

### User journey — high level

1. The **User** browses the shop as a guest.
2. They create an account at checkout to place an order.
3. The order is confirmed → a confirmation e-mail is sent by the **Email Service** (delivery within 2 days).
4. The order is dispatched to a **Delivery Driver**, who calls the customer and hands over the parcel.
5. The driver updates the order status; the customer sees it in their account.
6. The **Admin** manages the shop: accounts, roles, stock, products, categories and orders.
7. Product images are stored and delivered by **Cloudinary**.

### Order lifecycle

<p align="center">
  <img src="assets/order-flow.svg" width="100%" alt="Animated order lifecycle: cart, account, order, stock, e-mail">
</p>

1. **Cart** — guest cart (`httpOnly` cookie) or account cart, merged on sign-in; quantities are capped by available stock.
2. **Account** — creating an account or signing in is **required at checkout**.
3. **Order** — checkout stores the order and its `CONFIRMED` status history in a single transaction.
4. **Stock** — variant stock is decremented atomically; insufficient stock rolls the whole order back.
5. **E-mail** — a confirmation e-mail (2-day delivery promise) is sent through Resend once the order is committed.
6. **Dashboard** — analytics read the committed order and stock data.

### Delivery & status updates

1. **Order Management → Delivery Driver**: the order is dispatched to a driver.
2. The driver delivers the parcel and updates the status (`DISPATCHED` → `DELIVERED`).
3. **Delivery Driver → Order Management**: the new status is written to the database with history; a status e-mail is triggered.
4. The customer opens their order history → the status is read from Order Management and displayed.
5. Cancellation (`CANCELLED`) is reasoned, restores the stock and is recorded in history. Transitions are conditional and atomic so a concurrent cancellation/delivery applies only once.

### Admin manages the store

1. **Admin → Auth & Roles**: manages accounts, roles and permissions.
2. The Admin signs in to the dashboard and drives the shop from the web frontend.
3. **Dashboard & Analytics**: reads revenue, orders and stock metrics.
4. **Order Management**: views and updates customer orders; statuses are persisted.
5. **Catalog**: manages products, categories and product information.
6. **Inventory**: updates available quantities; stock is persisted.

### Business rules (permanent)

1. **Guest browsing**: catalog, search, category filters and product pages are accessible without an account.
2. **Account required at checkout**: a guest may fill a cart but must create an account or sign in to confirm an order.
3. **Order flow order**: cart → checkout (account required) → contact details + delivery address → confirmation → order persisted → stock updated → confirmation e-mail sent → analytics refreshed.
4. **Confirmation e-mail**: sent automatically after each order and announces **delivery within 2 days**.
5. **Delivery tracking**: order dispatched to the driver, who updates its status after hand-over; the customer sees history and status in their account.
6. **Stock**: every confirmed order decrements available quantities; an out-of-stock item is in **rupture** and cannot be ordered.
7. **Admin**: manages accounts, roles & permissions, dashboard, orders, products/categories and stock.
8. **Product images**: only through **Cloudinary**; no product image on the backend disk or in `public/`.

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16.5.3 (App Router, Server Components first, `cacheComponents`, `partialPrefetching`), React 19.3, TypeScript strict, Tailwind CSS 4.3 (`@tailwindcss/turbopack`), ESLint 10, Zod 4, `motion`, `gsap` |
| **Backend** | Node.js 26, Express 5, TypeScript strict (CommonJS), Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Zod 4, `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit` (+ optional `redis`), `morgan`, `multer`, `resend`, `cloudinary` |
| **Diagrams** | C4 model generated with Miro (PNG exports) |

Default URLs: frontend `http://localhost:3000`, backend `http://localhost:4000` (health probe `GET /health`).

### Getting started

**Prerequisites:** Node.js 26 and npm 11; PostgreSQL (database `lebssa`; a `lebssa_test` database is used by the test suite); optional external accounts: Resend (e-mails), Cloudinary (product images), Redis (shared rate-limit counters).

```bash
# Backend
cd backend_lebssa
# create backend_lebssa/.env with the variables listed below
npm install
npm run db:generate
npm run db:migrate          # or npm run db:deploy
npm run seed:fake           # optional demo dataset
npm run dev                 # http://localhost:4000 — GET /health

# Frontend
cd frontend-lebssa
# create frontend-lebssa/.env.local with NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:3000 → /fr
```

Demo accounts created by `seed:fake` (password `Lebassti2026!`): `admin@lebassti.test` (ADMIN), `driver@lebassti.test` (DELIVERY_DRIVER), `client@lebassti.test` and `client2@lebassti.test` (CUSTOMER). An Admin account can also be created with `npm run admin:create`.

> See [`frontend-lebssa/README.md`](frontend-lebssa/README.md) and [`backend_lebssa/README.md`](backend_lebssa/README.md) for detailed docs per app.

### Environment variables

**Backend — `backend_lebssa/.env` (create locally, never commit)**

| Variable | Purpose |
|---|---|
| `NODE_ENV`, `PORT` | Environment (`development` / `production`) and HTTP port (4000) |
| `DATABASE_URL` | PostgreSQL connection (`postgresql://USER:PASSWORD@localhost:5432/lebssa?schema=public`) |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two distinct secrets (≥ 32 chars each) |
| `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | Token lifetimes (`15m`, `7d`) |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Token issuer / audience |
| `FRONTEND_URL` | Public frontend origin (e-mail links, password-reset redirect) |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | Reset token lifetime (15–30 min) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Transactional e-mail provider |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Product image storage |
| `CORS_ORIGIN` | Allowed frontend origin (`http://localhost:3000`) |
| `CORS_EXTRA_ORIGINS` *(optional)* | Additional allowed frontend origins, comma-separated (e.g. `https://www.lebassti.com,https://lebassti.com`) — accepted for CORS and CSRF |
| `LOW_STOCK_THRESHOLD` | "Low stock" threshold shown on the dashboard (5) |
| `REDIS_URL` *(optional)* | Shared rate-limit store / ephemeral cache; absent → in-memory limiters |

Every variable goes through `backend_lebssa/src/config/env.ts` (Zod schema). Never commit `.env`.

**Frontend — `frontend-lebssa/.env.local` (create locally, never commit)**

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | API base URL (`http://localhost:4000`) — never put secrets in `NEXT_PUBLIC_*` |
| `NEXT_PUBLIC_SITE_URL` *(optional)* | Public site origin (`http://localhost:3000` by default) used for canonical URLs, Open Graph, `sitemap.xml` and `robots.txt` |

### Scripts

**`backend_lebssa`**

| Command | Effect |
|---|---|
| `npm run dev` | Watch-mode server (`tsx watch src/server.ts`) |
| `npm run build` | `prisma generate && tsc` |
| `npm run start` | Run compiled server (`node dist/server.js`) |
| `npm run typecheck` | TypeScript check without emit |
| `npm run db:generate` / `db:migrate` / `db:deploy` / `db:studio` | Prisma commands |
| `npm run admin:create` | Create an Admin account |
| `npm run seed:fake` | Insert demo dataset |
| `npm test` | Test suite (Node test runner + supertest) |

**`frontend-lebssa`**

| Command | Effect |
|---|---|
| `npm run dev` | Next.js dev server (port 3000) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |

---

## 4. C4 Model (System Design)

The architecture is documented with the **C4 model** maintained in **Miro**; the exported PNGs live in [`diagrams/`](diagrams/README.md) and are never edited by hand.

| Level | What it represents | Documentation below |
|---|---|---|
| **C1 — Context** | The system as a whole, its actors and external systems | [4.1](#41-c1--context) |
| **C2 — Container** | Deployable/runnable units and their interactions | [4.2](#42-c2--container) |
| **C3 — Component** | Internal components of each container and their responsibilities | [4.3](#43-c3--component) |
| **C4 — Code** | Classes, modules, functions and files that implement each component | [4.4](#44-c4--code) |

### 4.1 C1 — Context

<p align="center">
  <img src="diagrams/LABSSA-C4-L1-System-Context.png" width="100%" alt="C4 L1 — System context">
</p>

<p align="center">
  <img src="diagrams/LABSSA-C4-L1-Context-and-User-Workflow.png" width="100%" alt="C4 L1 — Context and user workflow">
</p>

**Actors**

- **User** — single actor: browses the store as a guest, creates an account at checkout, orders and tracks delivery.
- **Admin** — super admin with every privilege: accounts & roles, dashboard, products, categories, orders and stock.
- **Delivery Driver** — receives dispatched orders, hands over parcels and updates the delivery status.

**External systems**

- **Email Service (Resend)** — transactional e-mails: order confirmation (2-day delivery promise), status updates, password reset.
- **Cloudinary** — storage and delivery of product images, hero visuals and favicon.

### 4.2 C2 — Container

<p align="center">
  <img src="diagrams/LABSSA-C4-L2-Containers.png" width="100%" alt="C4 L2 — Containers">
</p>

| Container | Responsibility | Stack |
|---|---|---|
| **Web Frontend** (`frontend-lebssa/`) | Storefront, cart, checkout, admin UI | Next.js 16 · React 19 · Tailwind 4 |
| **Backend API** (`backend_lebssa/`) | REST API, permissions, validation and business logic | Express 5 · Prisma 7 · Zod 4 |
| **LEBASSTI Database** | Products, stock, orders, accounts, sales data | PostgreSQL |
| **Email Service** (external) | Transactional e-mails | Resend |
| **Cloudinary** (external) | Product image storage & delivery | Cloudinary |

- The frontend talks to the API only through `src/lib/api-client.ts` — HTTP/JSON under `/api`, `httpOnly` cookies, uniform envelope, single 401 refresh attempt. No direct access to PostgreSQL, Cloudinary or Resend.
- The backend is the only authority: sessions, roles and permissions (`authenticate` → `authorize`), Zod validation on every input and a uniform JSON error handler.

### 4.3 C3 — Component

<p align="center">
  <img src="diagrams/LABSSA-C4-L3-Components.png" width="100%" alt="C4 L3 — Backend API components">
</p>

**Backend API components (`src/modules/`)**

| Module | C4 component | Responsibility |
|---|---|---|
| `auth`, `users` | **Auth & Roles** | Accounts, login, password reset, roles & permissions |
| `products`, `categories` | **Catalog** | Articles, variants, categories, search & filters, Cloudinary images (only `products` calls Cloudinary) |
| `cart` | **Cart & Checkout** | Cart, quantities, checkout orchestration: order → stock → confirmation e-mail |
| `orders` | **Order Management** | Orders, status transitions, history (only module writing orders and statuses) |
| `inventory` | **Inventory** | Stock quantities & out-of-stock (only module mutating stock) |
| `notifications` | **Notification** | Transactional e-mails via Resend (only module calling Resend) |
| `dashboard` | **Dashboard & Analytics** | Read-only revenue & stock metrics |

> There is no `payments` module: the C4 design has no payment step.

**Frontend components (`src/`)**

| Area | Responsibility |
|---|---|
| `app/[locale]/` | Routing and page composition only: `(store)` storefront, `(auth)`, `(account)`, `admin/`, `atelier/` |
| `features/*` | Feature-based domains: components, hooks, services, schemas, types (`products`, `categories`, `cart`, `orders`, `auth`, `account`, `inventory`, `dashboard`, `users`, `admin`, …) |
| `components/ui`, `components/layout`, `components/shared` | UI primitives, fixed chrome (announcement bar, header, footer, search overlay), shared components |
| `lib/api-client.ts` | Single entry point to the Backend API (envelope, 401 refresh, `ApiError`) |
| `i18n/` | French dictionaries and locale helpers (`/fr`) |

**External integrations**

- `integrations/cloudinary` — used only by `products`.
- `integrations/resend` — used only by `notifications`.

### 4.4 C4 — Code

**Backend request flow (code level)**

```
Express app (app.ts)
  └─ global middlewares: helmet, cors, json/urlencoded (10 kb), cookie-parser,
     compression, morgan, rate-limit (/api), csrfProtection, /health
       └─ /api/<module> router (*.routes.ts)
            └─ authenticate → authorize → validate(Zod)   (middlewares/*)
                 └─ *.controller.ts        (HTTP only: req → service → api-response)
                      └─ *.service.ts     (business logic + Prisma access)
                           ├─ config/database.ts (Prisma singleton)
                           └─ integrations/* (only the owning module)
```

**Key backend files**

| File / symbol | Responsibility |
|---|---|
| `src/app.ts` — `createApp()` | Builds the Express app, mounts global security middlewares and module routers |
| `src/server.ts` | Listens on `env.PORT`, graceful shutdown on `SIGINT` / `SIGTERM` |
| `src/config/env.ts` — `env`, `parseEnv()` | Only access to `process.env`; Zod schema for every variable |
| `src/config/database.ts` — `prisma` | PrismaClient singleton using `@prisma/adapter-pg` (`generated/prisma/client`) |
| `src/config/redis.ts` — `redisKey()`, `getRedis()` | Optional Redis store; keys namespaced `lebassti:<env>:…` |
| `src/middlewares/authenticate.ts` | Verifies the JWT access cookie and re-reads the account in PostgreSQL |
| `src/middlewares/authorize.ts` | Checks role / permission (Admin, Delivery Driver, Customer) |
| `src/middlewares/validate.ts` | Validates body / params / query with the module's Zod schemas |
| `src/middlewares/csrf.ts` — `csrfProtection` | Rejects unsafe cookie-based requests from non-allowed origins |
| `src/middlewares/error-handler.ts` | Uniform JSON error envelope, no stack traces in production |
| `src/utils/api-response.ts` | `{ success: true, data }` / `{ success: false, error }` helpers (`ApiError`) |
| `src/modules/*/*.routes.ts` | Route declarations and middleware chains |
| `src/modules/*/*.controller.ts` | Thin HTTP handlers |
| `src/modules/*/*.service.ts` | Business rules and Prisma transactions |
| `src/modules/*/*.validation.ts` | Zod input schemas (`*.types.ts` inferred types) |
| `src/scripts/create-admin.ts` | Controlled Admin account creation outside the API |
| `src/scripts/seed-fake-data.ts` | Demo dataset (categories, products, orders, accounts) |

**Key frontend files**

| File / symbol | Responsibility |
|---|---|
| `src/lib/api-client.ts` | Single HTTP client: base URL, credentials, envelope parsing, single 401 refresh retry, `ApiError` |
| `src/features/<domain>/services/*` | Domain API calls built on `api-client.ts` |
| `src/features/<domain>/schemas/*` | Zod schemas mirroring backend validation |
| `src/features/<domain>/components/*`, `hooks/*` | Domain UI and state |
| `src/config/site.ts` | Public config (`siteConfig`: name, API URL, site URL, currency, delivery days) |
| `src/i18n/` | Locale config, `getDictionary()`, `useI18n()` provider, FR/EN/AR dictionaries |
| `src/app/[locale]/layout.tsx` | Root layout: metadata, Open Graph, theme, fixed chrome |
| `src/proxy.ts` | Locale routing (redirects `/en`, `/ar`, and bare paths to `/fr`) |

**API overview (code-level module contracts)**

Base: `/api`. Uniform envelope `{ success: true, data }` or `{ success: false, error }`. Authentication uses httpOnly cookies; every protected route runs `authenticate` then `authorize` (role / permission) server-side.

| Module | Main endpoints |
|---|---|
| `auth` | `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`; `GET /api/auth/me` |
| `users` *(Admin)* | `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:id`, `PATCH /api/users/:id/role` |
| `categories` | `GET /api/categories[/:id]` (public; `includeHidden` for Admin), Admin CRUD |
| `products` | `GET /api/products`, `GET /api/products/:id` (UUID or slug; public = published); Admin CRUD, variants, `POST /api/products/:id/images`, `DELETE /api/products/:id/images/:imageId` |
| `cart` | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:itemId`, `POST /api/cart/checkout` (account required) |
| `orders` | `GET /api/orders`, `GET /api/orders/:id` (role-scoped); `PATCH /api/orders/:id/status` (Admin) |
| `inventory` *(Admin)* | `GET /api/inventory` (`?search=`, pagination), `PATCH /api/inventory/:productId` |
| `dashboard` *(Admin)* | `GET /api/dashboard/metrics` |

Full routes, Zod schemas and responses live in `backend_lebssa/src/modules/*/*.routes.ts`.

---

## 5. Database Design

The database is **PostgreSQL**, accessed through **Prisma 7**. The schema lives in [`backend_lebssa/prisma/schema.prisma`](backend_lebssa/prisma/schema.prisma) and every change goes through a migration in `prisma/migrations/` (`npm run db:migrate` in dev, `npm run db:deploy` in production). The connection string is read by `prisma7.config.ts`; the generated client is imported from `generated/prisma/client` (never `@prisma/client` directly) through `src/config/database.ts`.

<p align="center">
  <img src="assets/db-design.png" width="100%" alt="LEBASSTI database design — core entities and relations">
</p>

### Entity–Relationship overview

```mermaid
erDiagram
    User ||--o{ Session : owns
    User ||--o| PasswordResetToken : owns
    User ||--o{ Address : has
    User ||--o| Cart : owns
    User ||--o{ Order : places
    User ||--o{ Order : "delivers"
    User ||--o{ WishlistItem : saves
    Category ||--o{ Category : "parent of"
    Category ||--o{ Product : contains
    Product ||--o{ ProductImage : has
    Product ||--o{ ProductVariant : has
    Product ||--o{ CollectionProduct : listed_in
    Product ||--o{ WishlistItem : saved_in
    Product ||--o{ OrderItem : ordered_as
    Collection ||--o{ CollectionProduct : contains
    Cart ||--o{ CartItem : contains
    ProductVariant ||--o{ CartItem : selected_as
    ProductVariant ||--o{ OrderItem : snapshot_of
    Order ||--o{ OrderItem : contains
    Order ||--o{ OrderStatusHistory : tracks
```

### Tables

| Table | Purpose | Key columns / constraints |
|---|---|---|
| `users` | Customer, Admin and Delivery Driver accounts | `id` uuid PK · `email` unique · `passwordHash` · `role` enum(`CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER`) · `deactivatedAt?` |
| `sessions` | Refresh-token sessions with rotation | `id` uuid PK · `userId` FK→users (cascade) · `refreshTokenHash`, `previousTokenHash?` char(64) · `expiresAt`, `revokedAt?`, `previousRotatedAt?` · indexes `userId`, `expiresAt` |
| `password_reset_tokens` | Single-use password reset token | `id` uuid PK · `userId` unique FK→users (cascade) · `tokenHash` unique char(64) · `expiresAt`, `usedAt?` |
| `addresses` | Customer delivery addresses | `id` uuid PK · `userId` FK→users (cascade) · recipient/phone/line1/city… · `country` default `MA` · `isDefault` |
| `categories` | Product categories (hierarchy) | `id` uuid PK · `slug` unique · `parentId?` self-FK (set null) · `isVisible` · `position` |
| `products` | Catalog articles | `id` uuid PK · `slug` unique · `price` decimal(10,2) · `categoryId` FK→categories (restrict) · `status` enum(`DRAFT`, `PUBLISHED`, `ARCHIVED`) · index `(status, categoryId)` |
| `product_images` | Cloudinary images of a product | `id` uuid PK · `productId` FK→products (cascade) · `url` · `cloudinaryPublicId` · `alt?` · `position` |
| `product_variants` | Size/colour variants and stock | `id` uuid PK · `productId` FK→products (cascade) · `size`, `color` · `sku` unique (nullable) · `stock` · `isActive` · unique `(productId, size, color)` |
| `collections` | Optional product collections | `id` uuid PK · `slug` unique · `name` · `isVisible` |
| `collection_products` | Collection ↔ product join | PK `(collectionId, productId)` · `position` · both FKs cascade |
| `wishlist_items` | User ↔ product wishlist | PK `(userId, productId)` · both FKs cascade |
| `carts` | One cart per user or guest session | `id` uuid PK · `userId?` unique FK→users (cascade) · `guestToken?` unique char(64) |
| `cart_items` | Cart lines | `id` uuid PK · `cartId` FK→carts (cascade) · `variantId` FK→product_variants (cascade) · `quantity` · unique `(cartId, variantId)` |
| `orders` | Confirmed orders | `id` uuid PK · `number` unique · `userId` FK→users (restrict) · `status` enum(`CONFIRMED`, `DISPATCHED`, `DELIVERED`, `CANCELLED`) · `subtotal`, `total` decimal(10,2) · `currency` char(3) default `DZD` · contact + shipping snapshots · `deliveryDriverId?` FK→users (set null) · `cartId?` unique · `dispatchedAt?`, `deliveredAt?`, `cancelledAt?` |
| `order_items` | Order line snapshots (survive catalog edits) | `id` uuid PK · `orderId` FK→orders (cascade) · `productId?`/`variantId?` (set null) · `productName`, `productSlug`, `variantSize`, `variantColor`, `unitPrice`, `quantity`, `lineTotal` |
| `order_status_history` | Audit trail of status changes | `id` uuid PK · `orderId` FK→orders (cascade) · `status` · `note?` · `changedBy?` · `createdAt` |

### Design rules & integrity

- **UUID primary keys** (`@db.Uuid`) for all entities; **camelCase columns** mapped to snake_case tables via `@@map`.
- **Money** stored as `Decimal(10,2)` (`unitPrice`, `lineTotal`, `subtotal`, `total`, product `price`), currency `DZD` by default.
- **Order snapshots**: `order_items` keep product name/slug/size/colour/price at purchase time; product/variant FKs are nullable with `ON DELETE SET NULL`. Orders keep `userId` with `ON DELETE RESTRICT` so customer history is never silently deleted.
- **Stock is never negative**: checkout decrements variants with a conditional atomic update inside a transaction; failure rolls the order back.
- **Status transitions are atomic**: conditional `updateMany` on the expected status inside a transaction guarantees a single cancellation/delivery and single stock restore.
- **Cascade / restrict**: user-owned ephemeral data (sessions, addresses, carts, reset tokens, wishlist) cascades; catalog deletion is restricted while products reference a category; deleting a driver sets `deliveryDriverId = NULL`.
- **Sessions & password resets** store only token hashes (`char(64)`), never raw tokens, with expiry timestamps.
- **Migrations**: schema updates are always shipped as SQL migration files; a data migration renames legacy brand strings in existing catalog rows.

---

## 6. Security Design

| Domain | Measures |
|---|---|
| **Authentication** | Passwords hashed with **bcrypt**; JWT **access** token (short-lived, `15m`) + **refresh** token (long-lived, `7d`) signed with **two distinct secrets** (≥ 32 chars). Tokens are transported only in `httpOnly` cookies (never `localStorage` / `sessionStorage`). Refresh tokens are stored hashed in `sessions`, rotated on refresh (previous hash kept briefly to detect reuse), revocable on logout. |
| **Authorization (RBAC)** | Roles `CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER`. Every protected route chains `authenticate` → `authorize` **server-side**; the frontend route guards are only convenience. `authenticate` re-reads the account on every request: a deleted, deactivated or demoted account loses access immediately. Admin mutations guard the last remaining Admin. Order access is role-scoped (customer sees own orders, driver sees assigned ones, Admin sees all). |
| **Input validation** | Every external input (body, params, query) passes through the `validate` middleware with module-level **Zod** schemas before reaching controllers; frontend forms mirror them with Zod. Outputs are shaped DTOs; Prisma parameterizes SQL. |
| **Transport & headers** | HTTPS in production; `helmet` security headers; `x-powered-by` disabled; `trust proxy` set behind the proxy; CORS restricted to configured origins with `credentials: true` (`CORS_ORIGIN` + optional `CORS_EXTRA_ORIGINS`); `SameSite=None; Secure` cookies in production cross-site, `SameSite=Lax` locally. |
| **CSRF** | Cookie-authenticated unsafe methods require an allowed `Origin`/`Referer` (`csrfProtection` middleware applied to `/api`). Rejected origins receive `403 CSRF_REJECTED`. |
| **Rate limiting & payload limits** | Global rate limit on `/api` (300 req / 15 min), stricter per-route limiters for auth, plus optional Redis-backed shared store (`rate-limit-redis`, keys namespaced `lebassti:<env>:…`) for multi-instance deployments; `express.json` / `urlencoded` limited to **10 kb**. |
| **Error handling** | All errors flow through `middlewares/error-handler.ts` → uniform JSON envelope, no stack traces or internal details in production; `404` handler localized for the API. |
| **Secrets & configuration** | All environment variables validated by Zod in `src/config/env.ts` (the only `process.env` access besides `prisma7.config.ts`). `.env` is never committed. No server secret in frontend code or `NEXT_PUBLIC_*`. `src/config/` holds only public configuration. |
| **Integrations isolation** | Cloudinary is called only by `products` (`integrations/cloudinary`); Resend only by `notifications` (`integrations/resend`). Frontend never talks directly to PostgreSQL, Cloudinary or Resend — only through `src/lib/api-client.ts`. Product images are served exclusively from Cloudinary (no disk storage), uploaded with admin authorization and cache invalidation on delete. |
| **Transactional integrity** | Checkout, stock decrement, cancellation/stock restore and status transitions are atomic PostgreSQL transactions with conditional updates; a failure cannot leave partial orders, double-restored stock or duplicate transitions. |
| **Email safety** | Transactional e-mail templates escape all dynamic HTML (`escapeHtml`) and values are typed; reset tokens are single-use with short TTL (15–30 min) and stored hashed. |
| **Browser & UI safety** | httpOnly cookies prevent token theft via XSS; React escapes rendered text by default; external links/inputs constrained; `metadataBase` and canonical URLs configured; `robots.txt` excludes private areas (`/admin`, `/account`, `/cart`, `/login`, …). |
| **Privacy** | Deactivated accounts lose access immediately; refresh sessions can be revoked; order history snapshots avoid exposing deleted catalog foreign keys; `.env`, database credentials and API keys are absent from git. |

### Security tests & checks

- Backend test suite covers auth, refresh rotation, password reset, role guards, cart/checkout stock boundaries, order transitions and CSRF/origin rules (`npm test`).
- `npm run typecheck` (strict TS, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`), `npm run lint` and `npm run build` should pass before deployment.

---

## Tests

```bash
cd backend_lebssa
npm test
```

Node test runner + supertest (147 tests: 144 pass, 3 skipped without `REDIS_URL`). Requires a `lebssa_test` PostgreSQL database.

---

## Deployment

- **Frontend** — Vercel (project `lebssa-frontend`), `NEXT_PUBLIC_API_URL` set to the public API URL and `NEXT_PUBLIC_SITE_URL` set to the public frontend origin (canonical URLs, Open Graph, sitemap).
- **Backend** — Node service (e.g. Render), complete environment variables, `npm run db:deploy` on deploy, `FRONTEND_URL` and `CORS_ORIGIN` set to the public frontend origin.
- In production (cross-site HTTPS), auth cookies are issued with `SameSite=None; Secure`; locally they stay `SameSite=Lax`.

---

## Design system & diagrams

The **HLD diagrams** (C4 C1–C3, generated with **Miro**) are embedded in [4. C4 Model](#4-c4-model-system-design) above. The detailed architecture and design-system overview lives in [`diagrams/README.md`](diagrams/README.md).

The model is maintained in **Miro**; the PNG exports live in [`diagrams/`](diagrams/) and are never edited by hand.

Frontend design tokens (colors, typography, components) live in `frontend-lebssa/src/app/globals.css` and are showcased on the `/fr/atelier` page.

---

<p align="center">
  <img src="assets/divider.svg" width="100%" alt="">
</p>

<p align="center">
  <img src="assets/logo.svg" width="56" height="56" alt="LEBASSTI">
</p>

<p align="center">
  <sub><strong>LEBASSTI</strong> — Next.js 16 · Express 5 · Prisma 7 · PostgreSQL · Resend · Cloudinary</sub>
</p>

<p align="center"><em>Built with ❤️ by the LEBASSTI team</em></p>
