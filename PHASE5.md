# Folio Phase 5 verification

## Results

The production web build and Android debug build passed. All 12 Playwright tests passed. The debug package app.folio.pdf was installed on emulator-5554 (Android 13, API 33, WebView 109). Launch, local PDF rendering, thumbnail navigation, text view and restoring page 2 were checked on that emulator.

| Area | Coverage |
|---|---|
| Memory | A synthetic 200-page file with 50 MiB of unused stream data opened with full-file arrayBuffer reads blocked. A separate PDF over 50 MiB with embedded synthetic grayscale JPEG scans rendered first, last and first pages in Chrome. |
| Viewer | PDF.js requests 256 KiB ranges above 4 MiB. Thumbnails use groups of 24, visibility-based painting and a 180,000 pixel budget. Main page canvases cap at six million pixels and 4096 pixels per side. These limits cover canvas allocation only. |
| Accessibility | Automated axe WCAG A/AA checks on the home screen in light and dark themes, keyboard focus containment on the invalid-file dialog, and text reading in the viewer. The Aa button displays extracted text in source order. Scans require a text layer. |
| Browser compatibility | Chrome regression tests cover navigation, storage, editing, PDF compression, conversions, sharing via a test double, and output verification. Playwright WebKit with a mobile viewport exercised sample generation, storage, restart, page restoration and opening the organizer. |
| Native compatibility | Android debug APK installed and launched. Capacitor synced both platforms. iOS project reviewed for deployment target 16, identifier, export wiring and privacy resource inclusion. |

## Reproduce

Install Node dependencies with `npm ci`. Install Chrome and use `npx playwright install webkit`. Run `npm run build`, then `npm test`. The tests run the built Vite preview. Run `npx cap sync` after rebuilding before native development. With the Android SDK and JDK configured, run `./gradlew :app:assembleDebug` inside android. The APK is in app/build/outputs/apk/debug.

## Release checks still needed

- Build with Xcode on macOS. Test Files, share sheets, safe areas and VoiceOver on iPhone and iPad.
- Test TalkBack, document providers, background interruption, low storage and native exports on physical Android devices.
- Measure peak process and renderer memory under repeated large imports and exports. Full-document PDF rewrites, decoded image resources and ZIP creation can still consume substantial memory. Browser fallback storage may materialize a file as an array of chunks.
- Confirm large text, complex reading order and contrast across all editing dialogs. The automated accessibility scan covers the home screen.

