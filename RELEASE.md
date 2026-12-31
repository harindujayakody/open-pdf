# OpenPDF distribution

Keep the existing app.folio.pdf identifier to preserve upgrades and local data. The display name is OpenPDF. Run npm ci, npm run build and npx cap sync. Android requires JDK 21 and the SDK configured in android/variables.gradle. Build iOS in Xcode.

## Store listing and app content

- Publish docs/index.html as a public, unrestricted HTML page. Use its #privacy link in Play Console. The same file is packaged in Settings. Support is apps@infiax.com.
- Describe the scanner as a native feature. OCR is English. Editable PDF fields are supported. Text overlays retain underlying content and cannot safely redact a document.
- Declare ads for a distribution containing ads. Review the merged manifest for advertising ID and permissions. Complete app access (no login), target audience, content rating, ads, privacy policy and Data safety for the exact release. There are no OpenPDF accounts. Document removal is in Settings → Clear data.
- Local PDF contents, scans and file names stay on device until the user shares a copy. Evaluate Google Mobile Ads and UMP collection and sharing of approximate location from IP, interactions, diagnostics and identifiers for advertising, analytics and fraud prevention. Verify optionality and encryption against the shipped SDKs. Revisit disclosures when adding services.
- Use the [Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311) and [Mobile Ads disclosure guide](https://developers.google.com/admob/android/privacy/play-data-disclosure).

## AdMob

The native Activity screen uses Google demo app and fixed banner IDs. No live inventory. Check consent and privacy options with an actual configured AdMob app before release. Set up applicable privacy messages in Privacy & messaging, replace both native application IDs and the banner IDs and remove testing mode only for live distribution. Publish the exact app-ads.txt record from AdMob at the root of the developer domain listed in the stores. A GitHub project subdirectory does not serve as the domain root. No publisher ID is bundled.

## Optional Firebase build

Disabled by default. Register the existing native identifiers in Firebase. Place google-services.json under android/app and add GoogleService-Info.plist to the iOS App target. Keep these files local. Set OPENPDF_FIREBASE=1 in the environment for both npx cap sync and Gradle builds. On iOS enable Push Notifications and Background Modes → Remote notifications, configure APNs credentials in Firebase and add the Crashlytics symbol upload phase for the Firebase Swift package. Check dSYM upload in Xcode.

Settings enables opt-in native crash reporting and notification subscription to openpdf_updates. Use the Firebase console to send a notification to this topic. No backend or private keys belong in this app. Before enabling, update the privacy policy and store disclosures for installation identifiers, registration tokens, notification subscriptions, device metadata, crash stack traces and diagnostics. See [Firebase disclosures](https://firebase.google.com/docs/android/play-data-disclosure). Unset OPENPDF_FIREBASE and sync again for the default build.

## Device review before distribution

Check edge detection, camera cancellation, multi-page scans, form field positions, OCR language limitations, large files, consent availability, banner placement with system insets, notification opt-out and crash delivery on supported devices. Inspect exported copies independently.
