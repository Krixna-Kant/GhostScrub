# GhostScrub — Requirements

## Overview

GhostScrub is a 100% client-side web application that extracts, visualises, and permanently removes metadata from JPEG, PNG, and PDF files. No file data ever leaves the user's device; there are no server uploads, no external API calls, and no telemetry.

---

## Functional Requirements

### FR-1: File Ingestion
- FR-1.1: Accept JPEG, PNG, and PDF files via drag-and-drop onto a drop zone.
- FR-1.2: Accept the same file types via a standard file-picker (`<input type="file">`).
- FR-1.3: Accept up to 20 files per session; warn but do not block beyond this limit.
- FR-1.4: Provide a "Load Haunted Sample Case" button that injects exactly 4 pre-bundled synthetic files:
  - `haunted_portrait.jpg` — JPEG with GPS, timestamp, and camera EXIF.
  - `device_sync.png` — PNG with software and edit-history XMP.
  - `travel_notes.pdf` — PDF with author, creation date, and GPS coordinate in XMP.
  - `receipts_scan.jpg` — JPEG with device serial number and timezone offset.

### FR-2: Metadata Extraction
- FR-2.1: Parse JPEG and PNG metadata using **exifr** in the browser, covering EXIF, XMP, and IPTC namespaces.
- FR-2.2: Parse PDF metadata using **pdf-lib** (read `getTitle`, `getAuthor`, `getSubject`, `getKeywords`, `getCreator`, `getProducer`, `getCreationDate`, `getModificationDate`) plus raw XMP extraction from the document catalog.
- FR-2.3: Extract at minimum: GPS latitude/longitude/altitude, all date/time fields, camera/phone make and model, software version, device serial number, author/creator/artist, and XMP edit history.
- FR-2.4: All extraction runs synchronously in the main thread or a dedicated Web Worker; no data is sent off-device.

### FR-3: The Ghost's Dossier (Correlation & Visualisation)
- FR-3.1: Display a **world map** with pins for every GPS coordinate found across all files. The map must be rendered entirely from a bundled TopoJSON dataset (`world-atlas`) projected with `d3-geo`; it must make zero external tile or image requests.
- FR-3.2: Display a **chronological timeline** listing every date/time field found, labelled with its source file and field name, sorted oldest-to-newest.
- FR-3.3: Display a **device fingerprint panel** listing every unique device identifier found (make, model, serial, software, OS) deduplicated across files.
- FR-3.4: Display a **Privacy Inferences panel** with plain-language sentences derived strictly from the extracted data. Required inference rules:
  - If ≥ 2 GPS coordinates appear within 1 km of each other across different files → "Files suggest a frequent location near [lat, lon]."
  - If timestamps cluster between 06:00–09:00 or 17:00–20:00 local time → "Active hours suggest a commuting pattern."
  - If timestamps cluster between 22:00–06:00 → "Nocturnal activity pattern detected."
  - If ≥ 2 files share the same device make/model → "Primary device appears to be [Make Model]."
  - If author/creator fields are present → "Files are attributed to '[Author]'."
  - If software field contains known editing tools (Photoshop, Lightroom, GIMP, etc.) → "Post-processing detected via [Software]."

### FR-4: Exorcise (Scrubbing)
- FR-4.1: A single "Exorcise Files" button triggers scrubbing of all loaded files simultaneously.
- FR-4.2: Images (JPEG, PNG) are scrubbed by drawing each to an `OffscreenCanvas` and re-encoding via `toBlob` (JPEG at quality 0.95, PNG lossless). The resulting blob contains no EXIF, XMP, or IPTC data.
- FR-4.3: PDFs are scrubbed by loading the document with pdf-lib, copying all pages into a brand-new `PDFDocument`, setting all metadata fields to empty strings, omitting XMP metadata, and saving. The resulting PDF retains page content but carries no metadata.
- FR-4.4: Scrubbing runs in a Web Worker to keep the UI responsive.

### FR-5: Verification & Diff
- FR-5.1: Immediately after scrubbing, re-parse every cleaned output using the same extraction pipeline (FR-2).
- FR-5.2: Display a **Before vs. After** diff panel for each file, listing every field that was present before and is absent or empty after scrubbing. Fields that were already absent before scrubbing are not shown.
- FR-5.3: If any metadata field survives scrubbing, display a red warning badge on that file's diff row.

### FR-6: Download
- FR-6.1: Provide a "Download All Clean Files" button that packages all scrubbed outputs into a ZIP archive using **JSZip** and triggers a browser download.
- FR-6.2: Provide per-file download links in the diff panel.
- FR-6.3: The ZIP filename is `ghostscrub_clean_<ISO-date>.zip`.

### FR-7: Privacy Guarantees
- FR-7.1: The application must function entirely offline after the initial page load.
- FR-7.2: The Content Security Policy must block all external `connect-src`, `img-src` (beyond `blob:` and `data:`), and `script-src` origins.
- FR-7.3: No analytics, tracking pixels, or third-party scripts.

---

## Non-Functional Requirements

### NFR-1: Performance
- NFR-1.1: Extraction of a 10 MB JPEG must complete in under 3 seconds on a mid-range device.
- NFR-1.2: The map must render within 500 ms of the first GPS coordinate being available.
- NFR-1.3: The initial bundle (gzipped) must stay under 2 MB.

### NFR-2: Testing
- NFR-2.1: Property-based tests using **fast-check** must prove that for any metadata payload generated by the PBT framework, every cleaned image file contains zero GPS, author, and device fields when re-parsed by exifr.
- NFR-2.2: Property-based tests must prove the same guarantee for PDF files re-parsed by pdf-lib.
- NFR-2.3: Unit tests must cover each inference rule in FR-3.4 with at least one positive and one negative case.
- NFR-2.4: Tests run entirely in a Vitest + jsdom/happy-dom environment with no network access.

### NFR-3: Accessibility
- NFR-3.1: All interactive controls must be keyboard-accessible and have visible focus indicators.
- NFR-3.2: Colour contrast must meet WCAG 2.1 AA.
- NFR-3.3: The map must include an accessible text summary of plotted coordinates as an ARIA live region.

### NFR-4: Browser Support
- NFR-4.1: Target the last two versions of Chrome, Firefox, and Safari on desktop.
- NFR-4.2: `OffscreenCanvas` is required; display a graceful degradation message on unsupported browsers.
