<p align="center">
  <img src="../assets/logo.svg" width="84" alt="LEBASSTI logo">
</p>

<h1 align="center">LEBASSTI — Backend API</h1>

<p align="center">
  <em>REST API, authentication, business logic and integrations for the LEBASSTI e-commerce platform.</em>
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white">
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white">
  <img alt="Zod" src="https://img.shields.io/badge/Zod-4-3E67B1?logo=zod&logoColor=white">
</p>
<p align="center">
  <img alt="JWT" src="https://img.shields.io/badge/JWT-access+refresh-000000?logo=jsonwebtokens&logoColor=white">
  <img alt="bcrypt" src="https://img.shields.io/badge/bcrypt-passwords-000000">
  <img alt="Resend" src="https://img.shields.io/badge/Resend-emails-000000?logo=resend&logoColor=white">
  <img alt="Cloudinary" src="https://img.shields.io/badge/Cloudinary-images-3448C5?logo=cloudinary&logoColor=white">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-optional-DC382D?logo=redis&logoColor=white">
  <img alt="Render" src="https://img.shields.io/badge/Render-ready-46E3B7?logo=render&logoColor=white">
</p>

---

## 📖 Overview

The **LEBASSTI backend** is an Express 5 + Prisma 7 REST API written in strict TypeScript (CommonJS). It exposes `/api/*` endpoints for the storefront and admin UI, enforces authentication/authorization and validation on every route, and integrates with PostgreSQL, Resend (transactional e-mails) and Cloudinary (product images).

Key behaviours:
- **Auth & Roles** — JWT access (`15m`) + refresh (`7d`) tokens in httpOnly cookies, refresh rotation, bcrypt password hashing, RBAC with roles `ADMIN`, `CUSTOMER` and granular permissions.
- **Cart & Checkout** — guest cart cookie merged into the account cart at login; checkout requires an account and orchestrates, in one transaction, atomic stock decrement → order creation → cart clearing, then sends the confirmation e-mail outside the transaction.
- **Orders** — controlled status transitions, cancellation restoring stock, status history, status-change e-mails (a failed e-mail never cancels a transition).
- **Inventory** — the only module allowed to change stock; atomic conditional decrement prevents overselling.
- **Dashboard** — read-only metrics: revenue excluding cancelled orders, orders by status, active stock, out-of-stock and low-stock variants.
- **Notifications** — the only module allowed to use Resend: password reset, order confirmation, status change e-mails.

---

## 🧰 Tech stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 26, Express 5, TypeScript strict (CommonJS) |
| Database | PostgreSQL, Prisma 7 (`@prisma/adapter-pg` + `@prisma/adapter-pg`) |
| Validation | Zod 4 schemas on body / params / query |
| Auth | `jsonwebtoken`, `bcrypt`, httpOnly cookies, CSRF protection |
| Security | `helmet`, `cors`, `cookie-parser`, `express-rate-limit` (+ optional `rate-limit-redis`), 10 kb JSON limit, disabled `x-powered-by` |
| Logging | `morgan` (`combined` in production, `dev` otherwise) |
| E-mails | `resend` |
| Images | `cloudinary` + `multer` (memory upload, never written to disk) |
| Cache/limits | `redis` (optional via `REDIS_URL`) |

Ports: API on `http://localhost:4000`, health probe `GET /health`.

---

## 📁 Project structure

```
backend_lebssa/
├── prisma/
│   ├── schema.prisma            # data model
│   └── migrations/              # SQL migrations
├── prisma7.config.ts            # Prisma CLI connection (DATABASE_URL)
├── src/
│   ├── app.ts                   # Express app: global middlewares, /api mounts, /health
│   ├── server.ts                # listen(env.PORT) + graceful shutdown
│   ├── config/
│   │   ├── env.ts               # ONLY place that reads process.env (Zod schema)
│   │   ├── database.ts          # PrismaClient singleton
│   │   ├── redis.ts             # optional Redis client
│   │   └── shutdown.ts
│   ├── middlewares/
│   │   ├── authenticate.ts      # verifies JWT access cookie
│   │   ├── authorize.ts         # role / permission checks
│   │   ├── csrf.ts              # CSRF protection for /api
│   │   ├── validate.ts          # Zod validation middleware
│   │   ├── rate-limit-*.ts      # rate limit store/handlers (memory or Redis)
│   │   └── error-handler.ts     # uniform JSON errors (+ 404)
│   ├── modules/                 # one folder per domain
│   │   ├── auth/         # register, login, refresh, logout, forgot/reset password
│   │   ├── users/        # accounts, roles & permissions (Admin)
│   │   ├── products/     # catalog + Cloudinary image upload
│   │   ├── categories/   # category tree
│   │   ├── cart/         # cart + checkout orchestration
│   │   ├── orders/       # orders, statuses, history
│   │   ├── inventory/    # stock quantities
│   │   ├── dashboard/    # read-only metrics
│   │   └── notifications/# e-mail templates & sending
│   ├── integrations/
│   │   ├── cloudinary/   # used ONLY by products
│   │   └── resend/       # used ONLY by notifications
│   ├── scripts/          # create-admin.ts, seed-fake-data.ts
│   ├── errors/           # domain error classes
│   └── utils/            # api-response, money, pagination, slug, prisma-errors…
└── tests/                # Node test runner + supertest
```

Each module follows the same layering:
`*.routes.ts` (routes + middleware chain) → `*.controller.ts` (HTTP only) → `*.service.ts` (business logic + Prisma) with `*.validation.ts` (Zod schemas) and `*.types.ts`.

---

## 🚀 Getting started

### Prerequisites
- Node.js 26, npm 11
- PostgreSQL 14+ (database `lebssa`; `lebssa_test` for tests)
- Optional: Resend API key, Cloudinary credentials, Redis

### Setup

```bash
cd backend_lebssa
# create .env and fill in the real values (see table below)
npm install
npm run db:generate          # generate Prisma client
npm run db:migrate           # apply migrations (dev)
npm run seed:fake            # optional demo dataset
npm run dev                  # http://localhost:4000 — GET /health
```

### Demo accounts (`seed:fake`, password `Lebassti2026!`)

| E-mail | Role |
|---|---|
| `admin@lebassti.test` | `ADMIN` |
| `client@lebassti.test` | `CUSTOMER` |
| `client2@lebassti.test` | `CUSTOMER` |

Create another Admin with `npm run admin:create`.

---

## 🔐 Environment variables

All variables are validated in `src/config/env.ts`. **Never commit `.env`.**

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | ✅ | `development` or `production` (production rejects placeholder values) |
| `PORT` | ✅ | HTTP port (default `4000`) |
| `DATABASE_URL` | ✅ | PostgreSQL URL (`postgresql://USER:PASSWORD@host:5432/lebssa?schema=public`) |
| `JWT_ACCESS_SECRET` | ✅ | Access-token secret, ≥ 32 chars |
| `JWT_REFRESH_SECRET` | ✅ | Refresh-token secret (distinct), ≥ 32 chars |
| `JWT_ACCESS_EXPIRES_IN` | ✅ | Access token lifetime (`15m`) |
| `JWT_REFRESH_EXPIRES_IN` | ✅ | Refresh token lifetime (`7d`) |
| `JWT_ISSUER`, `JWT_AUDIENCE` | ✅ | Token issuer / audience |
| `FRONTEND_URL` | ✅ | Public frontend origin (reset links, e-mail links, cookies) |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | ✅ | Reset token TTL, 15–30 minutes |
| `RESEND_API_KEY` | ✅ | Resend API key |
| `RESEND_FROM_EMAIL` | ✅ | Sender address (e.g. `Lebassti <no-reply@your-domain>` — domain must be verified in Resend) |
| `CLOUDINARY_CLOUD_NAME` | ✅ | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | ✅ | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | ✅ | Cloudinary API secret |
| `CORS_ORIGIN` | ✅ | Allowed frontend origin (`http://localhost:3000`) |
| `CORS_EXTRA_ORIGINS` | ⬜ | Additional allowed frontend origins, comma-separated (CORS + CSRF), e.g. `https://www.lebassti.com,https://lebassti.com` |
| `LOW_STOCK_THRESHOLD` | ⬜ | Low-stock threshold for the dashboard (default `5`) |
| `REDIS_URL` | ⬜ | Enables shared rate-limit counters / ephemeral cache; absent → in-memory limiters |

---

## 📜 Scripts

| Command | Description |
|---|---|
| `npm run dev` | Watch-mode server (`tsx watch src/server.ts`) |
| `npm run build` | `prisma generate && tsc` |
| `npm run start` | Run compiled server (`node dist/server.js`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Apply migrations in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:studio` | Open Prisma Studio |
| `npm run admin:create` | Create an Admin account |
| `npm run seed:fake` | Seed demo data (categories, products, orders, accounts) |
| `npm test` | Run the test suite |

---

## 🗄 Database

- Schema: `prisma/schema.prisma`; connection string read by `prisma7.config.ts`.
- Import the Prisma client from `generated/prisma/client` (never `@prisma/client` directly) through the `src/config/database.ts` singleton.
- Every schema change goes through a migration (`db:migrate` in dev, `db:deploy` in production).

---

## 🌐 API reference

Base path: `/api` — response envelope: `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code", "message", ... } }`.

| Module | Endpoints |
|---|---|
| **auth** | `POST /register`, `POST /login`, `GET /me`, `POST /refresh`, `POST /logout`, `POST /forgot-password`, `POST /reset-password` |
| **users** *(Admin)* | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `PATCH /:id/role`, `DELETE /:id` |
| **categories** | `GET /` (public visible; `includeHidden=true` for Admin), `GET /:id` (UUID or slug), `POST /`, `PATCH /:id`, `DELETE /:id` (Admin) |
| **products** | `GET /` (public PUBLISHED; `?search=`, `?category=`, `?sort=`, pagination), `GET /:id` (UUID or slug), `POST /`, `PATCH /:id`, `DELETE /:id`, `POST /:id/images`, `DELETE /:id/images/:imageId` (Admin) |
| **cart** | `GET /`, `POST /items`, `PATCH /items/:itemId`, `DELETE /items/:itemId`, `POST /checkout` (account required) |
| **orders** | `GET /`, `GET /:id` (role-scoped), `PATCH /:id/status` (Admin) |
| **inventory** *(Admin)* | `GET /` (`?search=`, pagination), `PATCH /:productId` |
| **dashboard** *(Admin)* | `GET /metrics` |
| **notifications** | internal e-mail sending (no public write routes) |

Health check: `GET /health` → `{ "status": "ok" }`.

---

## 🔒 Security

- Passwords hashed with **bcrypt**; **JWT** access + refresh tokens with distinct secrets; refresh-token rotation and revocation. `authenticate` reloads the account on every request: a deleted, deactivated or demoted user loses access immediately (no 15-minute role window).
- Tokens stored in **httpOnly** cookies (`SameSite=None; Secure` in production, `Lax` locally); **CSRF** protection on `/api`.
- Every external input validated with **Zod** before reaching controllers.
- Global **helmet** headers, restricted **CORS** (`CORS_ORIGIN` + optional `CORS_EXTRA_ORIGINS`), **rate limiting** (memory or Redis store), 10 kb payload limit.
- Uniform error handler (`error-handler.ts`) — no stack traces or internals in production.
- Only `products` may call Cloudinary; only `notifications` may call Resend; only `inventory` may write stock; only `orders` may write orders and statuses. Status transitions are conditional `updateMany` inside a transaction, so concurrent cancellations/deliveries cannot apply twice or restore stock twice.
- `process.env` is only read inside `src/config/env.ts` (and `prisma7.config.ts`).

---

## 🧪 Tests

```bash
npm test
```

Node test runner + supertest: **147 tests** (144 pass, 3 skipped without `REDIS_URL`). Requires a `lebssa_test` database.

---

## ☁️ Deployment

- Deploy as a Node service (e.g. **Render**).
- Set every required environment variable; run `npm run db:deploy` during the deploy step; keep `FRONTEND_URL` and `CORS_ORIGIN` equal to the public frontend origin.
- `npm run build` emits `dist/`; `npm run start` runs it.

---

<p align="center"><em>See the <a href="../README.md">root README</a> for the full project overview and <a href="../CLAUDE.md">CLAUDE.md</a> for permanent project rules.</em></p>
