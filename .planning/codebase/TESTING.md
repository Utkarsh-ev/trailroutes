---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
# Testing Patterns

**Analysis Date:** 2026-12-28

> **Current status:** No automated test framework, test runner, assertion library, mocking library, or test files exist yet in `backend/` or `android/`. Verification currently relies on manual vertical-slice PowerShell HTTP checks against the running Express server and (once `android/` is built) physical Android device testing over USB Debugging.

## Test Framework

**Runner:**
- Not configured.
- `backend/package.json` has no `test` script and only `nodemon` (`^3.1.14`) in `devDependencies`.
- No `jest.config.*`, `vitest.config.*`, `mocha` config, or Android Gradle test tasks exist.

**Assertion Library:**
- Not configured.

**Current Run Commands (Server + Manual Verification):**
```powershell
# Start backend in watch mode (from d:\Trail_Route\backend)
npm run dev

# Start backend without nodemon
npm start
```

**Planned / Optional Automated Test Commands:**
- Not detected in `backend/package.json` or `android/`.

## Test File Organization

**Location:**
- No test files (`*.test.*`, `*.spec.*`, `__tests__/`, `test/`, `tests/`, `android/app/src/test/`, `android/app/src/androidTest/`) currently exist in the repository.

**Current Module Surface Available to Verify:**
```
backend/src/
├── app.js                               # Exports Express app without listening (test-ready)
├── server.js                            # Loads dotenv, connects MongoDB, calls app.listen()
├── config/db.js                         # MongoDB Atlas connection helper
├── middlewares/auth.middleware.js       # requireAuth, optionalAuth
└── modules/
    ├── auth/
    │   ├── auth.routes.js               # POST /api/auth/register, POST /api/auth/login
    │   ├── auth.controller.js
    │   ├── auth.service.js
    │   └── auth.repository.js
    ├── users/
    │   ├── user.model.js
    │   ├── users.routes.js              # GET /me, PATCH /me/privacy, GET /search, GET /:id
    │   ├── users.controller.js
    │   ├── users.service.js
    │   └── users.repository.js
    └── routes/                          # In progress (not mounted in backend/src/app.js yet)
        ├── route.model.js
        ├── routes.repository.js
        └── routes.services.js
```

## Existing Verification Workflow

Per `GEMINI.md` (Section 4 — Viva-Safety & Execution Workflow), every completed vertical slice must end with **exact PowerShell / phone verification commands** covering both happy-path and edge/error cases:

1. **Files Created/Modified**
2. **Viva Summary** (max 5 bullets explaining *why* each design choice was made)
3. **Verification Commands** (happy path + edge/error cases)

### Backend Manual Verification Pattern (PowerShell)

Use `Invoke-RestMethod` against `http://localhost:5000` (example pattern matching the implemented endpoints):

```powershell
# 1. Health check (200 OK)
Invoke-RestMethod -Uri "http://localhost:5000/api/health" -Method Get

# 2. Register rider (201 Created) — happy path
$reg = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/register" -Method Post `
  -ContentType "application/json" `
  -Body '{"name":"Test Rider","email":"rider@example.com","password":"password123"}'
$token = $reg.token

# 3. Authenticated profile read (200 OK)
Invoke-RestMethod -Uri "http://localhost:5000/api/users/me" -Method Get `
  -Headers @{ Authorization = "Bearer $token" }

# 4. Partial privacy update (200 OK)
Invoke-RestMethod -Uri "http://localhost:5000/api/users/me/privacy" -Method Patch `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType "application/json" `
  -Body '{"showBike":false}'

# 5. Edge case: invalid ObjectId returns 404 (not 500 CastError)
try {
  Invoke-RestMethod -Uri "http://localhost:5000/api/users/not-a-valid-id" -Method Get
} catch {
  $_.Exception.Response.StatusCode.value__
}
```

### Android Verification Pattern (`PROJECT_CONTEXT.md`)

- **Target hardware:** Physical Android phone over USB Debugging.
- **Constraint:** No Android Emulator (8 GB RAM laptop constraint).
- **Status:** `android/` is currently empty; no instrumentation or unit tests exist yet.

## Test Structure & Testability Notes

**How Current Backend Code Supports Future Tests:**
- `backend/src/app.js` exports `app` separately from `backend/src/server.js`, allowing HTTP integration tests to import `app` without binding a live port or running `connectDB()`.
- Services (`auth.service.js`, `users.service.js`, `routes.services.js`) do not depend on Express `req`/`res`, so business logic can be unit-tested directly.
- Middlewares (`auth.middleware.js`) take plain `(req, res, next)` and can be exercised with minimal fake `req`/`res` objects and a spy `next`.

**Current Friction Points for Automated Testing:**
- Environment variables (`JWT_SECRET`, `JWT_EXPIRES_IN`, `MONGODB_URI`) are read directly from `process.env` inside `auth.middleware.js`, `auth.service.js`, and `config/db.js` with no injected config object; tests must set `process.env.JWT_SECRET` before invoking auth code.
- Repositories are imported directly via `require()` (no dependency injection), so unit testing services in isolation requires module mocking (e.g., `jest.mock(...)` or Node module mocking).
- Internal pure helpers are not exported: `isValidCoordinatePair` and `slugify` (`routes.services.js`), `escapeRegex` and `isValidObjectId` (`users.repository.js`), `extractBearerToken` (`auth.middleware.js`), `formatPublicProfile` (`users.service.js`). They are currently only testable indirectly through exported functions.
- `backend/src/modules/routes/routes.repository.js` calls `await Route.init()` inside `findDuplicateWithinMeters`; mocked repository/model tests must stub `Route.init` or run against a real/in-memory MongoDB instance.

## Mocking

**Framework:** Not detected.

**What to Mock (once a test runner is added):**
- Mongoose models / repositories when unit testing `auth.service.js`, `users.service.js`, and `routes.services.js`.
- External I/O introduced in Slice 3 (`cloudinary.uploader.upload` / `cloudinary.uploader.destroy`) and `exifr` parsing edge cases.
- `mongoose.connect` / `process.exit` if testing `backend/src/config/db.js`.

**What NOT to Mock:**
- `auth.middleware.js` JWT verification logic (sign real test tokens with a throwaway test `JWT_SECRET`).
- `users.service.js` privacy stripping (`formatPublicProfile`) and allowlist validation (`ALLOWED_PRIVACY_KEYS`).
- Geospatial `2dsphere` `$near` duplicate detection (`routes.repository.js#findDuplicateWithinMeters`) in integration tests — run against a real test database/cluster or in-memory MongoDB so `$near` and index creation are actually exercised.

## Fixtures and Factories

**Test Data:**
- Not detected (no fixture files, seed scripts, or factories exist in the repository).
- When adding test data, keep test emails/tokens synthetic and never reuse credentials or connection strings from `backend/.env`.

**Location:**
- Not detected.

## Coverage

**Requirements:** None enforced (no coverage tool or threshold configured).

**View Coverage:**
- Not configured.

## Test Types

**Unit Tests:**
- Not implemented. Highest-value candidates in existing code:
  - `backend/src/middlewares/auth.middleware.js`: `requireAuth` (missing header, non-`Bearer ` prefix, invalid/expired token -> `401`, valid token -> sets `req.user`) and `optionalAuth` (guest/invalid -> `req.user = null`, valid -> attaches `req.user`).
  - `backend/src/modules/users/users.service.js`: `updateMyPrivacy` (rejects non-boolean values, empty payload, ignores unknown keys to prevent Mass Assignment), `getPublicProfile` (owner vs viewer, `isPrivate: true`, individual `show*` toggles), `searchRiders` (empty `q` and `region` -> `400`).
  - `backend/src/modules/routes/routes.services.js`: `createNewRoute` (title length, missing region, `[lng, lat]` bounds, invalid `difficulty`/`suitableVehicles`, `LineString` with `< 2` points, `viewpoints > 10`, `409` duplicate with `existingRoute`, auto-approve for `admin`/`isTrailScout`/`verified` vs `pending` for regular rider).

**Integration Tests:**
- Not implemented. Highest-value scenarios against `backend/src/app.js` + MongoDB:
  - `GET /api/health` returns `200` with `{ status: 'ok', service: 'TrailRoutes API', timestamp }`.
  - `POST /api/auth/register` (`201`, `400`, `409` duplicate email) and `POST /api/auth/login` (`200`, `400`, `401`) never expose `passwordHash` or `verificationCode`.
  - `GET /api/users/me` and `GET /api/users/search` are not shadowed by `GET /api/users/:id` (route precedence check).
  - `PATCH /api/users/me/privacy` performs partial `$set` updates without resetting untouched flags.
  - `GET /api/users/search` escapes regex metacharacters (`.*+?^${}()|[]\`) and excludes private/hidden `instagramHandle` and `homeRegion` matches.
  - `GET /api/users/:id` returns `404` for malformed ObjectIds (no `500 CastError`).

**E2E Tests:**
- Not used. Planned manual end-to-end checks run from a physical Android device over USB Debugging against the deployed/local backend.

## Common Edge Cases to Cover in Every Slice

- Missing/malformed `Authorization` header (expect `401` on `requireAuth`, guest access with `req.user = null` on `optionalAuth`).
- Malformed MongoDB ObjectId params (expect `404` via `ObjectId.isValid()`, never `500`).
- Unknown extra body properties (must be ignored via allowlists — no Mass Assignment).
- `[latitude, longitude]` swapped coordinates (must reject `lat > 90` or `lat < -90`; strictly `[longitude, latitude]`).
- Duplicate resources (`409` on duplicate email in `auth.service.js`, `409` on trail within 1 km in `routes.services.js`).

---

*Testing analysis: 2026-12-28*
