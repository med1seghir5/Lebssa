<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg">
    <img src="assets/banner-dark.svg" alt="LABSSA — E-commerce Web App" width="100%">
  </picture>
</p>

<p align="center">
  <a href="frontend-lebssa"><img alt="Next.js" src="https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white"></a>
  <a href="frontend-lebssa"><img alt="React" src="https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-187-000000?logo=threedotjs&logoColor=white">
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
    <a href="#overview">Overview</a> ·
    <a href="#features">Features</a> ·
    <a href="#architecture--high-level-design-hld">Architecture</a> ·
    <a href="#order-lifecycle">Order lifecycle</a> ·
    <a href="#repository-layout">Repository layout</a> ·
    <a href="#tech-stack">Tech stack</a> ·
    <a href="#getting-started">Getting started</a> ·
    <a href="#environment-variables">Environment</a> ·
    <a href="#database">Database</a> ·
    <a href="#scripts">Scripts</a> ·
    <a href="#api-overview">API</a> ·
    <a href="#tests">Tests</a> ·
    <a href="#design-system--diagrams">Diagrams</a> ·
    <a href="#deployment">Deployment</a> ·
    <a href="#security">Security</a>
  </sub>
</p>

<p align="center">
  <img src="assets/divider.svg" width="100%" alt="">
</p>

---

## Overview

**LABSSA** is a monolith e-commerce web application:

- **Storefront** — guests can browse the catalog, search, filter by category, sort, paginate, open product pages (photo gallery + interactive 3D viewer) and fill a cart. An account is required at checkout (create one on the spot or sign in).
- **Ordering** — checkout stores the order in a transaction (atomic stock decrement + order creation), then sends a confirmation e-mail (2-day delivery promise). Customers follow their order status from their account.
- **Admin back-office** — dashboard metrics, products & variants (images stored on Cloudinary), categories, orders (cancellation with stock restore), stock and user accounts & roles.

The architecture is driven by a **C4 model** kept in [`diagrams/`](diagrams/) and permanent engineering rules in [`CLAUDE.md`](CLAUDE.md).

---

## Features

### Storefront
- Guest navigation: catalog, search, category filters, sorting, pagination
- Product page with photo gallery and 3D garment viewer (GLB + procedural models, React Three Fiber)
- Shared cart (drawer + page) with stock-bounded quantities; guest cart (httpOnly cookie) merged into the account cart on sign-in
- Checkout: **account required** (register or sign in), contact details, delivery address, summary
- Order confirmation e-mail with 2-day delivery promise
- Customer area: profile, order history, order detail and live status
- Auth: register, login, forgot/reset password
- French-only UI (`/fr`), localized 404

### Admin · `/admin`
| Screen | What it does |
|---|---|
| **Dashboard** | Read-only metrics: revenue (excluding cancelled orders), orders by status, active stock / out-of-stock / low-stock |
| **Products** | CRUD, variants, publish status (published / draft / archived), search, filters, Cloudinary image upload & delete |
| **Categories** | CRUD, parent hierarchy, ordering, visibility |
| **Orders** | Filtered list, detail, cancel with reason (restores stock), status history |
| **Inventory** | Stock quantities per variant, search, pagination |
| **Accounts & roles** | User CRUD, role assignment, last-admin guard |

---

## Architecture — High-Level Design (HLD)

LABSSA is a **monolith**: one Next.js web app, one Express API and one PostgreSQL database. The architecture is documented with the **C4 model** in **Miro** (levels 1 to 3); the exported diagrams live in [`diagrams/`](diagrams/README.md). Each level below zooms into the previous one.

### L1 — System context

<p align="center">
  <img src="diagrams/LABSSA-C4-L1-System-Context.png" width="100%" alt="C4 L1 — System context">
</p>

**Actors**
- **User** — browses the store as a guest, creates an account at checkout, orders and tracks delivery.
- **Admin** — super admin with every privilege: accounts & roles, dashboard, products, categories, orders and stock.

**External systems**
- **Email Service (Resend)** — transactional e-mails: order confirmation (2-day delivery promise), status updates, password reset.
- **Cloudinary** — storage and delivery of product images, hero visuals and favicon.

### L1 — Context & user journey

<p align="center">
  <img src="diagrams/LABSSA-C4-L1-Context-and-User-Workflow.png" width="100%" alt="C4 L1 — Context and user workflow">
</p>

Guest browsing → account created at checkout → order confirmed and e-mail sent → customer tracks the order status from their account.

### L2 — Containers

<p align="center">
  <img src="diagrams/LABSSA-C4-L2-Containers.png" width="100%" alt="C4 L2 — Containers">
</p>

| Container | Responsibility | Stack |
|---|---|---|
| **Web Frontend** (`frontend-lebssa/`) | Storefront, cart, checkout, admin UI | Next.js 16 · React 19 · Tailwind 4 · Three.js |
| **Backend API** (`backend_lebssa/`) | REST API, permissions, validation and business logic | Express 5 · Prisma 7 · Zod 4 |
| **LABSSA Database** | Products, stock, orders, accounts, sales data | PostgreSQL |

- The frontend talks to the API only through `src/lib/api-client.ts` — HTTP/JSON under `/api`, `httpOnly` cookies, uniform envelope, single 401 refresh attempt. No direct access to PostgreSQL, Cloudinary or Resend.
- The backend is the only authority: sessions, roles and permissions (`authenticate` → `authorize`), Zod validation on every input and a uniform JSON error handler.

### L3 — Components (Backend API)

<p align="center">
  <img src="diagrams/LABSSA-C4-L3-Components.png" width="100%" alt="C4 L3 — Backend API components">
</p>

| Module (`src/modules/`) | C4 component | Responsibility |
|---|---|---|
| `auth`, `users` | **Auth & Roles** | Accounts, login, password reset, roles & permissions |
| `products`, `categories` | **Catalog** | Articles, variants, categories, search & filters, Cloudinary images (only `products` calls Cloudinary) |
| `cart` | **Cart & Checkout** | Cart, quantities, checkout orchestration: order → stock → confirmation e-mail |
| `orders` | **Order Management** | Orders, status transitions, history (only module writing orders and statuses) |
| `inventory` | **Inventory** | Stock quantities & out-of-stock (only module mutating stock) |
| `notifications` | **Notification** | Transactional e-mails via Resend (only module calling Resend) |
| `dashboard` | **Dashboard & Analytics** | Read-only revenue & stock metrics |

> There is no `payments` module: the C4 design has no payment step.
---

## Order lifecycle

<p align="center">
  <img src="assets/order-flow.svg" width="100%" alt="Animated order lifecycle: cart, account, order, stock, e-mail">
</p>

1. **Cart** — guest cart (`httpOnly` cookie) or account cart, merged on sign-in; quantities are capped by available stock.
2. **Account** — creating an account or signing in is **required at checkout**.
3. **Order** — checkout stores the order and its `CONFIRMED` status history in a single transaction.
4. **Stock** — variant stock is decremented atomically; insufficient stock rolls the whole order back.
5. **E-mail** — a confirmation e-mail (2-day delivery promise) is sent through Resend once the order is committed.

---

## Repository layout

```
.
├── frontend-lebssa/      # Storefront + admin UI (Next.js App Router)
│   ├── src/app/          # Routes only (layout + page composition)
│   ├── src/features/     # Feature-based domain code (components/hooks/services/schemas)
│   ├── src/components/   # UI primitives, layout, shared, 3D
│   ├── src/lib/          # api-client (single API entry point), utils
│   └── public/models/    # GLB 3D garment models
├── backend_lebssa/       # REST API (Express 5 + Prisma 7)
│   ├── src/modules/      # auth, users, products, categories, cart, orders, inventory, dashboard, notifications
│   ├── src/middlewares/  # authenticate, authorize, csrf, validate, rate-limit, error-handler
│   ├── src/integrations/ # cloudinary (products only), resend (notifications only)
│   ├── src/config/       # env (Zod), database (Prisma singleton), redis
│   ├── src/scripts/      # create-admin, seed-fake-data
│   └── prisma/           # schema + migrations
├── diagrams/             # Design system: C4 model PNG exports + diagrams README
├── assets/               # Animated README assets (banners, logo, divider, order flow)
├── CLAUDE.md             # Permanent project rules
└── README.md
```

---

## Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16.5.3 (App Router, Server Components first, `cacheComponents`), React 19.3, TypeScript strict, Tailwind CSS 4.3 (`@tailwindcss/turbopack`), ESLint 10, Zod 4, `motion`, `gsap`, Three.js + React Three Fiber + drei |
| **Backend** | Node.js 26, Express 5, TypeScript strict (CommonJS), Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Zod 4, `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit` (+ optional `redis`), `morgan`, `multer`, `resend`, `cloudinary` |
| **Diagrams** | C4 model generated with Miro (PNG exports) |

Default URLs: frontend `http://localhost:3000`, backend `http://localhost:4000` (health probe `GET /health`).

---

## Getting started

### Prerequisites
- Node.js 26 and npm 11
- PostgreSQL (database `lebssa`; a `lebssa_test` database is used by the test suite)
- Optional external accounts: Resend (e-mails), Cloudinary (product images), Redis (shared rate-limit counters)

### 1. Backend

```bash
cd backend_lebssa
# create backend_lebssa/.env with the variables listed below
npm install
npm run db:generate
npm run db:migrate          # or npm run db:deploy
npm run seed:fake           # optional demo dataset
npm run dev                 # http://localhost:4000 — GET /health
```

Demo accounts created by `seed:fake` (password `Lebssa2026!`): `admin@lebssa.test` (ADMIN), `client@lebssa.test` and `client2@lebssa.test` (CUSTOMER). An Admin account can also be created with `npm run admin:create`.

### 2. Frontend

```bash
cd frontend-lebssa
# create frontend-lebssa/.env.local with NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:3000 → /fr
```

> See [`frontend-lebssa/README.md`](frontend-lebssa/README.md) and [`backend_lebssa/README.md`](backend_lebssa/README.md) for detailed docs per app.

---

## Environment variables

### Backend — `backend_lebssa/.env` (create locally, never commit)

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

### Frontend — `frontend-lebssa/.env.local` (create locally, never commit)

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | API base URL (`http://localhost:4000`) — never put secrets in `NEXT_PUBLIC_*` |
| `NEXT_PUBLIC_SITE_URL` *(optional)* | Public site origin (`http://localhost:3000` by default) used for canonical URLs, Open Graph, `sitemap.xml` and `robots.txt` |

---

## Database

- Prisma schema: `backend_lebssa/prisma/schema.prisma`; migrations in `prisma/migrations/`.
- Connection is read by `prisma7.config.ts`; the generated client is imported from `generated/prisma/client` (never `@prisma/client` directly) through the `src/config/database.ts` singleton.
- Schema changes always go through a migration (`npm run db:migrate` in dev, `npm run db:deploy` in production).

---

## Scripts

### `backend_lebssa`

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

### `frontend-lebssa`

| Command | Effect |
|---|---|
| `npm run dev` | Next.js dev server (port 3000) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |

---

## API overview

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

## Tests

```bash
cd backend_lebssa
npm test
```

Node test runner + supertest (147 tests: 144 pass, 3 skipped without `REDIS_URL`). Requires a `lebssa_test` PostgreSQL database.

---

## Design system & diagrams

The **HLD diagrams** (C4 L1–L3, generated with **Miro**) are embedded in [Architecture — High-Level Design](#architecture--high-level-design-hld) above. The detailed architecture and design-system overview lives in [`diagrams/README.md`](diagrams/README.md).

The model is maintained in **Miro**; the PNG exports live in [`diagrams/`](diagrams/) and are never edited by hand.

Frontend design tokens (colors, typography, components) live in `frontend-lebssa/src/app/globals.css` and are showcased on the `/fr/atelier` page.
---

## Deployment

- **Frontend** — Vercel (project `lebssa-frontend`), `NEXT_PUBLIC_API_URL` set to the public API URL and `NEXT_PUBLIC_SITE_URL` set to the public frontend origin (canonical URLs, Open Graph, sitemap).
- **Backend** — Node service (e.g. Render), complete environment variables, `npm run db:deploy` on deploy, `FRONTEND_URL` and `CORS_ORIGIN` set to the public frontend origin.
- In production (cross-site HTTPS), auth cookies are issued with `SameSite=None; Secure`; locally they stay `SameSite=Lax`.

---

## Security

- Passwords hashed with bcrypt; short-lived JWT access token + long-lived refresh token with rotation; stored only in httpOnly cookies (never `localStorage`). Every authenticated request re-checks the account in PostgreSQL: a deleted, deactivated or demoted account loses its privileges immediately.
- Order status transitions are conditional and atomic: a concurrent cancellation or delivery confirms once, and stock is restored at most once.
- Zod validation on every external input; `helmet` headers, restricted CORS, rate limiting on `/api`, 10 kb payload limit, `x-powered-by` disabled.
- Uniform error handling (no stack traces in production).
- No secrets in frontend code or `NEXT_PUBLIC_*` variables.
- Product images served exclusively from Cloudinary; e-mails sent exclusively server-side via Resend.

---

<p align="center">
  <img src="assets/divider.svg" width="100%" alt="">
</p>

<p align="center">
  <img src="assets/logo.svg" width="56" height="56" alt="LABSSA">
</p>

<p align="center">
  <sub><strong>LABSSA</strong> — Next.js 16 · Express 5 · Prisma 7 · PostgreSQL · Resend · Cloudinary</sub>
</p>

<p align="center"><em>Built with ❤️ by the LABSSA team</em></p>
