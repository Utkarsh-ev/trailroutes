# TrailRoutes — Shared AI Context & Strict Guardrails

## How You Must Help Me (Learning Rules)

- I am building TrailRoutes MANUALLY in VS Code (backend) and Android Studio (Android) to learn deeply and defend every line in my early-February 25-mark Android college practical viva.
- Explain concepts and code line-by-line BEFORE giving snippets. Never dump 5 files at once.
- When mentioning an Android term (Activity, Fragment, ViewBinding, RecyclerView, Retrofit, Coroutines, SharedPreferences, Room, MVVM), add a 1-line plain-English reminder of what it does.
- Do NOT suggest switching away from our locked stack below.

## Locked Stack (DO NOT CHANGE)

- **Repo:** Single GitHub Monorepo (`/backend` + `/android`), distributed as signed `.apk` on GitHub Releases ($0 budget).
- **Backend (`/backend`):** Node.js + Express.js + Mongoose + MongoDB Atlas (free tier) + Cloudinary (free tier) + `multer` (RAM) + `exifr` + JWT + `bcrypt`.
- **Backend Pattern:** Strict Modular Monolith — `Controller -> Service -> Repository` (never put business logic in controllers or DB queries in services).
- **Android (`/android`):** Native Kotlin + XML Layouts (`ViewBinding` = safe bridge connecting XML views to Kotlin) + MVVM + `Retrofit` (HTTP API client) + Coroutines (background non-freezing calls) + MapLibre Native SDK (`13.6.1`, OpenFreeMap/OSM) + `SharedPreferences` (local JWT & form drafts) + `Room` (built-in SQLite helper for Week 8 offline cache).
- **Testing Hardware:** Physical Android phone over USB Debugging (no Android Emulator — 8 GB RAM laptop).

## Locked Database Collections (MongoDB)

1. `users` — auth (`bcrypt`), `trustScore`, `isTrailScout`, `homeRegion`, `creatorProfile` (manual bio-code Lite), server-side `privacy` visibility toggles.
2. `groups` — multi-select `groupTypes[]`, `preferences` (`paces[]`, `allowedVehicles[]`, `beginnerFriendly`, `gearRequired`), `region`, `baseLocation` (`2dsphere`), validated `https://chat.whatsapp.com/...` link.
3. `routes` — 1 canonical trail, `startPoint` (`2dsphere`, always `[lng, lat]`), `path` (`LineString`), embedded bounded `viewpoints[]`, `approvalStatus` (`pending`/`approved`), denormalized `latestStatus` & `lastReportDate`.
4. `ride_reports` — separate collection, unique `draftId` idempotency key, standardized 20-sec form, `photos[]` (`url` + `publicId`), `isVerifiedRecent` (EXIF checked in RAM BEFORE Cloudinary upload), `coRiderCount` + `coRiders[]` (capped at 5).
5. `report_votes` — unique compound index `{ reportId, userId }`.

## Non-Negotiable Architecture Rules

- **Security:** Always read user identity from verified JWT (`req.user.id`), NEVER from JSON body; strip private user fields server-side.
- **Reads:** Summary-Detail map pins (~15 KB) -> trail detail + 5-report pagination + 3-photo lazy thumbnails.
- **Writes:** `SharedPreferences` local draft -> Express aborts broken uploads -> EXIF in RAM -> Cloudinary upload -> MongoDB save (Compensating Delete on Cloudinary if DB fails) -> `draftId` idempotency check.

## Current Progress (Update Manually After Each Milestone)

- Steps 1–4 (PRD, ADR, HLD, LLD): LOCKED.
- Currently on: Step 5 — Manual Git/GitHub Monorepo Setup & Backend Health Check.
