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
The Firebase web configuration is public configuration from the existing dawn scheduler. No admin credentials, personal schedule records, secret links, or private account data are committed. Personal calendar records are separated by Firebase UID under:
- shepherdCalendarUsers/{uid}/events/{eventId}
- shepherdCalendarUsers/{uid}/preferences/main

Firestore Security Rules must explicitly permit only the verified owner with matching UID; the application must not rely on client filtering as access control. Because the Firebase account has reached its project limit, adding these two scoped matches to the existing project requires the owner's explicit approval. Existing dawn scheduler rules and data must not be changed.

```
match /shepherdCalendarUsers/{uid}/events/{eventId} {
  allow read, write: if owner() && request.auth.uid == uid;
}
match /shepherdCalendarUsers/{uid}/preferences/{prefId} {
  allow read, write: if owner() && request.auth.uid == uid;
}
```
The owner() function is the current existing project verified-owner predicate; confirm it before using the above additions. Default deny all other private paths. Firebase Authentication Google provider must authorize shepherdsdesk.github.io.

## Migration
From the prior ChatGPT-hosted version, open Backups / Integrations, export the personal JSON backup, then import into the standalone app after Google sign-in and permission verification. Private records are not automatically copied into GitHub. The previous app remains available until migration is confirmed.

## Connected sources
Dawn & pastoral schedules: read-only query of existing Firebase source. Daily meditation: authorized encrypted link required on each device. Lexio: meditation handoff and sermon brief. 365 prayer: installed program URL or ICS file; private Google Sheets API authorization is not established. Apple/Google/Outlook: ICS import/export, not live OAuth bidirectional sync.
