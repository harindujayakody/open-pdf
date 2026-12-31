<p align="center"><img src="assets/brand/logos/openpdf-lockup-horizontal.svg" alt="OpenPDF" width="360"></p>

<h1 align="center">OpenPDF</h1>

<p align="center">A local PDF workspace for reading, organizing, scanning and editing documents.</p>

<p align="center">
  <a href="https://github.com/harindujayakody/open-pdf/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/harindujayakody/open-pdf"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-087ea4?logo=react&amp;logoColor=white">
  <img alt="Capacitor 9" src="https://img.shields.io/badge/Capacitor-9-119eff?logo=capacitor&amp;logoColor=white">
  <img alt="Ionic 8" src="https://img.shields.io/badge/Ionic-8-3880ff?logo=ionic&amp;logoColor=white">
  <a href="https://github.com/harindujayakody/open-pdf/issues"><img alt="GitHub issues" src="https://img.shields.io/github/issues/harindujayakody/open-pdf"></a>
</p>

OpenPDF is a React and Ionic application packaged with Capacitor for Android and iOS. It also runs in a browser. Documents are processed on the device, and the local library keeps reading positions between sessions. The app does not require an account.

## What you can do

- **Read and manage** PDFs with page thumbnails, zoom, search, recent files, local storage, export and sharing.
- **Organize pages** by reordering, rotating, cropping, deleting, extracting or splitting them. The organizer supports selection and undo.
- **Combine and optimize** files with merge, reverse, compression and a file-size breakdown. Compression aims to preserve selectable text.
- **Convert** JPG and PNG images to PDF, or export PDF pages as JPG or PNG. Multiple exported images are packaged in a ZIP.
- **Scan and edit** using the native document scanner, or capture pages with the system camera when automatic scanning is unavailable. Fillable text fields can be edited. The editor can detect selectable text and use local English OCR for image-only pages.
- **Find tools** through search and category filters. Choose Light, Dark or System appearance in Settings.

Editing ordinary page text uses a visual overlay. The original content can remain underneath, so overlays are **not secure redactions**. OCR may miss or misread text. Keep an original and review exported files, especially signed or complex documents.

## Get started

Install Node.js and npm, then run:

```sh
npm ci
npm run dev
```

Open the Vite URL printed in the terminal. To build and run the existing browser tests:

```sh
npm run build
npm test
```

The test suite uses Playwright, Chrome and WebKit. Install the required browser binaries if they are missing. `npm run build` also copies PDF.js and OCR resources into the generated public assets directory.

## Build for devices

Android builds require JDK 21 and an Android SDK matching [android/variables.gradle](android/variables.gradle). Set `ANDROID_HOME` or create `android/local.properties` with `sdk.dir` pointing to your SDK.

```sh
npm run build
npx cap sync android
cd android
./gradlew :app:assembleDebug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. On Windows, use `gradlew.bat`. To work on iOS, run `npx cap sync ios` after the web build and open the iOS project in Xcode. Native identifiers remain `app.folio.pdf` for upgrade compatibility.

## Privacy, ads and Firebase

Files and OCR data are processed locally. Files sent through Share or Save are handled by the destination you select. Settings includes a clear-data control. [Privacy policy and support](https://harindujayakody.com/open-pdf/#privacy) explains storage, permissions and data handling.

The native Activity screen uses AdMob **test** units and offers ad controls in Settings. Firebase messaging and Crashlytics are excluded from the default native build. [RELEASE.md](RELEASE.md) describes the configuration and review needed before distribution.

## Documentation

- [Product capabilities and limits](Product.md)
- [Brand assets and usage](brand.md)
- [Architecture and development](docs/DEVELOPMENT.md)
- [Distribution and service setup](RELEASE.md)
- [Open issues](https://github.com/harindujayakody/open-pdf/issues)

## Technology

React, Ionic and Capacitor provide the interface and native shell. PDF.js renders documents, `@cantoo/pdf-lib` writes PDFs, Tesseract performs local English OCR, and IndexedDB and Capacitor Filesystem store library data. Worker threads handle PDF operations to keep the interface responsive.

The package metadata declares ISC. Third-party packages and fonts have their own licenses. Review their notices before distribution.

For support, contact [apps@infiax.com](mailto:apps@infiax.com).
