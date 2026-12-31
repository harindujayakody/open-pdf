# Development

## Structure

`src/main.tsx` owns navigation, import and the library shell. `Viewer.tsx`, `Organizer.tsx`, `Studio.tsx` and `Convert.tsx` implement the reader and tools. `library.ts` stores file records in IndexedDB and native file contents through Capacitor Filesystem. PDF work is delegated to workers, while `render.ts` loads PDF.js and renders pages. `Services.tsx` contains test ads and optional Firebase controls.

`prepare-pdf.mjs` copies PDF.js and English OCR assets for the web build. `assets.mjs` regenerates native splash images from the brand SVG masters. The supplied Android launcher resources and iOS icon are checked in separately.

## Setup

Run `npm ci`, `npm run dev` and `npm run build`. `npm test` runs the Playwright suite against the Vite preview. Browser tests need Chrome and Playwright WebKit installed. Use `npx cap sync android` or `npx cap sync ios` after a web build. Android requires JDK 21 and the SDK versions specified in `android/variables.gradle`; iOS requires Xcode.

## Data and services

Keep the existing native app identifier when upgrading an installed copy. Firebase plugins are excluded unless `OPENPDF_FIREBASE=1` is set during sync and build. Configuration files stay local. See [RELEASE.md](../RELEASE.md) for service and distribution details.

Generated `dist/`, PDF assets, build output and local SDK settings are ignored by Git. Do not commit credentials or user documents.
