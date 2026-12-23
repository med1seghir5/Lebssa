<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="../assets/banner-light.svg">
    <img src="../assets/banner-dark.svg" alt="LABSSA — Design System & C4 Architecture" width="100%">
  </picture>
</p>

<h1 align="center">LABSSA — Design System &amp; Architecture</h1>

<p align="center">
  <em>C4 architecture model, system context and design references for the LABSSA e-commerce platform.</em>
</p>

<p align="center">
  <img alt="C4 Model" src="https://img.shields.io/badge/C4_Model-L1_·_L2_·_L3-1E88E5?logo=diagramsdotnet&logoColor=white">
  <img alt="Miro" src="https://img.shields.io/badge/Miro-source_of_truth-FFD02F">
  <img alt="PNG" src="https://img.shields.io/badge/exports-PNG-555555?logo=image&logoColor=white">
</p>

---

## 📖 Overview

This folder holds the **architecture diagrams** and **design-system references** of the LABSSA web app. The architecture is documented with the **C4 model** and maintained in **Miro**; the PNG files here are exports of that model.

> ⚠️ Do not edit the PNG exports by hand. Any architecture change is made in Miro first, then re-exported here.

---

## 🗺 C4 diagrams

### Level 1 — System Context

The system in its environment: who uses LABSSA and which external services it relies on.

![LABSSA C4 L1 — System Context](LABSSA-C4-L1-System-Context.png)

**Actors**
- **User** — browses the store as a guest, creates an account at checkout, orders and tracks delivery.
- **Admin** — super admin with every privilege: accounts & roles, dashboard, products, categories, orders and stock.
- **Delivery Driver** — receives dispatched orders, hands over packages and updates the order status.

**External systems**
- **Email Service** (Resend) — transactional confirmation e-mails (2-day delivery promise).
- **Cloudinary** — storage and delivery of product images, hero visuals and favicon.

### Level 1 + User Journey — Context &amp; User Workflow

The same context enriched with the end-to-end user journey (browse → account → order → e-mail → delivery → status tracking).

![LABSSA C4 L1 — Context and User Workflow](LABSSA-C4-L1-Context-and-User-Workflow.png)

### Level 2 — Containers

Inside the **LABSSA Web App** monolith:

| Container | Responsibility |
|---|---|
| **Web Frontend** | Storefront, cart, checkout and admin UI (`frontend-lebssa/`) |
| **Backend API** | REST API, permissions, validation and business logic (`backend_lebssa/`) |
| **LABSSA Database** | PostgreSQL — products, stock, orders, accounts and sales data |

External: Email Service (Resend) and Cloudinary.

![LABSSA C4 L2 — Containers](LABSSA-C4-L2-Containers.png)

### Level 3 — Components (Backend API)

Backend modules and the order workflow: **Auth & Roles**, **Catalog**, **Cart & Checkout**, **Order Management**, **Inventory**, **Dashboard & Analytics**, **Notification**.

![LABSSA C4 L3 — Components](LABSSA-C4-L3-Components.png)

---

## 🔁 Reference flows

| Flow | Description |
|---|---|
| **User journey** | Guest browsing → account creation at checkout → order → confirmation e-mail → driver dispatch → status update |
| **User places an order** | Catalog → cart → auth → checkout → order saved → stock decremented → confirmation e-mail → dashboard refreshed |
| **Delivery & status update** | Order dispatched to driver → delivery confirmed → status saved → customer sees it in their account |
| **Admin manages the store** | Accounts & roles, dashboard, orders, catalog and inventory management |

Detailed flow descriptions are maintained in [`../CLAUDE.md`](../CLAUDE.md).

---

## 🎨 Design system

- **Palette** — ink `#262626`, borders `#ececec`, orange `#cf7a52`, forest green `#3c4c3d`, grey `#878787`, light `#f4f2ec`.
- **Typography** — Mona Sans (Latin), Alexandria (Arabic).
- **UI chrome** — fixed announcement bar + centered wordmark header, light editorial hero, forest-green footer.
- Tokens and components live in the frontend: `frontend-lebssa/src/app/globals.css`, showcased on the `/fr/atelier` page.

---

## 🔗 Related documentation

| Document | Content |
|---|---|
| [`../README.md`](../README.md) | Whole project overview, setup, API, deployment |
| [`../frontend-lebssa/README.md`](../frontend-lebssa/README.md) | Frontend app (Next.js) documentation |
| [`../backend_lebssa/README.md`](../backend_lebssa/README.md) | Backend API (Express + Prisma) documentation |
| [`../CLAUDE.md`](../CLAUDE.md) | Permanent engineering rules and architecture constraints |
