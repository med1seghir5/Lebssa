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
  <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white">
  <a href="backend_lebssa"><img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white"></a>
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white">
  <img alt="Zod" src="https://img.shields.io/badge/Zod-4-3E67B1?logo=zod&logoColor=white">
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

---

## 1. Overview

**LEBASSTI** is a monolith e-commerce web application: a public storefront (guest browsing + account), a customer area and an admin back-office.

- **Storefront** — guests browse/search/filter the catalog, open product pages (photo gallery) and fill a cart. Checkout requires an account (create one on the spot or sign in).
- **Ordering** — checkout stores the order transactionally (atomic stock decrement + order creation), sends a confirmation e-mail (delivery within 2 days) and customers track status in their account.
- **Admin** (`/admin`) — dashboard metrics, products & variants (Cloudinary images), categories, orders (cancel with stock restore, driver dispatch, delivery confirmation), inventory and accounts & roles.
- **Permanent rules** live in [`CLAUDE.md`](CLAUDE.md); the C4 model is maintained in Miro with PNG exports in [`diagrams/`](diagrams/README.md).

```
frontend-lebssa/   Next.js App Router storefront + admin UI (src/app, src/features, src/components, src/lib)
backend_lebssa/    Express 5 + Prisma 7 API (src/modules, src/middlewares, src/integrations, src/config, prisma)
diagrams/          C4 model PNG exports
assets/            README assets (banners, order flow, DB diagram)
```

---

## 2. Workflow

**User journey:** guest browses the shop → creates an account at checkout → order confirmed + confirmation e-mail (2-day delivery) → order dispatched to a **Delivery Driver** → driver delivers and updates the status → customer sees status in their account → **Admin** manages accounts/roles, catalog, stock, orders and dashboard.

**Order lifecycle** (`assets/order-flow.svg`):

1. **Cart** — guest cart (`httpOnly` cookie) or account cart, merged on sign-in; quantities capped by stock.
2. **Account** — register or sign in is **required at checkout**.
3. **Order** — order + `CONFIRMED` history written in one transaction.
4. **Stock** — variant stock decremented atomically; insufficient stock rolls everything back.
5. **E-mail** — confirmation sent via Resend once the order is committed.

**Delivery & admin:** `CONFIRMED → DISPATCHED → DELIVERED`, or `CANCELLED` (reasoned, restores stock). Transitions are conditional/atomic so concurrent updates apply once; each transition emails the customer and is recorded in history. Out-of-stock items can no longer be ordered. Product images are stored and delivered only through Cloudinary.

---

## 3. Tech Stack

| Layer | Stack |
|---|---|
| **Frontend** | Next.js 16.5.3 (App Router, Server Components, `cacheComponents`), React 19.3, TypeScript strict, Tailwind CSS 4.3, ESLint 10, Zod 4, `motion`, `gsap` |
| **Backend** | Node.js 26, Express 5, TypeScript strict (CommonJS), Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Zod 4, `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit` (+ optional Redis), `resend`, `cloudinary` |
| **External** | Resend (transactional e-mails), Cloudinary (images), Redis (optional rate-limit store) |

**Run locally** (Node 26, npm 11, PostgreSQL):

```bash
# Backend — create backend_lebssa/.env first
cd backend_lebssa && npm install && npm run db:generate && npm run db:migrate && npm run seed:fake && npm run dev   # :4000

# Frontend — create frontend-lebssa/.env.local with NEXT_PUBLIC_API_URL=http://localhost:4000
cd frontend-lebssa && npm install && npm run dev                                                                    # :3000/fr
```

Demo accounts (password `Lebassti2026!`): `admin@lebassti.test` (ADMIN), `driver@lebassti.test` (DELIVERY_DRIVER), `client@lebassti.test`, `client2@lebassti.test` (CUSTOMER).

**Environment:** backend variables go through `src/config/env.ts` (Zod): `DATABASE_URL`, `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (≥ 32 chars, distinct), `RESEND_API_KEY` / `RESEND_FROM_EMAIL`, `CLOUDINARY_*`, `CORS_ORIGIN` (+ optional `CORS_EXTRA_ORIGINS`), `FRONTEND_URL`, `LOW_STOCK_THRESHOLD`, optional `REDIS_URL`. Frontend: `NEXT_PUBLIC_API_URL`, optional `NEXT_PUBLIC_SITE_URL`. Never commit `.env` or put secrets in `NEXT_PUBLIC_*`.

**Useful commands:** `backend_lebssa` — `npm test` (147 tests), `npm run typecheck`, `npm run db:deploy`, `npm run admin:create`; `frontend-lebssa` — `npm run lint`, `npm run build`.

---

## 4. C4 Model (System Design)

| Level | What it represents | Below |
|---|---|---|
| **C1 — Context** | System as a whole, actors and external systems | [4.1](#41-c1--context) |
| **C2 — Container** | Deployable units and their interactions | [4.2](#42-c2--container) |
| **C3 — Component** | Internal components of each container | [4.3](#43-c3--component) |
| **C4 — Code** | Modules, classes, functions and files | [4.4](#44-c4--code) |

### 4.1 C1 — Context

<p align="center">
  <img src="diagrams/LABSSA-C4-L1-System-Context.png" width="100%" alt="C4 L1 — System context">
</p>

- **Actors:** **User** (guest → customer, orders & tracks delivery), **Admin** (full privileges), **Delivery Driver** (receives dispatched orders, delivers, updates status).
- **External systems:** **Email Service (Resend)** — transactional e-mails; **Cloudinary** — product images and site visuals.

The user-journey context diagram is `diagrams/LABSSA-C4-L1-Context-and-User-Workflow.png`.

### 4.2 C2 — Container

<p align="center">
  <img src="diagrams/LABSSA-C4-L2-Containers.png" width="100%" alt="C4 L2 — Containers">
</p>

| Container | Role | Stack |
|---|---|---|
| **Web Frontend** (`frontend-lebssa/`) | Storefront, cart, checkout, admin UI | Next.js 16 · React 19 · Tailwind 4 |
| **Backend API** (`backend_lebssa/`) | REST API, permissions, validation, business logic | Express 5 · Prisma 7 · Zod 4 |
| **LEBASSTI Database** | Products, stock, orders, accounts, sales | PostgreSQL |
| **Email Service** · **Cloudinary** | Transactional e-mails · image storage | Resend · Cloudinary |

The frontend reaches the API only via `src/lib/api-client.ts` (HTTP/JSON under `/api`, `httpOnly` cookies, uniform envelope, single 401 refresh). No direct access to PostgreSQL, Cloudinary or Resend. The backend is the only authority for sessions, roles, validation and errors.

### 4.3 C3 — Component

<p align="center">
  <img src="diagrams/LABSSA-C4-L3-Components.png" width="100%" alt="C4 L3 — Backend API components">
</p>

| Backend module (`src/modules/`) | Component | Responsibility |
|---|---|---|
| `auth`, `users` | **Auth & Roles** | Accounts, login, password reset, roles & permissions |
| `products`, `categories` | **Catalog** | Articles, variants, categories, search/filters, Cloudinary images |
| `cart` | **Cart & Checkout** | Cart, quantities, checkout orchestration |
| `orders` | **Order Management** | Orders, status transitions, history, dispatch |
| `inventory` | **Inventory** | Stock quantities & out-of-stock |
| `notifications` | **Notification** | Transactional e-mails via Resend |
| `dashboard` | **Dashboard & Analytics** | Read-only revenue & stock metrics |

No `payments` module: the design has no payment step. Frontend: `app/[locale]/` routing only (store, auth, account, admin, atelier), `features/*` domains (components/hooks/services/schemas/types), `components/{ui,layout,shared}`, `lib/api-client.ts`, `i18n/` (French only).

### 4.4 C4 — Code

```
app.ts → global middlewares (helmet, cors, json 10kb, cookies, rate-limit, csrf, /health)
  → /api/<module> (*.routes.ts) → authenticate → authorize → validate(Zod)
    → *.controller.ts (HTTP) → *.service.ts (logic + Prisma transactions) → config/database.ts
```

- **Backend key files:** `app.ts` (`createApp`), `server.ts`, `config/env.ts` (only `process.env` access), `config/database.ts` (Prisma singleton), `middlewares/authenticate|authorize|validate|csrf|error-handler`, `utils/api-response.ts`, per-module `routes/controller/service/validation/types`, `scripts/create-admin|seed-fake-data`.
- **Frontend key files:** `lib/api-client.ts`, `features/*/services|schemas|hooks|components`, `config/site.ts`, `app/[locale]/layout.tsx`, `proxy.ts` (redirects to `/fr`), `i18n/`.
- **API base `/api`**, envelope `{ success, data }` / `{ success, error }`: auth (`/auth/*`), users, categories, products (+ variants & images), cart (`/cart/checkout`), orders (`/orders`, status), inventory, dashboard metrics. Full contracts in `src/modules/*/*.routes.ts`.

---

## 5. Database Design

PostgreSQL through **Prisma 7** — schema in [`backend_lebssa/prisma/schema.prisma`](backend_lebssa/prisma/schema.prisma), changes shipped as migrations (`npm run db:migrate` / `db:deploy`), connection in `prisma7.config.ts`, generated client imported from `generated/prisma/client` via `src/config/database.ts`.

<p align="center">
  <img src="assets/db-design.png" width="100%" alt="LEBASSTI database design — core entities and relations">
</p>

| Domain | Tables |
|---|---|
| **Auth & roles** | `users` (`email` unique, `role` enum, `deactivatedAt`), `sessions` (hashed refresh token + rotation/revocation), `password_reset_tokens` (single-use, hashed), `addresses` |
| **Catalog** | `categories` (hierarchy, `slug` unique, visibility/position), `products` (`slug` unique, decimal price, `DRAFT/PUBLISHED/ARCHIVED`), `product_images` (Cloudinary URL + public id), `product_variants` (`size`, `color`, unique `sku`, `stock`, unique `(productId, size, color)`), `collections`, `collection_products`, `wishlist_items` |
| **Cart** | `carts` (per user or guest token), `cart_items` (unique `(cartId, variantId)`, `quantity`) |
| **Orders** | `orders` (`number` unique, `status`, `subtotal/total`, `DZD`, contact/shipping snapshots, `deliveryDriverId`, timestamps), `order_items` (name/slug/size/colour/price snapshots, nullable product/variant FKs), `order_status_history` (audit trail) |

**Integrity:** UUID PKs; money in `Decimal(10,2)`; order items keep purchase-time snapshots with `ON DELETE SET NULL` while orders restrict user deletion; ephemeral user data cascades; stock decrement and status transitions are atomic conditional updates in transactions (stock never negative, single restore); token hashes stored only as `char(64)` with expiry.

---

## 6. Security Design

- **Auth:** bcrypt passwords; short access JWT (`15m`) + refresh JWT (`7d`) signed with two distinct secrets; tokens only in `httpOnly` cookies; refresh tokens hashed in `sessions`, rotated, revocable on logout.
- **RBAC:** `CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER`; every protected route runs `authenticate` → `authorize` server-side; account re-read on each request (deleted/deactivated/demoted loses access immediately); last-admin guard; role-scoped order access.
- **Input & errors:** Zod validation on every body/params/query; Prisma parameterized queries; uniform JSON error handler with no stack traces in production.
- **HTTP hardening:** `helmet`, `x-powered-by` disabled, restricted CORS with credentials (`CORS_ORIGIN` + optional extras), `SameSite=None; Secure` in prod / `Lax` locally, CSRF origin check on unsafe methods, rate limiting on `/api` (300/15 min, stricter on auth; optional Redis shared store), 10 kb payload limit.
- **Secrets & isolation:** env validated by Zod in `config/env.ts`; `.env` never committed; no secrets in frontend/`NEXT_PUBLIC_*`; Cloudinary called only by `products`, Resend only by `notifications`; images served only from Cloudinary.
- **Transactions & e-mail:** atomic checkout/stock/status updates; HTML escaping in e-mail templates; reset tokens single-use with short TTL (15–30 min).

---

<p align="center"><sub><strong>LEBASSTI</strong> — Next.js 16 · Express 5 · Prisma 7 · PostgreSQL · Resend · Cloudinary — see <a href="frontend-lebssa/README.md">frontend README</a> and <a href="backend_lebssa/README.md">backend README</a>.</sub></p>
