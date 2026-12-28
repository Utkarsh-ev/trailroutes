---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
# Coding Conventions

**Analysis Date:** 2026-12-28

> **Scope note:** Active source code currently lives in `backend/` (Node.js/Express/Mongoose, CommonJS). The `android/` directory exists as an empty placeholder; Android conventions below reflect locked rules from `GEMINI.md` and `PROJECT_CONTEXT.md`.

## Naming Patterns

**Files:**
- Mongoose models use singular `<entity>.model.js`:
  - `backend/src/modules/users/user.model.js`
  - `backend/src/modules/routes/route.model.js`
- Layered module files use `<module>.<layer>.js` inside `backend/src/modules/<module>/`:
  - Routes: `backend/src/modules/auth/auth.routes.js`, `backend/src/modules/users/users.routes.js`
  - Controllers: `backend/src/modules/auth/auth.controller.js`, `backend/src/modules/users/users.controller.js`
  - Services: `backend/src/modules/auth/auth.service.js`, `backend/src/modules/users/users.service.js`
  - Repositories: `backend/src/modules/auth/auth.repository.js`, `backend/src/modules/users/users.repository.js`, `backend/src/modules/routes/routes.repository.js`
- **Naming drift to normalize:** `backend/src/modules/routes/routes.services.js` uses plural `.services.js`. Use singular `<module>.service.js` (matching `GEMINI.md`, `auth.service.js`, and `users.service.js`).
- Middlewares use `<purpose>.middleware.js`: `backend/src/middlewares/auth.middleware.js`.
- Config and entry files use short lowercase names: `backend/src/config/db.js`, `backend/src/app.js`, `backend/src/server.js`.

**Directories:**
- Use lowercase directory names under `backend/src/`:
  - `backend/src/config/`
  - `backend/src/middlewares/`
  - `backend/src/modules/auth/`
  - `backend/src/modules/users/`
  - `backend/src/modules/routes/`

**Functions:**
- Use `camelCase` arrow functions (`const name = async (...) => { ... }`) across all backend modules; avoid `function` declarations.
- Controller handlers use concise action/HTTP verbs: `register`, `login` (`auth.controller.js`), `getMe`, `updatePrivacy`, `getProfileById`, `searchUsers` (`users.controller.js`).
- Service functions use descriptive domain verbs: `registerRider`, `loginRider` (`auth.service.js`), `getMyProfile`, `updateMyPrivacy`, `getPublicProfile`, `searchRiders` (`users.service.js`), `createNewRoute` (`routes.services.js`).
- Repository functions use persistence verbs: `findByEmail`, `findByEmailWithPassword`, `createUser` (`auth.repository.js`), `findById`, `updatePrivacyById`, `searchPublicRiders` (`users.repository.js`), `findDuplicateWithinMeters`, `findBySlug`, `createRoute` (`routes.repository.js`).
- Internal helpers use intent prefixes: `isValidObjectId`, `isValidCoordinatePair`, `extractBearerToken`, `formatUser`, `formatOwnProfile`, `formatPublicProfile`, `escapeRegex`, `signToken`, `slugify`, `generateUniqueSlug`.

**Variables & Constants:**
- Use `camelCase` for local variables and parameters: `authHeader`, `privacyPatch`, `setFields`, `nearbyDuplicate`, `isTrusted`, `approvalStatus`, `formattedViewpoints`.
- Use `UPPER_SNAKE_CASE` for module-level allowlists, limits, and environment variables:
  - `ALLOWED_PRIVACY_KEYS` (`backend/src/modules/users/users.service.js`)
  - `ALLOWED_DIFFICULTIES`, `ALLOWED_VEHICLES`, `MAX_VIEWPOINTS` (`backend/src/modules/routes/routes.services.js`)
  - `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`

**Types, Schemas, and Fields:**
- Name Mongoose schema variables in `camelCase` ending with `Schema`: `userSchema` (`user.model.js`), `viewpointSchema`, `routeSchema` (`route.model.js`).
- Register and export Mongoose models in singular `PascalCase`: `mongoose.model('User', userSchema)`, `mongoose.model('Route', routeSchema)`.
- Use `camelCase` for JSON payloads and MongoDB document fields: `bikeModel`, `homeRegion`, `trustScore`, `isTrailScout`, `creatorProfile`, `instagramHandle`, `passwordHash`, `verificationCode`, `distanceKm`, `suitableVehicles`, `startPoint`, `approvalStatus`, `latestStatus`, `lastReportDate`, `reportCount`, `createdBy`.
- Use lowercase `snake_case` for multi-word enum string values: `street_bike`, `adv_offroad`, `any_motorcycle` (`route.model.js`). Single-word enums are lowercase (`rider`, `admin`, `pending`, `approved`, `rejected`, `open`, `caution`, `muddy`, `waterlogged`, `closed`, `unknown`).

## Code Style

**Formatting:**
- No automated formatter config (`.prettierrc*`, `biome.json`, `.editorconfig`) is installed. Match the style observed across `backend/src/`:
  - 2-space indentation.
  - Single quotes `'...'` for strings; template literals `` `...` `` for interpolation.
  - Semicolons required at statement ends.
  - ES5-style trailing commas in multi-line objects, arrays, and exports.
  - Note: Existing files currently use CRLF (`\r\n`) line endings and several omit a trailing newline; preserve clean diffs when editing on Windows.

**Linting:**
- Not detected (no ESLint, Biome, or TypeScript config files exist in the repo).

## Import Organization

**Order:**
1. Environment loader first at entry point only: `require('dotenv').config();` on line 1 of `backend/src/server.js`.
2. External packages (`express`, `cors`, `mongoose`, `bcryptjs`, `jsonwebtoken`).
3. Internal relative imports (entry/config, controllers/services/repositories/models, middlewares).

Example from `backend/src/modules/users/users.routes.js`:
```js
const express = require('express');
const usersController = require('./users.controller');
const { requireAuth, optionalAuth } = require('../../middlewares/auth.middleware');
```

**Module System & Path Aliases:**
- Strictly CommonJS (`require` / `module.exports`), matching `"type": "commonjs"` in `backend/package.json`.
- No path aliases are configured; use relative paths (`./`, `../`, `../../`).
- No barrel files (`index.js`). Note: `backend/package.json` retains the default `"main": "index.js"`, while scripts run `src/server.js`.

## Architecture & Security Conventions

**Backend Modular Monolith (`GEMINI.md`, `PROJECT_CONTEXT.md`):**
- Follow `Routes -> Controller -> Service -> Repository -> Model` inside `backend/src/modules/<module>/`.
- Keep DB queries out of controllers and Express `req`/`res` objects out of services.
- **Route precedence:** Always register static routes (`/me`, `/me/privacy`, `/search`) **above** parameterized routes (`/:id`, `/:slug`). See `backend/src/modules/users/users.routes.js`:
  ```js
  router.get('/me', requireAuth, usersController.getMe);
  router.patch('/me/privacy', requireAuth, usersController.updatePrivacy);
  router.get('/search', usersController.searchUsers);
  router.get('/:id', optionalAuth, usersController.getProfileById);
  ```

**Auth & Identity:**
- Use `requireAuth` (strict `401`) or `optionalAuth` (sets `req.user = null` on missing/invalid token) from `backend/src/middlewares/auth.middleware.js`.
- Always read actor identity from `req.user.id` — never trust `userId` or `authorId` from `req.body`.
- Mark secret fields `select: false` in Mongoose schemas (`passwordHash`, `creatorProfile.verificationCode` in `backend/src/modules/users/user.model.js`) and opt in explicitly only where required (`.select('+passwordHash')` in `backend/src/modules/auth/auth.repository.js`).

**Privacy, Validation & Safe Queries:**
- Strip hidden user fields server-side via `formatOwnProfile` / `formatPublicProfile` (`backend/src/modules/users/users.service.js`). Note: `auth.service.js` currently duplicates `formatOwnProfile` as `formatUser`; prefer reusing a single formatter when refactoring.
- Use explicit allowlists (`ALLOWED_PRIVACY_KEYS`, `ALLOWED_DIFFICULTIES`, `ALLOWED_VEHICLES`) to prevent Mass Assignment.
- Update nested subdocuments with MongoDB `$set` dot-notation so sibling flags are never overwritten (`backend/src/modules/users/users.repository.js`):
  ```js
  const setFields = {};
  for (const [key, value] of Object.entries(privacyPatch)) {
    setFields[`privacy.${key}`] = value;
  }

  return User.findByIdAndUpdate(
    userId,
    { $set: setFields },
    { new: true, runValidators: true }
  );
  ```
- Guard `findById` with `mongoose.Types.ObjectId.isValid(id)` before querying (`backend/src/modules/users/users.repository.js`).
- Escape regex metacharacters with `escapeRegex` before constructing `new RegExp(...)` on user query strings (`backend/src/modules/users/users.repository.js`).
- **Validation location drift:** `backend/src/modules/auth/auth.controller.js` checks required fields and password length in the controller, whereas `backend/src/modules/users/users.controller.js` delegates all validation to `users.service.js`. Put validation in services so controllers stay thin HTTP adapters.

**GeoJSON & Media Rules:**
- Always store and validate GeoJSON coordinates as `[longitude, latitude]` with `2dsphere` indexes (`backend/src/modules/routes/route.model.js`, `backend/src/modules/routes/routes.services.js`).
- Call `await Route.init()` before `$near` queries to guarantee the `2dsphere` index exists (`backend/src/modules/routes/routes.repository.js`).
- **Planned Slice 3 media rules (`GEMINI.md`, `PROJECT_CONTEXT.md` — not yet implemented):** Use `multer.memoryStorage()` (5 MB/file, max 3 files), run `exifr` on the RAM buffer before Cloudinary upload, run compensating `cloudinary.uploader.destroy(publicId)` if MongoDB persistence fails, and enforce a unique `draftId` idempotency key on `ride_reports`.

## Error Handling

**Patterns:**
- In services, construct a standard `Error`, attach a numeric `statusCode`, and throw it:
  ```js
  const error = new Error('An account with this email already exists');
  error.statusCode = 409;
  throw error;
  ```
- Attach extra domain metadata only when the client needs actionable context (e.g., `error.existingRoute` on `409` duplicate trail in `backend/src/modules/routes/routes.services.js`).
- In controllers, wrap service calls in `try/catch` and return `{ message }` using `error.statusCode || 500`:
  ```js
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Server error updating privacy' });
  }
  ```
- Status codes used across the backend: `200` (OK), `201` (Created), `400` (Validation), `401` (Auth), `404` (Not Found), `409` (Conflict/Duplicate), `500` (Fallback).
- Fatal bootstrap failure in `backend/src/config/db.js` logs the error message and calls `process.exit(1)`.
- No global Express error-handling middleware `(err, req, res, next)` or catch-all 404 handler is registered yet in `backend/src/app.js`.

## Logging

**Framework:** Built-in `console.log` / `console.error` only (no Winston/Pino/Morgan).

**Patterns:**
- Log lifecycle events only at startup (`backend/src/server.js`, `backend/src/config/db.js`):
  - `console.log(\`TrailRoutes server running on http://localhost:${PORT}\`);`
  - `console.log(\`MongoDB Atlas connected: ${conn.connection.host}\`);`
  - `console.error(\`MongoDB connection error: ${error.message}\`);`
- Do not log `.env` values, `MONGODB_URI`, `JWT_SECRET`, passwords, or bearer tokens.

## Comments

**When to Comment:**
- Use single-line `//` comments to explain *why* (security invariants, coordinate order, index readiness, denormalization rationale, and numbered service steps).
- Examples observed:
  - `// Strict guard: blocks guests (401) on write/private routes` (`backend/src/middlewares/auth.middleware.js`)
  - `// Soft guard: allows guests through, but attaches req.user if a valid token is present` (`backend/src/middlewares/auth.middleware.js`)
  - `// Strictly [longitude, latitude]` (`backend/src/modules/routes/route.model.js`)
  - `// Intentional Denormalization: updated whenever a new Ride Report is posted` (`backend/src/modules/routes/route.model.js`)
  - `// Guarantees the 2dsphere index exists before the first $near query runs` (`backend/src/modules/routes/routes.repository.js`)

**JSDoc/TSDoc:**
- Not used in this repository.

## Function Design

**Size & Parameters:**
- Keep functions small and single-purpose (most files are 10–136 lines; `backend/src/modules/routes/routes.services.js` is 198 lines because validation, duplicate check, trust check, and persistence sit in `createNewRoute`).
- Pass destructured option objects for multi-field inputs (`registerRider({ name, email, password, bikeModel = '', homeRegion = '' })`, `searchRiders({ q, region })`, `searchPublicRiders({ q, region, limit = 20 })`) with explicit defaults.
- Return `null` for missing/invalid lookups in repositories (`users.repository.js#findById`, `auth.middleware.js#extractBearerToken`) and throw `404` errors in services.
- Return plain formatted DTO objects from services (note: `routes.services.js#createNewRoute` currently returns the raw Mongoose `routeDoc` and should be normalized if internal fields need hiding).

## Module Design

**Exports:**
- Single-export files (`app.js`, `config/db.js`, `*.routes.js`, `*.model.js`) export the value directly: `module.exports = app;`, `module.exports = router;`.
- Multi-function modules (`*.middleware.js`, `*.controller.js`, `*.service.js`, `*.repository.js`) export a named object literal at the bottom of the file:
  ```js
  module.exports = {
    getMe,
    updatePrivacy,
    getProfileById,
    searchUsers,
  };
  ```

**Cross-Module Imports:**
- `backend/src/modules/auth/auth.repository.js` imports the `User` model from `../users/user.model`.
- `backend/src/modules/routes/routes.services.js` imports `usersRepository` from `../users/users.repository` to verify creator trust (`admin`, `isTrailScout`, or `creatorProfile.status === 'verified'`).

## Planned Android Conventions (`GEMINI.md`, `PROJECT_CONTEXT.md`)

`android/` is currently empty. When scaffolded, follow these locked rules:
- **Language & UI:** Native Kotlin + XML Layouts with ViewBinding only (no Jetpack Compose, no WebView).
- **Architecture:** MVVM (`View -> ViewModel -> Repository`).
- **Networking & Async:** Retrofit + Kotlin Coroutines.
- **Maps:** MapLibre Native SDK (`13.6.1`) with OpenFreeMap/OSM tiles.
- **Local Storage:** Room (SQLite) for offline cache; `SharedPreferences` for JWT and ride-report drafts.

---

*Convention analysis: 2026-12-28*
