# Shepherd Calendar 5.0 — community edition
Standalone React/Vite/Firebase PWA. The original personal edition remains at integrated-calendar/. Community edition uses a NEW dedicated Firebase project, never the existing dawn scheduler or Christmas project. No private church schedules or seed data.

## Run and deploy
npm ci; npm run check; npm run build; python build-sw.py.
Set public/firebase-config.json only after the new project exists and rules have passed testing:
{"configured":true,"apiKey":"...","authDomain":"...","projectId":"...","appId":"...","messagingSenderId":"..."}
Web SDK identifiers are public and don't grant admin access. Enable Google provider and authorize shepherdsdesk.github.io. Create new default Firestore (Seoul if available), deploy tested rules in the dedicated project ONLY. Until settings are verified, configured:false blocks login. Do not connect this build to the older private database.

## Data isolation
Verified Google identity and UID constrain personal records and preferences. A user can create a church with an unpredictable invite code, request membership via code, and be approved or revoked by the church owner. Membership docs are the authoritative grants. No global list of churches. Invitation lookup alone does not grant schedule access. Shared schedule doc fields are restricted to title, dates, times, category and place; no personal notes. Only church owner creates/edits/deletes shared events. Firebase/IAM operators can technically access database, so institute church governance, access policy and retention before using real sensitive information. Google login itself does not prove a pastoral role. Do not put sensitive content in shared titles or locations. Church owner replacement, invite rotation, audit and retention are future administrative features.

## Integrations
- Dawn scheduler: authorized JSON or ICS import. Pastoral calendar: authorized weekly JSON (rows) or ICS import or shared calendar.
- Daily meditation: explicit authorized encrypted link or ICS; no key in shared database. Lexio: authorized link and sermon brief.
- 365 Prayer Companion: per-user configured URL and privacy-limited ICS. No confidential prayer requests transferred.
- Haneul Somang: funeral calendar template and ICS; funeral notice and transport authoring remain separate. Prayer Garden intentionally excluded.
- Google / Apple / Outlook via ICS import/export; direct Google create link. Not live two-way APIs.
- Native Apple companion and WidgetKit starter in native/. Signing, per-platform Firebase setup, compile and physical-device verification required.

## Security QA
Use Firebase emulator and @firebase/rules-unit-testing to run tests/rules.test.mjs. Test owner and unrelated identities, unauthenticated attempts, join pending state, revocation. Production rules must be tested and published BEFORE live sign-ins. Local emulator security suite passed: private cross-user denial, unauthenticated denial, code-only invitation, pending denial, admin approval, shared fields restriction and membership revocation. Production project is not yet linked. Current preview does not connect to any database until configuration is set.
