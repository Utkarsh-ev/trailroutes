---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
# Codebase Structure

**Analysis Date:** 2026-12-28

## Directory Layout

```text
Trail_Route/
├── .gitignore                          # Excludes .env, node_modules, Android/Gradle builds, OS files
├── GEMINI.md                           # Workspace architecture rules, repo state, and viva workflow
├── PROJECT_CONTEXT.md                  # Locked stack, DB collections, and learning guardrails
├── README.md                           # Minimal 3-line project overview
├── .planning/
│   └── codebase/                       # GSD codebase analysis docs (ARCHITECTURE.md, STRUCTURE.md, ...)
├── android/                            # EMPTY placeholder directory for planned Kotlin/XML client
└── backend/
    ├── .env                            # Local environment secrets (gitignored — existence noted only)
    ├── package.json                    # Backend manifest, scripts, and runtime dependencies
    ├── package-lock.json               # Locked npm dependency tree
    ├── node_modules/                   # Installed packages (gitignored — excluded from mapping)
    └── src/
        ├── server.js                   # Process entry point (dotenv → MongoDB connect → HTTP listen)
        ├── app.js                      # Express 5 app setup, /api/health, module router mounts
        ├── config/
        │   └── db.js                   # Mongoose Atlas connection helper
        ├── middlewares/
        │   └── auth.middleware.js      # JWT bearer guards (requireAuth, optionalAuth)
        └── modules/
            ├── auth/                   # IMPLEMENTED — /api/auth
            │   ├── auth.routes.js      # POST /register, POST /login
            │   ├── auth.controller.js  # Request validation & HTTP status mapping
            │   ├── auth.service.js     # bcrypt hashing, JWT signing, register/login logic
            │   └── auth.repository.js  # User lookups & creation for auth flows
            ├── users/                  # IMPLEMENTED — /api/users
            │   ├── user.model.js       # Mongoose User schema (privacy, creatorProfile, indexes)
            │   ├── users.routes.js     # /me, /me/privacy, /search, /:id (static above param)
            │   ├── users.controller.js # HTTP handlers reading req.user.id, req.params, req.query
            │   ├── users.service.js    # Privacy allowlist, public/own profile formatters, search
            │   └── users.repository.js # ObjectId guard, $set dot-notation updates, regex search
            └── routes/                 # IN PROGRESS — NOT yet mounted in app.js
                ├── route.model.js      # Mongoose Route schema (2dsphere startPoint, LineString path)
                ├── routes.repository.js # 1 km $near duplicate check, slug lookup, Route.create
                └── routes.services.js  # Trail creation validation, duplicate check, auto-approval
```

## Directory Purposes

**Root (`/`):**
- Purpose: Monorepo root holding shared project documentation, AI guardrails, and `.gitignore`.
- Contains: Markdown context docs (`README.md`, `GEMINI.md`, `PROJECT_CONTEXT.md`), `.gitignore`, `.planning/`, `backend/`, `android/`.
- Key files: `GEMINI.md` (authoritative rules & slice status), `PROJECT_CONTEXT.md` (locked stack & collection blueprint), `.gitignore`.

**`backend/`:**
- Purpose: Node.js + Express 5 + Mongoose REST API service.
- Contains: Package manifest (`package.json`), lockfile (`package-lock.json`), local `.env` (untracked/ignored), `src/` source tree.
- Key files: `backend/package.json`, `backend/package-lock.json` (`backend/.env` present — never read or commit).

**`backend/src/config/`:**
- Purpose: Infrastructure initialization helpers decoupled from request handling.
- Contains: Database connection logic.
- Key files: `backend/src/config/db.js`.

**`backend/src/middlewares/`:**
- Purpose: Shared Express middleware reused across multiple domain modules.
- Contains: JWT authentication guards.
- Key files: `backend/src/middlewares/auth.middleware.js`.

**`backend/src/modules/`:**
- Purpose: Domain-driven modular monolith slices. Each subdirectory owns one resource/feature following `routes -> controller -> service -> repository -> model`.
- Contains:
  - `auth/` (implemented — uses `users/user.model.js`)
  - `users/` (implemented — full 5-file slice)
  - `routes/` (in progress — has `route.model.js`, `routes.repository.js`, `routes.services.js`; missing `routes.controller.js` and `routes.routes.js`)
- Key files: `backend/src/modules/auth/auth.routes.js`, `backend/src/modules/users/users.routes.js`, `backend/src/modules/routes/route.model.js`.

**`android/`:**
- Purpose: Reserved root for the planned native Android application (Kotlin + XML + ViewBinding + MVVM + MapLibre Native SDK `13.6.1` + Room + Retrofit + SharedPreferences).
- Contains: **Nothing currently** (empty directory; no Gradle project, `build.gradle`, `AndroidManifest.xml`, or source files exist yet).

## Key File Locations

**Entry Points:**
- `backend/src/server.js`: Main executable entry point invoked by `npm start` and `npm run dev` (connects DB then starts HTTP listener).
- `backend/src/app.js`: Express application definition (mounts middleware, `/api/health`, `/api/auth`, `/api/users`; will also mount `/api/routes`).

**Configuration:**
- `backend/package.json`: Dependencies (`express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`), devDependencies (`nodemon`), npm scripts (`start`, `dev`). Note `"main"` still reads `"index.js"` (unused).
- `backend/src/config/db.js`: MongoDB Atlas connection via `process.env.MONGODB_URI`.
- `backend/.env`: Local secret configuration (gitignored; existence noted only).
- `.gitignore`: Protects `.env`, `backend/node_modules/`, and Android/Gradle build artifacts.

**Core Logic (Implemented):**
- `backend/src/middlewares/auth.middleware.js`: `requireAuth` and `optionalAuth` JWT verification middleware.
- `backend/src/modules/auth/auth.routes.js`: Public auth endpoints (`POST /register`, `POST /login`).
- `backend/src/modules/auth/auth.controller.js`: Registration/login input checks and HTTP responses.
- `backend/src/modules/auth/auth.service.js`: Password hashing (`bcryptjs`), JWT token signing, conflict/auth error throwing.
- `backend/src/modules/auth/auth.repository.js`: Email-based `User` queries including `+passwordHash` opt-in.
- `backend/src/modules/users/user.model.js`: `User` Mongoose schema with `privacy` toggles and `creatorProfile`.
- `backend/src/modules/users/users.routes.js`: Protected and public rider endpoints (`GET /me`, `PATCH /me/privacy`, `GET /search`, `GET /:id`).
- `backend/src/modules/users/users.controller.js`: Rider HTTP handlers reading identity strictly from `req.user.id`.
- `backend/src/modules/users/users.service.js`: Privacy allowlist validation and server-side field stripping.
- `backend/src/modules/users/users.repository.js`: Safe `ObjectId` lookup, dot-notation `$set` updates, and privacy-filtered regex search.

**Core Logic (In Progress — Not Mounted):**
- `backend/src/modules/routes/route.model.js`: `Route` schema with `2dsphere` `startPoint`, optional `LineString` `path`, bounded `viewpoints[]`, and denormalized report counters.
- `backend/src/modules/routes/routes.repository.js`: 1 km `$near` geospatial duplicate check, slug check, and route creation.
- `backend/src/modules/routes/routes.services.js`: Route validation, duplicate conflict detection (`409`), trusted-user auto-approval, slug generation.

**Testing:**
- **Not detected.** No test directory, no `*.test.*` / `*.spec.*` files, no test runner configured in `backend/package.json`. Verification is currently manual (PowerShell/HTTP requests against running server).

## Naming Conventions

**Files:**
- Module layer files use `<plural-module>.<layer>.js` (lowercase, dot-separated):
  - `auth.routes.js`, `auth.controller.js`, `auth.service.js`, `auth.repository.js`
  - `users.routes.js`, `users.controller.js`, `users.service.js`, `users.repository.js`
  - `routes.repository.js`
- **Observed inconsistency:** `backend/src/modules/routes/routes.services.js` uses plural `services` instead of singular `service` (unlike `auth.service.js` and `users.service.js`). Match the dominant singular convention (`<module>.service.js`) for new modules, and standardize `routes.services.js` if desired when wiring `routes.controller.js`.
- Model files use `<singular-entity>.model.js`:
  - `user.model.js`, `route.model.js`
- Shared middleware uses `<concern>.middleware.js`:
  - `auth.middleware.js`
- Config files use short lowercase names:
  - `db.js`

**Directories:**
- Lowercase, plural for domain module collections and infrastructure buckets: `modules/`, `middlewares/`, `config/`, `users/`, `routes/`, `auth/`.
- Top-level monorepo workspaces: lowercase `backend/`, `android/`.

**Code Identifiers (Observed):**
- Functions & variables: `camelCase` (`requireAuth`, `updatePrivacyById`, `findDuplicateWithinMeters`, `isValidCoordinatePair`).
- Constants / allowlists: `UPPER_SNAKE_CASE` (`ALLOWED_PRIVACY_KEYS`, `ALLOWED_DIFFICULTIES`, `ALLOWED_VEHICLES`, `MAX_VIEWPOINTS`, `PORT`).
- Mongoose Models: `PascalCase` singular (`User`, `Route`); schemas: `camelCase` (`userSchema`, `routeSchema`, `viewpointSchema`).
- Module exports: CommonJS `module.exports = { ... }` object exports for layered files; default single-value export for `app.js`, `db.js`, and Mongoose models (`user.model.js`, `route.model.js`).

## Where to Add New Code

**Finish the In-Progress `routes` Module:**
- Controller: `backend/src/modules/routes/routes.controller.js` (consume `routes.services.js`, handle `error.statusCode` and forward `error.existingRoute` on `409`).
- Router: `backend/src/modules/routes/routes.routes.js` (keep static routes like `/`, `/search`, `/nearby` **above** `/:slug`; apply `requireAuth` on write routes).
- Mount router: add `app.use('/api/routes', routesRoutes);` in `backend/src/app.js`.
- Note: check import path against `routes.services.js` (plural) unless renamed to `routes.service.js`.

**New Backend Domain Module (e.g., `groups`, `ride_reports`, `report_votes`):**
- Create directory: `backend/src/modules/<module>/`
- Create vertical slice files (in layer order):
  1. `backend/src/modules/<module>/<entity>.model.js` (Mongoose schema + indexes)
  2. `backend/src/modules/<module>/<module>.repository.js` (DB queries only, guard IDs with `mongoose.Types.ObjectId.isValid()`)
  3. `backend/src/modules/<module>/<module>.service.js` (business rules, allowlists, throw errors with `error.statusCode`)
  4. `backend/src/modules/<module>/<module>.controller.js` (read `req.user.id`, call service, send JSON)
  5. `backend/src/modules/<module>/<module>.routes.js` (static routes above parameterized routes, wire `requireAuth`/`optionalAuth`)
- Mount in `backend/src/app.js` under `/api/<module>`.
- Planned packages for Slice 3 (`ride_reports` photos): install `multer`, `exifr`, `cloudinary` in `backend/package.json`.

**Shared Backend Middleware & Config:**
- Cross-cutting Express middleware (e.g., error handler, multer upload config): `backend/src/middlewares/<name>.middleware.js`
- External service clients (e.g., Cloudinary config): `backend/src/config/<service>.js`

**New Native Android Client (when initialized):**
- Initialize Android Studio project inside `android/` (`settings.gradle(.kts)`, `build.gradle(.kts)`, `app/`).
- Follow locked stack from `GEMINI.md` / `PROJECT_CONTEXT.md`: Kotlin + XML Layouts with ViewBinding, MVVM (`View -> ViewModel -> Repository`), Retrofit + Coroutines, MapLibre Native SDK (`13.6.1`), Room, SharedPreferences.

**Automated Tests (when added):**
- Backend tests: create `backend/tests/` or co-locate `*.test.js` next to modules under `backend/src/modules/<module>/` and add a `"test"` script in `backend/package.json`.

## Special Directories

**`backend/node_modules/`:**
- Purpose: Installed npm dependencies for the backend.
- Generated: Yes (`npm install`).
- Committed: No (ignored by `.gitignore`).

**`.planning/codebase/`:**
- Purpose: GSD codebase mapping documentation consumed by planning/execution workflows.
- Generated: Yes (by `gsd-codebase-mapper`).
- Committed: Controlled by orchestrator/user workflow.

**`android/`:**
- Purpose: Empty reserved directory for the upcoming native Android app; `.gitignore` already contains rules for `android/.gradle/`, `android/build/`, `android/app/build/`, `android/local.properties`, and `android/.idea/`.
- Generated: No.
- Committed: Currently empty (Git tracks directories only once files are added inside).

**`.git/`:**
- Purpose: Git repository metadata and commit history (current committed tip: `5b4d227`; uncommitted local changes exist in `backend/src/modules/users/*` and untracked `backend/src/modules/routes/` + `GEMINI.md`).
- Generated: Yes (by Git).
- Committed: N/A.

## Planned Collection-to-Module Mapping

For quick navigation between the locked schema blueprint (`PROJECT_CONTEXT.md`) and repo folders:

| MongoDB Collection | Status | Target Folder |
|--------------------|--------|---------------|
| `users` | Implemented | `backend/src/modules/users/` (shared with `backend/src/modules/auth/`) |
| `routes` | In Progress | `backend/src/modules/routes/` |
| `groups` | Planned | `backend/src/modules/groups/` (does not exist yet) |
| `ride_reports` | Planned | `backend/src/modules/ride_reports/` or `rideReports/` (does not exist yet) |
| `report_votes` | Planned | `backend/src/modules/report_votes/` or co-located with reports (does not exist yet) |

---

*Structure analysis: 2026-12-28*
