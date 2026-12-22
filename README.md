# LABSSA — Architecture C4 (web-app e-commerce)

Modèle C4 de l'application **LABSSA**, maintenu dans **IcePanel**, exporté ici en PNG (4 diagrammes) et en diagrammes de séquence Mermaid (4 parcours).

> **Dernière mise à jour** : acteurs simplifiés — **User** (couvre à la fois le visiteur invité et l'utilisateur authentifié, non séparés) et **Admin** (super admin disposant de tous les privilèges, non séparé de l'admin) ; **Guest** et **Super Admin** retirés du modèle ; ajout du fournisseur externe **Cloudinary** (stockage et diffusion des images produits).

## Fichiers

| Niveau C4 | Diagramme IcePanel | Export |
|---|---|---|
| L1 — System Context | `Context Diagram` | [`diagrams/LABSSA-C4-L1-System-Context.png`](diagrams/LABSSA-C4-L1-System-Context.png) |
| L1 + parcours | `LABSSA – Context & User Workflow` | [`diagrams/LABSSA-C4-L1-Context-and-User-Workflow.png`](diagrams/LABSSA-C4-L1-Context-and-User-Workflow.png) |
| L2 — Containers | `LABSSA – Monolith (Containers & Data)` | [`diagrams/LABSSA-C4-L2-Containers.png`](diagrams/LABSSA-C4-L2-Containers.png) |
| L3 — Components | `LABSSA – Backend Modules & Order Workflow` | [`diagrams/LABSSA-C4-L3-Components.png`](diagrams/LABSSA-C4-L3-Components.png) |

Parcours (diagrammes de séquence Mermaid) :

| Parcours | Diagramme IcePanel | Fichier |
|---|---|---|
| User journey – LABSSA (context view) | `LABSSA – Context & User Workflow` | [`diagrams/flows/01-user-journey-context.mmd`](diagrams/flows/01-user-journey-context.mmd) |
| User places an order (guest → authenticated) | `LABSSA – Backend Modules & Order Workflow` | [`diagrams/flows/02-user-places-order.mmd`](diagrams/flows/02-user-places-order.mmd) |
| Delivery & status update | `LABSSA – Backend Modules & Order Workflow` | [`diagrams/flows/03-delivery-status-update.mmd`](diagrams/flows/03-delivery-status-update.mmd) |
| Admin manages the store (super admin) | `LABSSA – Backend Modules & Order Workflow` | [`diagrams/flows/04-admin-manage-store.mmd`](diagrams/flows/04-admin-manage-store.mmd) |

---

## Niveau 1 — Contexte système (C4 L1)

**Acteurs** :
- **User** — visiteur *et* utilisateur authentifié (un seul acteur : il parcourt la boutique en invité, crée un compte au checkout, commande et suit ses commandes).
- **Admin** — super admin disposant de **tous les privilèges** (accès & rôles, stock, articles, commandes & dashboard) ; il n'y a plus de distinction Admin / Super Admin.
- **Delivery Driver** — livreur.

**Système étudié** : **LABSSA Web App** — application web e-commerce monolithique.
**Systèmes externes** : **Email Service** — envoi transactionnel des e-mails de confirmation ; **Cloudinary** — fournisseur média externe (stockage et diffusion des images produits).

| Origine | Destination | Relation |
|---|---|---|
| User | LABSSA Web App | Browses as guest, creates an account, orders & tracks status |
| Admin | LABSSA Web App | Manages store & access: roles, stock, items & orders |
| LABSSA Web App | Email Service | Sends confirmation email (2-day delivery) |
| Email Service | User | Delivers confirmation email |
| LABSSA Web App | Delivery Driver | Dispatches order for delivery |
| Delivery Driver | LABSSA Web App | Updates order status after delivery |
| Delivery Driver | User | Calls & hands over the package |
| LABSSA Web App | Cloudinary | Stores & serves product images |

---

## Niveau 2 — Conteneurs (C4 L2)

Dans **LABSSA Web App** :

| Conteneur | Type | Rôle |
|---|---|---|
| Web Frontend | App | Storefront, panier, checkout & UI admin |
| Backend API | App | API, permissions, validation & logique métier |
| LABSSA Database | Store | Articles, stock, commandes, comptes & données de ventes |

Hors système : **Email Service** et **Cloudinary** (systèmes externes).

| Origine | Destination | Relation |
|---|---|---|
| User | Web Frontend | Browses as guest, creates an account, orders & tracks status |
| Admin | Web Frontend | Manages store & access: dashboard, stock, items, orders & roles |
| Web Frontend | Backend API | Sends API requests |
| Backend API | LABSSA Database | Reads / writes data |
| Backend API | Email Service | Sends confirmation email (2-day delivery) |
| Email Service | User | Delivers confirmation email |
| Backend API | Delivery Driver | Dispatches order for delivery |
| Delivery Driver | Backend API | Updates order status after delivery |
| Delivery Driver | User | Calls & hands over the package |
| Backend API | Cloudinary | Uploads & stores product images |

---

## Niveau 3 — Composants du Backend API (C4 L3)

Composants dans **Backend API** :

| Composant | Responsabilité |
|---|---|
| Auth & Roles | Comptes, login, rôles & permissions |
| Catalog | Articles, catégories, recherche & filtres |
| Order Management | Commandes, statuts, historique & suivi |
| Cart & Checkout | Panier, quantités & checkout |
| Inventory | Quantités en stock & rupture |
| Notification | E-mail de confirmation automatique (livraison 2 jours) |
| Dashboard & Analytics | Statistiques de revenus & de stock |

Relations par famille :

- **Acteurs → Web Frontend** : User (« Browses as guest, creates an account, orders & tracks status »), Admin (« Manages store & access: dashboard, stock, items, orders & roles ») ; **Admin → Auth & Roles** (« Manages accounts, roles & permissions »).
- **Web Frontend → composants** : Auth & Roles (« API requests: auth & permissions »), Catalog (« Browse, search & filter items »), Cart & Checkout (« Cart, quantities & Checkout »), Order Management (« Tracks order status »), Inventory (« Updates available quantities »), Dashboard & Analytics (« Views Dashboard metrics »).
- **Flux internes** : Cart & Checkout → Order Management (« Saves the confirmed order »), → Inventory (« Updates stock »), → Notification (« Triggers confirmation email »).
- **Composants → LABSSA Database** : Auth & Roles (« Accounts, roles & permissions »), Catalog (« Reads items & categories »), Order Management (« Stores orders & statuses »), Inventory (« Stock quantities »), Dashboard & Analytics (« Reads sales & stock for stats »).
- **Composants → Cloudinary** : Catalog (« Uploads & stores product images »).
- **Notification → Email Service** (« Sends confirmation email (2-day delivery) ») puis **Email Service → User** (« Delivers confirmation email »).
- **Order Management ↔ Delivery Driver** (« Dispatches order for delivery » / « Updates order status after delivery ») et **Delivery Driver → User** (« Calls & hands over the package »).

---

## Parcours (flows)

1. **User journey – LABSSA (context view)** — 10 étapes : visite en invité puis compte créé au checkout, commande, e-mail de confirmation, livraison, mise à jour du statut, gestion par l'Admin (super admin), stockage des images produits dans Cloudinary.
2. **User places an order (guest → authenticated)** — 15 étapes : navigation catalogue, panier, création de compte au checkout, enregistrement de la commande, mise à jour du stock, notification, e-mail de confirmation, rafraîchissement du dashboard.
3. **Delivery & status update** — 9 étapes : dispatch, remise du colis, mise à jour du statut, consultation par l'utilisateur.
4. **Admin manages the store (super admin)** — 11 étapes : gestion des comptes, rôles & permissions, dashboard, commandes, catalogue, stock.

Voir les fichiers `.mmd` dans `diagrams/flows/` (rendus possibles sur mermaid.live, VS Code, GitHub…).

---

## Notes

- Les exports PNG et Mermaid sont générés depuis IcePanel ; toute modification doit être faite dans IcePanel puis ré-exportée.
- Aucune technologie n'est encore renseignée sur les conteneurs/composants dans IcePanel (à compléter avec la stack réelle : frontend, backend, base, service e-mail, Cloudinary).
