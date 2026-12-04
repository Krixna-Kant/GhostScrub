---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.ts", "src/**/*.tsx", "index.html", "vite.config.ts"]
---

# Privacy Architecture — Non-Negotiable Constraints

GhostScrub processes sensitive personal metadata. The following rules are absolute and must be enforced in every file, component, and dependency.

## 1. Zero External Network Calls

No user file data, metadata, or derived information may leave the browser.

- **`connect-src 'none'`** must remain set in the `<meta http-equiv="Content-Security-Policy">` tag in `index.html`. Do not change this to `'self'`, a URL, or `*`.
- Never introduce `fetch`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon`, or `EventSource` calls that point to any external origin.
- The world map TopoJSON is served from `/public/world-110m.json` (same-origin). This is the only permitted network fetch, and it resolves to a bundled static asset — no CDN, no tile server.
- No analytics scripts, tracking pixels, or third-party `<script>` tags may be added to `index.html`.
- Font loading must use self-hosted files or system font stacks. No Google Fonts or Adobe Fonts CDN imports.

## 2. Image Scrubbing — Canvas Re-encoding

Metadata removal for JPEG and PNG files must use the OffscreenCanvas pipeline exclusively:

```
ArrayBuffer → createImageBitmap() → OffscreenCanvas → ctx.drawImage() → canvas.convertToBlob()
```

- Do not use in-place EXIF stripping (e.g. piexifjs remove, ExifTool, or manual APP marker deletion). These approaches can leave residual XMP or IPTC segments.
- `createImageBitmap` discards all metadata headers during decode. The re-encoded blob from `convertToBlob` is the only valid clean output.
- JPEG quality must be `0.95` minimum. PNG must use `image/png` (lossless).
- Scrubbing runs in the main thread via `src/lib/scrubber.ts`. If moved to a Worker, `OffscreenCanvas` must still be used — not a polyfill.

## 3. PDF Scrubbing — Full Document Reconstruction

PDF metadata removal must use the copy-and-rebuild pipeline:

```
PDFDocument.load(src) → PDFDocument.create() → copyPages() → addPage() → save()
```

- Never mutate the source document's metadata fields directly and re-save. Always create a fresh `PDFDocument` with `PDFDocument.create()`.
- After copying pages, explicitly call `setTitle('')`, `setAuthor('')`, `setSubject('')`, `setKeywords([])`, `setCreator('')`, `setProducer('')` on the new document. Do not omit any of these calls.
- Do not embed XMP metadata in the new document.
- The property-based tests in `src/tests/scrubber.pbt.test.ts` must continue to pass after any change to the PDF scrubbing path.

## 4. Extraction Is Read-Only

`src/lib/extraction.ts` must never write to, upload, or cache the input files. It reads `ArrayBuffer`/`File` objects and returns a plain `MetadataRecord`. No side effects.

## 5. No Persistent Storage of Sensitive Data

- Do not write extracted metadata, GPS coordinates, author names, or device identifiers to `localStorage`, `sessionStorage`, `IndexedDB`, or cookies.
- In-memory `AppState` is acceptable and cleared on Reset.

## 6. Dependency Hygiene

Before adding any new npm dependency, verify it makes no outbound network calls at runtime (check its source or CSP test). pdf-lib and exifr are pre-approved. Any new dependency that phones home must be rejected.
