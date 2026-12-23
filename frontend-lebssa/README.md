<p align="center">
  <img src="../assets/logo.svg" width="84" alt="LABSSA logo">
</p>

<h1 align="center">LABSSA — Frontend</h1>

<p align="center">
  <em>Storefront, customer account and admin back-office for the LABSSA e-commerce platform.</em>
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-187-000000?logo=threedotjs&logoColor=white">
  <img alt="React Three Fiber" src="https://img.shields.io/badge/R3F-9-000000?logo=threedotjs&logoColor=white">
  <img alt="ESLint" src="https://img.shields.io/badge/ESLint-10-4B32C3?logo=eslint&logoColor=white">
  <img alt="Vercel" src="https://img.shields.io/badge/Vercel-ready-000000?logo=vercel&logoColor=white">
</p>

---

## 📖 Overview

The **LABSSA frontend** is a Next.js 16 App Router application that serves both:

- the **public storefront** — guest browsing, product pages with 3D viewer, cart, account-gated checkout, customer account and order tracking;
- the **admin back-office** (`/admin`) — dashboard, products, categories, orders, inventory and accounts & roles.

It consumes the LABSSA Backend API over HTTP/JSON and never talks to the database, Cloudinary or Resend directly. All UI copy is **French** (`/fr`); requests without a locale, `/en` and `/ar` redirect to `/fr`.

---

## ✨ Features

- **Catalog** — product listing with search, category filter, sorting and URL-driven pagination
- **Product page** — photo gallery, interactive 3D garment viewer (GLB + procedural models), variants, live stock
- **Promo page** — `/promotions/sweat` color variants read from real catalog variants
- **Cart** — shared cart state, drawer + page, quantities bounded by stock; guest cart cookie merged into the account cart at sign-in
- **Checkout** — account required (register or sign in), contact info, delivery address, review, confirmation (no payment step: the C4 design has no payments module)
- **Auth** — login, register, forgot / reset password
- **Account** — profile, order history, order detail and live order status
- **Admin** — role-gated (`ADMIN`) screens fully wired to the API:
  - Dashboard metrics (revenue, orders by status, stock health)
  - Products CRUD, variants, status filters, search, pagination, Cloudinary image upload/delete
  - Categories CRUD with hierarchy, ordering and visibility
  - Orders list/detail, reasoned cancellation, history
  - Inventory quantities per variant with search & pagination
  - Accounts & roles CRUD with last-admin protection
- **Design showcase** — `/atelier` documents the design system (noindex)
- **SEO** — `sitemap.xml` (static routes + published products + visible categories, revalidated hourly), `robots.txt` (private areas disallowed), `metadataBase`, Open Graph tags, and per-page titles/descriptions/canonical URLs for products and categories

---

## 🧰 Tech stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16.5.3 (App Router, React Server Components by default, `cacheComponents`, `partialPrefetching`, `globalNotFound`) |
| UI runtime | React 19.3, TypeScript strict |
| Styling | Tailwind CSS 4.3 via `@tailwindcss/turbopack` (CSS-first tokens in `src/app/globals.css`) |
| Animation | `motion`, `gsap` |
| 3D | `three`, `@react-three/fiber`, `@react-three/drei` |
| Validation | Zod 4 schemas per feature |
| Linting | ESLint 10 flat config (`eslint-config-next`) |

---

## 🚀 Getting started

### Prerequisites
- Node.js 26, npm 11
- The backend API running (default `http://localhost:4000`)

### Setup

```bash
cd frontend-lebssa
# create .env.local with NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                  # http://localhost:3000 → redirects to /fr
```

### Environment

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the backend API (defaults to `http://localhost:4000`) |
| `NEXT_PUBLIC_SITE_URL` | Public site origin used for canonical URLs, Open Graph, `sitemap.xml` and `robots.txt` (defaults to `http://localhost:3000`) |

> Only public configuration belongs here. **Never** put secrets in `NEXT_PUBLIC_*` variables.

---

## 📜 Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |

---

## 📁 Project structure

```
src/
├── app/
│   ├── [locale]/                 # All pages live under /fr
│   │   ├── (store)/              # Public storefront (guest-accessible)
│   │   │   ├── page.tsx          # Home
│   │   │   ├── products/         # Catalog + product detail [slug]
│   │   │   ├── categories/[slug]/
│   │   │   ├── promotions/sweat/
│   │   │   ├── cart/             # Cart + checkout
│   │   │   └── account/          # Profile, orders, order detail
│   │   ├── (auth)/               # login, register, forgot/reset password
│   │   ├── admin/                # Admin back-office (ADMIN guard)
│   │   ├── atelier/              # Design system showcase (noindex)
│   │   └── layout.tsx
│   ├── globals.css               # Tailwind v4 tokens — design system
│   └── layout.tsx
├── features/                     # One folder per domain
│   ├── auth/  cart/  checkout/  products/  categories/  orders/
│   ├── account/  dashboard/  inventory/  users/  admin/  newsletter/  atelier/
│   │   └── components/ hooks/ services/ schemas/
├── components/
│   ├── ui/                       # Generic UI primitives
│   ├── layout/                   # Header, footer, announcement bar…
│   ├── shared/                   # Shared components across features
│   └── three/                    # 3D viewers + procedural garments
├── lib/
│   ├── api-client.ts             # SINGLE entry point to the backend API
│   └── utils.ts
├── hooks/                        # Cross-cutting hooks
├── i18n/                         # Dictionaries + locale helpers
├── config/                       # Public config (site.ts)
└── types/                        # Shared types
```

### Rules of thumb
- `app/` holds **routing and composition only**; business logic lives in `features/`.
- A feature never imports another feature's internal files — shared code goes to `components/shared`, `lib/`, `hooks/` or `types/`.
- Data access goes through `features/<domain>/services/*` → `lib/api-client.ts`. No direct `fetch` in components.
- Forms are validated with Zod schemas mirroring backend validation.
- Auth tokens live in httpOnly cookies set by the API — never in `localStorage` / `sessionStorage`.
- Route guards (`admin/`, `account/`) are convenience only: the Backend API is the sole authority and re-checks role/permission on every request.

---

## 🗺 Routes

| Route | Area |
|---|---|
| `/fr` | Home (hero, promotions, categories, new arrivals, lookbook, best sellers…) |
| `/fr/products` | Catalog with search, filters, sorting, pagination |
| `/fr/products/[slug]` | Product detail with gallery, 3D viewer, variants, add to cart |
| `/fr/categories/[slug]` | Category listing |
| `/fr/promotions/sweat` | Promo hoodie page (`?color=noir\|rouge\|bleu`) |
| `/fr/cart` | Cart page |
| `/fr/cart/checkout` | Checkout (account required) |
| `/fr/login`, `/fr/register`, `/fr/forgot-password`, `/fr/reset-password` | Authentication |
| `/fr/account`, `/fr/account/profile`, `/fr/account/orders`, `/fr/account/orders/[id]` | Customer account |
| `/fr/admin` | Dashboard metrics |
| `/fr/admin/products` | Products management |
| `/fr/admin/categories` | Categories management |
| `/fr/admin/orders` | Orders management |
| `/fr/admin/stock` | Inventory |
| `/fr/admin/accounts` | Accounts & roles |
| `/fr/atelier` | Design system reference (noindex) |

---

## 🎨 Design system

- Design tokens are declared **CSS-first** with Tailwind v4 `@theme` in `src/app/globals.css` (no `tailwind.config.js`).
- Palette: ink `#262626`, borders `#ececec`, orange `#cf7a52`, forest green `#3c4c3d`, grey `#878787`, light `#f4f2ec`.
- Typography: **Mona Sans** everywhere, **Alexandria** for Arabic.
- Fixed chrome: announcement bar + centered wordmark header (transparent over the home hero), forest-green footer.
- `/fr/atelier` is the living reference for components and tokens.

### 3D
- Real CC0 garments in `public/models/` (jacket, sneaker) rendered with React Three Fiber + drei (`hoodie.glb` and `tshirt.glb` are not referenced by the model registry).
- Procedural pieces generated in code (`src/components/three/procedural/`): puffer, hoodie, tshirt, shorts, cap.
- Studio lighting, computed tints on the fly, lazy loading, off-screen pause, text fallback, `prefers-reduced-motion` respected.

### Images
All site images are served from **Cloudinary** (`res.cloudinary.com` is allowed in `next.config.ts`): product photos, hero/lookbook visuals and favicon. Only the GLB 3D models remain in `public/`.

---

## ☁️ Deployment

- Hosted on **Vercel** (project `lebssa-frontend`).
- Set `NEXT_PUBLIC_API_URL` to the public backend URL and `NEXT_PUBLIC_SITE_URL` to the public frontend origin.
- In production the API sets auth cookies with `SameSite=None; Secure` for cross-site use.

---

<p align="center"><em>See the <a href="../README.md">root README</a> for the full project overview and <a href="../CLAUDE.md">CLAUDE.md</a> for permanent project rules.</em></p>
