# Apple native + WidgetKit starter

This is a source-level starter, NOT a signed/installable iOS or macOS app. Requires macOS with Xcode, an Apple development team, a dedicated Firebase project configured for iOS/macOS and Google OAuth. No secret credentials are stored in this repository.

1. In Xcode, create a multiplatform SwiftUI app (bundle ID e.g. com.mokyangdesk.calendar) and add CalendarApp/CalendarApp.swift; use iOS/iPadOS 17+ and macOS 14+.
2. Add Swift packages firebase-ios-sdk (FirebaseCore, FirebaseAuth, FirebaseFirestore) and GoogleSignIn-iOS (GoogleSignIn). Configure per-platform Firebase app and add its actual GoogleService-Info.plist to the app target. Configure the REVERSED_CLIENT_ID URL scheme and Google Sign-In per-platform instructions.
3. Add a Widget Extension target, add CalendarWidget/CalendarWidget.swift to that target only. In both targets enable the same App Group group.com.mokyangdesk.calendar (or your own provisioned identifier, changing both files).
4. Build and test real device authentication with the same Google account as the web app. The Firestore security rules enforce same-user access.
5. Enable the widget and validate account switch, logout, title privacy, old-day expiration, no data display if app has not synced. Native read-only personal agenda only in this starter; editing, shared church events and recurrence expansion still need native testing/implementation.
6. App Store/TestFlight distribution requires appropriate Apple signing, review and developer account. A widget reads only the app group snapshot written by the app; OS controls WidgetKit refresh. It does not promise real-time/background refresh.

Do not add GoogleService-Info.plist to the widget extension. Do not write private event notes to the app group. Native package compilation and signed installation have NOT been run in this Linux workspace.
