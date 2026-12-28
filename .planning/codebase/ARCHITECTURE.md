---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
<!-- refreshed: 2026-12-28 -->
# Architecture

**Analysis Date:** 2026-12-28

## System Overview

TrailRoutes is structured as a monorepo (`backend/` + `android/`) designed as a **Modular Monolith** on the backend paired with a planned native Android MVVM client. Currently, **only the Node.js/Express/MongoDB backend is populated**; `android/` exists as an empty placeholder directory.

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Planned Client: Native Android                     │
│        `android/` (EMPTY — Kotlin + XML + ViewBinding + MVVM)        │
│    MapLibre Native SDK + Retrofit + Coroutines + Room + SharedPrefs  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTPS / JSON + Bearer JWT (planned)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     Express 5 HTTP Application                       │
│                        `backend/src/app.js`                          │
│         CORS middleware · `express.json()` · `/api/health`           │
├──────────────────────┬───────────────────────┬───────────────────────┤
│     Auth Module      │     Users Module      │    Routes Module      │
│  `/api/auth` (LIVE)  │  `/api/users` (LIVE)  │   (IN PROGRESS —      │
│  `auth.routes.js`    │  `users.routes.js`    │  not mounted yet)     │
└──────────┬───────────┴───────────┬───────────┴───────────┬───────────┘
           │                       │                       │
           ▼                       ▼                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Cross-Cutting Auth Middleware                      │
│              `backend/src/middlewares/auth.middleware.js`            │
│                 `requireAuth` · `optionalAuth`                       │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│              Layered Module Core (Controller→Service→Repo)           │
│     `*.controller.js` → `*.service.js` → `*.repository.js`           │
│          `user.model.js` · `route.model.js` (Mongoose 9)             │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ Mongoose ODM (`backend/src/config/db.js`)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       MongoDB Atlas (`trailroutes`)                  │
│   Existing schemas: `users`, `routes` (`2dsphere` GeoJSON index)     │
│   Planned collections: `groups`, `ride_reports`, `report_votes`      │
│   Planned external media: Cloudinary + RAM `multer` + `exifr`        │
└──────────────────────────────────────────────────────────────────────┘
```

### Implementation Status Summary

| Area | Status | Evidence |
|------|--------|----------|
| Server bootstrap & health check | **Implemented** | `backend/src/server.js`, `backend/src/app.js`, `backend/src/config/db.js` |
| Auth middleware (`requireAuth`, `optionalAuth`) | **Implemented** | `backend/src/middlewares/auth.middleware.js` |
| `auth` module (`POST /api/auth/register`, `POST /api/auth/login`) | **Implemented** | `backend/src/modules/auth/auth.{routes,controller,service,repository}.js` |
| `users` module (`GET /me`, `PATCH /me/privacy`, `GET /search`, `GET /:id`) | **Implemented** | `backend/src/modules/users/users.{routes,controller,service,repository}.js`, `user.model.js` |
| `routes` module (trail creation & 1 km duplicate check) | **In Progress** | `route.model.js`, `routes.repository.js`, `routes.services.js` exist; **missing** `routes.controller.js`, `routes.routes.js`, and mount in `backend/src/app.js` |
| `groups`, `ride_reports`, `report_votes` modules | **Planned only** | Referenced in `PROJECT_CONTEXT.md` and `GEMINI.md`; no files or packages (`multer`, `exifr`, `cloudinary`) present |
| Native Android client | **Planned only** | `android/` directory exists and is completely empty |

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Process Entry Point | Loads env vars via `dotenv`, connects to MongoDB Atlas before binding HTTP port (`PORT \|\| 5000`) | `backend/src/server.js` |
| Express App Factory | Configures `cors()`, `express.json()`, `GET /api/health`, and mounts module routers (`/api/auth`, `/api/users`) | `backend/src/app.js` |
| Database Connector | Connects Mongoose to `process.env.MONGODB_URI`; exits process (`process.exit(1)`) on connection failure | `backend/src/config/db.js` |
| Auth Middleware | Parses `Authorization: Bearer <token>`, verifies JWT with `process.env.JWT_SECRET`, attaches `req.user = { id, role }` | `backend/src/middlewares/auth.middleware.js` |
| Auth Router | Defines `POST /register` and `POST /login` | `backend/src/modules/auth/auth.routes.js` |
| Auth Controller | Validates required fields & minimum password length (`>= 6`), delegates to `authService`, maps `error.statusCode` | `backend/src/modules/auth/auth.controller.js` |
| Auth Service | Checks duplicate email, hashes passwords with `bcryptjs` (cost 10), signs JWT (`7d` default), formats user DTO | `backend/src/modules/auth/auth.service.js` |
| Auth Repository | Wraps `User` queries (`findOne`, `.select('+passwordHash')`, `User.create`) with lowercased/trimmed email lookup | `backend/src/modules/auth/auth.repository.js` |
| User Model | Mongoose schema for `users`: auth fields, `passwordHash`/`verificationCode` hidden via `select: false`, nested `privacy` and `creatorProfile` | `backend/src/modules/users/user.model.js` |
| Users Router | Registers static routes (`/me`, `/me/privacy`, `/search`) **before** parameterized route (`/:id`); wires `requireAuth` / `optionalAuth` | `backend/src/modules/users/users.routes.js` |
| Users Controller | Reads identity from `req.user.id` (never `req.body`), parses `req.params.id` and `req.query`, returns JSON responses | `backend/src/modules/users/users.controller.js` |
| Users Service | Enforces server-side privacy stripping (`formatPublicProfile`), boolean allowlist validation (`ALLOWED_PRIVACY_KEYS`), search validation | `backend/src/modules/users/users.service.js` |
| Users Repository | Guards `findById` with `ObjectId.isValid`, performs dot-notation `$set` privacy updates, runs privacy-aware regex rider search | `backend/src/modules/users/users.repository.js` |
| Route Model | Mongoose schema for `routes`: GeoJSON `startPoint` (`2dsphere`), optional `path` (`LineString`), bounded embedded `viewpoints[]`, denormalized `latestStatus`/`lastReportDate`/`reportCount` | `backend/src/modules/routes/route.model.js` |
| Routes Repository | Ensures `2dsphere` index via `Route.init()`, executes `$near` 1 km duplicate detection, slug lookup, and `Route.create` | `backend/src/modules/routes/routes.repository.js` |
| Routes Service (partial) | Validates route payload, `[lng, lat]` coordinates, `viewpoints[]` cap (10), 1 km duplicate check (`409`), trusted-user auto-approval, slug generation | `backend/src/modules/routes/routes.services.js` |

## Pattern Overview

**Overall:** Backend **Modular Monolith** following a strict 5-part per-feature vertical slice: `Routes -> Controller -> Service -> Repository -> Model`.

**Key Characteristics:**
- **Strict Layer Separation:** Express `req`/`res` objects stay in `*.routes.js`, `*.controller.js`, and `auth.middleware.js`. Business rules and HTTP `statusCode` error annotations live in `*.service.js`. Mongoose queries stay exclusively in `*.repository.js`.
- **Feature-First Organization:** Every domain slice lives in its own folder under `backend/src/modules/<module>/` (`auth`, `users`, `routes`). Note `auth` intentionally shares `users`'s `User` model (`backend/src/modules/users/user.model.js`) rather than defining its own.
- **Identity-from-JWT Security Model:** Authenticated endpoints extract `req.user.id` from verified JWT claims in `backend/src/middlewares/auth.middleware.js`; user IDs from request bodies are never trusted.
- **GeoJSON Coordinate Contract:** Spatial fields in `backend/src/modules/routes/route.model.js` and `backend/src/modules/routes/routes.services.js` strictly enforce `[longitude, latitude]` order with `2dsphere` indexing on `startPoint`.
- **Server-Side Privacy Projection:** Public rider endpoints (`GET /api/users/:id`, `GET /api/users/search`) strip restricted fields in `backend/src/modules/users/users.service.js` and filter searchable fields inside `backend/src/modules/users/users.repository.js` so hidden attributes never leak via search matching.
- **Intentional Denormalization (Schema-Ready):** `route.model.js` embeds `latestStatus`, `lastReportDate`, and `reportCount` to support summary map pins without expensive joins once `ride_reports` is implemented.

## Layers

**Entry & Configuration Layer:**
- Purpose: Load environment variables, connect MongoDB Atlas, assemble Express middleware and top-level routers.
- Location: `backend/src/server.js`, `backend/src/app.js`, `backend/src/config/db.js`
- Contains: Server bootstrap, database connection, global middleware (`cors`, `express.json`), health check route.
- Depends on: Module routers (`auth.routes.js`, `users.routes.js`), `dotenv`, `express`, `cors`, `mongoose`.
- Used by: Node.js runtime (`npm start` / `npm run dev`).

**Middleware Layer:**
- Purpose: Enforce authentication and attach verified caller identity to `req.user`.
- Location: `backend/src/middlewares/auth.middleware.js`
- Contains: `extractBearerToken`, `requireAuth` (rejects unauthenticated/invalid tokens with `401`), `optionalAuth` (sets `req.user = null` for guests).
- Depends on: `jsonwebtoken`, `process.env.JWT_SECRET`.
- Used by: `backend/src/modules/users/users.routes.js` (and planned write/personalized routes such as `/api/routes`).

**Routing Layer (`*.routes.js`):**
- Purpose: Map HTTP methods and URL paths to middleware and controller functions; guarantee static route precedence over parameterized routes.
- Location: `backend/src/modules/auth/auth.routes.js`, `backend/src/modules/users/users.routes.js` (`routes.routes.js` not yet created)
- Contains: `express.Router()` instances.
- Depends on: Controllers and `auth.middleware.js`.
- Used by: `backend/src/app.js`.

**Controller Layer (`*.controller.js`):**
- Purpose: Extract HTTP inputs (`req.body`, `req.params`, `req.query`, `req.user`), perform lightweight request-shape checks, invoke services, and translate thrown errors into HTTP status codes.
- Location: `backend/src/modules/auth/auth.controller.js`, `backend/src/modules/users/users.controller.js` (`routes.controller.js` not yet created)
- Contains: Async Express handlers wrapped in `try/catch`.
- Depends on: Module services.
- Used by: Module routers.

**Service Layer (`*.service.js`):**
- Purpose: Own domain logic, validation, password hashing, JWT signing, privacy enforcement, allowlisting, and geospatial duplicate rules.
- Location: `backend/src/modules/auth/auth.service.js`, `backend/src/modules/users/users.service.js`, `backend/src/modules/routes/routes.services.js`
- Contains: Pure async business functions throwing `Error` instances enriched with `error.statusCode`.
- Depends on: Repositories, `bcryptjs`, `jsonwebtoken`.
- Used by: Module controllers.

**Repository Layer (`*.repository.js`):**
- Purpose: Encapsulate all Mongoose queries, ObjectId validation, regex escaping, field projections, and atomic update operators (`$set`).
- Location: `backend/src/modules/auth/auth.repository.js`, `backend/src/modules/users/users.repository.js`, `backend/src/modules/routes/routes.repository.js`
- Contains: Data-access functions returning Mongoose documents or `null`.
- Depends on: Mongoose models.
- Used by: Services (`routes.services.js` also reuses `usersRepository.findById`).

**Model Layer (`*.model.js`):**
- Purpose: Define MongoDB document schemas, validation constraints, defaults, field-visibility rules (`select: false`), and indexes (`unique`, `2dsphere`).
- Location: `backend/src/modules/users/user.model.js`, `backend/src/modules/routes/route.model.js`
- Contains: Mongoose `Schema` definitions and compiled models (`User`, `Route`).
- Depends on: `mongoose`.
- Used by: Repositories.

## Data Flow

### Primary Request Path: Authenticated Privacy Update (`PATCH /api/users/me/privacy`)

1. Client sends `PATCH /api/users/me/privacy` with `Authorization: Bearer <jwt>` and JSON body (e.g., `{ "showBike": false }`).
2. `backend/src/app.js:9` parses JSON body via `express.json()`, then routes `/api/users` to `backend/src/modules/users/users.routes.js`.
3. `backend/src/modules/users/users.routes.js:8` matches static route `/me/privacy` (registered above `/:id`) and runs `requireAuth` (`backend/src/middlewares/auth.middleware.js:12`).
4. `requireAuth` verifies the JWT signature and sets `req.user = { id: decoded.userId, role: decoded.role }` (returns `401` if missing/invalid).
5. `usersController.updatePrivacy` (`backend/src/modules/users/users.controller.js:13`) passes `req.user.id` and `req.body` to `usersService.updateMyPrivacy`.
6. `usersService.updateMyPrivacy` (`backend/src/modules/users/users.service.js:61`) filters keys through `ALLOWED_PRIVACY_KEYS`, verifies each value is a strict boolean, rejects empty/invalid patches with `400`, and calls `usersRepository.updatePrivacyById`.
7. `usersRepository.updatePrivacyById` (`backend/src/modules/users/users.repository.js:13`) converts keys into dot-notation (`privacy.<key>`) and executes `User.findByIdAndUpdate(userId, { $set: setFields }, { new: true, runValidators: true })` so untouched privacy toggles are preserved.
8. Service returns `formatOwnProfile(updatedUser)` (omitting `passwordHash` and `creatorProfile.verificationCode`); controller replies `200 OK` with `{ user: profile }`.

### Auth Flow: Registration & Login (`POST /api/auth/register`, `POST /api/auth/login`)

1. `backend/src/modules/auth/auth.routes.js:6-7` dispatches to `authController.register` or `authController.login` (no auth middleware).
2. `authController` validates required inputs (`name`/`email`/`password`, `password.length >= 6` on register; `email`/`password` on login).
3. `authService.registerRider` (`backend/src/modules/auth/auth.service.js:29`) checks uniqueness via `authRepository.findByEmail` (throws `409` if taken), hashes password with `bcrypt.genSalt(10)` + `bcrypt.hash`, creates user, signs JWT containing `{ userId, role }`, returns `201` `{ token, user }`.
4. `authService.loginRider` (`backend/src/modules/auth/auth.service.js:52`) calls `authRepository.findByEmailWithPassword` (explicitly selects `+passwordHash`), verifies hash via `bcrypt.compare`, throws `401` on either missing user or wrong password (prevents email enumeration), signs JWT, returns `200` `{ token, user }`.

### Privacy-Aware Public Profile & Search (`GET /api/users/:id`, `GET /api/users/search`)

1. `GET /api/users/search` matches **before** `GET /api/users/:id` (`backend/src/modules/users/users.routes.js:9-10`).
2. `usersRepository.searchPublicRiders` escapes regex metacharacters (`escapeRegex`), strips leading `@`, and enforces privacy inside the MongoDB query itself (private profiles or hidden `instagramHandle`/`homeRegion` cannot be discovered by probing those fields). Results sort by `{ isTrailScout: -1, trustScore: -1, createdAt: -1 }`, capped at `20`.
3. `GET /api/users/:id` runs `optionalAuth` so guests see `formatPublicProfile(user, null)`, while an authenticated owner viewing their own ID (`viewerId === user._id.toString()`) receives `formatOwnProfile(user)`. Non-ObjectId `:id` values short-circuit to `null` in `usersRepository.findById`, returning `404`.

### In-Progress Flow: Trail Creation (`routes.services.js` — not yet exposed over HTTP)

1. `routesService.createNewRoute(userId, payload)` (`backend/src/modules/routes/routes.services.js:46`) validates title, region, `[lng, lat]` `startPoint`, `difficulty`, `suitableVehicles`, optional `LineString` `path` (≥2 pairs), and bounded `viewpoints[]` (≤10).
2. Calls `routesRepository.findDuplicateWithinMeters(startPoint.coordinates, 1000)` which runs `await Route.init()` then a MongoDB `$near` query excluding `rejected` routes. Throws `409` with `error.existingRoute` if a trail already starts within 1 km.
3. Fetches creator via `usersRepository.findById(userId)` (cross-module repository reuse). Auto-sets `approvalStatus: 'approved'` if `admin`, `isTrailScout === true`, or `creatorProfile?.status === 'verified'`; otherwise sets `'pending'`.
4. Generates a unique lowercase slug (appends random 4-char base-36 suffix on collision), persists via `routesRepository.createRoute`, and returns `{ route, message }`.

**State Management:**
- Backend is stateless per request; authentication state is carried exclusively in signed JWT bearer tokens.
- Database connection state is held as a Mongoose process-wide singleton initialized once in `backend/src/server.js`.
- Planned client-side state (per `GEMINI.md` / `PROJECT_CONTEXT.md`): `SharedPreferences` for JWT and report drafts; `Room` (SQLite) for offline trail caching.

## Key Abstractions

**`error.statusCode` Service Exception Convention:**
- Purpose: Decouple domain error classification from Express `res` objects while allowing controllers to return accurate HTTP status codes.
- Examples: `backend/src/modules/auth/auth.service.js:32-34`, `backend/src/modules/users/users.service.js:55-57`, `backend/src/modules/routes/routes.services.js:61-63`
- Pattern: Services construct `new Error(msg)`, attach `error.statusCode = 400|401|404|409`, and throw; controllers execute `const status = error.statusCode || 500; return res.status(status).json({ message: ... })`.

**`requireAuth` / `optionalAuth` Guards:**
- Purpose: Standardize JWT extraction and caller identity across private, write, and owner-aware public endpoints.
- Examples: `backend/src/middlewares/auth.middleware.js`, `backend/src/modules/users/users.routes.js:7-10`
- Pattern: Both guards normalize valid tokens to `req.user = { id: decoded.userId, role: decoded.role }`. `requireAuth` fails closed (`401`); `optionalAuth` fails open (`req.user = null`).

**Allowlist + Dot-Notation Partial Update:**
- Purpose: Prevent Mass Assignment and avoid wiping sibling subdocument fields during partial `PATCH` updates.
- Examples: `backend/src/modules/users/users.service.js:3-9,61-82`, `backend/src/modules/users/users.repository.js:13-24`
- Pattern: Service accepts only keys listed in `ALLOWED_PRIVACY_KEYS` with strict `typeof === 'boolean'` checks; repository maps keys to `privacy.${key}` inside `$set`.

**GeoJSON Coordinate Guard & `2dsphere` Schema:**
- Purpose: Enforce `[longitude, latitude]` order and spatial bounds before hitting MongoDB geospatial indexes.
- Examples: `backend/src/modules/routes/route.model.js:17-28,74-96,132`, `backend/src/modules/routes/routes.services.js:14-27`
- Pattern: `isValidCoordinatePair` validates `Array` length 2, finite numbers, `-180 <= lng <= 180`, `-90 <= lat <= 90`.

**Privacy-Stripped Profile Projection:**
- Purpose: Prevent leaking sensitive or opted-out user attributes in API responses and prevent inference attacks via search queries.
- Examples: `backend/src/modules/users/users.service.js:11-50`, `backend/src/modules/users/users.repository.js:26-61`
- Pattern: Dual formatters (`formatOwnProfile` vs `formatPublicProfile`) plus query-time privacy predicates in MongoDB filters.

## Entry Points

**Backend HTTP Server:**
- Location: `backend/src/server.js`
- Triggers: `npm start` (`node src/server.js`) or `npm run dev` (`nodemon src/server.js`) from `backend/`
- Responsibilities: Load `.env` via `dotenv`, await `connectDB()`, listen on `process.env.PORT || 5000`.

**Express App Module:**
- Location: `backend/src/app.js`
- Triggers: Imported by `backend/src/server.js` (also importable standalone for future integration tests without starting a listener).
- Responsibilities: Attach global middleware, serve `GET /api/health`, mount `/api/auth` and `/api/users`.

**Android Client Entry Point:**
- Location: Not yet created (`android/` is empty).

## Architectural Constraints

- **Threading / Concurrency:** Single-threaded Node.js event loop (CommonJS, `"type": "commonjs"` in `backend/package.json`). All DB and bcrypt work is asynchronous (`async/await`). Future media upload pipeline (per `GEMINI.md`) must run `exifr` on in-memory `multer.memoryStorage()` buffers before Cloudinary upload.
- **Global State:** Mongoose default connection singleton initialized once in `backend/src/config/db.js`. Environment variables accessed directly via `process.env` (`PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`).
- **Route Ordering Constraint:** Static routes (`/me`, `/me/privacy`, `/search`) in `users.routes.js` must remain registered **above** `/:id`, otherwise Express matches literal strings as `:id`. Same rule applies when `routes.routes.js` is added (`/search` or similar above `/:slug`).
- **Circular Imports:** None currently. Dependency direction is strictly acyclic: `server -> app -> routes -> controller -> service -> repository -> model`. Cross-module imports are currently `auth.repository.js -> users/user.model.js` and `routes.services.js -> users/users.repository.js`.
- **Database Connection Ordering:** `server.js` awaits `connectDB()` before calling `app.listen()`, ensuring requests are not accepted before MongoDB Atlas connects.
- **Express 5 Runtime:** `backend/package.json` pins `express` `^5.3.0` and `mongoose` `^9.13.2` — Express 5 automatically forwards rejected async route promises to error middleware (though none is registered yet).
- **Package Entry Metadata Mismatch:** `backend/package.json` sets `"main": "index.js"`, which does not exist; scripts correctly point to `src/server.js`.

## Anti-Patterns

### Cross-Module Model Import in Repository

**What happens:** `backend/src/modules/auth/auth.repository.js:1` imports `User` directly from `../users/user.model`, bypassing `users.repository.js`.
**Why it's wrong:** Mildly couples `auth`'s data layer to `users`'s internal model file layout (acceptable for tightly paired auth/user tables, but inconsistent with `routes.services.js` calling `usersRepository.findById`).
**Do this instead:** Keep cross-module lookups routed through the owning module's repository (as `backend/src/modules/routes/routes.services.js:2` already does) or document `user.model.js` as a shared identity model.

### Repeated `Model.init()` Inside Hot Write Path

**What happens:** `backend/src/modules/routes/routes.repository.js:5` calls `await Route.init()` on every invocation of `findDuplicateWithinMeters`.
**Why it's wrong:** Calling `init()` per request adds unnecessary index-check overhead once indexes exist and blurs connection-startup concerns into repository queries.
**Do this instead:** Ensure indexes once during startup/migration (or leave `autoIndex` at startup) rather than calling `Route.init()` inside each create operation.

### Duplicated User DTO Formatter

**What happens:** `formatUser` in `backend/src/modules/auth/auth.service.js:13-27` and `formatOwnProfile` in `backend/src/modules/users/users.service.js:11-25` define identical projection objects independently.
**Why it's wrong:** Schema changes to `User` (e.g., adding a profile field or new privacy toggle) can drift between login/register responses and `GET /api/users/me`.
**Do this instead:** Reuse a shared formatter helper (e.g., export `formatOwnProfile` from `users.service.js` or a shared mapper) when adding new user fields.

### Single-Attempt Random Slug Collision Fallback

**What happens:** `generateUniqueSlug` in `backend/src/modules/routes/routes.services.js:37-44` checks `findBySlug(baseSlug)` once, and if taken, appends a single random 4-char suffix without checking whether the suffixed slug already exists.
**Why it's wrong:** A second collision (or concurrent creation of the same title) triggers a raw Mongoose duplicate-key (`E11000`) error surfaced as HTTP `500` instead of a clean retry or `409`.
**Do this instead:** Loop a bounded retry check or catch MongoDB error code `11000` in the controller/service layer.

### Unconstrained `cors()` Middleware

**What happens:** `backend/src/app.js:8` calls `app.use(cors())` with default permissive settings.
**Why it's wrong:** Acceptable during local development/USB testing, but allows any browser origin to call authenticated/public endpoints in production.
**Do this instead:** Keep `cors()` only for local dev or configure an environment-driven origin allowlist before public deployment.

### Missing Central Error Handler & Unforwarded Structured Error Fields

**What happens:** `backend/src/app.js` has no `(err, req, res, next)` error-handling middleware; every controller duplicates `try/catch` and only sends `{ message }`.
**Why it's wrong:** Malformed JSON bodies or unexpected Mongoose/Multer errors (like future 5 MB file limit errors) produce default Express HTML/text responses instead of consistent JSON, and extra error metadata like `error.existingRoute` (`backend/src/modules/routes/routes.services.js:148-153`) will be dropped unless each controller manually forwards it.
**Do this instead:** Add a terminal JSON error-handling middleware in `backend/src/app.js` and explicitly forward `existingRoute` in `routes.controller.js` for `409` duplicate-trail conflicts.

## Error Handling

**Strategy:** Service-thrown `Error` objects carrying numeric `error.statusCode`, caught per-handler in controllers via `try/catch`.

**Patterns:**
- **Validation errors (`400`):** Handled in `auth.controller.js` (missing fields, short password), `users.service.js` (non-boolean privacy key, empty patch, missing search query/region), and `routes.services.js` (title, region, coordinates, enums, viewpoint limit).
- **Auth failures (`401`):** Returned directly from `requireAuth` (`auth.middleware.js`) and thrown by `auth.service.js` with generic `'Invalid email or password'` message to avoid leaking account existence.
- **Not found (`404`):** `users.service.js` and `routes.services.js` throw `404` when repository returns `null` (including invalid ObjectIds guarded by `mongoose.Types.ObjectId.isValid` in `users.repository.js:4,9`).
- **Conflicts (`409`):** Duplicate email on registration (`auth.service.js:33`) and duplicate trail within 1 km (`routes.services.js:147`, attaching `error.existingRoute`).
- **Unhandled failures (`500`):** Fallback `error.statusCode || 500` in controllers; fatal DB startup errors log via `console.error` and call `process.exit(1)` in `backend/src/config/db.js:9`.
- **Direct access note:** `auth.service.js:24` and `users.service.js:22,45` read `user.creatorProfile.status` without optional chaining (unlike `routes.services.js:167`), relying on Mongoose schema defaults always populating `creatorProfile`.

## Cross-Cutting Concerns

**Logging:**
- Minimal `console.log` / `console.error` only in `backend/src/server.js:10` and `backend/src/config/db.js:6,9`. No structured logger (e.g., Pino/Winston) or HTTP request logger (e.g., Morgan) is installed.

**Validation:**
- Manual imperative checks inside controllers (`auth.controller.js`) and services (`users.service.js`, `routes.services.js`), backed by Mongoose schema validators (`required`, `enum`, `min`/`max`, `minlength`/`maxlength`, `trim`, `lowercase`) in `user.model.js` and `route.model.js`. No schema validation library (Zod/Joi/express-validator) is installed.
- Note: `users.repository.js:6` escapes regex metacharacters with `escapeRegex` before constructing `new RegExp(..., 'i')` to prevent regex injection/ReDoS on search input.

**Authentication:**
- Stateless JWT (`jsonwebtoken`) signed with `process.env.JWT_SECRET` and expiry `process.env.JWT_EXPIRES_IN || '7d'`.
- Password hashing via `bcryptjs` with 10 salt rounds (`auth.service.js:38-39`).
- Sensitive fields (`passwordHash`, `creatorProfile.verificationCode`) excluded by default via `select: false` in `backend/src/modules/users/user.model.js:18-22,64-68`.
- **Planned media & idempotency guardrails** (documented in `GEMINI.md` and `PROJECT_CONTEXT.md`, not yet implemented): `multer.memoryStorage()` (5 MB/file, max 3 files), RAM `exifr` check before Cloudinary upload, compensating `cloudinary.uploader.destroy(publicId)` on MongoDB failure, and unique `draftId` idempotency on `ride_reports`.

---

*Architecture analysis: 2026-12-28*
