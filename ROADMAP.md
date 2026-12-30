# Capacitor PDF app | Roadmap and delivery plan

**First release goal** — A person can combine two documents, fix page order and orientation, check the result and share a new PDF in airplane mode. The originals stay untouched.

Build with React, TypeScript, Vite, Ionic React and Capacitor. Assume a new iOS and Android app for phones and tablets, local processing, no account and no document server. These are planning choices. Keep the processing engine browser-compatible. A public web release is optional and outside the mobile estimate. The supplied PDF Lumi links define the feature inventory. The supplied browser library list is a starting point for evaluation.

## Delivery sequence

Budget 10–12 weeks for a public MVP with two full-time engineers (one experienced in native mobile work), part-time design and QA, access to iOS builds and physical devices. This assumes an existing PDF engine passes the first trials. Re-estimate at the end of week 2. Later milestones are ordered by dependency, with no committed dates.

| Window | Deliverable | Exit test |
|---|---|---|
| Weeks 1–2 | App shell and PDF engine trial | Open two local files, merge and reopen a copy on both platforms. Record peak memory, time and fidelity. |
| Weeks 3–4 | Home, searchable tools, files, viewer, thumbnails, save and share | Import from a file provider, zoom, cancel export and resume after interruption without changing the source. |
| Weeks 5–6 | One page organizer for merge, split, reorder, delete, extract, rotate and crop | Undo a mixed edit, export multiple ranges and confirm page order, visible bounds and selectable text. |
| Weeks 7–8 | Mixed JPG/PNG to PDF, PDF to JPG/PNG, size analysis and compression | Check image orientation and resolution. A photo-heavy PDF shrinks while searchable text survives. Offer the original when savings are zero. |
| Weeks 9–10 | Private beta, accessibility, performance and failure handling | Pass the device and document tests below. Remove incomplete tools from the release menu. |
| Weeks 11–12 | Fixes, store assets, privacy declarations, notices and staged release | Recheck signed builds offline. Stop rollout on reproducible data loss or unreadable exports. |

If time is tight, defer compression and the byte report together. Keep output checks and recovery in the MVP.

## Navigation and interaction design

Place IonMenu and the main IonRouterOutlet inside IonSplitPane under IonReactRouter. Use IonTabs and IonTabBar for the four main sections. Each tab keeps its own stack and scroll position. Open the viewer and editor above the tabs with the current document session intact.

| Surface | Behavior |
|---|---|
| Splash | Use a native launch mark on light and dark backgrounds. Match the first frame, dismiss when the shell is ready and load recents afterward. |
| Bottom bar | Home shows Open PDF, common actions and recent files. Tools searches all categories and aliases. Files holds imports and exports. Activity shows running, failed and completed jobs. |
| Global drawer | Show favorites, eight tool categories, settings, privacy and licenses. Selecting a tool reuses the open file when compatible. Prompt before discarding edits. |
| Dynamic header | Show menu, section title and search at tab roots. Collapse large titles on scroll. In the viewer show back, filename, page position and share. In selection mode show count, undo and Done. Keep the drawer accessible through the overflow menu. |
| Editor | Replace tabs with a contextual action bar. Show a preview, estimated or actual size where relevant, then Save a copy and Share. Keep errors beside the option that needs attention. |
| Appearance | Default to System. Use the CSS prefers-color-scheme media query and listen for changes with matchMedia. Sync the native status bar on launch, resume and theme changes. Apply shared color tokens to navigation, sheets, status bar, controls and canvas immediately. Preserve PDF page colors. Offer Light and Dark overrides. |

**Drag rules.** At tab roots, drag from the leading 24 logical pixels to reveal the drawer. Track the finger, dim the content and settle by release velocity or halfway distance. Reverse drag or tap outside to close. Mirror for RTL. Give nested iOS back navigation and Android system gestures priority. Never intercept page zoom, thumbnail sorting, signing or cropping. Provide buttons for all gestures and respect reduced motion.

**Responsive layout.** Start below 600 logical pixels with a single column and overlay drawer. At 600–899 use a wider grid and optional thumbnail strip. At 900 and above pin the sidebar, move tab destinations into it and show a document beside its inspector. Use available window width in split screen. Preserve page, selection, zoom and pending changes on resize. Test large text, safe areas and landscape.

## Remaining releases and acceptance criteria

Each row is a separate deliverable. Use the same tool screen for format variants. Search should still find every named conversion.

| Release | Scope | Acceptance criteria |
|---|---|---|
| 1.1 Images | HEIC, WebP, BMP, single and multipage TIFF input, TIFF output, embedded image extraction | Preserve frame order, alpha where supported and original pixel dimensions for extraction. Distinguish extracting an image from rendering a page. |
| 1.1 Layout | CBZ to PDF, image-only PDF to CBZ, N-up, folded booklets and tiled posters | Bound archive expansion, preview reading order, booklet blanks, sheet size and poster overlap. |
| 1.2 Forms | Draw, type or import a visual signature, fill existing fields, create fillable fields and flatten fields or visible annotations | Reopen edited fields in another viewer. Confirm flattened marks print correctly. Label a visual signature clearly. |
| 1.2 Stamps | Page numbers, headers, footers, watermarks and Bates numbering | Preview ranges, offsets, rotation and numbering across documents. |
| 1.3 Privacy | Password protection, password removal with valid access, metadata removal and privacy scan | Require authorized access, use established engine APIs, never persist passwords. Report what was checked and what remains unsupported. |
| 1.3 Redaction | Remove selected text, images and regions permanently. Check for text behind opaque boxes | Require independent review before release. Test known hidden content, prior revisions and reused images with a second parser. Block unsupported cases. A clean cover-box scan cannot certify redaction. |
| 1.4 Text | PDF to Markdown and back, local HTML to PDF and PDF to self-contained HTML | Preview reading order, headings, footnotes and tables. Disable scripts and remote loads. Flag scans with no usable text. |
| 1.4 Data | One selected native-text table to CSV, multiple selected tables to Excel | Let users correct cells before export. Reopen the result and compare rows, columns and Unicode values. |
| 2.0 Office import | DOCX, XLSX and PPTX to PDF on device | Test font fallback, RTL, page breaks, all sheets fitted to pages and slide geometry. Warn about unsupported elements before export. |
| 2.0 Office export | Native-text PDF to editable DOCX and PPTX on device | Verify objects are editable. Show a preview and disclose layout differences. Treat OCR as a separate future decision. |
| 2.1 Diagnostics | Compare PDFs, recover readable pages from damaged files and run static print preflight | Align inserted, removed and changed pages. List unrecovered pages. Report page boxes, fonts, image resolution and color risks with explicit coverage limits. |

Run feasibility trials for Office fidelity, redaction and print separations before scheduling those releases. If a local engine cannot meet the target, narrow supported inputs or evaluate a licensed SDK. Never silently switch to remote processing.

## Technical plan

### Application structure

| Area | Responsibility |
|---|---|
| `src/app` | Ionic React shell, routing, CSS theme variables and app lifecycle. Use Ionic transitions first. |
| `src/features` | Home, tools, files, activity, viewer and editor. Use Zustand for selection and job state. Keep PDF bytes out of React state. |
| `src/pdf` | Typed operations, page model, validation and fixture tests. Keep this layer independent of Capacitor. |
| `src/workers` | PDF.js worker for reading and a separate worker for edits. Load expensive codecs only when requested. |
| `src/platform` | File picker, private storage, save destination, sharing, launch screen and status bar. Provide browser adapters for local development. |
| `ios` and `android` | Capacitor host projects, permissions, launch assets and any native plugins required after profiling. |

### Mobile processing decisions

1. **Import and export.** Evaluate a maintained picker with iOS Files and Android document provider support. Copy inputs into app-private storage before editing. Use Capacitor Filesystem for local files, a system save dialog for durable exports and Capacitor Share for explicit sharing. Test provider permissions and cancellation separately.
2. **Memory.** Compare a local WebView file URL with bounded reads on both platforms. Avoid whole-file base64 transfers across the bridge. Transfer ArrayBuffers to workers with clear ownership. A writer may still need the complete file in memory. Establish limits per operation and warn before exceeding them.
3. **Offline assets.** Package workers, WASM, fonts and CMaps with the app. Confirm production Vite paths resolve in both WebViews on a cold offline launch. Start with single-threaded WASM and test one representative JPEG encode before adopting more codecs.
4. **Recovery.** Persist preferences separately from a local SQLite index of documents and jobs. Checkpoint the editing instructions before processing. Treat interrupted jobs as retryable on resume. Avoid promising background completion. Evict canvases and pause rendering when Ionic caches an inactive page.
5. **Navigation.** Use IonMenu swipeGesture only where it will not conflict with back or document gestures. Use IonHeader and IonToolbar with safe-area spacing. Keep the same routes when IonSplitPane pins the menu. Test Android Back in order of open dialog, drawer, editor and tab history.

### Shared product rules

- **Tool catalog** — Each tool declares an ID, category, aliases, input formats, selection limits, options, output types and availability. Generate drawer, search and shortcuts from this catalog.
- **Document session** — Store source references and an ordered list of stable page IDs with source index, rotation and crop box. Undo edits against this model. Write only on export. Explain that cropping changes visible bounds and leaves hidden content in the file.
- **Processing** — Separate inspect, render, edit, convert and verify behind file-based interfaces. Pass local file handles or paths and small metadata across the native boundary. Run heavy work off the UI thread. Render visible thumbnails on demand with a bounded cache. Start with one heavy job at a time.
- **Job lifecycle** — Import a private working copy, inspect, configure, preview, process to a temporary file, verify, then publish a new file. Support progress, cancellation, retry and cleanup after restart. Check disk space and prevent name collisions. Avoid document content and filenames in logs.
- **Validation** — Reopen outputs independently where possible. Check expected page count, dimensions, text samples and changed-page renders. Validate non-PDF outputs with format-specific readers. Warn before edits that could invalidate existing digital signatures or lose forms, bookmarks or annotations.

### Library decisions to make before committing

| Supplied candidates | Trial and decision |
|---|---|
| PDF.js and @cantoo/pdf-lib | Bundle the matching PDF.js worker locally. Test canvas rendering, text selection and page transforms written by @cantoo/pdf-lib. Compare exports in a second viewer. If memory exceeds device limits, benchmark native processing for the failing operation. |
| jsquash JPEG, MozJPEG, libjpeg-turbo, UTIF, pako and HEIC decoders | Start with platform codecs. Measure unsupported formats and memory before adding codecs. Count shared PDF resources once in size reports and show unclassified bytes. Recompress eligible images while leaving text and vectors intact. |
| saxes, xmlchars, fflate, Zod, documents.js and office2pdf | Test parsing, packaging and layout separately. Verify actual workbook format. Choose an XLSX writer if the evaluated writer only produces XLS. |
| HarfBuzz, Noto, Liberation, CMaps, ICC profiles, OpenJPEG, JBIG2 and qcms | Test multilingual shaping, missing fonts, color and uncommon scans. Inventory assets bundled by the selected engine and measure offline footprint. |
| BERT Mini and ONNX Runtime Web | Optional privacy suggestions after deterministic checks. Benchmark a mobile runtime and measure missed examples and false alarms. Require human review. |
| Poppler, libheif, libde265, libeot and patched browser builds | Hold for distribution and maintenance review. Track exact versions, patches, notices, font rights and required source records for all shipped components. |

### First sprint backlog

| Days | App engineer | PDF engineer |
|---|---|---|
| 1–2 | Build Vite assets, sync Capacitor projects, launch signed test builds and implement themes, splash and routes | Prepare synthetic fixtures and expected output manifest. Define file-based engine interfaces. |
| 3–5 | Build drawer, tabs, dynamic header, file picker and responsive viewer shell | Compare rendering and writing options on iOS and Android. Record dependencies and memory. |
| 6–8 | Connect selection, preview, progress, cancel and share | Implement merge to a new file, independent reopen checks and temporary file cleanup. |
| 9–10 | Test gestures, theme changes, split screen and screen readers | Run stress tests, document failures, select engine or escalate to SDK evaluation. |

**Sprint demo** — In airplane mode, open a two-page PDF and a three-page PDF, reverse file order, merge, reopen all five pages and share a copy. Confirm both original files are unchanged. Repeat with cancellation and low storage.

**Release test set** — Include a small phone, a lower-memory Android device, an iPad and a resizable Android tablet. Exercise a 200-page text document, a 50 MB scan, mixed page sizes, rotated pages, transparent images, multilingual text, forms, protected files and malformed inputs. Measure first preview time, peak memory, export duration and responsiveness. Set device-specific budgets from sprint measurements. Verify VoiceOver, TalkBack, reduced motion, offline use, interrupted writes and cleanup.

### Week 2 decision

Proceed with the WebView engine if both release builds complete the offline demo, load a real worker and WASM codec, preserve selectable text and recover from cancellation. Record the largest successful fixture per device. If either WebView reloads under memory pressure, isolate the failing step, measure a native plugin alternative and revise the estimate before expanding scope.

## Engineering references

- [Ionic React routing and tabs](https://ionicframework.com/docs/react/navigation)
- [Ionic menu gestures](https://ionicframework.com/docs/api/menu)
- [Capacitor Filesystem](https://capacitorjs.com/docs/apis/filesystem)
- [Capacitor Share](https://capacitorjs.com/docs/apis/share)
- [Feature reference](https://pdflumi.app/)
