# TrailRoutes — Workspace Rules for Antigravity

## 1. Project Context & Deadline

- **App:** TrailRoutes (Off-Grid Motorcycle Trail Discovery Platform — Node/Express/MongoDB/Cloudinary backend + Native Android Kotlin/XML client).
- **Deadline:** Early February 2027 (25-mark college practical + GitHub Releases signed APK).
- **Repo Layout:** Monorepo (`Utkarsh-ev/trailroutes`) with `/backend` and `/android`.

## 2. Non-Negotiable Architecture Rules

### Backend (`/backend`)

- **Modular Monolith:** Follow `Routes -> Controller -> Service -> Repository -> Model` inside `backend/src/modules/<module>/`. Keep DB queries out of controllers and Express `req/res` out of services.
- **Database:** MongoDB Atlas via Legacy `mongodb://` URI pointing to `/trailroutes`. Do not modify `.env` secrets or commit `.env` / `node_modules`.
- **Auth & Identity:** Use `requireAuth` or `optionalAuth` from `src/middlewares/auth.middleware.js`. Do not trust `authorId` or `userId` from `req.body` — read `req.user.id`.
- **Route Precedence:** Place static routes (`/me`, `/search`, `/me/privacy`) ABOVE parameterized routes (`/:id`, `/:slug`).
- **GeoJSON Order:** Strictly `[longitude, latitude]` everywhere (`2dsphere` indexes).
- **Privacy & Security:** Strip hidden user fields server-side (`users.service.js`); use allowlists to prevent Mass Assignment; use MongoDB `$set` dot-notation for partial subdocument updates; guard `findById` with `mongoose.Types.ObjectId.isValid()`.
- **Media & Write Resilience (Slice 3):** Keep `multer.memoryStorage()` (5 MB/file, max 3 files). Run `exifr` on the RAM buffer BEFORE uploading to Cloudinary. Implement compensating `cloudinary.uploader.destroy(publicId)` if MongoDB fails, and enforce unique `draftId` idempotency on `ride_reports`.

### Android (`/android`)

- **Stack:** Kotlin + XML Layouts with ViewBinding (no Jetpack Compose, no WebView), MVVM (`View -> ViewModel -> Repository`), Retrofit + Coroutines, MapLibre Native SDK (`13.6.1`) + OpenFreeMap/OSM, Room (SQLite) for offline cache, SharedPreferences for JWT & report drafts.

## 3. Current Repo State (Do Not Redo Completed Work)

- **Completed & Pushed:** Express server (`app.js`, `server.js`, `GET /api/health`), MongoDB connection (`config/db.js`), `auth` module (`register`, `login`), `auth.middleware.js`, full `users` module (`GET /me`, `PATCH /me/privacy`, `GET /search`, `GET /:id`).
- **In Progress:** `backend/src/modules/routes/` (`route.model.js` and `routes.repository.js` exist; finish `routes.service.js`, `routes.controller.js`, `routes.routes.js`, mount `/api/routes`, plus `GET /api/routes` and `GET /api/routes/:slug`).

## 4. Viva-Safety & Execution Workflow

1. Work **one vertical slice at a time** — do not edit unrelated modules in the same turn.
2. Do not run `npm audit fix --force` or commit `.env`.
3. After completing each slice, **STOP** and output:
   - **Files Created/Modified**
   - **Viva Summary (max 5 bullets):** Plain-English + technical explanation of _why_ each key design choice was made for my college viva.
   - **Exact PowerShell / Phone Verification Commands** to test both happy path and edge/error cases.
4. Before finishing any backend slice, execute the API verification tests yourself in the terminal against the live server and include the actual Pass/Fail results in your response.
5. After writing or modifying code, include a brief "Code Walkthrough" section explaining any new queries, indexes, middleware, or logic blocks in simple English so I can defend every line in a college viva.

## 5. Genuine End-to-End Verification Rule

- Never alter, weaken, or bypass production schemas, middleware, EXIF/date cutoffs, or error status codes to make a test pass.
- Never mock, stub, or fake MongoDB Atlas, Cloudinary, or HTTP responses during verification. Every test must hit the live Express server (`node src/server.js`) against real Atlas and real Cloudinary.
- Every verification suite must include both positive (`200`/`201`) and negative (`400`/`401`/`403`/`404`/`409`/`429`) assertions, display the actual HTTP status codes and response proofs returned by the server, and clean up all temporary test records and Cloudinary test uploads afterward.
