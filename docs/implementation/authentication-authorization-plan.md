# Plan d’implémentation — Authentification & Autorisation (AUTH)

> **Statut : plan approuvé (D-01 à D-08) et implémenté le 2026-12-20 dans `backend_lebssa/`.**
> Ce document conserve la référence de conception et les fiches de tâches ; le code, les migrations et les tests correspondants sont en place.
> Date : 2026-12-20
> Périmètre : Backend API `backend_lebssa/` uniquement (documentation d’intégration frontend incluse, sans code frontend).
> Source de vérité architecture : `CLAUDE.md`, `README.md` et `diagrams/flows/*.mmd`.

## Résumé exécutif

Le backend possède déjà l’infrastructure transverse (Express 5, sécurité globale, gestion uniforme des erreurs, validation Zod, middlewares `authenticate` / `authorize`, configuration d’environnement, intégrations Resend et Cloudinary) et les dossiers squelettes des neuf modules C4. En revanche, **aucun modèle Prisma n’existe**, le module `auth` est vide (routes, contrôleur, service et validation), et les middlewares d’authentification/autorisation ne couvrent pas encore les exigences complètes (issuer, audience, type de jeton, rotation, révocation, CSRF, limitation de débit ciblée).

Le présent plan propose une implémentation en dix tâches, sans nouveau module architectural :

1. consolider l’infrastructure d’authentification ;
2. implémenter l’inscription publique en `CUSTOMER` ;
3. implémenter la connexion et créer une session par navigateur/appareil ;
4. durcir le middleware d’authentification et exposer `GET /me` ;
5. finaliser l’autorisation RBAC et le contrôle de propriété ;
6. implémenter la rotation et la détection de réutilisation des refresh tokens ;
7. implémenter la déconnexion ;
8. implémenter le mot de passe oublié via le module `notifications` ;
9. implémenter la réinitialisation atomique et la révocation de toutes les sessions ;
10. couvrir l’ensemble par des tests d’intégration et une revue de sécurité.

### Décisions structurantes à approuver avant AUTH-01

Le dépôt contient des contraintes qui divergent de certains points du brief générique. Elles ne sont pas arbitrées par ce plan :

- **D-01 — Transport des jetons** : `CLAUDE.md` et `authenticate.ts` imposent des jetons portés par des cookies `httpOnly`. Le brief demande un access token renvoyé dans le corps et conservé en mémoire. Le plan de référence suit le dépôt (access + refresh en cookies `httpOnly`), avec protection CSRF.
- **D-02 — Nom des rôles** : le code existant définit `USER`, `ADMIN`, `DELIVERY_DRIVER`. Le brief parle de `CUSTOMER` et `ADMIN`. Le plan recommande `CUSTOMER` (acteur C4 « User »), `ADMIN`, et conserve `DELIVERY_DRIVER` (acteur C4 obligatoire).
- **D-03 — Préfixe d’API** : `app.ts` monte les modules sous `/api/<module>`. Le brief indique `/api/v1/auth/*`. Le plan de référence conserve `/api/auth/*` pour rester cohérent avec les neuf modules et `CLAUDE.md`.
- **D-04 — CSRF** : le plan recommande `SameSite=Lax` + validation stricte de l’en-tête `Origin` (avec repli `Referer`) sur toutes les méthodes non sûres de `/api`. Un jeton double-submit pourra être ajouté si le déploiement rend les cookies cross-site.
- **D-05 — E-mails de réinitialisation** : `CLAUDE.md` interdit à `auth` d’appeler Resend directement. `auth` délègue à `notifications`, qui reste le seul module autorisé à utiliser `integrations/resend`.
- **D-06 — Provisionnement initial des ADMIN** : processus hors API à définir (script CLI ponctuel recommandé, ou opération Prisma contrôlée). Aucune route publique ne crée d’ADMIN.
- **D-07 — Révocation des access tokens** : avec des access tokens JWT stateless de 15 min, une déconnexion ou un reset de mot de passe laisse un access token déjà émis valide jusqu’à son expiration (≤ 15 min). Le plan recommande d’accepter cette fenêtre et de la documenter ; une vérification de session à chaque requête peut être ajoutée si une révocation immédiate est exigée.
- **D-08 — Durée de session** : le plan recommande une session glissante de 7 jours : chaque rotation émet un refresh token de 7 jours et repousse `Session.expiresAt`. Une limite absolue (par ex. 30 jours) pourra être ajoutée si souhaité.

---

## 1. Évaluation de l’architecture backend existante

### 1.1 Inventaire constaté

| Élément | Emplacement | État constaté | Impact pour AUTH |
|---|---|---|---|
| Application Express | `src/app.ts` | Construction de l’app, middlewares globaux, montage `/api/<module>`, `/health`, 404 et error handler | Réutiliser tel quel ; ajouter le middleware CSRF et les limites ciblées |
| Serveur | `src/server.ts` | `listen(env.PORT)`, arrêt propre, déconnexion Prisma | Aucun changement nécessaire |
| Configuration | `src/config/env.ts` | Zod, secrets JWT ≥ 32 caractères, expirations, Resend, Cloudinary, CORS | Ajouter issuer/audience, URL frontend, TTL reset ; valider les durées |
| Base Prisma | `src/config/database.ts` | Singleton `PrismaClient` avec `PrismaPg` | Tous les services auth passeront par ce singleton |
| Schéma Prisma | `prisma/schema.prisma` | **Aucun modèle, aucune migration** | Créer `User`, `UserRole`, `Session`, `PasswordResetToken` |
| Client Prisma généré | `src/generated/prisma/` | Présent mais vide de modèles métier ; ignoré par git | À régénérer après chaque migration |
| Module `auth` | `src/modules/auth/` | Cinq fichiers squelettes, aucune logique | Cœur du présent plan |
| Module `users` | `src/modules/users/` | Squelette, aucun endpoint | Hors périmètre fonctionnel ; fournira plus tard la gestion admin |
| Middleware `authenticate` | `src/middlewares/authenticate.ts` | Lit le JWT access dans le cookie `httpOnly`, vérifie HS256 et la forme `sub`/`role` | Ajouter issuer, audience, type de jeton, UUID, `jti` ; mutualiser la vérification |
| Middleware `authorize` | `src/middlewares/authorize.ts` | RBAC par rôles et permissions, renvoie `details.missing` | Aligner les rôles ; éviter de divulguer la politique dans la réponse 403 |
| Middleware `validate` | `src/middlewares/validate.ts` | Valide `body`/`params`/`query` via Zod, expose `getValidated` | Réutiliser sans nouveau mécanisme |
| Gestion d’erreurs | `src/middlewares/error-handler.ts` | Réponses JSON uniformes, `ApiError`, `ZodError`, erreurs de parsing | Ajouter un handler 429 au format enveloppé |
| Enveloppe API | `src/utils/api-response.ts` | `{ success: true, data }` / `{ success: false, error }` | Conserver pour toutes les réponses auth |
| Limitation de débit | `src/app.ts` | 300 requêtes / 15 min sur `/api`, store mémoire | Ajouter des limites dédiées par endpoint auth |
| Intégration Resend | `src/integrations/resend/index.ts` | Client initialisé | Ne jamais l’importer dans `auth` ; passer par `notifications` |
| Module `notifications` | `src/modules/notifications/` | Squelette, aucun endpoint public | Ajouter l’envoi de l’e-mail de réinitialisation |
| Tests | `package.json` | Script `test` factice, aucun framework installé | Prévoir l’outillage en AUTH-10 (aucune installation dans ce plan) |
| Frontend | `frontend-lebssa/` | Squelette Next.js, pas de `src/`, pas de Zod | Documentation d’intégration seulement |

### 1.2 Points forts à préserver

- Sécurité globale déjà en place : `helmet`, CORS avec `credentials: true`, limite de payload 10 Ko, `cookie-parser`, `trust proxy = 1`, `x-powered-by` désactivé, rate limit global.
- Enveloppe de réponse et gestion centralisée des erreurs : toute nouvelle erreur doit être une `ApiError`.
- Validation systématique par Zod via le middleware `validate`, avec données parsées stockées dans `res.locals.validated`.
- Séparation routes → contrôleur → service → Prisma déjà documentée et cohérente avec le C4.
- Deux secrets JWT distincts déjà prévus, ainsi que `bcrypt`, `jsonwebtoken`, `cookie-parser` et `express-rate-limit`.
- Intégration Resend isolée dans `integrations/resend`, et règle claire : `notifications` est le seul module autorisé à l’appeler.
- Aucun secret n’est exposé via des variables `NEXT_PUBLIC_*` ; la configuration frontend ne doit contenir que des URL publiques.

### 1.3 Écarts et incohérences à arbitrer

1. **Rôles** : `auth.types.ts` définit `USER`, `ADMIN`, `DELIVERY_DRIVER` ; le brief demande `CUSTOMER`, `ADMIN`. Le C4 conserve l’acteur `Delivery Driver`, donc supprimer `DELIVERY_DRIVER` casserait le parcours de livraison. Recommandation : renommer `USER` en `CUSTOMER` et conserver `DELIVERY_DRIVER` (D-02).
2. **Transport des jetons** : `authenticate.ts` et `AUTH_COOKIES` supposent un access token en cookie `httpOnly` ; le brief demande le retour de l’access token dans le corps et sa conservation en mémoire. Le plan suit le dépôt (D-01), ce qui impose une protection CSRF sur toutes les méthodes non sûres.
3. **Préfixe d’API** : le brief utilise `/api/v1/auth/*`, tandis que `app.ts` et `CLAUDE.md` utilisent `/api/<module>`. Le plan conserve `/api/auth/*` sauf décision contraire (D-03).
4. **Absence de modèles** : aucune table `User`, `Session` ou `PasswordResetToken` n’existe. Le schéma doit être créé avant toute logique métier.
5. **Absence de vérification issuer/audience/type** : `authenticate.ts` ne vérifie que la signature HS256 et la forme `sub`/`role`. Il ne distingue pas un access token d’un refresh token, bien que les deux soient signés avec des secrets distincts.
6. **Absence de CSRF** : `cookieParser` est actif mais aucune validation d’origine n’est en place pour les requêtes à état utilisant les cookies.
7. **Absence de rate limits ciblés** : seule la limite globale de 300 req/15 min existe ; elle est trop permissive pour `login`, `register`, `forgot-password` et `reset-password`.
8. **Absence de helpers cookies** : aucun code ne pose encore les cookies, ne calcule `Max-Age` ni ne les efface avec les mêmes attributs.
9. **Absence de configuration de l’URL frontend** : nécessaire pour construire le lien de réinitialisation ; `CORS_ORIGIN` ne doit pas être détourné de son rôle.
10. **Tests inexistants** : aucun framework, script ni base de test n’est configuré. AUTH-10 devra ajouter l’outillage sans appeler les services externes réels.
11. **Provisionnement ADMIN non défini** : le brief exige un processus contrôlé, mais aucun script ni procédure n’existe.
12. **Révocation des access tokens** : les JWT stateless restent valides jusqu’à expiration après logout ou reset ; la fenêtre maximale de 15 minutes doit être acceptée ou compensée par une vérification de session (D-07).

### 1.4 Conséquences architecturales

- Aucun nouveau module métier n’est créé : le travail reste dans `modules/auth`, avec des ajouts ciblés dans `notifications`, `middlewares`, `config` et `prisma`.
- Le service auth porte la logique métier et l’accès Prisma ; le contrôleur ne fait que HTTP et pose/supprime les cookies ; les routes déclarent les middlewares.
- Les helpers cryptographiques et cookies restent **dans** `modules/auth`, sans couche d’abstraction supplémentaire.
- Toute erreur exposée reste générique ; aucun mot de passe, hash, jeton brut, hash de jeton ou cookie n’apparaît dans une réponse ou un log.

---

## 2. Architecture du module d’authentification

### 2.1 Vue d’ensemble

```mermaid
flowchart LR
    FE[Web Frontend Next.js] -->|HTTP/JSON + cookies httpOnly<br/>credentials: include| API[Backend API /api]

    subgraph MW[Middlewares]
        CSRF[csrfProtection<br/>Origin/Referer]
        RL[rate limiters auth]
        VAL[validate Zod]
        AUTHN[authenticate<br/>JWT access]
        AUTHZ[authorize<br/>rôles / permissions]
    end

    subgraph AUTH[modules/auth]
        R[auth.routes.ts]
        C[auth.controller.ts]
        S[auth.service.ts]
        T[auth.tokens.ts]
        P[auth.password.ts]
        CK[auth.cookies.ts]
        V[auth.validation.ts]
    end

    API --> CSRF --> RL --> VAL --> AUTHN --> AUTHZ
    AUTHZ --> R --> C --> S
    S --> T
    S --> P
    C --> CK
    S -->|Prisma| DB[(PostgreSQL)]
    S -->|sendPasswordResetEmail| N[modules/notifications]
    N --> RESEND[integrations/resend]
    N --> EMAIL[Resend API]
```

### 2.2 Couches et responsabilités

| Fichier | Responsabilité | Ne doit pas faire |
|---|---|---|
| `auth.routes.ts` | Déclarer les endpoints, l’ordre `rateLimit → validate → authenticate → authorize → controller` | Contenir de la logique métier |
| `auth.controller.ts` | Lire les données validées, appeler le service, poser/effacer les cookies, appeler `sendSuccess` | Accéder directement à Prisma ou Resend |
| `auth.service.ts` | Inscription, connexion, sessions, rotation, logout, reset, révocation ; transactions et accès Prisma | Manipuler `req`/`res` ou les détails HTTP |
| `auth.validation.ts` | Schémas Zod stricts (body), règles de mot de passe, normalisation e-mail | Appeler la base |
| `auth.types.ts` | Rôles, permissions, noms de cookies, types de payloads et DTO publics | Contenir des secrets |
| `auth.tokens.ts` | Signature/vérification JWT access et refresh, claims, `jti`, hash SHA-256, parsing des durées | Accéder à la base ou à Express |
| `auth.password.ts` | `hashPassword`, `verifyPassword`, hash factice anti-timing, coût bcrypt | Lire l’environnement hors configuration |
| `auth.cookies.ts` | Attributs communs, pose et suppression des cookies access/refresh | Définir des noms de cookies en double |
| `auth.rate-limit.ts` | Limiteurs ciblés par endpoint, handler 429 au format enveloppé | Remplacer la limite globale |
| `middlewares/csrf.ts` | Vérification `Origin`/`Referer` sur méthodes non sûres | Authentifier l’utilisateur |
| `middlewares/authenticate.ts` | Vérifier l’access token et attacher `req.auth` | Vérifier les permissions |
| `middlewares/authorize.ts` | Vérifier rôles et permissions après authentification | Vérifier l’appartenance d’une ressource |
| `modules/notifications/*` | Envoyer l’e-mail de réinitialisation via Resend | Exposer une route publique ou connaître les jetons bruts au-delà du lien |

### 2.3 Cycle des jetons et des sessions

- **Access token** : JWT signé avec `JWT_ACCESS_SECRET`, HS256, durée 15 min. Claims : `sub` (UUID utilisateur), `role`, `tokenType: "access"`, `jti` (UUID), `iss`, `aud`, `iat`, `exp`. Cookie `lebssa_access_token`, `Path=/api`, `HttpOnly`, `SameSite=Lax`, `Secure` en production.
- **Refresh token** : JWT signé avec `JWT_REFRESH_SECRET`, HS256, durée glissante 7 jours. Claims : `sub`, `sid` (UUID de session), `tokenType: "refresh"`, `jti`, `iss`, `aud`, `iat`, `exp`. Cookie `lebssa_refresh_token`, `Path=/api/auth`, mêmes attributs de sécurité. Le rôle n’est pas placé dans le refresh token : il est relu depuis la base lors de la rotation.
- **Session** : une ligne par connexion navigateur/appareil. Elle stocke le hash SHA-256 du refresh token courant, le hash du précédent pendant une courte fenêtre de grâce, `expiresAt`, `revokedAt` et un motif de révocation optionnel.
- **Connexion** : création de la session avec un `sid` généré par l’application, signature des deux jetons, stockage du hash du refresh, pose des cookies.
- **Rafraîchissement** : vérification du JWT refresh, chargement de la session par `sid`, vérification d’activité/expiration, comparaison en temps constant du hash, mise à jour atomique conditionnelle, émission de nouveaux access + refresh tokens, rotation du hash.
- **Réutilisation** : un refresh token valide mais dont le hash ne correspond ni au hash courant ni au hash précédent dans la fenêtre de grâce déclenche la révocation de la session entière. La réponse reste générique.
- **Concurrence** : deux refresh simultanés avec le même jeton : un seul gagne la mise à jour atomique ; le perdant reçoit `409 REFRESH_CONFLICT` **sans révocation et sans effacement des cookies**, afin de ne pas écraser les nouveaux cookies du gagnant. Le frontend doit dédupliquer les refresh.
- **Déconnexion** : révocation de la session identifiée par le refresh token, effacement des deux cookies avec les mêmes `Path`/attributs, réponse idempotente même si la session est absente ou déjà révoquée.
- **Réinitialisation** : consommation atomique du jeton de reset, mise à jour du hash du mot de passe, révocation de toutes les sessions de l’utilisateur, effacement des cookies. Les access tokens déjà émis restent valides au plus 15 minutes (D-07).
- **Expiration** : après 7 jours d’inactivité, la session et le refresh token expirent ; l’utilisateur doit se reconnecter. Chaque rotation décale cette échéance de 7 jours (D-08).

### 2.4 Cookies, CORS et CSRF

- Les cookies ne portent pas d’attribut `Domain` : ils restent host-only sur l’hôte de l’API.
- `Secure` est activé uniquement en production ; en développement HTTP local, il est désactivé pour permettre `localhost`.
- `SameSite=Lax` est retenu pour compatibilité avec les navigations et liens entrants tout en bloquant les requêtes cross-site non sûres.
- Le middleware `csrfProtection` s’applique à toutes les méthodes non sûres (`POST`, `PUT`, `PATCH`, `DELETE`) sous `/api`. Il exige un en-tête `Origin` strictement égal à l’origine de `CORS_ORIGIN` (ou, à défaut, un `Referer` dont l’origine correspond). `Origin: null`, un en-tête absent ou une origine différente produit `403 CSRF_REJECTED`.
- La configuration CORS existante (`origin: env.CORS_ORIGIN`, `credentials: true`) est conservée. CORS ne remplace pas la validation CSRF : un formulaire HTML cross-site peut contourner le préflight CORS, d’où la combinaison SameSite + contrôle d’origine.
- Si le frontend et l’API devaient être déployés sur des sites distincts (cookies `SameSite=None; Secure`), un jeton CSRF double-submit deviendrait nécessaire (décision D-04).
- Les réponses d’erreur 401 sur refresh invalide/révoqué/réutilisé effacent les cookies ; la réponse `409 REFRESH_CONFLICT` ne les efface pas.

### 2.5 Rôles, permissions et propriété des ressources

Rôles proposés (sous réserve de D-02) :

| Rôle | Origine | Permissions |
|---|---|---|
| `CUSTOMER` | Inscription publique uniquement ; correspond à l’acteur C4 « User » | Aucune permission d’administration ; accès à ses propres données via contrôle de propriété |
| `ADMIN` | Provisionnement contrôlé hors API uniquement | Toutes les permissions existantes (`accounts:manage`, `catalog:manage`, `orders:manage`, `inventory:manage`, `dashboard:read`) |
| `DELIVERY_DRIVER` | Provisionnement contrôlé hors API | `orders:deliver` |

- `authorize({ roles })` et `authorize({ permissions })` restent les deux modes d’autorisation. Une route protégée enchaîne toujours `authenticate` puis `authorize`.
- Les réponses 403 ne doivent pas détailler les permissions manquantes : le champ `details` actuel sera retiré de la réponse publique.
- La propriété d’une ressource (commande, panier, profil) n’est pas un rôle : elle est vérifiée dans le service métier concerné, par une requête filtrée sur `userId` ou une vérification explicite. Une ressource appartenant à autrui doit renvoyer 404 plutôt que 403 lorsque l’existence ne doit pas être révélée.
- Le rôle inscrit dans l’access token peut être obsolète jusqu’à 15 minutes après un changement de rôle. Le module `users` devra révoquer les sessions de l’utilisateur lors d’un changement de rôle ou d’une désactivation.

### 2.6 Frontières avec les autres modules

- `auth` ne fait aucun appel direct à Cloudinary.
- `auth` n’importe jamais `integrations/resend` ni le SDK Resend. Pour `forgot-password`, il appelle une fonction exportée par `modules/notifications` (`sendPasswordResetEmail`).
- `notifications` reste sans endpoint public et reste le seul module à utiliser `integrations/resend`. Il reçoit l’adresse e-mail, le prénom et l’URL de réinitialisation ; il ne stocke ni ne journalise le jeton brut.
- Les modules `orders`, `cart`, `users`, etc. consomment `authenticate` et `authorize`, mais ne réimplémentent ni vérification JWT ni gestion des cookies.
- Le module `users` (hors périmètre) gérera la création/modification des comptes et rôles côté admin. Toute future création d’utilisateur devra respecter les mêmes règles de normalisation d’e-mail et de hachage.

### 2.7 Configuration d’environnement proposée

Variables existantes réutilisées : `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `CORS_ORIGIN`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.

Variables à ajouter via `src/config/env.ts` **et** `.env.example` :

| Variable | Exemple | Validation | Usage |
|---|---|---|---|
| `JWT_ISSUER` | `lebssa-api` | chaîne non vide | claim `iss` et option `issuer` |
| `JWT_AUDIENCE` | `lebssa-web` | chaîne non vide | claim `aud` et option `audience` |
| `FRONTEND_URL` | `http://localhost:3000` | URL valide, sans chemin ni query | construction du lien de reset |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | `30` | entier 15–30 | expiration du jeton de reset |

Règles complémentaires : valider le format des durées `JWT_*_EXPIRES_IN` (`^\d+[smhd]$`), normaliser `CORS_ORIGIN` en origine exacte, ne jamais mettre de secret réel dans `.env.example`.

### 2.8 Modèle de données proposé (aperçu)

Le détail, les justifications et le schéma Prisma complet figurent en section 8. Trois modèles sont nécessaires : `User`, `Session`, `PasswordResetToken`, plus l’énumération `UserRole`.

- Un `User` possède plusieurs `Session` et au plus un `PasswordResetToken` actif (contrainte `userId @unique`).
- `Session` stocke le hash du refresh token courant et le hash du précédent pour absorber les refresh concurrents sans révocation abusive.
- `PasswordResetToken` stocke uniquement un hash SHA-256, une expiration et un `usedAt` pour une consommation atomique.
- Tous les identifiants sont des UUID PostgreSQL ; les e-mails sont normalisés en minuscules avant écriture et comparaison.

---

## 3. Feuille de route d’implémentation

### 3.1 Principes d’ordonnancement

- Chaque tâche est implémentable et vérifiable indépendamment dès que ses dépendances sont satisfaites.
- AUTH-01 ne crée aucune route métier et ne modifie pas le schéma ; elle pose les briques réutilisées par les tâches suivantes.
- Le schéma Prisma est créé au fil des besoins : `User` en AUTH-02, `Session` en AUTH-03 (avec les champs de rotation prévus dès l’origine), `PasswordResetToken` en AUTH-08.
- AUTH-10 est la dernière tâche et couvre l’ensemble ; des tests unitaires sont néanmoins écrits dès chaque tâche.
- Aucune dépendance runtime nouvelle n’est nécessaire pour le module : `bcrypt`, `jsonwebtoken`, `zod`, `express-rate-limit`, `cookie-parser` et `resend` sont déjà présents. Seul l’outillage de test pourra nécessiter des dépendances de développement en AUTH-10.

### 3.2 Roadmap synthétique

| Ordre | Tâche | Dépend de | Complexité | Livrable principal |
|---|---|---|---|---|
| 1 | AUTH-01 — Infrastructure d’authentification | — | Moyenne | Config, helpers JWT/mot de passe/cookies, CSRF, rate limit, validation de base |
| 2 | AUTH-02 — Inscription | AUTH-01 | Moyenne | Modèle `User` + `POST /api/auth/register` |
| 3 | AUTH-03 — Connexion | AUTH-01, AUTH-02 | Élevée | Modèle `Session` + `POST /api/auth/login` + cookies |
| 4 | AUTH-04 — Middleware d’authentification | AUTH-01, AUTH-03 | Moyenne | `authenticate` durci + `GET /api/auth/me` |
| 5 | AUTH-05 — Autorisation | AUTH-04 | Faible/Moyenne | `authorize` finalisé, RBAC testé, conventions de propriété |
| 6 | AUTH-06 — Refresh et rotation | AUTH-03, AUTH-04 | Élevée | `POST /api/auth/refresh`, rotation, réutilisation, concurrence |
| 7 | AUTH-07 — Déconnexion | AUTH-06 | Faible | `POST /api/auth/logout`, révocation de session, effacement cookies |
| 8 | AUTH-08 — Mot de passe oublié | AUTH-01, AUTH-02 | Moyenne | Modèle `PasswordResetToken` + `POST /api/auth/forgot-password` + e-mail |
| 9 | AUTH-09 — Réinitialisation | AUTH-08, AUTH-06 | Élevée | `POST /api/auth/reset-password`, consommation atomique, révocation globale |
| 10 | AUTH-10 — Tests d’intégration et revue sécurité | Toutes | Élevée | Suite de tests complète, revue et correctifs |

---

## 4. Décomposition détaillée des dix tâches

> Convention : tous les chemins sont relatifs à `backend_lebssa/` sauf mention contraire. Les réponses respectent l’enveloppe existante `{ success, data }` ou `{ success: false, error }`. Les codes d’erreur et messages sont en anglais ; les commentaires et la documentation restent en français.

### AUTH-01 — Infrastructure d’authentification

**1. Objectif**
Poser les briques communes et testables (configuration, cryptographie, cookies, validation, CSRF, limitation de débit) sans implémenter aucun endpoint métier.

**2. Exigences fonctionnelles**
- Configurer la signature et la vérification des JWT access/refresh avec deux secrets distincts, HS256 uniquement, issuer, audience et type de jeton.
- Fournir le hachage/vérification bcrypt avec un coût explicite et un hash factice anti-énumération temporelle.
- Fournir les schémas Zod de base (e-mail normalisé, mot de passe robuste avec limite de 72 octets, confirmation identique).
- Ajouter les variables d’environnement nécessaires et leur documentation.
- Préparer les attributs de cookies et les helpers de pose/suppression.
- Configurer la protection CSRF par contrôle d’origine et les limiteurs de débit ciblés.
- Préparer la structure interne du module `auth` sans route ni accès Prisma.
- Documenter les besoins de base de données qui seront implémentés dans AUTH-02/03/08.

**3. Étapes techniques**
1. Étendre `src/config/env.ts` avec `JWT_ISSUER`, `JWT_AUDIENCE`, `FRONTEND_URL`, `PASSWORD_RESET_TOKEN_TTL_MINUTES` ; valider les formats de durée et d’origine ; mettre à jour `.env.example` avec des valeurs d’exemple non secrètes.
2. Créer `auth.types.ts` : rôles (selon D-02), permissions, `ROLE_PERMISSIONS`, noms de cookies, constantes de chemins (`/api`, `/api/auth`), types de payload access/refresh, DTO public utilisateur, types de résultats de service.
3. Créer `auth.tokens.ts` : `signAccessToken`, `signRefreshToken`, `verifyAccessToken`, `verifyRefreshToken`, `hashOpaqueToken` (SHA-256 hex), parsing des durées et calcul d’expiration. Toujours fixer `algorithm`, `issuer`, `audience`, `subject`, `jwtid`, `expiresIn` et un claim `tokenType` (`access`/`refresh`) ; le refresh porte `sid`.
4. Créer `auth.password.ts` : `hashPassword` (bcrypt, coût 12), `verifyPassword`, hash factice constant au chargement pour les e-mails inconnus, constante de coût centralisée. Aucun log de mot de passe.
5. Créer `auth.validation.ts` avec les briques partagées : `emailSchema` (`trim`, minuscules, `z.email()`, max 254), `passwordSchema` (8–72 octets UTF-8, au moins une minuscule, une majuscule et un chiffre), `confirmPasswordSchema` via `superRefine`/`refine` sur l’objet ; objets `z.strictObject` pour refuser tout champ non prévu, notamment `role`.
6. Créer `auth.cookies.ts` : options de base (`httpOnly: true`, `secure: NODE_ENV === "production"`, `sameSite: "lax"`, pas de `domain`), fonctions `setAuthCookies`, `clearAuthCookies` utilisant les mêmes noms, chemins et attributs ; `maxAge` aligné sur l’expiration réelle.
7. Créer `src/middlewares/csrf.ts` : sur méthodes non sûres, comparer l’origine de `Origin` (repli `Referer`) à l’origine exacte de `CORS_ORIGIN` ; rejeter `403 CSRF_REJECTED` sinon. Ne pas dépendre d’un jeton CSRF tant que D-04 n’est pas modifiée.
8. Créer `auth.rate-limit.ts` avec les limiteurs : register 10/15 min/IP, login 10/15 min/IP (`skipSuccessfulRequests`), forgot-password 5/15 min/IP, reset-password 10/15 min/IP, refresh 60/15 min/IP, logout 30/15 min/IP. Handler 429 renvoyant l’enveloppe `sendError(..., "RATE_LIMITED", ...)`.
9. Monter `csrfProtection` sur `/api` dans `src/app.ts` avant les routeurs ; conserver le limiteur global existant.
10. Vérifier qu’aucun fichier autre que `config/env.ts` et `prisma7.config.ts` ne lit `process.env`.

**4. Dépendances**
Aucune tâche antérieure. Décisions D-01, D-02, D-03, D-04 à confirmer avant de figer noms et contrats.

**5. Fichiers à créer**
- `src/modules/auth/auth.tokens.ts`
- `src/modules/auth/auth.password.ts`
- `src/modules/auth/auth.cookies.ts`
- `src/modules/auth/auth.rate-limit.ts`
- `src/middlewares/csrf.ts`

**6. Fichiers à modifier**
- `src/config/env.ts`
- `.env.example`
- `src/modules/auth/auth.types.ts`
- `src/modules/auth/auth.validation.ts`
- `src/modules/auth/auth.service.ts` (exports vides ou remplacés plus tard ; pas de logique métier)
- `src/app.ts` (montage du middleware CSRF)

**7. Endpoints**
Aucun. Les limiteurs sont préparés pour être attachés dans les tâches 02, 03, 06, 07, 08 et 09.

**8. Changements base de données**
Aucun dans cette tâche. Le besoin est documenté : `User`, `Session`, `PasswordResetToken` (section 8), sans migration prématurée.

**9. Règles de validation**
- E-mail : chaîne, trim, minuscules, format RFC accepté par Zod, ≤ 254 caractères.
- Mot de passe : 8 à 72 **octets** UTF-8 (vérification `Buffer.byteLength`), au moins une minuscule, une majuscule et un chiffre ; pas de trim silencieux.
- Confirmation : identique au mot de passe, jamais persistée.
- Durées JWT : format `^\d+[smhd]$` ; expiration calculée en secondes.
- `CORS_ORIGIN`, `FRONTEND_URL` : URL valides ; comparaison d’origine normalisée sans slash final.

**10. Gestion des erreurs**
- Variables manquantes/invalides : échec au démarrage avec message lisible, sans afficher les valeurs des secrets.
- Origine refusée : `ApiError.forbidden("CSRF_REJECTED", "Invalid request origin")` sans détail interne.
- Débit dépassé : HTTP 429, `RATE_LIMITED`, message générique.
- Toute erreur inattendue reste traitée par `error-handler.ts` (pas de stack en production).

**11. Considérations de sécurité**
Ne jamais utiliser le même secret pour access et refresh ; ne pas accepter `alg: none` ni un algorithme asymétrique ; forcer HS256 à la vérification. Ne pas journaliser les jetons, mots de passe, hashes ou cookies. Le hash factice doit être un bcrypt valide calculé une seule fois. Le contrôle d’origine doit être appliqué avant les contrôleurs et ne jamais faire confiance à `X-Forwarded-Host` pour le construire.

**12. Tests unitaires**
- Parsing des durées et calcul `exp` ; validation des variables d’environnement.
- Signature/vérification : mauvais secret, mauvais algorithme, mauvaise audience, mauvais issuer, jeton expiré, type de jeton incorrect, `jti` présent.
- Politique de mot de passe : 72 octets exactement, 73 octets refusé, caractères multi-octets, confirmation différente, champs inconnus (`role`) refusés.
- Options de cookies et suppression avec mêmes chemins/attributs.
- Middleware CSRF : origine exacte acceptée, origine absente/différente/`null` refusée, méthodes sûres ignorées.

**13. Tests d’intégration**
Préparés en AUTH-10 : démarrage avec configuration valide, requête POST sans `Origin` refusée, limiteur déclenché avec le bon format d’enveloppe. Aucun endpoint métier n’existe encore à ce stade.

**14. Critères d’acceptation**
- Le projet typecheck sans configuration supplémentaire hors nouvelles variables documentées.
- Aucun import de `integrations/resend` ou `integrations/cloudinary` dans `auth`.
- Les helpers sont couverts par des tests unitaires ; le middleware CSRF est monté et testable.
- `.env.example` ne contient aucun secret réel.
- Aucune route ni table n’a été ajoutée par cette tâche.

**15. Definition of Done**
Infrastructure configurée, documentée, testée unitairement ; `npm run typecheck` et `npm run build` passent ; revue de sécurité des helpers crypto/cookies effectuée ; aucun secret journalisé ; décisions D-01 à D-04 tracées.

**16. Complexité**
Moyenne.

---

### AUTH-02 — Inscription publique (`CUSTOMER`)

**1. Objectif**
Permettre la création d’un compte `CUSTOMER` via une route publique, sans possibilité de choisir un rôle privilégié, avec validation, hachage et gestion des doublons.

**2. Exigences fonctionnelles**
- Endpoint `POST /api/auth/register`.
- Champs : `firstName`, `lastName`, `email`, `password`, `confirmPassword`.
- Validation Zod stricte ; e-mail unique et normalisé ; mot de passe haché bcrypt ; rôle forcé à `CUSTOMER`.
- Réponse 201 avec informations publiques uniquement.
- Gestion des doublons d’e-mail et limitation de débit.
- Aucune session ni jeton émis par l’inscription (le frontend enchaîne avec `login`), sauf décision contraire.

**3. Étapes techniques**
1. Ajouter au schéma Prisma l’énumération `UserRole` (`CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER` selon D-02) et le modèle `User` minimal (id UUID, prénom, nom, email unique, `passwordHash`, rôle par défaut `CUSTOMER`, timestamps). Générer la migration initiale.
2. Définir dans `auth.validation.ts` `registerSchema` en `z.strictObject` : noms non vides (1–100), e-mail normalisé, mot de passe et confirmation, refus des champs inconnus.
3. Dans `auth.service.ts`, implémenter `register(input)` : normaliser l’e-mail, hacher le mot de passe avec `auth.password.ts`, créer l’utilisateur avec `role: "CUSTOMER"` codé en dur ; ne jamais lire un rôle depuis l’entrée.
4. Intercepter `P2002` (contrainte unique e-mail) et lever `ApiError.conflict("EMAIL_ALREADY_REGISTERED", "An account with this email already exists")`.
5. Retourner un DTO public (`id`, `firstName`, `lastName`, `email`, `role`, `createdAt`) via une fonction de sélection explicite, jamais l’objet Prisma complet.
6. Ajouter `POST /api/auth/register` : `authRateLimit.register`, `validate({ body: registerSchema })`, contrôleur.
7. Le contrôleur lit `getValidated(res, "body")`, appelle le service et répond `sendSuccess(res, { user }, 201)`.
8. Définir le processus de provisionnement ADMIN hors API (D-06) sans l’exposer dans ce routeur.

**4. Dépendances**
AUTH-01 (validation, bcrypt, rate limit, types).

**5. Fichiers à créer**
- `prisma/migrations/<timestamp>_auth_user/migration.sql` (généré par Prisma, pas édité à la main)
- Tests unitaires du schéma et du service (emplacement final fixé en AUTH-10, par exemple `tests/auth/register.test.ts`)

**6. Fichiers à modifier**
- `prisma/schema.prisma`
- `src/modules/auth/auth.routes.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.validation.ts`
- `src/modules/auth/auth.types.ts`
- `src/modules/auth/auth.rate-limit.ts` (si les instances y sont déclarées)

**7. Endpoints**
`POST /api/auth/register` — public, limité en débit, sans CSRF token mais soumis au contrôle d’origine (l’appelant navigateur envoie `Origin`).

**8. Changements base de données**
Création de `UserRole` et `User` ; index unique sur `email` ; `role` avec défaut `CUSTOMER`. Aucune table de session dans cette tâche.

**9. Règles de validation**
- `firstName`, `lastName` : chaînes trim, 1–100 caractères.
- `email` : format valide, minuscules, unique.
- `password` : politique AUTH-01 ; `confirmPassword` identique.
- Objet strict : rejet de `role`, `isAdmin`, etc. avec `400 VALIDATION_ERROR`.
- Aucun champ supplémentaire n’est accepté silencieusement.

**10. Gestion des erreurs**
- `400 VALIDATION_ERROR` avec issues champ par champ.
- `409 EMAIL_ALREADY_REGISTERED` pour doublon (y compris course concurrente via `P2002`).
- `429 RATE_LIMITED`.
- Erreur Prisma inattendue : `500` générique, journalisée sans mot de passe.

**11. Considérations de sécurité**
Le rôle est imposé côté serveur ; le schéma Zod strict empêche toute tentative d’élévation. Le hachage bcrypt est réalisé avant l’écriture ; le mot de passe brut et `confirmPassword` ne sont jamais journalisés. La réponse ne contient jamais `passwordHash`. L’inscription révèle l’existence d’un e-mail via le 409 : c’est un compromis accepté et limité par le rate limit ; une protection stricte nécessiterait vérification d’e-mail (hors périmètre).

**12. Tests unitaires**
- Schéma : e-mail invalide, mot de passe faible, > 72 octets, confirmation différente, champ `role` refusé, normalisation de casse.
- Service : rôle toujours `CUSTOMER`, hash différent du mot de passe, réponse sans `passwordHash`, propagation de `P2002`.

**13. Tests d’intégration**
- 201 + corps public + absence de hash.
- Doublon exact et doublon avec casse différente → 409.
- Requête contenant `role: "ADMIN"` → 400 et aucun compte créé.
- Mot de passe trop long en octets → 400.
- Dépassement de la limite d’inscription → 429 enveloppé.
- Vérifier qu’aucune session/cookie n’est créé par l’inscription.

**14. Critères d’acceptation**
Un compte créé publiquement a toujours `role = CUSTOMER` ; l’e-mail est stocké en minuscules ; un doublon ne crée pas de second compte ; la réponse et les logs n’exposent aucun secret ; la table `User` et la migration sont présentes.

**15. Definition of Done**
Migration appliquée en développement, `prisma generate` à jour, endpoint couvert par tests, typecheck/build OK, revue sécurité du schéma et de la réponse effectuée.

**16. Complexité**
Moyenne.

---

### AUTH-03 — Connexion et création de session

**1. Objectif**
Authentifier un utilisateur par e-mail/mot de passe, créer une session par navigateur/appareil et émettre les cookies access/refresh.

**2. Exigences fonctionnelles**
- Endpoint `POST /api/auth/login` avec `email`, `password`.
- Message d’erreur générique pour identifiants invalides.
- Vérification bcrypt avec hash factice si l’e-mail est inconnu.
- Création d’une ligne `Session`, émission d’un access token 15 min et d’un refresh token 7 jours avec `sid` et `jti`.
- Access token et refresh token dans des cookies `httpOnly` (D-01) ; aucun jeton dans le corps.
- Limitation de débit ; aucun hash ni mot de passe exposé.

**3. Étapes techniques**
1. Ajouter `Session` au schéma Prisma (voir section 8), avec `refreshTokenHash`, `previousTokenHash`, `previousRotatedAt`, `expiresAt`, `revokedAt`, `revokedReason`, timestamps et index. Générer la migration.
2. Définir `loginSchema` strict : e-mail normalisé, mot de passe non vide limité à 72 octets.
3. Dans le service, rechercher l’utilisateur par e-mail normalisé avec `passwordHash`. Si absent, comparer le mot de passe fourni au hash factice pour conserver un temps de réponse comparable, puis lever `ApiError.unauthorized("INVALID_CREDENTIALS", "Invalid email or password")`.
4. Si présent, `verifyPassword` ; en cas d’échec, même erreur générique. Ne pas révéler si l’e-mail existe.
5. Générer `sid = randomUUID()`, calculer `expiresAt = now + refreshTtl`, signer le refresh avec `sid`, signer l’access avec `sub`/`role` et `jti`.
6. Calculer le hash SHA-256 du refresh et créer la session en une écriture (id = `sid`, userId, hash, expiresAt, timestamps).
7. Retourner au contrôleur `{ user: publicUser, tokens, expiresAt }` ; le contrôleur pose les deux cookies avec `auth.cookies.ts` et répond `sendSuccess(res, { user, accessTokenExpiresAt }, 200)`.
8. Ajouter la route `POST /api/auth/login` avec limiteur login et validation.
9. Si D-01 est infirmée (access token en mémoire), le service retourne aussi l’access token et le contrôleur l’inclut dans le corps ; le refresh reste en cookie et le CSRF reste requis. Le code ne doit pas mélanger les deux modes.

**4. Dépendances**
AUTH-01 (tokens, bcrypt, cookies, rate limit), AUTH-02 (`User`).

**5. Fichiers à créer**
- `prisma/migrations/<timestamp>_auth_session/migration.sql` (généré)
- Tests login/session (AUTH-10).

**6. Fichiers à modifier**
- `prisma/schema.prisma`
- `src/modules/auth/auth.validation.ts`
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.routes.ts`
- `src/modules/auth/auth.types.ts`
- `src/modules/auth/auth.password.ts` / `auth.tokens.ts` si signatures ajustées

**7. Endpoints**
`POST /api/auth/login` — public, rate limité, contrôle d’origine CSRF.

**8. Changements base de données**
Création de `Session` (détail section 8). La session est liée à `User` avec `onDelete: Cascade`. Index sur `userId` et `expiresAt`.

**9. Règles de validation**
- E-mail valide et normalisé ; mot de passe non vide et ≤ 72 octets.
- Objet strict ; aucun `rememberMe`/`role` non prévu.
- Corps vide ou JSON invalide → 400/400 INVALID_JSON via l’existant.

**10. Gestion des erreurs**
- Identifiants invalides (e-mail inconnu, mauvais mot de passe, compte supprimé) : même `401 INVALID_CREDENTIALS`.
- Validation : `400 VALIDATION_ERROR`.
- Trop de tentatives : `429 RATE_LIMITED`.
- Erreur de création de session : `500` générique, aucun cookie posé.

**11. Considérations de sécurité**
Toujours effectuer une comparaison bcrypt (réelle ou factice) pour limiter l’énumération temporelle. Ne jamais inclure le motif précis (« e-mail inconnu » / « mot de passe incorrect »). Ne jamais renvoyer les jetons dans le corps en mode cookies. Le cookie refresh a un chemin plus restreint (`/api/auth`). Le cookie access ne doit pas être lisible par JavaScript. Une nouvelle connexion crée une nouvelle session ; plusieurs sessions par utilisateur sont autorisées (une par navigateur/appareil).

**12. Tests unitaires**
- `loginSchema` (normalisation, champs stricts, longueur).
- Signature des tokens : claims, `sid` uniquement sur refresh, `jti` unique.
- Calcul du hash de refresh et options de cookies.

**13. Tests d’intégration**
- Login valide : 200, `Set-Cookie` access + refresh avec `HttpOnly`, `SameSite=Lax`, bons `Path`/`Max-Age`, corps sans jeton ni hash ; session en base avec hash ≠ jeton brut.
- Mauvais mot de passe et e-mail inconnu : même statut, même code, même message générique.
- Validation et rate limit.
- Vérifier qu’un compte `ADMIN` peut se connecter (test fixture) et que le rôle vient de la base.

**14. Critères d’acceptation**
Un login valide crée exactement une session et pose les deux cookies ; un login invalide ne crée aucune session ; les réponses sont indiscernables pour e-mail inconnu et mauvais mot de passe ; aucun secret en clair n’est stocké ou renvoyé.

**15. Definition of Done**
Migration et client Prisma régénérés, endpoint testé, cookies inspectés, typecheck/build OK, revue sécurité sur l’énumération et les cookies effectuée.

**16. Complexité**
Élevée.

---

### AUTH-04 — Middleware d’authentification et `GET /me`

**1. Objectif**
Durcir la vérification des access tokens (signature, algorithme, expiration, issuer, audience, type, claims) et exposer un endpoint permettant au frontend de connaître la session courante.

**2. Exigences fonctionnelles**
- `authenticate` lit uniquement le cookie access, vérifie le JWT avec le secret access et les options complètes, valide le payload Zod et attache `req.auth = { userId, role }`.
- Rejeter cookie absent, malformé, expiré, signature invalide, issuer/audience incorrects, type refresh, `sub` non UUID, rôle inconnu.
- `GET /api/auth/me` protégé par `authenticate`, retourne l’utilisateur public courant.
- Ne jamais accepter un refresh token comme access token.

**3. Étapes techniques**
1. Déplacer/mutualiser la vérification dans `auth.tokens.ts` (`verifyAccessToken`) : `jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"], issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE })` puis validation Zod stricte du payload (`sub` UUID, `role`, `tokenType: "access"`, `jti`, `iss`, `aud`, `iat`, `exp`). Refuser les chaînes et les tableaux d’audience non attendus.
2. Mettre à jour `src/middlewares/authenticate.ts` pour appeler ce helper, conserver `extractAccessToken` limité au cookie, et convertir toute erreur JWT en `401 INVALID_TOKEN` ou `401 AUTH_REQUIRED` sans fuite.
3. Ajouter `getCurrentUser` dans `auth.service.ts` : lire `User` par `id = req.auth.userId`, retourner le DTO public ; si absent, lever `401 AUTH_REQUIRED`.
4. Ajouter `GET /api/auth/me` avec `authenticate` puis contrôleur.
5. Vérifier que `req.auth.role` provient bien du token vérifié ; pour les décisions d’autorisation de longue durée, documenter que le rôle peut être rafraîchi au prochain refresh (ou révoquer les sessions lors d’un changement de rôle dans `users`).
6. Ne pas rendre `authenticate` dépendant de Prisma dans cette tâche (sauf si D-07 choisit la vérification de session à chaque requête).

**4. Dépendances**
AUTH-01 (tokens), AUTH-03 (émission des access tokens et cookies).

**5. Fichiers à créer**
- Tests unitaires du vérificateur et du middleware.

**6. Fichiers à modifier**
- `src/modules/auth/auth.tokens.ts`
- `src/middlewares/authenticate.ts`
- `src/modules/auth/auth.types.ts` (payload access)
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.routes.ts`

**7. Endpoints**
`GET /api/auth/me` — `authenticate` requis ; contrôle d’origine non requis pour un GET mais CORS credentials actif.

**8. Changements base de données**
Aucun (lecture seule de `User` par id).

**9. Règles de validation**
- Payload access strict : `sub` UUID, `role` dans `UserRole`, `tokenType === "access"`, `jti` UUID, `iss`/`aud` attendus, `iat`/`exp` numériques.
- Cookie vide/multiple : prendre uniquement la valeur chaîne non vide ; toute anomalie → 401.
- `GET /me` ne lit aucun paramètre.

**10. Gestion des erreurs**
- Cookie absent : `401 AUTH_REQUIRED`.
- Jeton invalide/expiré/mauvais type : `401 INVALID_TOKEN` (message générique « Invalid or expired access token »).
- Utilisateur supprimé : `401 AUTH_REQUIRED`.
- Ne jamais renvoyer le détail de l’erreur `jsonwebtoken`.

**11. Considérations de sécurité**
Interdire explicitement les algorithmes autres que HS256. Vérifier issuer et audience via les options de `jwt.verify`, pas seulement par comparaison manuelle après décodage non vérifié. Ne jamais utiliser `jwt.decode` pour authentifier. Aucun fallback vers `Authorization` ou query string. En cas de D-07 non retenue, accepter et documenter la fenêtre de 15 min après révocation.

**12. Tests unitaires**
- Tokens valides/invalides : signature, expiration, issuer, audience, algorithme, type, `sub` non UUID, rôle invalide, `jti` manquant.
- Middleware avec `Request` simulée : cookie absent, cookie valide, cookie refresh présenté comme access.

**13. Tests d’intégration**
- `/api/auth/me` sans cookie → 401 ; avec cookie valide → 200 et DTO sans hash.
- Access token expiré/falsifié/mauvais issuer → 401.
- Refresh token placé dans le cookie access → 401.
- Cookie access supprimé/session révoquée selon D-07 (si vérification active) → comportement attendu.

**14. Critères d’acceptation**
`authenticate` refuse tous les jetons invalides listés ; `req.auth` contient uniquement `userId` et `role` vérifiés ; `/me` retourne l’utilisateur courant sans donnée sensible ; aucun accès à la base n’est fait dans la vérification JWT (sauf décision D-07).

**15. Definition of Done**
Middleware et `/me` implémentés, tests unitaires et d’intégration verts, aucune régression sur les routes existantes, typecheck/build OK, revue des options JWT effectuée.

**16. Complexité**
Moyenne.

---

### AUTH-05 — Middleware d’autorisation RBAC

**1. Objectif**
Finaliser l’autorisation par rôles et permissions, prévenir l’élévation de privilèges et fixer les conventions de contrôle de propriété pour les futurs modules métier.

**2. Exigences fonctionnelles**
- `authorize` s’exécute après `authenticate`, vérifie rôles et/ou permissions et refuse par 403 générique.
- Rôles : `CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER` (selon D-02) ; `ADMIN` possède toutes les permissions ; `CUSTOMER` aucune permission d’administration ; `DELIVERY_DRIVER` uniquement `orders:deliver`.
- Aucune route d’administration ne doit être accessible à `CUSTOMER`.
- Les contrôleurs/services ne doivent pas décider seuls d’un rôle à partir du corps de requête.
- Documenter le contrôle de propriété au niveau service (par exemple une commande n’est lisible que par son `userId` ou un ADMIN).

**3. Étapes techniques**
1. Aligner `USER_ROLES`, `ROLE_PERMISSIONS` et les types avec le schéma Prisma (`UserRole`) et D-02 ; supprimer l’ancien rôle `USER` s’il est renommé.
2. Simplifier `authorize.ts` : après vérification de `req.auth`, si `roles` est fourni et ne contient pas le rôle → 403 ; si `permissions` est fourni, vérifier que chacune est accordée ; ne pas inclure `details.missing` dans la réponse.
3. Ajouter des helpers de test ou une route de test uniquement dans la suite de tests pour vérifier l’ordre `authenticate → authorize` (ne pas ajouter de route de debug en production).
4. Définir dans la documentation/commentaires de service la convention : requête Prisma filtrée par `userId` pour les données personnelles ; pour les ressources exposant un identifiant, préférer 404 si l’objet appartient à autrui et que son existence ne doit pas fuiter.
5. Vérifier qu’aucun schéma Zod de création/mise à jour d’utilisateur n’accepte `role` depuis une route publique ; les routes admin de `users` (hors périmètre) utiliseront `authorize({ permissions: ["accounts:manage"] })` et un schéma dédié.
6. Préparer les tests RBAC avec des fixtures `CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER` créées directement en base (bcrypt), sans passer par l’inscription publique.

**4. Dépendances**
AUTH-04 (`req.auth` fiable) ; AUTH-03 pour les fixtures de connexion.

**5. Fichiers à créer**
- Tests RBAC (`tests/auth/authorize.test.ts`, `tests/auth/rbac.integration.test.ts`).

**6. Fichiers à modifier**
- `src/middlewares/authorize.ts`
- `src/modules/auth/auth.types.ts`
- éventuellement `src/modules/users/users.routes.ts` uniquement pour des commentaires de contrat (aucune implémentation d’endpoint dans cette tâche)

**7. Endpoints**
Aucun nouvel endpoint public. Vérification de l’ordre des middlewares sur un routeur de test ou sur les futures routes protégées ; `CUSTOMER` ne doit jamais atteindre une route `accounts:manage`.

**8. Changements base de données**
Aucun (les rôles sont déjà dans `UserRole` depuis AUTH-02).

**9. Règles de validation**
- `roles` et `permissions` sont des listes fermées de constantes ; toute valeur inconnue est une erreur de développement (type TypeScript) et non une entrée utilisateur.
- Aucune permission n’est déduite du corps de requête, d’un en-tête ou d’un query param.

**10. Gestion des erreurs**
- Absence de `req.auth` : `401 AUTH_REQUIRED`.
- Rôle non autorisé ou permission manquante : `403 FORBIDDEN`, message générique « Insufficient permissions », sans liste des permissions ni de politique interne.
- Ne pas révéler si la ressource existe avant le contrôle d’autorisation.

**11. Considérations de sécurité**
Refuser par défaut : une route protégée doit toujours nommer ses rôles/permissions. Ne pas faire confiance au rôle fourni par le frontend. Les permissions de l’ADMIN sont explicites et centralisées ; toute future permission doit être ajoutée à `PERMISSIONS` et à `ROLE_PERMISSIONS`. Le contrôle de propriété ne remplace pas `authorize` : il s’ajoute dans le service pour les ressources personnelles.

**12. Tests unitaires**
- Matrice rôle × permission ; 401 sans auth ; 403 rôle incorrect ; 403 permission manquante ; succès avec rôle/permission corrects ; vérifier l’absence de `details` dans le 403.

**13. Tests d’intégration**
- Route de test protégée par `authenticate` + `authorize({ roles: ["ADMIN"] })` : `CUSTOMER` → 403, `ADMIN` → 200.
- Route protégée par `authorize({ permissions: ["orders:deliver"] })` : `DELIVERY_DRIVER` → 200, `CUSTOMER`/`ADMIN` selon la politique (ADMIN possède toutes les permissions) → vérifier la décision retenue.
- Absence de cookie → 401 avant le contrôleur.
- Tentative de créer un compte avec `role: "ADMIN"` via le schéma public → 400 (déjà couvert par AUTH-02).

**14. Critères d’acceptation**
Toute route protégée renvoie 401 sans identité valide, 403 sans droit, et n’exécute jamais le contrôleur en cas de refus ; aucune réponse ne divulgue la matrice complète ; les tests RBAC couvrent les trois rôles et l’ordre des middlewares.

**15. Definition of Done**
`authorize` finalisé, conventions de propriété documentées, tests unitaires/intégration verts, aucune route admin réelle ajoutée hors périmètre, typecheck/build OK.

**16. Complexité**
Faible à moyenne.

---

### AUTH-06 — Rafraîchissement, rotation et détection de réutilisation

**1. Objectif**
Permettre le renouvellement de l’access token à partir du refresh token, faire tourner le refresh token à chaque usage, détecter sa réutilisation et gérer les requêtes concurrentes sans révocation abusive.

**2. Exigences fonctionnelles**
- Endpoint `POST /api/auth/refresh`, sans corps, utilisant le cookie refresh.
- Vérifier signature, algorithme, expiration, issuer, audience, type `refresh`, `sub` UUID, `sid` UUID, `jti`.
- Charger la session et l’utilisateur ; refuser session absente, révoquée, expirée ou n’appartenant pas à `sub`.
- Comparer le hash SHA-256 du jeton présenté au hash stocké en temps constant.
- Faire tourner le refresh token et l’access token ; mettre à jour la session de façon atomique et conditionnelle.
- Détecter la réutilisation d’un ancien jeton et révoquer la session concernée.
- Gérer deux refresh concurrents avec le même jeton : un seul succès, l’autre reçoit `409 REFRESH_CONFLICT` sans révocation ni effacement des cookies.
- Poser les nouveaux cookies ; ne jamais exposer les jetons dans le corps.
- Configurer une durée de session glissante de 7 jours (sauf décision D-08 contraire).

**3. Étapes techniques**
1. Utiliser le modèle `Session` créé en AUTH-03 avec `refreshTokenHash`, `previousTokenHash`, `previousRotatedAt`, `expiresAt`, `revokedAt`, `revokedReason`.
2. Dans `auth.service.ts`, implémenter `refresh(rawRefreshToken)` :
   a. Vérifier le JWT refresh via `auth.tokens.ts` (secret refresh, HS256, issuer/audience, `tokenType: "refresh"`, `sid`/`sub` UUID). Toute erreur → `401 INVALID_REFRESH_TOKEN`.
   b. Charger la session par `id = sid` avec l’utilisateur (`id`, `role`, `firstName`, `lastName`, `email`). Refuser si absente, `revokedAt != null`, `expiresAt <= now`, ou `session.userId !== sub`.
   c. Calculer `currentHash = sha256(rawRefreshToken)` et comparer avec `session.refreshTokenHash` via `timingSafeEqual` sur buffers de même longueur.
   d. Si le hash correspond au hash courant : générer `sid` identique, nouveau `jti`, nouveau refresh token et nouvel access token (rôle issu de l’utilisateur en base), calculer `newHash`, puis exécuter une mise à jour atomique :
      `updateMany({ where: { id: sid, refreshTokenHash: currentHash, revokedAt: null, expiresAt: { gt: now } }, data: { refreshTokenHash: newHash, previousTokenHash: currentHash, previousRotatedAt: now, expiresAt: now + refreshTtl } })`.
      Si `count === 1`, retourner les jetons et la session mise à jour.
   e. Si `count === 0`, relire la session :
      - si absente/révoquée/expirée → `401 INVALID_REFRESH_TOKEN`, effacer les cookies ;
      - si `currentHash` égale `previousTokenHash` et `now - previousRotatedAt <= 10 s` → `409 REFRESH_CONFLICT` **sans** effacer les cookies ;
      - sinon, si le hash présenté ne correspond plus à l’état courant → révoquer la session (`revokedAt = now`, `revokedReason = "REFRESH_TOKEN_REUSE"`), effacer les cookies et renvoyer `401 INVALID_REFRESH_TOKEN` générique.
   f. Si avant la mise à jour le hash ne correspond pas au hash courant, appliquer la même logique de grâce/révocation (le jeton peut être le jeton précédent immédiat ou un jeton plus ancien).
3. Le contrôleur appelle le service, pose access + refresh cookies via `auth.cookies.ts` en cas de succès, et efface les cookies sur `401` ; sur `409`, il ne touche pas aux cookies. Réponse succès : `{ success: true, data: { user, accessTokenExpiresAt } }`.
4. Ajouter la route `POST /api/auth/refresh` avec le limiteur refresh (60/15 min/IP) et le contrôle CSRF global ; aucun `authenticate` requis (l’access peut être expiré).
5. Définir la constante de grâce concurrente (10 secondes) dans `auth.types.ts` / service ; documenter qu’elle ne délivre jamais de jeton et ne révoque pas.
6. Documenter que le refresh ne prolonge que la session glissante (7 jours d’inactivité) ; ajouter éventuellement une limite absolue si D-08 le demande.

**4. Dépendances**
AUTH-03 (Session, login, cookies), AUTH-04 (vérification JWT durcie), AUTH-01 (rate limit, CSRF).

**5. Fichiers à créer**
- Tests de rotation, réutilisation et concurrence (AUTH-10).

**6. Fichiers à modifier**
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.routes.ts`
- `src/modules/auth/auth.tokens.ts`
- `src/modules/auth/auth.types.ts`
- `src/modules/auth/auth.cookies.ts` (si signatures d’effacement à préciser)

**7. Endpoints**
`POST /api/auth/refresh` — cookie refresh requis ; contrôle d’origine CSRF ; rate limit 60/15 min/IP.

**8. Changements base de données**
Aucun si les champs `previousTokenHash` et `previousRotatedAt` ont été inclus dans `Session` en AUTH-03. Sinon, migration additive pour ces deux colonnes et l’index correspondant. `revokedReason` est optionnel.

**9. Règles de validation**
- Aucun corps attendu ; un corps non vide peut être ignoré ou refusé par convention, mais n’influence jamais le traitement.
- Cookie refresh unique, chaîne non vide ; JWT valide et de type `refresh`.
- Hash hexadécimal SHA-256 de 64 caractères ; comparaison en temps constant.
- UUID stricts pour `sub` et `sid`.

**10. Gestion des erreurs**
- Cookie absent, jeton invalide/expiré/mal typé, session absente/révoquée/expirée, utilisateur supprimé : `401 INVALID_REFRESH_TOKEN` avec message générique ; effacer les cookies.
- Réutilisation détectée : même 401 générique ; la session est révoquée ; ne pas indiquer « reuse detected » dans la réponse.
- Concurrence : `409 REFRESH_CONFLICT`, message « Refresh already in progress » ; ne pas effacer les cookies, ne pas révoquer.
- Erreur inattendue : 500 générique sans effacer les cookies (sauf décision opérationnelle explicite).

**11. Considérations de sécurité**
Le hash du refresh token n’est jamais renvoyé ni journalisé. La vérification précède toute lecture de `sid`. Ne pas accepter un access token dans le cookie refresh (type et secret distincts). La révocation pour réutilisation invalide toute la session (tous les refresh tokens futurs), ce qui borne l’impact d’un vol. La fenêtre de grâce ne doit être ni trop longue ni contournable par une variation de jeton. Le rôle est relu en base pour éviter de prolonger un rôle obsolète. Une session révoquée ne peut pas être ressuscitée par une mise à jour concurrente grâce au prédicat `revokedAt: null`.

**12. Tests unitaires**
- Vérification refresh : mauvais secret, type access, issuer/audience, expiration, `sid`/`sub` invalides.
- Comparaison de hash (égal/différent/longueurs différentes).
- Fonction de décision : hash courant, hash précédent dans la grâce, hash précédent hors grâce, hash inconnu, session révoquée/expirée.

**13. Tests d’intégration**
- Refresh valide : nouveaux cookies, nouveau hash en base, ancien hash enregistré comme précédent, ancien refresh inutilisable ensuite.
- Réutilisation de l’ancien refresh : 401 et session révoquée (vérifier `revokedAt`), les cookies sont effacés.
- Deux refresh simultanés avec le même cookie : un 200, un 409, session non révoquée, les cookies du gagnant ne sont pas effacés par la réponse 409.
- Refresh expiré, session révoquée, cookie access dans le cookie refresh, cookie absent.
- Le nouvel access token fonctionne sur `/api/auth/me`.
- Limiteur 429 et contrôle CSRF.

**14. Critères d’acceptation**
Chaque refresh réussi change le refresh token et invalide l’ancien ; un ancien jeton présenté hors grâce révoque la session ; une concurrence légitime ne révoque pas la session ; aucune réponse ne contient de jeton ; le renouvellement utilise le rôle actuel de l’utilisateur.

**15. Definition of Done**
Endpoint implémenté et testé (rotation, réutilisation, concurrence, expiration, révocation), cookies et CSRF vérifiés, logs sans jeton, typecheck/build OK, revue sécurité du flux de rotation effectuée.

**16. Complexité**
Élevée.

---

### AUTH-07 — Déconnexion

**1. Objectif**
Révoquer la session courante et effacer les cookies d’authentification de manière fiable et idempotente.

**2. Exigences fonctionnelles**
- Endpoint `POST /api/auth/logout`.
- Révoquer la session associée au refresh token courant.
- Effacer les cookies access et refresh avec les mêmes `Path`, `HttpOnly`, `SameSite`, `Secure` et sans `Domain`.
- Traiter sans erreur l’absence de cookie, un jeton invalide/expiré, une session déjà révoquée ou absente.
- Réponse de succès cohérente dans tous les cas ; aucun besoin d’un access token valide pour se déconnecter.

**3. Étapes techniques**
1. Ajouter `logout(rawRefreshToken)` dans `auth.service.ts` :
   - si aucun cookie refresh, ne rien révoquer ;
   - sinon tenter de vérifier le refresh token avec la même logique que AUTH-06 ; en cas de succès, charger la session par `sid`/`sub` ;
   - si la session est active et que le hash du jeton présenté correspond au hash courant, mettre à jour `revokedAt = now`, `revokedReason = "LOGOUT"` ;
   - si le jeton est invalide, déjà révoqué, ou ne correspond pas au hash courant (ancien jeton), ne pas modifier une session active d’autrui ; ne jamais lever d’erreur vers le client.
2. Le contrôleur efface systématiquement les deux cookies via `clearAuthCookies(res)` et répond `200 { success: true, data: { message: "Logged out successfully" } }`.
3. Ajouter la route `POST /api/auth/logout` avec le limiteur logout (30/15 min/IP), sans `authenticate`. Le middleware CSRF global reste applicable.
4. Documenter que les access tokens déjà émis restent valides jusqu’à 15 minutes maximum (D-07) ; les refresh tokens de la session révoquée sont refusés.

**4. Dépendances**
AUTH-06 (vérification et état de session), AUTH-01 (cookies, CSRF, rate limit).

**5. Fichiers à créer**
- Tests de logout (AUTH-10).

**6. Fichiers à modifier**
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.routes.ts`
- `src/modules/auth/auth.cookies.ts` (réutilisation de `clearAuthCookies`)

**7. Endpoints**
`POST /api/auth/logout` — cookie refresh optionnel ; contrôle d’origine ; rate limit 30/15 min/IP.

**8. Changements base de données**
Aucun (`Session.revokedAt`, `Session.revokedReason` existent déjà). Mise à jour de lignes existantes.

**9. Règles de validation**
Aucun corps requis ; aucun champ utilisateur n’est accepté. Le cookie est traité comme une chaîne optionnelle.

**10. Gestion des erreurs**
- Aucune erreur métier visible : toujours 200 après validation de l’origine.
- Échec Prisma inattendu : géré par le handler central (500), cookies effacés si possible ; ne pas exposer le motif.
- Jeton invalide/expiré : ignoré silencieusement, réponse de succès.

**11. Considérations de sécurité**
Effacer les cookies même si le jeton est invalide pour éviter une boucle côté navigateur. Ne pas révoquer une session active à partir d’un ancien refresh volé : seuls le hash courant et un JWT valide permettent la révocation. La déconnexion est protégée contre le CSRF par le contrôle d’origine, mais reste idempotente. Ne pas journaliser les cookies.

**12. Tests unitaires**
- Service : cookie absent, jeton invalide, session absente, session active avec hash correspondant, session déjà révoquée, ancien jeton ne correspondant pas au hash courant.
- Helper d’effacement : mêmes attributs et chemins que la pose.

**13. Tests d’intégration**
- Login → logout : `Set-Cookie` d’effacement pour les deux cookies avec bons attributs/chemins ; session révoquée.
- Refresh après logout → 401.
- Logout sans cookie → 200 ; logout deux fois → 200.
- Logout avec jeton falsifié → 200 et cookies effacés.
- Vérifier que la session d’un autre navigateur n’est pas révoquée par le logout de la session courante.

**14. Critères d’acceptation**
La session courante est révoquée, le refresh token associé est inutilisable, les cookies sont effacés avec les attributs exacts, et les cas absents/déjà révoqués renvoient la même réponse de succès.

**15. Definition of Done**
Endpoint implémenté et testé, cookies inspectés, aucun secret journalisé, typecheck/build OK, documentation de la fenêtre access token mise à jour.

**16. Complexité**
Faible.

---

### AUTH-08 — Mot de passe oublié

**1. Objectif**
Permettre à un utilisateur de demander un lien de réinitialisation sans révéler l’existence de son compte, en stockant uniquement le hash d’un jeton aléatoire à usage unique.

**2. Exigences fonctionnelles**
- Endpoint `POST /api/auth/forgot-password` avec `email`.
- Toujours répondre 200 avec le message générique : « If an account exists with this email, a reset link will be sent. »
- Ne générer un jeton et n’envoyer un e-mail que si le compte existe.
- Jeton cryptographiquement aléatoire (32 octets, base64url), stocké uniquement en hash SHA-256.
- Expiration de 15 à 30 minutes (30 par défaut), jeton à usage unique.
- Invalider le jeton actif précédent de l’utilisateur lors d’une nouvelle demande.
- Construire l’URL de réinitialisation à partir de `FRONTEND_URL` et envoyer l’e-mail via `modules/notifications` uniquement.
- Limitation de débit ciblée.

**3. Étapes techniques**
1. Ajouter `PasswordResetToken` au schéma Prisma (section 8), avec `userId @unique`, `tokenHash @unique`, `expiresAt`, `usedAt`, `createdAt`, relations et index ; générer la migration.
2. Ajouter `forgotPasswordSchema` strict (e-mail normalisé).
3. Dans `auth.service.ts`, implémenter `forgotPassword(email)` :
   - normaliser l’e-mail et rechercher l’utilisateur (`id`, `firstName`, `email`, `role`) ;
   - si absent : ne rien écrire, ne rien envoyer, retourner sans erreur ;
   - si présent : générer `rawToken = randomBytes(32).toString("base64url")`, `hash = sha256(rawToken)`, `expiresAt = now + TTL` ;
   - `upsert` par `userId` : créer ou remplacer `tokenHash`, `expiresAt`, remettre `usedAt: null` et `createdAt: now` — un seul jeton actif par utilisateur ;
   - construire `resetUrl = new URL("/reset-password", env.FRONTEND_URL)` puis `resetUrl.searchParams.set("token", rawToken)` ;
   - déclencher l’envoi via `notificationsService.sendPasswordResetEmail({ to, firstName, resetUrl })` **sans attendre la réponse réseau avant de répondre au client**, avec capture des rejets dans un log sanitisé (pas de token ni d’URL complète). En cas d’échec d’envoi, le endpoint répond quand même le message générique.
4. Étendre `modules/notifications` : ajouter `sendPasswordResetEmail` (types associés) qui appelle uniquement `integrations/resend`. Le contenu e-mail indique le lien, sa durée de validité (30 min) et l’adresse à ignorer si la demande n’est pas à l’origine. Ne pas inclure de données sensibles autres que le lien.
5. Ajouter le contrôleur et la route `POST /api/auth/forgot-password` avec limiteur 5/15 min/IP et validation.
6. Ne jamais retourner le jeton ni un statut différent selon l’existence du compte ; réponse : `200 { success: true, data: { message: "If an account exists with this email, a reset link will be sent." } }`.

**4. Dépendances**
AUTH-01 (config, crypto, validation, rate limit), AUTH-02 (`User`), module `notifications` existant (extension locale). Décision D-05 (délégation à `notifications`) et configuration `FRONTEND_URL`/TTL à confirmer.

**5. Fichiers à créer**
- `prisma/migrations/<timestamp>_auth_password_reset_token/migration.sql` (généré)
- Tests de `forgot-password` et du service de notification (AUTH-10)

**6. Fichiers à modifier**
- `prisma/schema.prisma`
- `src/modules/auth/auth.validation.ts`
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.routes.ts`
- `src/modules/auth/auth.types.ts`
- `src/modules/notifications/notifications.service.ts`
- `src/modules/notifications/notifications.types.ts`

**7. Endpoints**
`POST /api/auth/forgot-password` — public, rate limit 5/15 min/IP, contrôle d’origine, validation e-mail.

**8. Changements base de données**
Création de `PasswordResetToken` : clé UUID, `userId` unique (relation `User`, `onDelete: Cascade`), `tokenHash` unique de 64 caractères, `expiresAt`, `usedAt` nullable, `createdAt` ; index sur `expiresAt`.

**9. Règles de validation**
- E-mail valide, trim, minuscules, max 254.
- Objet strict ; aucune autre donnée acceptée.
- TTL borné 15–30 minutes par configuration ; jeton exactement 32 octets aléatoires encodés base64url (43 caractères).

**10. Gestion des erreurs**
- E-mail invalide : `400 VALIDATION_ERROR`.
- Compte inexistant : même statut 200, même corps, aucun e-mail.
- Échec d’envoi Resend : journalisé sans lien ni jeton ; réponse 200 générique.
- Base indisponible : erreur 500 générique via le handler central, sans indiquer si l’e-mail existe.
- Débit : `429 RATE_LIMITED`.

**11. Considérations de sécurité**
Ne jamais stocker le jeton brut, ne jamais le mettre dans une réponse ou un log. Utiliser `randomBytes`, pas `Math.random`, pas un JWT. Le hash SHA-256 suffit car le jeton possède 256 bits d’entropie ; ne pas utiliser bcrypt pour ce jeton (recherche par hash nécessaire). L’envoi e-mail est initié après la décision métier et n’est pas attendu dans la réponse HTTP afin de limiter l’énumération temporelle ; le risque résiduel de latence (écriture DB + envoi asynchrone) et l’absence de file persistante sont documentés en section 13. Ne pas envoyer d’e-mail aux comptes inexistants. Le lien doit être généré avec l’API `URL` pour encoder correctement le jeton.

**12. Tests unitaires**
- Génération : longueur/format du jeton, hash hexadécimal, TTL, URL correctement encodée.
- Schéma e-mail.
- Upsert : un seul enregistrement par utilisateur, remplacement de l’ancien hash.
- Notifications : appel de `integrations/resend` uniquement par `notifications`, contenu sans mot de passe.

**13. Tests d’intégration**
- Compte existant : 200 générique, ligne `PasswordResetToken` avec hash ≠ jeton brut et expiration correcte ; e-mail capturé par mock de `notifications` avec lien contenant le jeton.
- Compte inexistant : même 200 et même message, aucune ligne, aucun e-mail.
- Deux demandes successives : le premier lien est invalidé (nouveau hash), un seul enregistrement actif.
- Échec simulé de `sendPasswordResetEmail` : réponse toujours 200 générique.
- Rate limit 429 ; logs sans jeton.

**14. Critères d’acceptation**
La réponse est indistinguable entre compte existant et inexistant ; aucun jeton brut n’est stocké, journalisé ou renvoyé ; seul un compte existant reçoit un e-mail ; chaque demande remplace le jeton précédent ; le lien ouvre la page frontend de réinitialisation avec le jeton en query.

**15. Definition of Done**
Modèle et migration créés, endpoint et notification implémentés, tests verts, vérification manuelle des logs/réponses, aucune utilisation directe de Resend dans `auth`, typecheck/build OK.

**16. Complexité**
Moyenne à élevée.

---

### AUTH-09 — Réinitialisation du mot de passe

**1. Objectif**
Valider un jeton de réinitialisation, remplacer le mot de passe de façon atomique, invalider le jeton et révoquer toutes les sessions de l’utilisateur.

**2. Exigences fonctionnelles**
- Endpoint `POST /api/auth/reset-password` avec `token`, `password`, `confirmPassword`.
- Rejeter jeton invalide, expiré ou déjà utilisé avec une erreur générique.
- Valider la force du mot de passe et la confirmation.
- Hasher le nouveau mot de passe avec bcrypt.
- Consommer le jeton et mettre à jour le mot de passe dans une transaction atomique.
- Révoquer toutes les sessions actives de l’utilisateur.
- Effacer les cookies d’authentification de la réponse.
- Réponse de succès générique ; l’utilisateur doit se reconnecter.

**3. Étapes techniques**
1. Ajouter `resetPasswordSchema` strict : `token` (chaîne base64url non vide, longueur attendue 43, max 128), `password` et `confirmPassword` selon la politique commune.
2. Dans `auth.service.ts`, implémenter `resetPassword(token, newPassword)` :
   - hacher le nouveau mot de passe **avant** la transaction (`hashPassword`, coût 12) ;
   - calculer `tokenHash = sha256(token)` ;
   - ouvrir une transaction Prisma :
     a. charger le jeton par `tokenHash` (`id`, `userId`, `expiresAt`, `usedAt`) ; si absent, expiré (`expiresAt <= now`) ou déjà utilisé → lever `400 INVALID_RESET_TOKEN` générique ;
     b. exécuter `updateMany({ where: { id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } })` ; si `count !== 1`, lever la même erreur (consommation atomique en cas de concurrence) ;
     c. mettre à jour `User.passwordHash` ;
     d. révoquer toutes les sessions actives : `updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now, revokedReason: "PASSWORD_RESET" } })` ;
     e. valider la transaction ; toute erreur annule consommation + mot de passe + révocations.
3. Le contrôleur efface les cookies access/refresh (même si la requête ne les portait pas) et répond `200 { success: true, data: { message: "Password has been reset. Please log in again." } }`.
4. Ajouter la route `POST /api/auth/reset-password` avec limiteur 10/15 min/IP et validation.
5. Documenter que les access tokens émis avant le reset restent valides au plus 15 minutes (D-07) ; les refresh tokens sont immédiatement refusés car toutes les sessions sont révoquées.

**4. Dépendances**
AUTH-08 (`PasswordResetToken`), AUTH-06 (révocation de sessions), AUTH-01 (bcrypt, validation, cookies, CSRF, rate limit).

**5. Fichiers à créer**
- Tests de reset et de révocation globale (AUTH-10).

**6. Fichiers à modifier**
- `src/modules/auth/auth.validation.ts`
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`
- `src/modules/auth/auth.routes.ts`
- `src/modules/auth/auth.types.ts`

**7. Endpoints**
`POST /api/auth/reset-password` — public, rate limit 10/15 min/IP, contrôle d’origine, validation stricte.

**8. Changements base de données**
Aucun modèle supplémentaire (`PasswordResetToken` et `Session` existent). Mise à jour de `PasswordResetToken.usedAt`, `User.passwordHash`, `Session.revokedAt`/`revokedReason`.

**9. Règles de validation**
- `token` : chaîne non vide, format base64url, longueur plausible ; toute valeur invalide → 400 générique (ne pas détailler le format au client après validation initiale).
- `password` : politique commune (8–72 octets UTF-8, minuscule, majuscule, chiffre) ; `confirmPassword` identique.
- Objet strict ; aucun `userId`, `email` ou `role` accepté.

**10. Gestion des erreurs**
- Jeton inexistant, expiré, déjà utilisé, mal formé (si le schéma passe) : `400 INVALID_RESET_TOKEN`, message unique « Invalid or expired reset token ».
- Mot de passe faible ou confirmation différente : `400 VALIDATION_ERROR` (aucune indication sur l’existence du jeton).
- Concurrence/échec transactionnel : annulation complète, même erreur générique ou 500 selon nature, sans détail interne.
- Débit : `429 RATE_LIMITED`.
- Aucune réponse ne contient le jeton, son hash, le mot de passe ou le hash.

**11. Considérations de sécurité**
La mise à jour conditionnelle `usedAt: null` rend la consommation atomique sous PostgreSQL : deux requêtes simultanées avec le même jeton ne peuvent pas réussir toutes les deux. Ne pas hacher le mot de passe dans la transaction (temps de calcul long, verrou) : hacher avant. Ne pas révéler si un jeton existe, est expiré ou a déjà servi. Après reset, toutes les sessions sont révoquées ; les cookies sont effacés. Un nouveau login est requis. Ne jamais journaliser le jeton (y compris dans une erreur Prisma ou un log de requête).

**12. Tests unitaires**
- Schéma : jeton vide/mal formé, mot de passe faible, confirmation différente, champs interdits.
- Service : hash avant transaction, hash différent de l’ancien, `tokenHash` jamais stocké en clair.

**13. Tests d’intégration**
- Jeton valide : 200, `usedAt` renseigné, ancien mot de passe refusé, nouveau mot de passe accepté, toutes les sessions révoquées, cookies effacés, réponse sans secret.
- Jeton réutilisé : 400 générique, mot de passe inchangé.
- Jeton expiré/inexistant : 400 générique, aucune session modifiée.
- Deux requêtes concurrentes avec le même jeton : un 200, l’autre 400 ; une seule mise à jour de mot de passe.
- Deux sessions actives (deux logins) : après reset, les deux refresh renvoient 401 ; un login avec le nouveau mot de passe crée une nouvelle session.
- Limiteur 429.

**14. Critères d’acceptation**
Un jeton ne peut servir qu’une fois ; mot de passe, consommation du jeton et révocation des sessions sont atomiques ; toutes les sessions sont révoquées ; l’utilisateur se reconnecte avec le nouveau mot de passe ; aucune information sensible n’est exposée.

**15. Definition of Done**
Endpoint implémenté et testé (succès, invalide, expiré, réutilisé, concurrent), transaction vérifiée, cookies effacés, logs contrôlés, typecheck/build OK, revue sécurité effectuée.

**16. Complexité**
Élevée.

---

### AUTH-10 — Tests d’intégration et revue de sécurité

**1. Objectif**
Mettre en place une suite de tests reproductible couvrant les neuf tâches précédentes et réaliser une revue de sécurité formelle avant validation.

**2. Exigences fonctionnelles**
- Tester tous les endpoints auth, les validations, les cookies, les rôles, les sessions, la rotation, la réutilisation, le reset et le rate limiting.
- Utiliser une base PostgreSQL de test isolée, jamais la base de développement/production.
- Ne jamais appeler Resend ni Cloudinary réels ; mocker la frontière `notifications`/Resend.
- Documenter les tests manuels de sécurité qui ne sont pas automatisables.
- Corriger tout écart découvert avant clôture.

**3. Étapes techniques**
1. Ajouter l’outillage de test (à installer lors de cette tâche, pas pendant le plan) : runner `node:test` via `tsx`, client HTTP `supertest` et types associés ; script `test` dans `package.json`.
2. Créer `tests/` hors de `src/` pour ne pas être compilé dans `dist/` ; organiser `tests/auth/` et `tests/setup/`. Configurer un fichier de setup qui vérifie que l’URL `DATABASE_URL` cible une base dont le nom se termine par `_test` et refuse sinon.
3. Prévoir la préparation de la base de test : `prisma migrate deploy` sur cette base, nettoyage ordonné (`PasswordResetToken`, `Session`, `User`) entre les tests, exécution séquentielle ou isolation par base.
4. Configurer l’environnement de test (via le lanceur/CI, pas via du `process.env` applicatif) avec des secrets factices ≥ 32 caractères, une `DATABASE_URL` de test et des clés Resend/Cloudinary factices.
5. Implémenter les tests unitaires et d’intégration listés ci-dessous ; capturer les e-mails de reset en mockant `modules/notifications` (ou son client) et récupérer le lien pour tester le parcours complet.
6. Tester la limitation de débit avec des IP distinctes (`X-Forwarded-For` ou appels séquentiels) et vérifier le format d’erreur 429.
7. Vérifier les en-têtes `Set-Cookie` (attributs, chemins, `Max-Age`, absence de `Domain`), l’effacement et l’absence de jetons dans les corps.
8. Rédiger une checklist de revue de sécurité et l’exécuter sur les diffs : crypto, cookies, CSRF, erreurs, logs, Prisma, dépendances. Consigner les résultats et corriger.
9. Optionnel : ajouter une étape CI (si le dépôt en dispose) exécutant typecheck, build et tests avec PostgreSQL de service.

**4. Dépendances**
Toutes les tâches AUTH-01 à AUTH-09.

**5. Fichiers à créer**
- `tests/setup/env.ts` (vérification de la base de test)
- `tests/auth/auth.test.ts` (ou fichiers par domaine : `register.test.ts`, `login.test.ts`, `refresh.test.ts`, `logout.test.ts`, `password-reset.test.ts`, `authorization.test.ts`)
- `tests/auth/helpers.ts` (fixtures utilisateur, extraction `Set-Cookie`, mock notifications)

**6. Fichiers à modifier**
- `package.json` (scripts `test`, éventuellement `test:auth`, dépendances de développement)
- éventuellement les fichiers auth si des bugs sont révélés (corrections uniquement)
- documentation de sécurité du module si des décisions sont précisées

**7. Endpoints**
Tous : `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`. Aucun nouvel endpoint.

**8. Changements base de données**
Aucun (base de test migrée avec les migrations existantes). Ne jamais lancer de migration sur une base non `_test` depuis la suite.

**9. Règles de validation**
Les tests doivent couvrir les cas limites : champs inconnus, e-mails à casse mixte, mots de passe multi-octets, JSON mal formé, cookie absent/multiple, jeton altéré, UUID invalide, corps trop volumineux (limite globale).

**10. Gestion des erreurs**
Les tests vérifient l’enveloppe uniforme pour 400, 401, 403, 409, 429 et que les réponses 500 ne contiennent ni stack ni détail interne en production simulée. Les erreurs attendues ne doivent pas faire échouer les tests avec des logs non contrôlés.

**11. Considérations de sécurité**
Aucune vraie clé dans les fixtures ; aucun appel réseau externe ; aucune impression de cookies/jetons dans la sortie des tests ; base de test jetable. La revue doit porter sur : bcrypt, JWT, cookies, CSRF, CORS, rate limit, énumération, transactions, logs, erreurs, Prisma, validation Zod.

**12. Tests unitaires**
Déjà listés par tâche ; ajouter les tests de helpers de test, de parsing de cookies, du comparateur d’origine et de la décision de rotation.

**13. Tests d’intégration**
Matrice minimale :

| Domaine | Cas couverts |
|---|---|
| Inscription | succès 201, rôle CUSTOMER forcé, doublon (même casse/différente), mot de passe faible/trop long, champ `role` refusé, rate limit |
| Connexion | succès + cookies, mauvais mot de passe, e-mail inexistant (même réponse), champs stricts, rate limit, plusieurs sessions |
| Access token | cookie absent, invalide, expiré, mauvais issuer/audience, mauvais secret, type refresh, `sub`/rôle invalides, `/me` |
| Autorisation | CUSTOMER/ADMIN/DELIVERY_DRIVER, permissions, 401 sans auth, 403 sans droit, absence de détail de politique |
| Refresh | rotation, ancien jeton refusé, réutilisation → révocation, concurrent → 409 sans révocation, expiré/révoqué/invalide |
| Logout | révocation session, cookies effacés, idempotence, absence de cookie, jeton invalide, autre session intacte |
| Mot de passe oublié | compte existant + e-mail mocké avec lien, compte inexistant même réponse sans e-mail, remplacement du jeton, échec d’envoi |
| Reset | jeton valide, expiré, invalide, réutilisé, concurrent, mot de passe faible, révocation de toutes les sessions, nouveau login |
| Sécurité transverse | CSRF (origine), CORS credentials, absence de hash/jetons dans les réponses et logs, en-têtes `Set-Cookie` |

**14. Critères d’acceptation**
Tous les tests passent sur une base PostgreSQL de test propre ; les scénarios de la matrice sont couverts ; la revue de sécurité ne laisse aucun point bloquant ouvert ; les points acceptés (fenêtre access 15 min, énumération d’inscription, absence de file e-mail) sont documentés et approuvés.

**15. Definition of Done**
Suite exécutable via `npm test`, documentation de lancement des tests, résultats verts, `npm run typecheck`, `npm run build`, checklist de sécurité signée, aucun secret dans le dépôt, décisions D-01 à D-08 tracées.

**16. Complexité**
Élevée.

---

## 5. Diagramme de dépendances des tâches

```mermaid
flowchart TD
    A01["AUTH-01<br/>Infrastructure"]
    A02["AUTH-02<br/>Inscription"]
    A03["AUTH-03<br/>Connexion + Session"]
    A04["AUTH-04<br/>authenticate + /me"]
    A05["AUTH-05<br/>authorize RBAC"]
    A06["AUTH-06<br/>Refresh + rotation"]
    A07["AUTH-07<br/>Logout"]
    A08["AUTH-08<br/>Forgot password"]
    A09["AUTH-09<br/>Reset password"]
    A10["AUTH-10<br/>Tests + revue sécurité"]

    A01 --> A02
    A01 --> A03
    A02 --> A03
    A01 --> A04
    A03 --> A04
    A04 --> A05
    A03 --> A06
    A04 --> A06
    A06 --> A07
    A02 --> A08
    A01 --> A08
    A08 --> A09
    A06 --> A09
    A02 --> A10
    A03 --> A10
    A04 --> A10
    A05 --> A10
    A06 --> A10
    A07 --> A10
    A08 --> A10
    A09 --> A10
```

**Lecture** : AUTH-02 et AUTH-04 peuvent avancer en parallèle après AUTH-01/AUTH-03 dans la mesure où leurs fichiers sont distincts. AUTH-08 dépend seulement de AUTH-01 et AUTH-02 et peut être développée avant AUTH-06 si les sessions de reset sont préparées séparément ; AUTH-09 exige en revanche la révocation de session d’AUTH-06. AUTH-10 ferme la chaîne.

---

## 6. Spécifications des endpoints API

### 6.1 Contrat commun

- **Préfixe** : `/api/auth` (D-03). Si `/api/v1/auth` est retenu, le préfixe change pour tous les endpoints auth et doit être cohérent avec les autres modules.
- **Format** : JSON `application/json` ; `Content-Type: application/json` pour les corps.
- **Succès** : `{ "success": true, "data": ... }`.
- **Erreur** : `{ "success": false, "error": { "code": "...", "message": "..." } }` ; `details` uniquement pour les erreurs de validation Zod (liste `path`/`message`), jamais pour 403/401/409 sensibles.
- **Cookies** : `lebssa_access_token` (`Path=/api`) et `lebssa_refresh_token` (`Path=/api/auth`), `HttpOnly`, `SameSite=Lax`, `Secure` en production, sans `Domain`.
- **CSRF** : toutes les méthodes non sûres (`POST`, `PUT`, `PATCH`, `DELETE`) exigent un `Origin` égal à `CORS_ORIGIN` (ou `Referer` avec la même origine). Les navigateurs l’envoient automatiquement avec `credentials: "include"`.
- **Rate limiting** : limiteur global 300/15 min/IP conservé ; limiteurs auth dédiés par endpoint ; réponse 429 enveloppée `RATE_LIMITED`.
- **Pas de jeton dans le corps** en mode D-01 cookies. Les corps ne contiennent jamais `passwordHash`, `refreshTokenHash`, jeton brut ou cookie.

### 6.2 Tableau des endpoints

| Méthode | Chemin | Accès | Middlewares | Limite | Succès |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | Public | CSRF, rate limit, `validate(body)` | 10/15 min/IP | 201 + utilisateur public |
| POST | `/api/auth/login` | Public | CSRF, rate limit, `validate(body)` | 10/15 min/IP (échecs comptés) | 200 + cookies + utilisateur |
| GET | `/api/auth/me` | Authentifié | `authenticate` | Globale | 200 + utilisateur courant |
| POST | `/api/auth/refresh` | Cookie refresh | CSRF, rate limit, cookie | 60/15 min/IP | 200 + nouveaux cookies + utilisateur |
| POST | `/api/auth/logout` | Cookie refresh optionnel | CSRF, rate limit | 30/15 min/IP | 200 idempotent + cookies effacés |
| POST | `/api/auth/forgot-password` | Public | CSRF, rate limit, `validate(body)` | 5/15 min/IP | 200 générique |
| POST | `/api/auth/reset-password` | Public (jeton) | CSRF, rate limit, `validate(body)` | 10/15 min/IP | 200 + cookies effacés |

### 6.3 Détail des requêtes et réponses

#### `POST /api/auth/register`
- **Corps** : `firstName`, `lastName`, `email`, `password`, `confirmPassword` (objet strict).
- **Succès 201** : `data.user` avec `id`, `firstName`, `lastName`, `email`, `role` (`CUSTOMER`), `createdAt`. Aucun cookie, aucun jeton.
- **Erreurs** : `400 VALIDATION_ERROR` ; `409 EMAIL_ALREADY_REGISTERED` ; `429 RATE_LIMITED`.

#### `POST /api/auth/login`
- **Corps** : `email`, `password` (objet strict).
- **Succès 200** : cookies access + refresh, `data.user` public, `data.accessTokenExpiresAt` (ISO 8601). Aucun jeton dans le corps.
- **Erreurs** : `400 VALIDATION_ERROR` ; `401 INVALID_CREDENTIALS` (message unique) ; `429 RATE_LIMITED`.

#### `GET /api/auth/me`
- **Entrée** : cookie access uniquement.
- **Succès 200** : `data.user` public.
- **Erreurs** : `401 AUTH_REQUIRED` (cookie absent) ; `401 INVALID_TOKEN` (jeton invalide/expiré).

#### `POST /api/auth/refresh`
- **Entrée** : cookie refresh uniquement ; corps vide.
- **Succès 200** : nouveaux cookies access + refresh, `data.user`, `data.accessTokenExpiresAt`.
- **Erreurs** : `401 INVALID_REFRESH_TOKEN` (générique, cookies effacés sauf concurrence) ; `409 REFRESH_CONFLICT` (concurrence, cookies intacts) ; `429 RATE_LIMITED`.

#### `POST /api/auth/logout`
- **Entrée** : cookie refresh optionnel ; corps vide.
- **Succès 200** : `data.message` = `"Logged out successfully"`, cookies effacés.
- **Erreurs** : uniquement techniques (500) ; toujours 200 après contrôle d’origine.

#### `POST /api/auth/forgot-password`
- **Corps** : `email` (objet strict).
- **Succès 200** : `data.message` exactement `"If an account exists with this email, a reset link will be sent."`.
- **Erreurs** : `400 VALIDATION_ERROR` ; `429 RATE_LIMITED`. Compte inexistant : 200 identique.

#### `POST /api/auth/reset-password`
- **Corps** : `token`, `password`, `confirmPassword` (objet strict).
- **Succès 200** : `data.message` = `"Password has been reset. Please log in again."`, cookies effacés.
- **Erreurs** : `400 VALIDATION_ERROR` (mot de passe/confirmation) ; `400 INVALID_RESET_TOKEN` (jeton inexistant/expiré/utilisé, message unique) ; `429 RATE_LIMITED`.

---

## 7. Exemples de requêtes et réponses

> Les valeurs de jetons et de cookies sont tronquées ou omises. Les réponses suivent strictement l’enveloppe existante.

### 7.1 Inscription

```http
POST /api/auth/register HTTP/1.1
Host: localhost:4000
Origin: http://localhost:3000
Content-Type: application/json

{
  "firstName": "Amina",
  "lastName": "Diallo",
  "email": "amina@example.com",
  "password": "CorrectHorse1",
  "confirmPassword": "CorrectHorse1"
}
```

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "0f0c9e3a-6d6c-4f1e-9e0a-5f7c2b9a1d23",
      "firstName": "Amina",
      "lastName": "Diallo",
      "email": "amina@example.com",
      "role": "CUSTOMER",
      "createdAt": "2026-12-20T10:00:00.000Z"
    }
  }
}
```

Doublon :

```json
{
  "success": false,
  "error": {
    "code": "EMAIL_ALREADY_REGISTERED",
    "message": "An account with this email already exists"
  }
}
```

### 7.2 Connexion

```http
POST /api/auth/login HTTP/1.1
Host: localhost:4000
Origin: http://localhost:3000
Content-Type: application/json

{ "email": "amina@example.com", "password": "CorrectHorse1" }
```

```http
HTTP/1.1 200 OK
Set-Cookie: lebssa_access_token=<jwt>; Path=/api; Max-Age=900; HttpOnly; SameSite=Lax
Set-Cookie: lebssa_refresh_token=<jwt>; Path=/api/auth; Max-Age=604800; HttpOnly; SameSite=Lax
Content-Type: application/json
```

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "0f0c9e3a-6d6c-4f1e-9e0a-5f7c2b9a1d23",
      "firstName": "Amina",
      "lastName": "Diallo",
      "email": "amina@example.com",
      "role": "CUSTOMER",
      "createdAt": "2026-12-20T10:00:00.000Z"
    },
    "accessTokenExpiresAt": "2026-12-20T10:15:00.000Z"
  }
}
```

En production, les deux `Set-Cookie` incluent `Secure`. Aucun jeton n’est présent dans le JSON.

Identifiants invalides :

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

### 7.3 Profil courant

```http
GET /api/auth/me HTTP/1.1
Host: localhost:4000
Cookie: lebssa_access_token=<jwt>
```

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "0f0c9e3a-6d6c-4f1e-9e0a-5f7c2b9a1d23",
      "firstName": "Amina",
      "lastName": "Diallo",
      "email": "amina@example.com",
      "role": "CUSTOMER",
      "createdAt": "2026-12-20T10:00:00.000Z"
    }
  }
}
```

### 7.4 Rafraîchissement

```http
POST /api/auth/refresh HTTP/1.1
Host: localhost:4000
Origin: http://localhost:3000
Cookie: lebssa_refresh_token=<jwt>
```

Succès : `200`, nouveaux `Set-Cookie` (access + refresh), corps `data.user` + `data.accessTokenExpiresAt`.

Concurrence :

```json
{
  "success": false,
  "error": {
    "code": "REFRESH_CONFLICT",
    "message": "Refresh already in progress"
  }
}
```

Jeton invalide/réutilisé :

```json
{
  "success": false,
  "error": {
    "code": "INVALID_REFRESH_TOKEN",
    "message": "Invalid or expired refresh token"
  }
}
```

### 7.5 Déconnexion

```http
POST /api/auth/logout HTTP/1.1
Host: localhost:4000
Origin: http://localhost:3000
Cookie: lebssa_refresh_token=<jwt>
```

```http
HTTP/1.1 200 OK
Set-Cookie: lebssa_access_token=; Path=/api; Max-Age=0; HttpOnly; SameSite=Lax
Set-Cookie: lebssa_refresh_token=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Lax
```

```json
{
  "success": true,
  "data": { "message": "Logged out successfully" }
}
```

### 7.6 Mot de passe oublié

```http
POST /api/auth/forgot-password HTTP/1.1
Host: localhost:4000
Origin: http://localhost:3000
Content-Type: application/json

{ "email": "amina@example.com" }
```

```json
{
  "success": true,
  "data": {
    "message": "If an account exists with this email, a reset link will be sent."
  }
}
```

Le lien envoyé (exemple) : `http://localhost:3000/reset-password?token=<jeton-base64url>`.

### 7.7 Réinitialisation

```http
POST /api/auth/reset-password HTTP/1.1
Host: localhost:4000
Origin: http://localhost:3000
Content-Type: application/json

{
  "token": "<jeton-base64url>",
  "password": "NewCorrectHorse2",
  "confirmPassword": "NewCorrectHorse2"
}
```

```json
{
  "success": true,
  "data": {
    "message": "Password has been reset. Please log in again."
  }
}
```

Jeton invalide/expiré/utilisé :

```json
{
  "success": false,
  "error": {
    "code": "INVALID_RESET_TOKEN",
    "message": "Invalid or expired reset token"
  }
}
```

### 7.8 Erreur de validation et rate limit

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body",
    "details": [
      { "path": "password", "message": "Password must be between 8 and 72 bytes" }
    ]
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests, please try again later"
  }
}
```

---

## 8. Modifications de base de données proposées

### 8.1 Analyse du schéma existant

`backend_lebssa/prisma/schema.prisma` ne contient qu’un générateur et une source de données PostgreSQL sans modèle ni migration. Il n’existe donc aucun `User` exploitable, malgré les commentaires des modules. Toute implémentation auth nécessite d’abord :

- un modèle `User` et une énumération de rôles ;
- un modèle `Session` pour porter les refresh tokens hachés et leur révocation ;
- un modèle `PasswordResetToken` pour les jetons de réinitialisation à usage unique.

Aucune table existante n’est à migrer ou à préserver : la première migration créera ces objets. Les migrations doivent être produites par `npm run db:migrate -- --name ...` (jamais éditées à la main) et le client régénéré (`npm run db:generate`). `src/generated/prisma/` reste ignoré par git.

### 8.2 Évaluation des modèles suggérés

| Question | Décision de conception |
|---|---|
| `Session` est-il nécessaire ? | Oui. Un JWT refresh sans état ne permet ni révocation immédiate, ni rotation, ni détection de réutilisation. Une ligne par connexion navigateur/appareil est créée au login. |
| Faut-il un modèle `RefreshToken` séparé ? | Non dans ce périmètre. Le refresh JWT est signé et porte `sid` ; après vérification cryptographique, le service retrouve la session et compare le hash du jeton au hash courant. Les jetons plus anciens que le précédent ne sont pas stockés : leur hash ne correspond à rien et déclenche la révocation. Cela couvre la détection de réutilisation sans table d’historique. |
| Champs supplémentaires à `Session` ? | Oui : `previousTokenHash` et `previousRotatedAt` pour la fenêtre de grâce de concurrence ; `revokedReason` optionnel pour l’audit ; index sur `userId` et `expiresAt`. `previousTokenHash` n’est jamais utilisé pour émettre un jeton : il ne sert qu’à distinguer une concurrence bénigne d’une réutilisation suspecte. |
| `PasswordResetToken` est-il nécessaire ? | Oui. Un jeton aléatoire à usage unique, hashé, expirant, ne peut pas être porté par le JWT d’accès. |
| Un seul jeton de reset par utilisateur ? | Oui : `userId @unique`. Une nouvelle demande remplace le précédent (`upsert`), ce qui invalide immédiatement l’ancien lien et simplifie la consommation atomique. |
| Faut-il `emailVerified` / `isActive` ? | Hors périmètre (vérification d’e-mail exclue). Ne pas ajouter de champ inutile maintenant ; toute évolution future passera par une migration. |
| Faut-il stocker l’IP ou le user-agent de session ? | Non requis par le brief. Ne pas collecter de données personnelles supplémentaires sans besoin ; pourra être ajouté ultérieurement pour l’UI « appareils connectés ». |
| Faut-il nettoyer les lignes expirées ? | Oui à terme. Les index sur `expiresAt` permettent une purge périodique ; aucune tâche planifiée dans ce périmètre. Ne pas supprimer les sessions révoquées trop tôt si un audit est requis. |

### 8.3 Schéma Prisma proposé

> Ce bloc est une proposition de plan, **non appliquée** pendant cette tâche.

```prisma
enum UserRole {
  CUSTOMER
  ADMIN
  DELIVERY_DRIVER
}

model User {
  id        String   @id @default(uuid()) @db.Uuid
  firstName String
  lastName  String
  email     String   @unique @db.VarChar(254)
  passwordHash String
  role      UserRole @default(CUSTOMER)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  sessions            Session[]
  passwordResetToken  PasswordResetToken?

  @@map("users")
}

model Session {
  id                 String    @id @default(uuid()) @db.Uuid
  userId             String    @db.Uuid
  refreshTokenHash   String    @db.Char(64)
  previousTokenHash  String?   @db.Char(64)
  previousRotatedAt  DateTime?
  expiresAt          DateTime
  revokedAt          DateTime?
  revokedReason      String?
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@map("sessions")
}

model PasswordResetToken {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @unique @db.Uuid
  tokenHash String    @unique @db.Char(64)
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([expiresAt])
  @@map("password_reset_tokens")
}
```

### 8.4 Justification des contraintes et index

- `User.email @unique @db.VarChar(254)` : l’unicité est garantie par PostgreSQL ; la normalisation en minuscules est une responsabilité applicative (inscription, login, forgot, futures routes `users`). Une comparaison directe doit toujours utiliser l’e-mail déjà normalisé. Si une contrainte insensible à la casse est souhaitée, elle nécessiterait `citext` ou un index fonctionnel et une migration dédiée, hors de ce plan.
- `User.role` avec défaut `CUSTOMER` : défense en profondeur en plus du forçage applicatif ; l’inscription publique ne doit jamais fournir cette colonne.
- `User.passwordHash` : chaîne bcrypt (60 caractères en pratique) ; jamais sélectionnée dans un DTO public.
- `Session.refreshTokenHash @db.Char(64)` : SHA-256 hexadécimal du JWT refresh complet, jamais le jeton.
- `Session.previousTokenHash` nullable : renseigné lors de la rotation avec l’ancien hash courant ; utilisé seulement pendant la fenêtre de grâce. Il ne permet pas de reconstituer un jeton.
- `Session.expiresAt` indexé : permet les contrôles d’activité et une future purge.
- `Session.userId` indexé : révocation de toutes les sessions d’un utilisateur au reset, suppression en cascade avec l’utilisateur.
- `Session.revokedAt` nullable : `NULL` = session active. `revokedReason` optionnel (`LOGOUT`, `PASSWORD_RESET`, `REFRESH_TOKEN_REUSE`) facilite l’audit sans exposer l’information au client.
- `PasswordResetToken.userId @unique` : un jeton actif maximum par utilisateur ; la nouvelle demande remplace l’ancien. La relation `onDelete: Cascade` supprime le jeton avec le compte.
- `PasswordResetToken.tokenHash @unique` : recherche exacte par hash SHA-256 ; le jeton brut n’existe que dans l’URL de l’e-mail.
- `PasswordResetToken.usedAt` nullable : consommation atomique via `updateMany` conditionnel.
- Aucune contrainte `CHECK` supplémentaire n’est nécessaire dans Prisma ; les validations de longueur de mot de passe et de format sont applicatives. Une contrainte SQL sur l’e-mail en minuscules serait souhaitable à terme si d’autres modules écrivent `User` ; à documenter dans les conventions du module `users`.

### 8.5 Ordre des migrations

| Tâche | Contenu de la migration |
|---|---|
| AUTH-02 | `UserRole`, `User` |
| AUTH-03 | `Session` (avec les champs `previousTokenHash`/`previousRotatedAt` dès la création) |
| AUTH-08 | `PasswordResetToken` |

Ne pas créer les tables « à l’avance » dans AUTH-01 : chaque migration reste rattachée au module qui l’exige. Les migrations générées doivent être relues (types, longueurs, index, clés étrangères) avant commit, puis appliquées en dev via `db:migrate` et en production via `db:deploy`.

---

## 9. Structure de fichiers proposée

Légende : `[M]` modifié, `[N]` nouveau. Les fichiers existants non mentionnés restent inchangés.

```text
backend_lebssa/
├── .env.example                                      [M] issuer/audience/frontend URL/TTL reset
├── package.json                                      [M] scripts et devDependencies de test (AUTH-10)
├── prisma/
│   ├── schema.prisma                                 [M] UserRole, User, Session, PasswordResetToken
│   └── migrations/
│       ├── <ts>_auth_user/migration.sql              [N] AUTH-02
│       ├── <ts>_auth_session/migration.sql           [N] AUTH-03
│       └── <ts>_auth_password_reset_token/migration.sql [N] AUTH-08
├── src/
│   ├── app.ts                                        [M] montage csrfProtection sur /api
│   ├── config/
│   │   ├── env.ts                                    [M] nouvelles variables validées
│   │   └── database.ts                               [inchangé] singleton Prisma
│   ├── middlewares/
│   │   ├── authenticate.ts                           [M] vérification complète + claims
│   │   ├── authorize.ts                              [M] rôles/permissions, 403 sans details
│   │   ├── validate.ts                               [inchangé]
│   │   ├── error-handler.ts                          [inchangé]
│   │   └── csrf.ts                                   [N] contrôle Origin/Referer
│   ├── integrations/
│   │   ├── resend/index.ts                           [inchangé] utilisé seulement par notifications
│   │   └── cloudinary/index.ts                       [inchangé, hors auth]
│   ├── utils/
│   │   └── api-response.ts                           [inchangé]
│   └── modules/
│       ├── auth/
│       │   ├── auth.routes.ts                        [M] 7 endpoints
│       │   ├── auth.controller.ts                    [M] HTTP + cookies
│       │   ├── auth.service.ts                       [M] logique métier + Prisma
│       │   ├── auth.validation.ts                    [M] schémas Zod
│       │   ├── auth.types.ts                         [M] types, constantes, permissions
│       │   ├── auth.tokens.ts                        [N] JWT + hash + durées
│       │   ├── auth.password.ts                      [N] bcrypt + hash factice
│       │   ├── auth.cookies.ts                       [N] options/pose/effacement
│       │   └── auth.rate-limit.ts                    [N] limiteurs ciblés
│       ├── notifications/
│       │   ├── notifications.service.ts              [M] sendPasswordResetEmail
│       │   └── notifications.types.ts                [M] type du message
│       └── users/                                    [inchangé dans ce périmètre]
└── tests/                                            [N] AUTH-10, hors src pour ne pas compiler dans dist
    ├── setup/
    │   └── env.ts                                    [N] garde-fou base *_test
    └── auth/
        ├── helpers.ts                                [N] fixtures, cookies, mock notifications
        ├── register.test.ts                          [N]
        ├── login.test.ts                             [N]
        ├── session-refresh.test.ts                   [N]
        ├── authorization.test.ts                     [N]
        ├── logout.test.ts                            [N]
        ├── password-reset.test.ts                    [N]
        └── security.test.ts                          [N] CSRF, rate limit, logs/réponses
```

**Interdits maintenus** : aucun dossier `payments`, aucune route handler Next.js proxy, aucun appel Prisma/Cloudinary/Resend depuis le frontend, aucun nouvel import de `@prisma/client`. `auth` n’accède pas à `integrations/resend`.

---

## 10. Checklist de sécurité

### Mots de passe et bcrypt
- [ ] Coût bcrypt centralisé à 12, jamais abaissé sans revue.
- [ ] Mot de passe limité à 72 octets UTF-8 (et non 72 caractères) avant hachage/comparaison.
- [ ] Politique de longueur/complexité appliquée à l’inscription et au reset ; confirmation strictement identique.
- [ ] Aucun mot de passe brut, `confirmPassword` ou hash dans une réponse, un log, une erreur ou un événement.
- [ ] Hash factice valide utilisé pour les e-mails inconnus au login ; comparaison systématique.
- [ ] Messages de login génériques et statuts identiques pour e-mail inconnu et mauvais mot de passe.

### JWT
- [ ] Secrets access et refresh distincts, ≥ 32 caractères, jamais exposés côté frontend ni journalisés.
- [ ] Algorithme HS256 imposé à la signature et vérifié en liste blanche à la vérification.
- [ ] `iss`, `aud`, `exp` et type de jeton (`access`/`refresh`) vérifiés pour chaque JWT.
- [ ] `jti` unique (UUID) ; `sid` UUID uniquement dans le refresh ; `sub` UUID validé.
- [ ] Refresh token refusé dans le cookie access et access token refusé dans le cookie refresh.
- [ ] Aucun jeton dans le corps JSON (mode D-01 cookies) ni dans une URL autre que le lien de reset (jeton de reset, pas JWT).
- [ ] Expiration access 15 min et refresh 7 jours par configuration validée.

### Cookies et CSRF
- [ ] Cookies `HttpOnly`, `SameSite=Lax`, `Secure` en production, sans `Domain`, chemins `/api` et `/api/auth`.
- [ ] `Max-Age` cohérent avec l’expiration réelle du jeton.
- [ ] Effacement des cookies avec les mêmes `Path`/attributs ; cas logout et reset couverts.
- [ ] CORS `origin` exact et `credentials: true` ; aucune origine `*`.
- [ ] `csrfProtection` sur toutes les méthodes non sûres : `Origin` (ou `Referer`) strictement égal à l’origine autorisée, sinon 403.
- [ ] `Origin: null`, origine absente et origine différente testés.
- [ ] En cas de déploiement cross-site (cookies `SameSite=None`), un jeton double-submit ou une stratégie CSRF renforcée est ajouté avant mise en production.

### Sessions et rotation
- [ ] Une ligne `Session` par navigateur/appareil créée au login.
- [ ] Seul le hash SHA-256 du refresh token est stocké ; comparaison en temps constant.
- [ ] Rotation atomique conditionnée par l’ancien hash, l’absence de révocation et l’expiration.
- [ ] Ancien refresh token refusé après rotation ; réutilisation hors grâce → révocation de toute la session.
- [ ] Concurrence : un seul succès, l’autre 409 sans révocation ni effacement des nouveaux cookies.
- [ ] Logout révoque la session courante sans toucher aux autres sessions.
- [ ] Reset révoque toutes les sessions actives de l’utilisateur.
- [ ] Fenêtre résiduelle des access tokens stateless (≤ 15 min) acceptée ou compensée par D-07.
- [ ] Rôle relu en base lors du refresh ; changement de rôle/désactivation à révoquer depuis le futur module `users`.

### Réinitialisation du mot de passe
- [ ] Jeton aléatoire de 32 octets (`randomBytes`), jamais `Math.random` ni JWT.
- [ ] Seul le hash SHA-256 est stocké ; TTL 15–30 min.
- [ ] Un seul jeton actif par utilisateur ; une nouvelle demande invalide l’ancien.
- [ ] Consommation atomique (`usedAt: null`) dans la même transaction que le changement de mot de passe et la révocation des sessions.
- [ ] Jeton expiré, inexistant, déjà utilisé et concurrent → même erreur générique.
- [ ] Aucun e-mail envoyé à un compte inexistant ; réponse 200 et message identiques dans tous les cas.
- [ ] Aucune fuite du jeton/lien dans les logs, réponses ou messages d’erreur Resend.

### Autorisation et données sensibles
- [ ] `authorize` toujours placé après `authenticate` ; aucun contrôle de rôle dans le corps de requête.
- [ ] `CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER` (selon D-02) avec permissions explicites ; admin = toutes les permissions existantes.
- [ ] 401 sans identité, 403 sans droit, sans divulgation de la matrice des permissions.
- [ ] Propriété des ressources vérifiée dans les services (filtre `userId` ou vérification) pour les futures routes panier/commandes.
- [ ] Aucun rôle privilégié créé par l’API publique ; provisionnement ADMIN contrôlé hors API.
- [ ] Aucun champ inconnu accepté (`z.strictObject`) ; `role` refusé à l’inscription.
- [ ] Aucune donnée sensible dans les réponses 500 ni de stack en production.
- [ ] Logs applicatifs sans mot de passe, jeton, hash, cookie ou URL de reset complète.

### Limitation de débit et disponibilité
- [ ] Limiteur global 300/15 min conservé.
- [ ] Limiteurs ciblés actifs sur register/login/forgot/reset/refresh/logout avec réponses 429 enveloppées.
- [ ] `trust proxy = 1` conservé et cohérent avec l’infrastructure ; ne pas accepter un `X-Forwarded-For` arbitraire sans proxy de confiance.
- [ ] Limiteur en mémoire documenté comme non partagé entre instances ; store partagé nécessaire si scale horizontal.
- [ ] Aucun verrouillage de compte permanent (risque de déni de service) sans conception dédiée.

### Dépendances, configuration et exploitation
- [ ] Aucune nouvelle dépendance runtime inutile ; bcrypt/jsonwebtoken/zod/express-rate-limit déjà présents.
- [ ] `process.env` lu uniquement dans `config/env.ts` et `prisma7.config.ts`.
- [ ] `.env` jamais commité ; `.env.example` sans secret réel ; secrets ≥ 32 caractères.
- [ ] HTTPS obligatoire en production pour que `Secure` protège les cookies.
- [ ] Migrations relues avant application ; aucune modification manuelle des migrations générées.
- [ ] Tests sans appels réseau externes ni secrets réels.
- [ ] Journalisation d’audit minimale (révocations, échecs d’envoi) sans données sensibles.
- [ ] Purge future des sessions/jetons expirés prévue (index en place).

---

## 11. Stratégie de tests

### 11.1 Outillage et environnement

- **Runner** : `node:test` exécuté via `tsx` (TypeScript strict, dépendances de test ajoutées en AUTH-10 uniquement), assertions `node:assert/strict`.
- **Client HTTP** : `supertest` pour inspecter les en-têtes `Set-Cookie` et envoyer des cookies ciblés ; alternative sans dépendance : serveur éphémère + `fetch` avec gestion manuelle des cookies.
- **Base** : PostgreSQL dédié aux tests, URL fournie par l’environnement d’exécution/CI, nom de base se terminant par `_test`. Le setup refuse toute autre base. Appliquer `prisma migrate deploy` puis nettoyer dans l’ordre `PasswordResetToken → Session → User`.
- **Isolation** : tests séquentiels ou base par worker ; utiliser des IP distinctes (`X-Forwarded-For` avec `trust proxy` maîtrisé) pour ne pas partager les compteurs des limiteurs en mémoire. Recréer l’app ou les limiteurs si nécessaire.
- **Externes** : aucun appel Resend/Cloudinary réel. Capturer `sendPasswordResetEmail` via mock/stub de `modules/notifications` (ou de son client) et vérifier le lien sans réseau. Aucun affichage de jeton ou cookie dans la sortie de test.
- **Sécurité** : les tests d’erreur vérifient que les réponses 500 en mode production ne contiennent ni stack ni message interne, et que les réponses auth ne contiennent jamais de hash/jeton.

### 11.2 Pyramide

| Niveau | Cible | Exemples |
|---|---|---|
| Unitaire | Helpers purs (`auth.tokens`, `auth.password`, `auth.cookies`, `auth.validation`), décisions de rotation, `authorize`, contrôle CSRF | claims, exp, algorithmes, bcrypt 72 octets, comparaison hash, options cookies, matrice permissions |
| Intégration HTTP | `createApp()` + PostgreSQL réel + supertest | register/login/me/refresh/logout/forgot/reset, cookies, rate limit, transactions, concurrence |
| Revue manuelle | Configuration, logs, en-têtes, dépendances, scénarios navigateur | inspection `Set-Cookie`, absence de secrets dans les logs, origins, HTTPS, CSRF via formulaire cross-site |

### 11.3 Scénarios obligatoires (AUTH-10)

1. **Inscription** : succès 201 ; rôle `CUSTOMER` imposé ; e-mail normalisé ; doublon même casse et casse différente ; `role` refusé ; mot de passe faible et > 72 octets refusés ; aucun cookie ; rate limit 429.
2. **Connexion** : succès avec cookies et corps sans jeton ; mauvais mot de passe et e-mail inconnu répondent de manière identique (code, message, statut) ; champs stricts ; rate limit ; sessions multiples.
3. **Access token** : cookie absent, falsifié, expiré, mauvais secret, mauvais issuer/audience, algorithme non HS256, type `refresh`, `sub` non UUID, rôle inconnu → 401.
4. **Autorisation** : sans auth 401 ; `CUSTOMER` 403 sur route admin ; `ADMIN` autorisé ; `DELIVERY_DRIVER` uniquement sur `orders:deliver` ; aucune fuite de `missing` permissions.
5. **Refresh** : rotation et nouveau hash ; ancien jeton refusé ; réutilisation → session révoquée et cookies effacés ; expiration ; session révoquée ; concurrence (un 200, un 409, session non révoquée, cookies du gagnant non effacés).
6. **Logout** : révocation de la session courante ; cookies effacés avec chemins/attributs ; refresh refusé ; logout sans cookie/jeton invalide/déjà révoqué → 200 ; autre session intacte.
7. **Forgot password** : compte existant → 200, hash stocké, e-mail mocké avec lien et TTL ; compte inexistant → 200 identique, aucun e-mail/enregistrement ; nouvelle demande invalide l’ancien ; échec d’envoi reste 200 ; rate limit.
8. **Reset password** : jeton valide → 200, mot de passe mis à jour, jeton consommé, toutes les sessions révoquées, cookies effacés ; jeton réutilisé/expiré/invalide → 400 générique ; jeton concurrent → un seul succès ; nouveau login requis ; ancien mot de passe refusé ; nouveau mot de passe accepté.
9. **Sécurité transverse** : `Origin` absent/différent/`null` → 403 sur POST ; CORS credentials ; en-têtes de cookies ; réponses sans `passwordHash`, sans `refreshTokenHash`, sans jetons en corps ; logs sans secrets ; JSON mal formé ; payload > 10 Ko ; 500 générique en production.

### 11.4 Revue de sécurité finale

La revue doit être effectuée sur le diff complet avant clôture : lecture ligne à ligne des helpers crypto et cookies, vérification des transactions Prisma, revue des messages d’erreur, vérification des appels Resend uniquement dans `notifications`, contrôle des dépendances ajoutées, test manuel des cookies et de la protection CSRF dans un navigateur. Tout écart bloque AUTH-10 tant qu’il n’est pas corrigé ou explicitement accepté par décision.

---

## 12. Exigences d’intégration frontend

> Cette section documente le contrat attendu par le futur frontend Next.js. **Aucun code frontend n’est à implémenter dans ce périmètre.**

### 12.1 Contraintes structurantes

- **Transport des jetons (D-01)** : dans le plan de référence, l’access token et le refresh token sont tous deux des cookies `HttpOnly` posés par l’API. Le JavaScript du frontend ne peut ni les lire ni les modifier ; il ne doit jamais stocker de jeton dans `localStorage`, `sessionStorage`, un état persistant ou un cookie lisible.
- **Appels API** : tous les appels passent par `src/lib/api-client.ts`, avec le préfixe `/api`, `credentials: "include"`, et l’origine du backend (`http://localhost:4000` en développement). Aucun composant ne fait de `fetch` direct vers un autre service ni vers PostgreSQL, Cloudinary ou Resend.
- **CORS** : l’origine du frontend doit être exactement `CORS_ORIGIN` ; les requêtes avec cookies exigent `credentials: "include"` côté fetch et `credentials: true` côté serveur (déjà configuré).
- **CSRF** : en mode cookies, les requêtes non sûres doivent être envoyées par le navigateur avec l’en-tête `Origin` (comportement natif de `fetch` cross-origin). Le frontend ne doit pas fabriquer ni contourner cet en-tête. Si une contrainte de déploiement impose `SameSite=None` (frontend et API sur des sites distincts), un jeton CSRF double-submit devra être échangé et envoyé dans un en-tête dédié, conformément à D-04.
- **Enveloppe** : le client HTTP lit `{ success, data }` ou `{ success: false, error }` et convertit les codes (`INVALID_CREDENTIALS`, `EMAIL_ALREADY_REGISTERED`, `RATE_LIMITED`, etc.) en messages de formulaire. Il ne fait jamais confiance à un rôle ou un identifiant fourni par le state local pour une décision de sécurité.
- **Secrets** : aucune clé, aucun secret serveur ni aucune URL signée dans le bundle. `NEXT_PUBLIC_*` éventuel ne contient que de la configuration publique.
- **Validation** : les formulaires futurs utiliseront des schémas Zod côté frontend, miroirs des schémas backend (e-mail, mot de passe 8–72 octets, confirmation). Zod est à installer lors de l’implémentation frontend, pas dans cette tâche backend.
- **Composants serveur Next.js** : les cookies étant posés sur l’hôte de l’API, un composant serveur Next ne peut pas les lire. L’état d’authentification doit être géré par un provider client qui appelle `/api/auth/me` via le navigateur. Ne pas créer de Route Handler `app/api/*` faisant office de proxy. Si un rendu serveur authentifié devenait nécessaire, une décision d’architecture préalable serait requise.

### 12.2 Routes et responsabilités UI

| Route frontend cible | Responsabilité | Appels backend | Règles UX/sécurité |
|---|---|---|---|
| `(auth)/register` | Formulaire prénom, nom, e-mail, mot de passe, confirmation | `POST /api/auth/register` | Afficher les erreurs champ par champ ; si inscription réussie, enchaîner avec `POST /api/auth/login` avec les mêmes identifiants pour ouvrir la session (ou rediriger vers login). Au checkout, ne poursuivre la commande qu’une fois authentifié. |
| `(auth)/login` | E-mail + mot de passe | `POST /api/auth/login`, puis éventuellement `GET /api/auth/me` | En cas de succès, alimenter le contexte avec l’utilisateur retourné ; rediriger vers la page demandée. En cas d’échec, message générique « E-mail ou mot de passe incorrect » (pas de distinction). |
| `(auth)/forgot-password` | Saisie de l’e-mail | `POST /api/auth/forgot-password` | Toujours afficher le message générique de succès après un 200, que le compte existe ou non ; afficher un délai de réessai sur 429. |
| `(auth)/reset-password` | Saisie du nouveau mot de passe + confirmation, jeton en query | `POST /api/auth/reset-password` | Lire `token` depuis l’URL, le garder en mémoire uniquement, retirer la query de la barre d’adresse (`history.replaceState`) après capture ; ne pas le stocker ni l’envoyer à un service tiers. En cas de succès, rediriger vers login avec un message. |
| `(account)/*` | Profil, historique et suivi des commandes | `GET /api/auth/me` à l’initialisation, puis appels métier authentifiés | Afficher un état de chargement ; rediriger vers login si non authentifié. La garde UI n’est qu’un confort. |
| `admin/*` | Dashboard, catalogue, commandes, stock, comptes | `/api/auth/me` puis API admin | Afficher la navigation admin uniquement si `user.role === "ADMIN"` (ou permission correspondante) ; l’API revérifie chaque requête et reste seule autorité. |

### 12.3 Cycle de vie de session côté client

1. Au démarrage, l’application appelle `GET /api/auth/me` avec `credentials: "include"`. Succès → utilisateur en état `authenticated` ; 401 → état `anonymous`.
2. Si une requête API reçoit `401 AUTH_REQUIRED`/`INVALID_TOKEN`, le client tente **une seule fois** `POST /api/auth/refresh`, en dédupliquant les appels concurrents (promesse unique, éventuellement coordonnée entre onglets).
3. Si le refresh réussit (200), les nouveaux cookies sont automatiquement appliqués par le navigateur et la requête initiale est rejouée **une seule fois**.
4. Si le refresh renvoie `401 INVALID_REFRESH_TOKEN`, le client marque l’état `anonymous`, vide les données utilisateur en mémoire et redirige vers login avec un message de session expirée.
5. Si le refresh renvoie `409 REFRESH_CONFLICT` (un autre onglet/requête a gagné la rotation), ne pas effacer l’état : attendre brièvement puis retenter le refresh une fois avec les cookies courants ; si l’échec persiste, traiter comme non authentifié. Ne jamais afficher les cookies.
6. Les routes login/register/forgot/reset/refresh ne doivent pas déclencher de boucle de refresh automatique.
7. `POST /api/auth/logout` : désactiver le bouton pendant l’appel ; sur 200, vider l’état utilisateur et rediriger vers l’accueil/login. Si le réseau échoue, conserver un message de réessai car les cookies sont encore côté navigateur.
8. La durée d’inactivité est gérée par le serveur (session glissante 7 jours). Le frontend ne calcule pas de sécurité à partir de l’expiration ; il réagit aux 401.

### 12.4 `lib/api-client.ts` — contrat attendu

- Fonction unique `apiFetch<T>(path, options)` : préfixe `/api`, `credentials: "include"`, sérialisation JSON, typage du résultat enveloppé, lecture des erreurs.
- Aucun en-tête `Authorization` en mode D-01. Aucune lecture de `document.cookie` pour les cookies auth (ils sont `HttpOnly`).
- Interception 401 avec file d’attente des requêtes pendant le refresh unique ; rejeu limité à une tentative ; éviter les requêtes de refresh en boucle.
- Ne pas journaliser les corps de login/reset ni les URL de reset.

### 12.5 Navigation par rôle et gardes

- `CUSTOMER` : storefront, panier, checkout, compte et commandes.
- `ADMIN` : accès aux sections admin ; l’affichage conditionnel vient de l’utilisateur retourné par `/me`/login, jamais d’une valeur saisie par l’utilisateur.
- `DELIVERY_DRIVER` : rôle conservé pour le parcours C4 ; aucune interface dédiée n’est planifiée dans l’arborescence frontend actuelle, mais les routes de livraison futures devront utiliser les permissions `orders:deliver`.
- Les gardes de routes Next.js (masquer `admin/`, rediriger `(account)/`) sont du confort : le Backend API revérifie rôle/permission à chaque requête. Ne pas considérer la redirection frontend comme un contrôle d’accès.

### 12.6 Gestion des erreurs et messages

- 400 : associer les `details` Zod aux champs ; ne pas afficher de trace technique.
- 401 login : message unique ; 401 session : tenter le refresh puis rediriger.
- 403 : message générique « Accès refusé » ; ne pas afficher la politique de permissions.
- 409 register : message de doublon ; 409 refresh : géré silencieusement par la file de refresh.
- 429 : message de temporisation avec respect de l’en-tête de réessai si présent.
- 500 : message générique de réessai ultérieur ; aucun détail serveur.

---

## 13. Risques techniques et recommandations

| # | Risque | Impact | Recommandation / mitigation | Statut |
|---|---|---|---|---|
| 1 | Divergence sur le transport des jetons (brief : access token en mémoire ; dépôt : cookies `httpOnly`) | Contrats frontend/backend incompatibles, CSRF sous-estimé | Trancher D-01 avant AUTH-01 ; baseline proposée : cookies `httpOnly` + CSRF | **Bloquant** |
| 2 | Divergence sur les rôles (`USER` existant vs `CUSTOMER` demandé ; acteur livreur) | Migration, tests et C4 incohérents | Trancher D-02 ; recommander renommage `USER → CUSTOMER` et conservation de `DELIVERY_DRIVER` | **Bloquant** |
| 3 | Préfixe `/api` vs `/api/v1` | Routes frontend et documentation divergentes | Trancher D-03 ; conserver `/api/<module>` ou versionner globalement tous les modules, pas seulement auth | **Bloquant** |
| 4 | CSRF insuffisant si cookies cross-site ou `SameSite=None` | Requêtes non autorisées avec cookies victimes | Contrôle d’origine strict + SameSite=Lax ; prévoir double-submit si déploiement cross-site (D-04) | À surveiller |
| 5 | Énumération d’e-mails à l’inscription via 409 | Découverte de comptes existants | Accepter et limiter par débit, ou ajouter vérification d’e-mail (hors périmètre) ; ne pas promettre une absence totale d’énumération | Résiduel accepté |
| 6 | Énumération temporelle sur forgot-password | Différence de latence entre compte existant et inexistant | Envoi e-mail non attendu, réponse et statut identiques ; surveillance ; file/outbox si le trafic augmente | Résiduel faible |
| 7 | Envoi d’e-mail asynchrone sans file persistante | Perte d’un e-mail si le processus redémarre ; pas de retry | Documenter ; à terme ajouter outbox/worker sans modifier le contrat HTTP | À planifier |
| 8 | Fenêtre de validité des access tokens après logout/reset (≤ 15 min) | Un jeton volé reste utilisable après révocation | Accepter et documenter (D-07) ou vérifier la session à chaque requête (coût DB) | Décision |
| 9 | Refresh concurrent multi-onglets | Révocation abusive ou cookies écrasés | Fenêtre de grâce serveur + 409 sans effacement + single-flight frontend ; tester la course | Maîtrisé par conception |
| 10 | Rate limiter en mémoire | Contournement en multi-instances/redémarrage ; attaques distribuées | Conserver pour le monolithe actuel ; prévoir store partagé (Redis/DB) si scale horizontal ; ne pas se fier à `X-Forwarded-For` sans proxy de confiance | À surveiller |
| 11 | Provisionnement ADMIN non défini | Impossible de créer le premier admin ou risque de backdoor | Trancher D-06 : script ponctuel contrôlé, hors API, avec validation et journalisation minimale | **Bloquant pour prod** |
| 12 | Absence de vérification d’e-mail (hors périmètre) | Un tiers peut réserver l’adresse d’autrui ; reset vers l’adresse enregistrée uniquement | Documenter la limite ; prévoir vérification d’e-mail ultérieurement ; ne pas élargir le périmètre sans accord | Résiduel assumé |
| 13 | Rôle obsolète dans un access token après changement | Un admin rétrogradé garde ses droits jusqu’à 15 min | Révoquer les sessions lors de tout changement de rôle/statut dans `users` ; relire le rôle au refresh | À implémenter dans `users` |
| 14 | Accumulation de sessions/jetons expirés | Croissance de la base et données obsolètes | Index `expiresAt` ; purge planifiée ultérieure ; ne pas supprimer les données d’audit sans politique | À planifier |
| 15 | Mots de passe > 72 octets tronqués par bcrypt | Collision de préfixes, comportement inattendu | Validation stricte en octets avant hachage et avant comparaison ; message dédié | Maîtrisé |
| 16 | Rotation des secrets JWT non prévue | Compromission d’un secret difficile à corriger sans invalider toutes les sessions | Procédure d’urgence documentée (remplacement simultané + révocation globale) ; clé `kid`/multi-secrets plus tard | À planifier |
| 17 | Test de la réinitialisation sans appel Resend réel | Tests fragiles ou fuite de secrets | Mocker la frontière `notifications`, capturer le lien, jamais de vraie clé ; dépendance de test ajoutée seulement en AUTH-10 | Maîtrisé |
| 18 | Rendu serveur Next.js et cookies `HttpOnly` sur un autre hôte | État d’auth absent en SSR, mauvaise tentative de proxy | Provider client + `/me` navigateur ; toute évolution SSR fera l’objet d’une décision d’architecture | À documenter frontend |
| 19 | Configuration HTTPS/Secure en production | Cookies non envoyés ou interceptés si HTTP | Forcer HTTPS et `Secure=true` en production ; vérifier CORS et cookie host-only | Maîtrisé si config |
| 20 | Complexité de la transaction de reset | État partiel (mot de passe changé sans révocation) | Tout dans une transaction, hachage avant, tests de concurrence et d’échec | Maîtrisé par conception |

---

## 14. Décisions nécessitant votre approbation

> Aucune tâche n’est démarrée avant votre validation. Les recommandations ci-dessous sont celles utilisées dans le plan de référence ; elles ne sont pas considérées comme approuvées.

| ID | Décision | Options | Recommandation | Tâches bloquées |
|---|---|---|---|---|
| **D-01** | Transport de l’access token | **A.** Access + refresh en cookies `HttpOnly` (conforme `CLAUDE.md` et `authenticate.ts`) / **B.** Access dans le corps et en mémoire, refresh en cookie | **A**, avec contrôle CSRF renforcé. B exigerait de modifier le contrat existant et exposerait le jeton à JavaScript. | AUTH-01, 03, 04, 06, 07, frontend |
| **D-02** | Ensemble des rôles | **A.** `CUSTOMER`, `ADMIN`, `DELIVERY_DRIVER` (renommer `USER`) / **B.** uniquement `CUSTOMER`, `ADMIN` / **C.** conserver `USER`, `ADMIN`, `DELIVERY_DRIVER` | **A** : aligne le vocabulaire du brief, conserve l’acteur C4 Delivery Driver et évite `USER`. | AUTH-01, 02, 05, tests, migrations |
| **D-03** | Préfixe des routes | **A.** `/api/auth/*` (convention des neuf modules) / **B.** `/api/v1/auth/*` | **A**. B imposerait une version globale ou une exception auth incohérente avec `CLAUDE.md`. | AUTH-01 à 09, frontend |
| **D-04** | Protection CSRF | **A.** `SameSite=Lax` + validation `Origin`/`Referer` sur méthodes non sûres / **B.** jeton double-submit / **C.** les deux | **A** pour un déploiement same-site (localhost et sous-domaines d’un même site). Passer à **C** si frontend/API sont sur des sites distincts ou si politique de sécurité l’exige. | AUTH-01, 03, 06, 07, 09 |
| **D-05** | Envoi des e-mails de reset | **A.** `auth` appelle une fonction de `modules/notifications` (seul module à utiliser Resend) / **B.** `auth` appelle directement Resend | **A**, seule option conforme à `CLAUDE.md` et à la frontière C4. `notifications` reçoit une méthode supplémentaire. | AUTH-08 |
| **D-06** | Provisionnement du premier ADMIN | **A.** script CLI ponctuel contrôlé, hors API, avec validation et confirmation / **B.** opération manuelle Prisma Studio / **C.** route d’amorçage | **A**. C est à exclure (surface d’attaque). Le script devra être documenté, idempotent et refuser les mots de passe faibles. | Mise en production, AUTH-10 |
| **D-07** | Révocation immédiate des access tokens | **A.** JWT stateless, fenêtre résiduelle ≤ 15 min après logout/reset / **B.** vérifier la session en base à chaque requête protégée | **A** pour le périmètre actuel, avec fenêtre documentée et révocation des refresh tokens immédiate. **B** si une révocation immédiate est exigée, au prix d’une lecture DB par requête. | AUTH-04, 06, 07, 09 |
| **D-08** | Durée de vie de la session | **A.** glissante : chaque rotation repousse l’expiration à 7 jours / **B.** absolue : 7 jours après le login, sans prolongation | **A**, conforme à un refresh token de 7 jours ; ajouter éventuellement une limite absolue (ex. 30 jours) si souhaité. | AUTH-03, 06 |

### Points complémentaires à confirmer dans la foulée (non bloquants pour la structure)

- **Politique de mot de passe** : 8–72 octets, au moins une minuscule, une majuscule et un chiffre. Une politique plus stricte ou une vérification de mots de passe compromis pourra être ajoutée ultérieurement.
- **TTL du jeton de reset** : 30 minutes par défaut (borné 15–30) via `PASSWORD_RESET_TOKEN_TTL_MINUTES`.
- **Outillage de test** : `node:test` + `tsx` + `supertest` sur une base PostgreSQL `_test` dédiée, sans appel Resend/Cloudinary réel.
- **Mise à jour documentaire** : si D-05 est approuvée, préciser dans la documentation du module `notifications` qu’il couvre aussi l’e-mail de réinitialisation de mot de passe (sans créer de nouveau composant C4). Les parcours C4 existants ne changent pas ; aucun PNG ni `.mmd` n’est édité à la main.

### Validation demandée

Merci de confirmer les décisions **D-01 à D-08** (ou d’indiquer vos choix alternatifs). Après accord, l’implémentation pourra démarrer par **AUTH-01**, sans modification du schéma avant **AUTH-02**.

