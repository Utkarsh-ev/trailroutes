---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
# Technology Stack

**Analysis Date:** 2026-12-28

## Languages

**Primary:**
- JavaScript (CommonJS) - Backend API implemented in `backend/src/` (`"type": "commonjs"` in `backend/package.json`)

**Secondary:**
- Kotlin (planned, not yet scaffolded) - Native Android client target for `android/` (currently an empty directory); locked in `GEMINI.md` and `PROJECT_CONTEXT.md`
- XML (planned, not yet scaffolded) - Android ViewBinding layouts (no Jetpack Compose, no WebView); locked in `GEMINI.md` and `PROJECT_CONTEXT.md`

## Runtime

**Environment:**
- Node.js `v24.18.0` (observed in local workspace; no `engines` constraint declared in `backend/package.json`)
- Android Runtime / physical device via USB Debugging (planned target in `PROJECT_CONTEXT.md`; no emulator due to 8 GB RAM host)

**Package Manager:**
- npm `11.16.0` (workspace root has no `package.json`; package management lives in `backend/`)
- Lockfile: present (`backend/package-lock.json`, `lockfileVersion: 3`)
- Gradle (planned, not yet initialized in `android/`)

## Frameworks

**Core:**
- Express `^5.3.0` (locked `5.3.0`, transitive `router` `2.3.0`) - Backend HTTP server, middleware pipeline, and modular routing (`backend/src/app.js`, `backend/src/modules/auth/auth.routes.js`, `backend/src/modules/users/users.routes.js`)
- Mongoose `^9.13.2` (locked `9.13.2`, transitive `mongodb` `7.9.1`) - MongoDB ODM, schemas, validation, and `2dsphere` geospatial indexes (`backend/src/config/db.js`, `backend/src/modules/users/user.model.js`, `backend/src/modules/routes/route.model.js`)

**Planned Core (documented in `GEMINI.md` and `PROJECT_CONTEXT.md`, not yet present in code):**
- Native Android MVVM with ViewBinding (`android/` currently empty)
- Retrofit + Kotlin Coroutines - HTTP API client and asynchronous calls
- MapLibre Native SDK `13.6.1` - Native map rendering with OpenFreeMap/OSM
- Room (SQLite) - Offline cache persistence
- SharedPreferences - Local JWT storage and ride report drafts

**Testing:**
- Not detected (no `test` script in `backend/package.json`, no Jest/Vitest/Mocha/Supertest config or test files present)

**Build/Dev:**
- nodemon `^3.1.14` (locked `3.1.14`) - Auto-restarting dev server via `npm run dev` (`backend/package.json`)
- No bundler, transpiler, TypeScript config, ESLint, Prettier, or Biome config detected

## Key Dependencies

**Critical (installed in `backend/package.json`):**
- `express` `5.3.0` - REST API framework handling JSON body parsing, CORS, health check (`GET /api/health`), and module routers (`/api/auth`, `/api/users`)
- `mongoose` `9.13.2` - Schema modeling, password field projection (`select: false`), `$set` dot-notation updates, and geospatial `$near` queries on `2dsphere` indexes
- `bcryptjs` `3.0.3` - Pure-JS password hashing (`genSalt(10)`, `hash`, `compare`) in `backend/src/modules/auth/auth.service.js`
- `jsonwebtoken` `9.0.3` - Stateless JWT signing (`jwt.sign`) and verification (`jwt.verify`) in `backend/src/modules/auth/auth.service.js` and `backend/src/middlewares/auth.middleware.js`

**Infrastructure (installed in `backend/package.json`):**
- `cors` `2.8.6` - Cross-Origin Resource Sharing middleware mounted globally in `backend/src/app.js`
- `dotenv` `18.0.10` - Loads environment variables from `backend/.env` at startup in `backend/src/server.js`

**Planned Backend Dependencies (locked in `GEMINI.md` / `PROJECT_CONTEXT.md`, not yet installed in `backend/package.json`):**
- `multer` (`memoryStorage`, 5 MB/file, max 3 files) - In-memory multipart image upload handling
- `exifr` - EXIF metadata inspection on RAM buffers prior to remote upload
- Cloudinary SDK - Cloud image storage and compensating `destroy(publicId)` deletes

## Configuration

**Environment:**
- Local `.env` file present at `backend/.env` (excluded from Git via `.gitignore`; contents not inspected)
- Loaded via `require('dotenv').config()` as the first line of `backend/src/server.js`
- Environment variable names referenced in source code:
  - `PORT` - HTTP listen port; falls back to `5000` (`backend/src/server.js`)
  - `MONGODB_URI` - MongoDB Atlas connection string (`backend/src/config/db.js`)
  - `JWT_SECRET` - HMAC secret for signing and verifying JWTs (`backend/src/modules/auth/auth.service.js`, `backend/src/middlewares/auth.middleware.js`)
  - `JWT_EXPIRES_IN` - Token lifetime; falls back to `'7d'` (`backend/src/modules/auth/auth.service.js`)

**Build:**
- `backend/package.json` scripts:
  - `npm start` -> `node src/server.js`
  - `npm run dev` -> `nodemon src/server.js`
- Note: `backend/package.json` lists `"main": "index.js"` (unused npm init default); the actual runtime entry point is `backend/src/server.js`
- `.gitignore` excludes `.env`, `.env.local`, `backend/node_modules/`, `*.log`, Android/Gradle outputs (`android/.gradle/`, `android/build/`, `android/app/build/`, `android/local.properties`, `android/.idea/`, `*.iml`), and OS metadata (`.DS_Store`, `Thumbs.db`)

**Current Backend Module Status:**
- Implemented & mounted: `backend/src/modules/auth/` (`/api/auth`) and `backend/src/modules/users/` (`/api/users`)
- Partially implemented (not yet mounted in `backend/src/app.js`): `backend/src/modules/routes/` contains `route.model.js`, `routes.repository.js`, and `routes.services.js` (note plural filename `routes.services.js`); controller and routes files are not yet created

## Platform Requirements

**Development:**
- OS: Windows workspace (`d:/Trail_Route`) with PowerShell verification workflow (`GEMINI.md`)
- Backend: Node.js (`v24.18.0` installed), npm (`11.16.0` installed), and network access to MongoDB Atlas
- Android (planned): Android Studio + physical Android device over USB Debugging (no emulator)

**Production:**
- Target budget: $0 free-tier infrastructure (`PROJECT_CONTEXT.md`)
- Backend: Node.js host connected to MongoDB Atlas free tier (no deployment config, `Dockerfile`, or `Procfile` present in repo)
- Client: Signed Android `.apk` distributed via GitHub Releases (`GEMINI.md`, `PROJECT_CONTEXT.md`)

---

*Stack analysis: 2026-12-28*
