# OpenPDF product

OpenPDF helps people read and work with PDFs on their own device. The current build targets Android and iOS through Capacitor and includes a browser interface. It requires no account.

## Current workflows

| Area | Available in this build |
| --- | --- |
| Library | Import PDFs, view thumbnails, resume reading, rename and remove local copies, save and share. Three sample documents are included. |
| Reading | Page navigation, zoom, fit width and a text view for extractable text. |
| Pages | Merge, reverse, reorder, rotate, crop, delete, extract and split pages. The organizer includes selection and undo. |
| Optimization | Compression and size analysis. Compression checks the result for page geometry and extracted text. Savings depend on the source. |
| Images | Combine JPG and PNG images into a PDF. Export PDF pages as JPG or PNG, with ZIP output for multiple pages. |
| Scan | Android and iOS use a native document scanner. If it is unavailable, the system camera can capture pages manually. |
| Edit | Fill existing text fields. Detect selectable text or use English OCR for image-only pages, then save a copy. |
| Appearance | Light by default, Dark with a black background, or System. Mobile tool sheets support dragging. |
| Information | In-app privacy, data and support pages, clear local data, and AdMob test-ad controls. |

## Limits

The visual text editor covers existing page content; it does not remove it. Do not use it to redact private information. OCR is limited to English and may produce errors. Fonts, complex layouts, encrypted PDFs and signed documents may not survive every operation. Exported files should be checked independently. Camera page detection depends on the native scanner and needs physical-device validation. The emulator uses manual camera capture.

Local documents remain in app storage until removed or data is cleared. Clearing data does not remove copies exported elsewhere. Test ads use Google services. Firebase messaging and Crashlytics are disabled in the default build.

The current tools are the features listed above. Office conversion, secure redaction, digital signatures and other capabilities proposed in the original roadmap are not implemented in this build.

## Release status

The Android debug build has been installed on an API 33 emulator. An iOS build, native edge detection and store consent flows still need device verification. See [RELEASE.md](RELEASE.md) and [issue #13](https://github.com/harindujayakody/open-pdf/issues/13).
