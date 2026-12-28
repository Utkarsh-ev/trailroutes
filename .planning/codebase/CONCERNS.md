---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
# Codebase Concerns

**Analysis Date:** 2026-12-28

## Tech Debt

**Incomplete & Unmounted `routes` Module:**
- Issue: `backend/src/modules/routes/` is partially implemented and not wired into Express. `routes.controller.js` and `routes.routes.js` do not exist, and `/api/routes` is not mounted in `backend/src/app.js`. The service file is also misnamed `backend/src/modules/routes/routes.services.js` (plural), breaking the singular naming convention used by `backend/src/modules/auth/auth.service.js`, `backend/src/modules/users/users.service.js`, and documented in `GEMINI.md`.
- Files: `backend/src/modules/routes/routes.services.js`, `backend/src/modules/routes/routes.repository.js`, `backend/src/modules/routes/route.model.js`, `backend/src/app.js`
- Impact: Route creation cannot be called over HTTP yet, and read endpoints (`GET /api/routes`, `GET /api/routes/:slug`, map-pin summary, admin approval) do not exist.
- Fix approach: Rename `routes.services.js` to `routes.service.js`, add read/list/slug methods to `routes.repository.js` and `routes.service.js`, create `routes.controller.js` (forwarding `error.existingRoute` on `409`) and `routes.routes.js`, and mount `/api/routes` in `backend/src/app.js`.

**No Global Error Handler or 404 Handler:**
- Issue: `backend/src/app.js` registers no 404 catch-all route and no Express error-handling middleware `(err, req, res, next)`. Every controller repeats identical `try/catch` boilerplate returning `error.statusCode || 500`.
- Files: `backend/src/app.js`, `backend/src/modules/auth/auth.controller.js`, `backend/src/modules/users/users.controller.js`
- Impact: Malformed JSON bodies hit `express.json()` and fall through to Express's default HTML error handler (leaking stack traces outside production). Mongoose `ValidationError`, `CastError`, and MongoDB duplicate-key (`11000`) errors lack `error.statusCode` and return HTTP `500` instead of `400`/`409`.
- Fix approach: Add a centralized JSON error handler in `backend/src/app.js` that maps `SyntaxError` (bad JSON), Mongoose `ValidationError`, `CastError`, and code `11000` to proper 4xx responses, hides unexpected `500` messages in production, and adds a JSON 404 handler.

**Duplicated User Profile Serialization:**
- Issue: `formatUser` in `backend/src/modules/auth/auth.service.js` (lines 13–26) duplicates `formatOwnProfile` in `backend/src/modules/users/users.service.js` (lines 11–24) verbatim.
- Files: `backend/src/modules/auth/auth.service.js`, `backend/src/modules/users/users.service.js`
- Impact: Adding or modifying a user field risks response drift between `/api/auth/*` and `/api/users/me`.
- Fix approach: Export `formatOwnProfile` from a shared mapper or `backend/src/modules/users/users.service.js` and reuse it in `auth.service.js`.

**Stale Project Docs & Uncommitted Working Tree:**
- Issue: `PROJECT_CONTEXT.md` still reports progress as "Step 5 — Manual Git/GitHub Monorepo Setup & Backend Health Check", while `git log` already includes MongoDB Atlas connection, `auth`, and `users` commits. `GEMINI.md` says only `route.model.js` and `routes.repository.js` exist, omitting the untracked `routes.services.js`. Additionally, `users` module files (`users.controller.js`, `users.repository.js`, `users.routes.js`, `users.service.js`) have 74 uncommitted insertions, and `GEMINI.md` and `backend/src/modules/routes/` are untracked.
- Files: `PROJECT_CONTEXT.md`, `GEMINI.md`, `backend/src/modules/users/users.controller.js`, `backend/src/modules/users/users.repository.js`, `backend/src/modules/users/users.routes.js`, `backend/src/modules/users/users.service.js`
- Impact: Downstream planning/AI sessions can make wrong assumptions about completed vs. in-progress work, and uncommitted work risks accidental loss.
- Fix approach: Commit the completed `users` search slice and update `PROJECT_CONTEXT.md` and `GEMINI.md` after finishing the `routes` slice.

**Package Entry-Point & Tooling Gaps:**
- Issue: `backend/package.json` sets `"main": "index.js"`, which does not exist (actual entry is `src/server.js`). There are no `test`, `lint`, `format`, or `engines` fields, and no ESLint, Prettier, `.editorconfig`, or `.github/workflows/` CI files exist. Source files use CRLF endings and frequently omit trailing newlines.
- Files: `backend/package.json`
- Impact: No automated checks catch syntax bugs, style drift, or regressions before pushing.
- Fix approach: Update `"main": "src/server.js"`, add an `"engines"` constraint for Node.js, and configure ESLint + Prettier + a test runner.

## Known Bugs

**Missing/Non-Object Body & Non-String Field Crashes (HTTP 500):**
- Symptoms: Sending requests without a JSON body/`Content-Type: application/json`, sending `null`, or passing non-string types (e.g., numbers, objects, arrays) for string fields returns HTTP `500` with raw `TypeError` messages instead of `400`.
- Files: `backend/src/modules/auth/auth.controller.js` (lines 5, 31), `backend/src/modules/auth/auth.repository.js` (lines 4, 8), `backend/src/modules/users/users.service.js` (line 62), `backend/src/modules/routes/routes.services.js` (lines 46, 60, 66, 120, 125)
- Trigger:
  - `POST /api/auth/register` or `/login` with no body (`req.body` is `undefined` in Express 5) or `{ "email": { "$gt": "" }, "password": "secret" }`.
  - `PATCH /api/users/me/privacy` with JSON `null` (`null` bypasses the `payload = {}` default parameter, so `key in payload` throws).
  - `createNewRoute` with `payload` as `null`/`undefined`, non-string `title`/`region`, `viewpoints: [null]`, or whitespace-only `viewpoint.name` (`"   "` passes `!vp.name` and fails Mongoose validation).
- Workaround: Always send well-formed JSON objects with strict string types. Add type guards (`typeof x === 'string'`, plain-object check) or a schema validator before calling service methods.

**Unvalidated Route Fields Leak Mongoose Errors as 500:**
- Symptoms: `createNewRoute` in `backend/src/modules/routes/routes.services.js` does not validate `distanceKm` (`min: 0.1, max: 2000`), `title` (`maxlength: 100`), `description` (`maxlength: 1000`), `region` (`maxlength: 80`), `viewpoint.name` (`maxlength: 80`), `viewpoint.note` (`maxlength: 200`), or deduplicate `suitableVehicles`.
- Files: `backend/src/modules/routes/routes.services.js` (lines 46–185), `backend/src/modules/routes/route.model.js` (lines 3–129)
- Trigger: Submitting `distanceKm: -5`, `distanceKm: "abc"`, or strings exceeding schema `maxlength`.
- Workaround: None until service-layer validation and global `ValidationError`/`CastError` mapping are added.

**Private Riders Still Appear in `/api/users/search` Name Queries:**
- Symptoms: Searching by `q` returns riders whose `privacy.isPrivate` is `true` whenever `name` matches the regex. While `formatPublicProfile` strips `bikeModel`, `homeRegion`, and `instagramHandle`, it still exposes the private user's `id`, `name`, `trustScore`, `isTrailScout`, and `creatorProfile.status`.
- Files: `backend/src/modules/users/users.repository.js` (lines 33–41), `backend/src/modules/users/users.service.js` (lines 34–47)
- Trigger: Call `GET /api/users/search?q=<name>` for a user with `privacy.isPrivate: true`.
- Workaround: Decide explicitly whether private accounts should be hidden from search entirely (add `'privacy.isPrivate': { $ne: true }` to the outer filter in `searchPublicRiders`) and whether `creatorProfile.status` should be masked when `isPrivate` is `true`.

**Non-Atomic Check-Then-Insert Race Conditions:**
- Symptoms:
  - Two concurrent `POST /api/auth/register` requests with the same email can both pass `findByEmail` and fail on the unique index with code `11000` (returning `500` instead of `409`).
  - Two concurrent route creations at the same coordinates can both pass `findDuplicateWithinMeters` (`$near`, 1 km) and create duplicate canonical routes.
  - `generateUniqueSlug` checks `findBySlug` only for the base slug; when appending a 4-char `Math.random().toString(36).slice(2, 6)` suffix, it never checks for collisions or retries on error `11000`. Non-ASCII/emoji titles slugify to `''` and fall back to `'trail'`, amplifying collisions.
- Files: `backend/src/modules/auth/auth.service.js` (lines 30–46), `backend/src/modules/routes/routes.services.js` (lines 37–44, 139–170)
- Trigger: Simultaneous requests or titles producing identical slugs.
- Workaround: Handle MongoDB error `11000` cleanly (`409` for duplicate email; retry loop with stronger suffix for slugs) and consider a geohash/cell uniqueness strategy or admin deduplication for near-simultaneous route pins.

**Pending Routes Can Block Legitimate Trails Within 1 km:**
- Symptoms: `findDuplicateWithinMeters` filters `approvalStatus: { $ne: 'rejected' }`, which includes unreviewed `pending` routes. Any user can submit a fake trail pin that blocks legitimate riders from adding a canonical route within 1 km until rejected.
- Files: `backend/src/modules/routes/routes.repository.js` (lines 7–18)
- Trigger: Create a `pending` route near a real trailhead, then attempt to create the real route within 1000 m.
- Workaround: Restrict duplicate blocking to `approved` routes (or own `pending` submissions) and flag overlapping `pending` routes for moderator review instead.

## Security Considerations

**Missing Startup Environment Validation & `.env.example`:**
- Risk: `backend/src/server.js` and `backend/src/config/db.js` start without verifying required environment variables (`MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`). Missing `JWT_SECRET` allows the server to boot and fail only during auth requests. No `.env.example` exists (only `.gitignore`d `backend/.env`), raising setup error risk.
- Files: `backend/src/server.js`, `backend/src/config/db.js`, `backend/src/middlewares/auth.middleware.js`, `backend/src/modules/auth/auth.service.js`, `.gitignore`
- Current mitigation: `backend/.env` is excluded by `.gitignore`, and `connectDB` exits (`process.exit(1)`) if MongoDB connection fails.
- Recommendations: Validate required env vars at boot in `server.js` (fail fast if `MONGODB_URI` or `JWT_SECRET` is absent/weak) and commit a secret-free `backend/.env.example`.

**No Rate Limiting, Security Headers, or Restricted CORS:**
- Risk: `backend/src/app.js` uses open `app.use(cors())` (wildcard `*`), no `helmet` headers, and no rate limiting on `/api/auth/login`, `/api/auth/register`, `/api/users/search`, or upcoming write/upload endpoints. Susceptible to credential stuffing, spam accounts, and user enumeration.
- Files: `backend/src/app.js`, `backend/src/modules/auth/auth.routes.js`, `backend/src/modules/users/users.routes.js`
- Current mitigation: None.
- Recommendations: Add `helmet`, explicit `cors` origin allowlist (env-configured, allowing native client requests with no `Origin`), and `express-rate-limit` (stricter limits on `/api/auth/*`).

**JWT Verification Hardening & Lack of Revocation:**
- Risk: `jwt.verify` in `backend/src/middlewares/auth.middleware.js` does not specify `algorithms: ['HS256']`. Tokens are stateless with a default `7d` TTL and are never checked against the database, so deleted/banned users or demoted admins keep valid access until token expiry.
- Files: `backend/src/middlewares/auth.middleware.js` (lines 20, 41), `backend/src/modules/auth/auth.service.js` (lines 5–11)
- Current mitigation: Token signature and expiry are verified; `req.user` derives solely from verified JWT payload (`decoded.userId`, `decoded.role`), never `req.body`.
- Recommendations: Pass `{ algorithms: ['HS256'] }` to `jwt.verify`, add a `tokenVersion` or `isActive` check when introducing account suspension/moderation, and document logout/rotation expectations.

**Raw Error Message Leakage in HTTP 500 Responses:**
- Risk: Controllers return `error.message` directly even when `error.statusCode` is unset (`500`), exposing internal Mongoose/MongoDB error strings (index names, field paths, driver errors) to callers.
- Files: `backend/src/modules/auth/auth.controller.js` (lines 25, 41), `backend/src/modules/users/users.controller.js` (lines 9, 19, 30, 41)
- Current mitigation: None (`passwordHash` and `verificationCode` are protected by `select: false` in `backend/src/modules/users/user.model.js`).
- Recommendations: In a global error handler, return generic messages for unexpected `500` errors while logging details server-side.

**Weak Input Constraints on User Model:**
- Risk: `user.model.js` has no email format validation, no `maxlength` on `name`, `bikeModel`, `homeRegion`, or `creatorProfile.instagramHandle`, and `auth.controller.js` allows any password >= 6 chars (without capping at 72 bytes, where `bcrypt`/`bcryptjs` silently truncates). Also, `creatorProfile.instagramHandle` has a non-unique index (`index: true`), allowing duplicate claims.
- Files: `backend/src/modules/users/user.model.js`, `backend/src/modules/auth/auth.controller.js` (lines 10–12)
- Current mitigation: Registration allowlists fields to prevent Mass Assignment (`role`, `isTrailScout`, `trustScore`, `creatorProfile` cannot be set by clients).
- Recommendations: Add email format validation, sensible `maxlength` bounds on profile fields, password max length (72 bytes), and enforce uniqueness for non-empty verified `instagramHandle` values.

## Performance Bottlenecks

**`Route.init()` Called on Every Duplicate Check:**
- Problem: `findDuplicateWithinMeters` runs `await Route.init()` on every invocation.
- Files: `backend/src/modules/routes/routes.repository.js` (line 5)
- Cause: Defensive guarantee that the `2dsphere` index exists before executing `$near`.
- Improvement path: Run index initialization once during server startup (after `connectDB()` in `backend/src/server.js`) instead of per request.

**Unanchored Regex Search on Users Collection:**
- Problem: `searchPublicRiders` builds unanchored case-insensitive regexes (`new RegExp(escapeRegex(...), 'i')`) on `name`, `creatorProfile.instagramHandle`, and `homeRegion`.
- Files: `backend/src/modules/users/users.repository.js` (lines 29–52)
- Cause: Substring matching with `/i` cannot use standard B-tree indexes efficiently and degrades to collection scans as `users` grows.
- Improvement path: Add a MongoDB text index or prefix-anchored regexes (`^...`) with normalized lowercase fields, plus a small minimum query length (e.g., 2 chars) to avoid broad scans.

**Missing Indexes on `routes` Collection:**
- Problem: `route.model.js` indexes `startPoint: '2dsphere'`, `approvalStatus: 1`, `region: 1`, and unique `slug`, but lacks indexes on `createdBy`, `latestStatus`, or compound indexes matching upcoming queries (e.g., `{ approvalStatus: 1, region: 1 }` and `{ approvalStatus: 1, startPoint: '2dsphere' }`).
- Files: `backend/src/modules/routes/route.model.js` (lines 132–134)
- Cause: Read queries (`GET /api/routes`, bounding-box map pins, "my trails") are not implemented yet.
- Improvement path: Define compound indexes alongside the read endpoints and verify query plans with `.explain('executionStats')`.

## Fragile Areas

**GeoJSON Coordinate Order & Missing Schema-Level Validators:**
- Files: `backend/src/modules/routes/route.model.js` (lines 17–28, 76–97), `backend/src/modules/routes/routes.services.js` (lines 14–27)
- Why fragile: MongoDB `2dsphere` requires strictly `[longitude, latitude]`. Coordinate bounds and tuple-length checks exist only in `routes.services.js`, not in `route.model.js`. Any future seed script, migration, or import that writes directly via Mongoose can silently swap `[lat, lng]` or store malformed GeoJSON (`path.type: 'LineString'` without coordinates), causing runtime `Can't extract geo keys` errors.
- Safe modification: Add Mongoose schema validators for `[lng, lat]` pairs (and `LineString` min length 2, `viewpoints` max 10) on `route.model.js` in addition to service validation.
- Test coverage: None.

**No Graceful Shutdown or Process Error Handlers:**
- Files: `backend/src/server.js`, `backend/src/config/db.js`
- Why fragile: `server.js` does not handle `SIGINT`/`SIGTERM`, `unhandledRejection`, or `uncaughtException`, so deployments or restarts drop in-flight requests and leave MongoDB sockets unclosed. `connectDB` immediately calls `process.exit(1)` on transient Atlas connection blips.
- Safe modification: Capture the `app.listen(...)` server instance, register signal handlers to close HTTP and Mongoose cleanly, and log fatal errors before exiting.
- Test coverage: None.

**Cross-Module Repository Import:**
- Files: `backend/src/modules/routes/routes.services.js` (line 2)
- Why fragile: `routes.services.js` imports `../users/users.repository` directly instead of going through a `users` service contract. Future changes to `users.repository.js` or user lookup rules can unexpectedly affect route creation.
- Safe modification: Keep cross-module access behind minimal service functions (e.g., `getUserTrustInfo(userId)`).
- Test coverage: None.

**Mongoose 9 / Express 5 Deprecations & Ecosystem Drift:**
- Files: `backend/package.json`, `backend/src/modules/users/users.repository.js` (line 21)
- Why fragile: The project runs bleeding-edge major versions (`express@^5.3.0`, `mongoose@^9.13.2`, `dotenv@^18.0.10`). Express 5 changes `req.body` (stays `undefined` when unset) and async error forwarding; Mongoose 9 deprecates `new: true` in `findByIdAndUpdate` (`users.repository.js` line 21) in favor of `returnDocument: 'after'`. Copy-pasted Express 4 / Mongoose 7–8 patterns from tutorials will silently misbehave.
- Safe modification: Consult Express 5 / Mongoose 9 docs for route handlers, error middleware, and query options; replace `new: true` with `returnDocument: 'after'`.
- Test coverage: None.

**Legacy `mongodb://` Connection String Constraint:**
- Files: `GEMINI.md`, `backend/src/config/db.js`
- Why fragile: `GEMINI.md` specifies a legacy non-SRV `mongodb://` URI (likely to bypass DNS SRV issues). If MongoDB Atlas rotates replica-set shard hostnames, a hardcoded `mongodb://` URI fails to connect without manual updates to `backend/.env`.
- Safe modification: Document the fallback/update procedure in `README.md` or `.env.example` without storing secrets.
- Test coverage: None.

## Scaling Limits

**Single-Process Pure-JS Password Hashing & No Caching:**
- Current capacity: Suitable for small student/demo traffic; `bcryptjs` (`^3.0.3`, pure JS, cost factor 10 in `backend/src/modules/auth/auth.service.js` line 37) blocks the Node.js event loop briefly per hash/compare.
- Limit: Concurrent logins/registrations will spike CPU latency before I/O saturates.
- Scaling path: Acceptable for college demo; if load grows, use native `bcrypt` or async worker/offloading and add rate limiting on auth endpoints.

**MongoDB Atlas Free Tier & Planned Media Pipeline:**
- Current capacity: Free-tier Atlas cluster (512 MB storage, limited connections) and planned Cloudinary free tier.
- Limit: Unbounded `ride_reports`, unresized photos, or missing summary-detail projections will exhaust storage/bandwidth quotas quickly.
- Scaling path: Enforce `multer.memoryStorage()` limits (5 MB/file, max 3 files), Cloudinary transforms/thumbnails, pagination (5 reports/page), and summary projections for map pins as specified in `PROJECT_CONTEXT.md`.

## Dependencies at Risk

**Bleeding-Edge Major Versions (`express@^5.3.0`, `mongoose@^9.13.2`, `dotenv@^18.0.10`):**
- Risk: High likelihood of subtle behavior differences compared to widely documented Express 4 / Mongoose 8 patterns (e.g., `req.body` undefined, wildcard route syntax changes, deprecated Mongoose options).
- Impact: Runtime bugs when adding `multer`, `exifr`, `cloudinary`, or Express error-handling middleware.
- Migration plan: Stay on locked versions (do not run `npm audit fix --force`), verify every new middleware's Express 5 compatibility before installing (especially `multer` error handling), and prefer explicit Express 5/Mongoose 9 APIs.

**Missing Planned Backend Dependencies:**
- Risk: `multer`, `exifr`, and `cloudinary` are locked in `PROJECT_CONTEXT.md` and `GEMINI.md` but not yet listed in `backend/package.json`.
- Impact: Slice 3 (photo upload + RAM EXIF verification + compensating delete) is blocked until installed and wired.
- Migration plan: Install vetted Express 5-compatible versions when starting the `ride_reports` slice and verify buffer-based EXIF parsing + failure cleanup paths.

## Missing Critical Features

**Entire Android Client (`/android`):**
- Problem: `d:/Trail_Route/android/` is completely empty — no Gradle config, Kotlin files, XML layouts, ViewBinding setup, Retrofit client, MapLibre Native SDK (`13.6.1`), Room offline cache, or `SharedPreferences` draft/JWT storage exist yet.
- Blocks: End-to-end phone testing, offline caching, signed APK release, and the early-February 2027 college practical viva (`GEMINI.md`).

**Core Backend Modules (`groups`, `ride_reports`, `report_votes`):**
- Problem: Only `auth`, `users`, and partial `routes` exist. There are no `groups`, `ride_reports`, or `report_votes` collections/modules, no `draftId` idempotency, no `multer` + `exifr` + Cloudinary pipeline with compensating deletes, no route approval/admin moderation workflow, and no creator bio-code verification endpoints (despite `creatorProfile.verificationCode` being defined in `backend/src/modules/users/user.model.js`).
- Blocks: Core product flows, trust-score updates, denormalized `latestStatus`/`lastReportDate`/`reportCount` updates on `routes`, and trail discovery demo.

**Structured Logging & Observability:**
- Problem: Only four `console.log`/`console.error` calls exist (`backend/src/server.js`, `backend/src/config/db.js`). There is no request logging (e.g., `morgan`/`pino`), correlation IDs, or health readiness check verifying live MongoDB connectivity (`GET /api/health` in `backend/src/app.js` always returns `200 ok` even if MongoDB disconnects).
- Blocks: Diagnosing mobile/USB-debugging API errors and failed Cloudinary compensating deletes.

## Test Coverage Gaps

**Zero Automated Tests Across Entire Repository:**
- What's not tested: Every module (`auth`, `users`, `routes`, `auth.middleware.js`, `app.js`, `db.js`) has 0% automated test coverage. No unit, integration, or API test framework is installed.
- Files: `backend/src/app.js`, `backend/src/middlewares/auth.middleware.js`, `backend/src/modules/auth/*`, `backend/src/modules/users/*`, `backend/src/modules/routes/*`
- Risk: Regressions in privacy stripping, JWT auth guards, GeoJSON coordinate validation, 1 km duplicate checks, or route precedence (`/me`, `/search` above `/:id`) can ship unnoticed.
- Priority: High

**Missing Verification for Edge Cases & Failure Paths:**
- What's not tested:
  - Missing/malformed JSON bodies and non-string input types across all controllers/services.
  - Private user exposure in `GET /api/users/search` and `GET /api/users/:id` (viewer vs. owner vs. guest).
  - Duplicate-key (`11000`) race conditions on email registration and route slugs.
  - `2dsphere` index creation and `[lng, lat]` vs. `[lat, lng]` rejection in `routes.services.js`.
  - Expired/tampered JWTs and missing `Authorization` header on `requireAuth` and `optionalAuth`.
- Files: `backend/src/modules/users/users.repository.js`, `backend/src/modules/users/users.service.js`, `backend/src/modules/auth/auth.service.js`, `backend/src/modules/routes/routes.services.js`, `backend/src/middlewares/auth.middleware.js`
- Risk: High likelihood of embarrassing `500` errors during live college viva demo.
- Priority: High

---

*Concerns audit: 2026-12-28*
