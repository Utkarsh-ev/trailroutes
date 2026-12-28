---
last_mapped_commit: 5b4d227bfdf464154611ad121b5d5adfd14308b4
last_mapped_at: 2026-12-28
---
# External Integrations

**Analysis Date:** 2026-12-28

## APIs & External Services

**Media Storage (Planned — not yet installed/implemented):**
- Cloudinary (free tier) - Planned photo storage for ride report uploads (`GEMINI.md`, `PROJECT_CONTEXT.md`)
  - Planned flow: `multer.memoryStorage()` (5 MB/file, max 3 files) -> `exifr` check on RAM buffer -> upload to Cloudinary -> compensating `cloudinary.uploader.destroy(publicId)` if MongoDB save fails
  - SDK/Client: Not yet present in `backend/package.json`
  - Auth: Not yet referenced in code

**Maps & Geospatial Tiles (Planned — not yet implemented):**
- OpenFreeMap / OpenStreetMap - Planned basemap tiles for Android trail discovery (`GEMINI.md`, `PROJECT_CONTEXT.md`)
  - SDK/Client: MapLibre Native SDK `13.6.1` (planned for `android/`, directory currently empty)
  - Auth: None required for OpenFreeMap/OSM (planned zero-cost stack)

**Social / Community Links (Data Fields / Validation Only — no API integration):**
- Instagram - `creatorProfile.instagramHandle` field stored and indexed on `User` (`backend/src/modules/users/user.model.js`), searchable in `backend/src/modules/users/users.repository.js` when privacy toggles permit. Verification is planned as manual bio-code ("manual bio-code Lite" in `PROJECT_CONTEXT.md`) rather than an Instagram API integration.
- WhatsApp - Planned `groups` collection validates `https://chat.whatsapp.com/...` invite links (`PROJECT_CONTEXT.md`); no WhatsApp API/SDK exists.

## Data Storage

**Databases:**
- MongoDB Atlas (free tier target; legacy `mongodb://` URI guidance in `GEMINI.md`)
  - Connection: `process.env.MONGODB_URI` passed to `mongoose.connect()` in `backend/src/config/db.js` (exits process with code `1` on connection failure)
  - Client: `mongoose` `9.13.2` (underlying `mongodb` driver `7.9.1`)
  - Active Mongoose models:
    - `User` (`backend/src/modules/users/user.model.js`) - Indexed on `name`, unique `email`, `creatorProfile.instagramHandle`; `passwordHash` and `creatorProfile.verificationCode` hidden via `select: false`
    - `Route` (`backend/src/modules/routes/route.model.js`) - Unique `slug`, `2dsphere` index on `startPoint` (strictly `[longitude, latitude]`), indexes on `approvalStatus` and `region`; supports `$near` duplicate detection within 1000 m in `backend/src/modules/routes/routes.repository.js`
  - Planned collections (documented in `PROJECT_CONTEXT.md`, not yet modeled): `groups`, `ride_reports` (unique `draftId` idempotency key), `report_votes` (unique compound index `{ reportId, userId }`)

**File Storage:**
- None active in current codebase (Cloudinary planned; no local disk upload directory or Multer config yet)

**Caching:**
- None on backend
- Planned Android client offline cache: Room (SQLite) and SharedPreferences for JWT and report drafts (`GEMINI.md`, `PROJECT_CONTEXT.md`)

## Authentication & Identity

**Auth Provider:**
- Custom stateless JWT authentication (no third-party identity provider)
  - Registration/Login: `backend/src/modules/auth/auth.routes.js`, `backend/src/modules/auth/auth.controller.js`, `backend/src/modules/auth/auth.service.js`, `backend/src/modules/auth/auth.repository.js`
  - Password hashing: `bcryptjs` `3.0.3` with 10 salt rounds (`backend/src/modules/auth/auth.service.js`)
  - Token format: Bearer token in `Authorization: Bearer <token>` header; payload carries `{ userId, role }`, signed with `process.env.JWT_SECRET` and expiry `process.env.JWT_EXPIRES_IN || '7d'`
  - Middleware guards (`backend/src/middlewares/auth.middleware.js`):
    - `requireAuth` - Rejects missing/invalid/expired tokens with HTTP `401`; populates `req.user = { id, role }`
    - `optionalAuth` - Passes unauthenticated callers through with `req.user = null`, or populates `req.user` when a valid token is provided
  - Authorization & privacy: Server-side field filtering and allowlisted privacy updates via `ALLOWED_PRIVACY_KEYS` and MongoDB `$set` dot-notation in `backend/src/modules/users/users.service.js` and `backend/src/modules/users/users.repository.js`

## Monitoring & Observability

**Error Tracking:**
- None detected (no Sentry, Datadog, Bugsnag, or similar SDK installed)

**Logs:**
- Standard console output only:
  - Server startup log in `backend/src/server.js`
  - MongoDB connection host / error log in `backend/src/config/db.js`

**Health Checks:**
- `GET /api/health` in `backend/src/app.js` returns HTTP `200` with `{ status: 'ok', service: 'TrailRoutes API', timestamp }`

## CI/CD & Deployment

**Hosting:**
- Git repository hosted on GitHub: `https://github.com/Utkarsh-ev/trailroutes.git` (`git remote -v`)
- Backend hosting platform: Not configured in repository (no deployment manifest, Docker config, or PaaS config detected)
- Android distribution (planned): Signed `.apk` published via GitHub Releases (`GEMINI.md`, `PROJECT_CONTEXT.md`)

**CI Pipeline:**
- None detected (no `.github/workflows/` or other CI configuration files present)

## Environment Configuration

**Required env vars (names referenced in source code; values not read or stored here):**
- `MONGODB_URI` - MongoDB Atlas connection string (`backend/src/config/db.js`)
- `JWT_SECRET` - Signing and verification secret for JWTs (`backend/src/modules/auth/auth.service.js`, `backend/src/middlewares/auth.middleware.js`)

**Optional env vars:**
- `PORT` - Server listen port; defaults to `5000` (`backend/src/server.js`)
- `JWT_EXPIRES_IN` - JWT expiration duration; defaults to `'7d'` (`backend/src/modules/auth/auth.service.js`)

**Secrets location:**
- `backend/.env` exists locally on disk and is excluded from Git by `.gitignore` (contents never read or committed)
- No `.env.example` template file currently exists in the repository

## Cross-Origin Policy

- `cors()` is enabled globally with default settings in `backend/src/app.js` (no explicit origin allowlist configured yet)

## Webhooks & Callbacks

**Incoming:**
- None detected

**Outgoing:**
- None detected

---

*Integration audit: 2026-12-28*
