# Native verification

Issue [#13](https://github.com/harindujayakody/open-pdf/issues/13) tracks native checks before distribution. Keep Firebase disabled for the default build.

## Android emulator

Build with JDK 21 and the Android SDK configured in `android/local.properties` or `ANDROID_HOME`.

```sh
npm ci
npm run build
npx cap sync android
cd android
./gradlew :app:assembleDebug
adb devices -l
adb -s <device-id> install -r app/build/outputs/apk/debug/app-debug.apk
adb -s <device-id> shell am start -n app.folio.pdf/.MainActivity
```

Use `gradlew.bat` on Windows. `install -r` preserves the existing app data. An emulator does not exercise automatic ML Kit page detection. Its system camera can exercise the manual capture fallback.

1. Scan and cancel a camera capture. Reopen the scanner, capture two pages, undo one and save a copy. Open the copy and check page order.
2. Open a PDF with interactive text fields, change one, save and reopen the copy. For an image-only page, check the English OCR results. Check the saved copy independently.
3. Open Activity and check that the test banner does not cover the navigation bar. Open the drawer, close it, switch tabs quickly and rotate the device. Confirm the banner follows its reserved space and does not remain over the drawer. Turn test ads off in Settings and confirm they disappear.
4. Check that Firebase controls are absent in a default build. The native plugins should not be included unless explicitly enabled.

The automated banner lifecycle tests use controlled native-call doubles for delayed responses, layout changes, consent denial and failures. They do not replace on-device ad and consent checks.

## Physical Android and iOS

On a supported Android phone, confirm automatic edge detection, crop review, cancellation and multi-page capture. Check the output on a second PDF viewer. Test light and dark launches and system insets.

On a Mac, run `npm run build` and `npx cap sync ios`, then compile and run the iOS target in Xcode. Check VisionKit capture and cancellation, OCR, interactive fields, save and share, splash appearance, rotation and the test banner. Confirm the default build excludes Firebase plugins and does not request notification permission.

AdMob demo IDs are for testing. Production consent requires an actual AdMob app and configured privacy messages. Review the consent form and data disclosures in each relevant region before release; the emulator tests do not establish production compliance. See [RELEASE.md](../RELEASE.md).
