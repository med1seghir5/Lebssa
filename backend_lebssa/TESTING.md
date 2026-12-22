# Tests backend — configuration, authentification & autorisation

## Prérequis

- Node.js 26 et dépendances installées (`npm install`).
- Une instance PostgreSQL accessible.
- Une base **dédiée aux tests**, dont le nom se termine par `_test` (par exemple `lebssa_test`). Le fichier `tests/setup/env.ts` refuse toute autre base et exige `NODE_ENV=test`.
- Ne jamais exécuter la suite sur la base de développement ou de production.
- Aucun appel réseau réel n’est effectué : Resend est intercepté dans les tests. Les clés Resend/Cloudinary peuvent être factices.

## Préparer la base de test

```bash
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/lebssa_test?schema=public" \
npx prisma migrate deploy
```

## Exécuter la suite

Les variables d’environnement sont fournies par le shell ou la CI (le projet ne crée ni ne commite de `.env.test`). Les secrets JWT doivent être distincts et comporter au moins 32 caractères.

```bash
NODE_ENV=test \
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/lebssa_test?schema=public" \
JWT_ACCESS_SECRET="replace-with-a-32-character-test-access-secret" \
JWT_REFRESH_SECRET="replace-with-a-32-character-test-refresh-secret" \
JWT_ACCESS_EXPIRES_IN="15m" \
JWT_REFRESH_EXPIRES_IN="7d" \
JWT_ISSUER="lebssa-api" \
JWT_AUDIENCE="lebssa-web" \
FRONTEND_URL="http://localhost:3000" \
PASSWORD_RESET_TOKEN_TTL_MINUTES="30" \
RESEND_API_KEY="re_test_key" \
RESEND_FROM_EMAIL="Lebssa <no-reply@example.com>" \
CLOUDINARY_CLOUD_NAME="test-cloud" \
CLOUDINARY_API_KEY="test-key" \
CLOUDINARY_API_SECRET="test-secret" \
CORS_ORIGIN="http://localhost:3000" \
npm test
```

La suite s’exécute avec le test runner natif de Node via `tsx` et `supertest`, fichier par fichier (`--test-concurrency=1`), car les tests d’intégration partagent la base de test. `npm test` couvre tout `tests/` (configuration, authentification, catalogue, panier/commandes, administration).

## Tests de configuration (`tests/config/`)

- `env.test.ts` — tests unitaires de `parseEnv` (schéma Zod) sans lire `process.env` : valeurs par défaut, variables obligatoires, bornes (`PORT`, durées JWT, TTL de réinitialisation), `DATABASE_URL` PostgreSQL, origines strictes (`FRONTEND_URL`, `CORS_ORIGIN`), secrets distincts, refus des valeurs d’exemple en production, absence de valeurs sensibles dans les messages, objet `env` figé, avertissements de production.
- `boot.test.ts` — démarre le vrai serveur (`src/server.ts`) dans un processus enfant : une configuration invalide sort en erreur avant d’écouter ; une configuration valide répond `200 {"status":"ok"}` sur `/health` puis s’arrête proprement sur `SIGTERM` (hors Windows, où l’arrêt est forcé). Le test de démarrage exige une base PostgreSQL joignable (sonde `SELECT 1`).

En production (`NODE_ENV=production`), les valeurs d’exemple de `.env.example` (motifs `change-me`, `your-…`, `re_xxxx…`, `USER:PASSWORD`, `example.com`, etc.) sont refusées au démarrage.

## Tests de gestion des erreurs (`tests/errors/`)

- `errors.unit.test.ts` — fabriques `ApiError`, erreurs métier (`domain-errors`), helpers Prisma (`getPrismaErrorCode`, `isPrismaError`, `mapPrismaError`) et `formatZodIssues`.
- `error-response.test.ts` — fonction pure `mapErrorToResponse` : `ApiError` et sous-classes, Zod, body-parser, Prisma, erreurs inattendues ; message masqué en production, visible en développement.
- `error-handler.test.ts` — middleware sur une mini-app Express : enveloppe JSON, rejets async (Express 5), 413/400/415, 429 uniforme des limiteurs, délégation quand les en-têtes sont déjà envoyés.

## Tests de validation (`tests/validation/`)

- `shared-schemas.test.ts` — briques partagées : `moneySchema` (chaîne décimale uniquement), `emptyToUndefined`, `searchQuerySchema`, `slugParamSchema`, `sortOrderSchema`, `boolQuerySchema`, `idParamSchema`, `paginationQuerySchema` (défauts et bornes).
- `validate.test.ts` — middleware sur une mini-app Express : body strict (clé inconnue, corps manquant ou tableau refusés), query (défauts, coercition, clés inconnues retirées, `req.query` non muté), params (UUID, remplacement Express 5), headers, `getValidated` manquant → 500 `VALIDATION_MISSING`, détails identiques au gestionnaire d'erreurs, ordre body → params → query → headers.

Conventions : les bodies utilisent `z.strictObject` (clés inconnues refusées) ; query/params/headers utilisent `z.object` (clés inconnues retirées) ; les contrôleurs lisent les données validées via `getValidated(res, cible)` ; les filtres optionnels de query passent par `emptyToUndefined` ; les montants sont des chaînes décimales (`moneySchema`).

## Tests d'accès aux données (`tests/database/`)

- `transactions.test.ts` — rollback d'une transaction interactive, décrémentation conditionnelle du stock (`updateMany` avec `stock >= quantité`) y compris en concurrence, contraintes CHECK (stock négatif, quantité non positive, prix négatif), et `resetDatabase()` partagé (`tests/setup/database.ts`).

Les migrations Prisma couvrent tout le schéma : préparer une base de test avec `npx prisma migrate deploy` (jamais `prisma db push`). Pour vider les tables entre les tests, importer `resetDatabase` depuis `tests/setup/database.ts` (les helpers d'auth le ré-exportent).

## Tests Redis (`tests/redis/`)

- `redis-client.test.ts` (toujours exécuté) — espace de noms des clés `lebssa:<env>:…`, validation des segments, garde TTL, refus des motifs `deleteByPattern` trop larges ou hors espace de noms, comportement désactivé sans `REDIS_URL` (`getJson` → `null`, `getRedis` → `REDIS_UNAVAILABLE`).
- `rate-limit-store.test.ts` (toujours exécuté) — politique de panne `withFailurePolicy` (fail-closed 503 `SERVICE_UNAVAILABLE` / fail-open `{ totalHits: 0 }`), `decrement`/`resetKey` sans échec, absence de store sans `REDIS_URL`.
- `redis.integration.test.ts` — **ignoré sauf si `REDIS_URL` est fourni** vers un Redis jetable (ex. `docker run --rm -p 6380:6379 redis:7-alpine`, puis `REDIS_URL=redis://127.0.0.1:6380/1 npm test`).

Sans `REDIS_URL`, aucune connexion Redis n'est tentée : les limiteurs restent en mémoire et les helpers de cache sont des no-op.

## Couverture

- Configuration : schéma d’environnement, valeurs par défaut, garde-fous de production, démarrage et arrêt propre du serveur, aucune fuite de secret dans les erreurs.
- Validation Zod, politique de mot de passe en octets, rôles et permissions.
- Gestion des erreurs : enveloppe uniforme, mapping Zod/body-parser/Prisma, divulgation production vs développement, 429 JSON des limiteurs.
- Validation des requêtes : middleware `validate` (body/params/query/headers), briques partagées, coercition et rejets (corps stricts, bornes de pagination, montants en chaîne décimale).
- Accès aux données : migrations complètes (`migrate deploy` seul suffit), rollback transactionnel, décrément conditionnel atomique du stock, contraintes CHECK, reset partagé des tables.
- Redis (optionnel) : clés `lebssa:<env>:…`, TTL obligatoire, `SCAN` ciblé, politique de panne des limiteurs (fail-closed auth / fail-open global), compteurs partagés (tests d'intégration si `REDIS_URL`).
- Signature/vérification JWT (secrets, algorithme, issuer, audience, type, expiration, `jti`/`sid`), hash et comparaison en temps constant.
- Inscription, doublons, normalisation e-mail, refus d’un rôle fourni par le client.
- Connexion, cookies `httpOnly`/`SameSite`/`Path`, session hachée, messages génériques, `/me`.
- Rotation du refresh token, réfutation de l’ancien jeton, révocation sur réutilisation, concurrence `200`/`409`.
- Déconnexion, effacement des cookies, idempotence, isolation entre sessions.
- Mot de passe oublié, e-mail intercepté, jeton hashé à usage unique, expiration, échec d’envoi masqué.
- Réinitialisation atomique, révocation de toutes les sessions, concurrence.
- Protection CSRF par origine, CORS, limites de payload, limitations de débit.
- Absence de détails de politique dans les 403 et de secrets dans les réponses.

## Provisionnement ADMIN

Le script hors API ne fait pas partie de la suite automatisée :

```bash
npm run admin:create
```

Il demande les informations de façon interactive, masque le mot de passe dans un terminal TTY, valide la politique de mot de passe, refuse de promouvoir un compte existant d’un autre rôle et exige une confirmation explicite lorsque `NODE_ENV=production`.

## Notifications (`tests/notifications/`)

Tests unitaires du service e-mail (aucun accès réseau, aucune base requise au-delà du garde d'environnement) :

- `notifications.test.ts` :
  - **templates** (`notifications.templates.ts`) : sujet, texte et HTML de la réinitialisation de mot de passe, de la confirmation de commande (lignes, totaux, adresse, livraison sous 2 jours, lien `ordersUrl`) et du changement de statut (libellés lisibles `CONFIRMED` / `DISPATCHED` / `DELIVERED` / `CANCELLED`, message optionnel). Tous les champs dynamiques sont échappés côté HTML (`<script>`, `&`, guillemets…) et aucune valeur `undefined` n'apparaît.
  - **service** (`notifications.service.ts`) : capture de `resend.emails.send` via `tests/setup/resend.ts` (`captureResendEmails`) pour vérifier l'enveloppe envoyée (`from`, `to`, `subject`, `text`, `html`) ; destinataire invalide rejeté avant tout appel ; nouvelle tentative sur erreur transitoire (`rate_limit_exceeded`, `application_error`, `internal_server_error`, exception SDK) avec la **même clé d'idempotence** ; erreur permanente (`validation_error`) non réessayée ; 3 tentatives maximum puis `EmailDeliveryError` au message générique (sans destinataire) ; clés d'idempotence déterministes (`order-confirmation:<orderNumber>`, `order-status:<orderNumber>:<status>`, `password-reset:<hash>`).

L'aide partagée `captureResendEmails(options?: { fail?: boolean })` vit dans `tests/setup/resend.ts` et est ré-exportée par `tests/auth/helpers.ts` pour les tests d'authentification existants.

## Catalogue (`tests/catalog/`)

Dépend de la base `_test` ; aucun appel Cloudinary réel — `tests/setup/cloudinary.ts` (`captureCloudinary(options?: { failUpload?: boolean })`) remplace `cloudinary.uploader.upload` / `destroy` et enregistre les envois (`dataUri`, options) et les suppressions.

- `categories.test.ts` — liste publique (visibles seulement, ordre position puis nom), lecture par slug ou UUID (catégorie cachée → 404), création/modification/suppression réservées à l'Admin (`catalog:manage`, 401/403 pour invité, CUSTOMER, DELIVERY_DRIVER), slug généré depuis le nom, doublon de slug 409, validation stricte (clé inconnue, slug invalide, corps vide), parent inexistant, cycle (`parentId` = soi-même ou descendant) refusé, suppression refusée quand un article utilise la catégorie ; lecture Admin : `includeHidden=true` renvoie aussi les catégories masquées (ignoré pour un non-Admin).
- `products.test.ts` — catalogue public `PUBLISHED` uniquement : pagination, tri (`newest`, `price-asc`, `price-desc`, `name-asc`), filtre `category` par slug ou UUID, recherche insensible à la casse, images triées par position, variantes, prix formaté en chaîne décimale, brouillon introuvable ; création Admin (slug généré, statut, variantes, conflits 409 slug / SKU / variante, catégorie absente, prix non-chaîne refusé) ; modification et suppression (images Cloudinary supprimées) ; upload multipart `images` (JPEG/PNG/WebP/AVIF, 5 fichiers max, 5 Mo max) et suppression d'image ; échec Cloudinary → 503 `IMAGE_UPLOAD_FAILED` sans ligne créée ; type non image et absence de fichier refusés ; lecture Admin : `?status=` (y compris `all`) et détail des articles non publiés (forcé sur `PUBLISHED` pour un non-Admin).

## Panier, commandes, stock (`tests/shop/`)

Parcours réels via l'API (cookies httpOnly, CSRF par en-tête `Origin`, e-mails capturés). Helpers partagés dans `tests/shop/helpers.ts` (fixture catalogue, sessions par rôle, `placeOrder`).

- `cart.test.ts` — panier invité (cookie `lebssa_cart` httpOnly, `Path=/api`, `SameSite=Lax`) : ajout, cumul, quantités bornées par le stock (409 `INSUFFICIENT_STOCK`), modification/suppression, produit non publié ou variante inactive refusés, origine exigée sur les mutations ; à la connexion, fusion du panier invité dans le panier du compte (quantités additionnées, cookie effacé, panier invité supprimé) ; checkout : authentification obligatoire, panier vide 400, validation stricte, stock insuffisant ou produit dépublié → rien n'est écrit, succès → commande `CONFIRMED` avec numéro `LB-…`, stock décrémenté, panier vidé, e-mail de confirmation envoyé (livraison sous 2 jours, lien de suivi) ; un échec d'e-mail n'annule pas la commande.
- `orders.test.ts` — un User ne voit que ses commandes, l'Admin voit tout ; détail réservé au propriétaire ou à l'Admin (404 sinon) ; changement de statut réservé à l'Admin (`orders:manage`), transitions contrôlées (`CONFIRMED` → `DISPATCHED` | `CANCELLED`, `DISPATCHED` → `DELIVERED` | `CANCELLED`), dates `dispatchedAt` / `deliveredAt` / `cancelledAt`, historique, annulation qui rend le stock ; dispatch au Delivery Driver (rôle vérifié), remise confirmée par le livreur assigné uniquement (`orders:deliver`), double action refusée ; e-mail de changement de statut envoyé au contact de la commande à chaque transition (dispatch, remise, annulation, note reprise, lien de suivi), un échec d'e-mail n'annule pas la transition.
- `inventory.test.ts` — liste Admin (`inventory:manage`) avec `inStock`, recherche, pagination ; mise à jour des stocks par article, variante d'un autre article refusée, stock négatif refusé, article inconnu 404.

## Administration (`tests/admin/`)

- `users.test.ts` — comptes réservés à l'Admin (`accounts:manage`) : liste sans jamais exposer le hash, recherche, filtre rôle, pagination ; création (mot de passe haché, e-mail unique, politique de mot de passe, rôle inconnu refusé), lecture, modification, changement de rôle ; suppression refusée pour un compte avec commandes ; dernier Admin protégé (ni rétrogradation ni suppression → 409 `LAST_ADMIN`).
- `dashboard.test.ts` — `GET /api/dashboard/metrics` réservé à l'Admin (`dashboard:read`) : revenus des commandes non annulées, commandes par statut, variantes actives, unités en stock, ruptures et stock faible (seuil 5).
