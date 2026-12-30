# Shepherd Calendar 4.0 (목양 캘린더)
Standalone React / Vite / Firebase web app for GitHub Pages.

## 개발 및 빌드
```
npm ci
npm run check
npm run build
python build-sw.py
```
Deploy dist into the repository's integrated-calendar/ directory. The app uses relative URLs to support GitHub Pages, with a Web App Manifest and an asset-only service worker. Authenticated Firestore requests and personal calendar records are not cached by the service worker. The original ChatGPT-hosted app is retained for user-authorized backup.

## Firebase
Personal calendar storage is isolated in the Firebase project Shepherd Calendar (existing immutable project ID `xmas-stamp`). Firestore Standard, Seoul region, Spark free tier, Google sign-in and GitHub Pages authorized domain are configured. The existing dawn scheduler is a separate read-only source. Firebase Web SDK identifiers are public configuration; no admin credentials, personal schedule records, secret links, or private account data are committed.

Personal calendar records are stored by Firebase UID under:
- shepherdCalendarUsers/{uid}/events/{eventId}
- shepherdCalendarUsers/{uid}/preferences/main

Firestore Security Rules have been published in the separate Shepherd Calendar Firebase project. They require matching UID, verified owner email and Google provider. The owner email is configured privately in Firebase Console only. All other document paths are denied. Do not loosen the rules or modify the existing dawn scheduler project. The new cloud database is empty until the owner signs in and imports or adds records.

## Migration
From the prior ChatGPT-hosted version, open Backups / Integrations, export the personal JSON backup, then import into the standalone app after Google sign-in and permission verification. Private records are not automatically copied into GitHub. The previous app remains available until migration is confirmed.

## Connected sources
Dawn & pastoral schedules: read-only query of existing Firebase source. Daily meditation: authorized encrypted link required on each device. Lexio: meditation handoff and sermon brief. 365 prayer: installed program URL or ICS file; private Google Sheets API authorization is not established. Apple/Google/Outlook: ICS import/export, not live OAuth bidirectional sync.
