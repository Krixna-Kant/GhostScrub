# GhostScrub — Design

## Tech Stack

| Concern | Choice | Rationale |
|---|---|---|
| Bundler | Vite 5 | Native ESM, fast HMR, easy asset inlining |
| UI framework | React 18 + TypeScript | Typed component model, concurrent rendering |
| Styling | Tailwind CSS v3 | Utility-first, no runtime CSS-in-JS overhead |
| Image metadata | exifr 7 | Full EXIF/XMP/IPTC browser parsing, tree-shakeable |
| PDF read/write | pdf-lib | Pure-JS PDF manipulation, no native deps |
| Map | d3-geo + world-atlas TopoJSON | Zero tile requests, fully bundled, offline-safe |
| ZIP | JSZip | Browser-native ZIP creation |
| Testing | Vitest + fast-check | PBT-capable, runs in jsdom, no network |
| Workers | Native Web Workers via Vite `?worker` import | Off-main-thread scrubbing |

---

## Application Architecture

```
src/
├── main.tsx                  # React root, CSP meta tag injection
├── App.tsx                   # Top-level layout and global state
│
├── components/
│   ├── DropZone.tsx          # Drag-and-drop + file picker
│   ├── SampleLoader.tsx      # "Load Haunted Sample Case" button
│   ├── Dossier/
│   │   ├── Dossier.tsx       # Tabs: Map | Timeline | Devices | Inferences
│   │   ├── WorldMap.tsx      # d3-geo SVG map with coordinate pins
│   │   ├── Timeline.tsx      # Sorted date/time event list
│   │   ├── DevicePanel.tsx   # Deduplicated device fingerprints
│   │   └── InferencePanel.tsx# Plain-language privacy inferences
│   ├── ExorciseButton.tsx    # Trigger scrubbing
│   ├── DiffPanel.tsx         # Before/After per-file comparison
│   └── DownloadButton.tsx    # ZIP + per-file download
│
├── workers/
│   └── scrubber.worker.ts    # OffscreenCanvas + pdf-lib scrubbing
│
├── lib/
│   ├── extraction.ts         # exifr + pdf-lib extraction, normalised MetadataRecord
│   ├── inference.ts          # Inference rule engine
│   ├── scrubber.ts           # Scrubbing logic (called from worker)
│   ├── diff.ts               # Before/After diff computation
│   └── geo.ts                # Haversine distance, coordinate clustering
│
├── data/
│   ├── world-110m.json       # Bundled TopoJSON (110m resolution)
│   └── samples/              # 4 synthetic files (generated at build time)
│       ├── haunted_portrait.jpg
│       ├── device_sync.png
│       ├── travel_notes.pdf
│       └── receipts_scan.jpg
│
└── tests/
    ├── extraction.test.ts    # Unit: field extraction correctness
    ├── inference.test.ts     # Unit: each inference rule ×2 cases
    ├── scrubber.pbt.test.ts  # PBT: cleaned files have zero sensitive fields
    └── diff.test.ts          # Unit: diff computation
```

---

## Data Model

### `MetadataRecord`
```typescript
interface MetadataRecord {
  fileId: string;           // stable hash of filename + size
  fileName: string;
  fileType: 'jpeg' | 'png' | 'pdf';
  raw: Record<string, unknown>;  // full parsed output from exifr / pdf-lib

  // Normalised fields (undefined = not present)
  gps?: { lat: number; lon: number; alt?: number };
  timestamps: { field: string; value: Date }[];
  device?: { make?: string; model?: string; serial?: string; software?: string };
  author?: string;
  editHistory: string[];    // XMP history entries
}
```

### `ScrubResult`
```typescript
interface ScrubResult {
  fileId: string;
  cleanBlob: Blob;
  afterMeta: MetadataRecord;
  diff: DiffEntry[];
}

interface DiffEntry {
  field: string;
  before: unknown;
  after: unknown;        // undefined = field removed
  scrubbed: boolean;     // before !== undefined && after === undefined
  survived: boolean;     // both before and after are non-empty
}
```

### `AppState`
```typescript
interface AppState {
  files: FileEntry[];
  phase: 'idle' | 'extracted' | 'scrubbing' | 'done';
}

interface FileEntry {
  id: string;
  file: File;
  meta?: MetadataRecord;
  scrubResult?: ScrubResult;
}
```

---

## Component Responsibilities

### `DropZone`
- Handles `dragover`, `dragleave`, `drop` DOM events.
- Calls `extraction.ts` for each accepted file and dispatches results into `AppState`.
- Shows file name, type badge, and extraction status per file.

### `WorldMap`
- Imports the bundled TopoJSON at module load time.
- Uses `d3-geo` `geoNaturalEarth1` projection.
- Renders an SVG with country paths, then overlays `<circle>` elements for each GPS coordinate.
- On hover, shows a tooltip with file name, lat/lon, and timestamp.
- Renders an `aria-live` region listing all coordinates as text.

### `Timeline`
- Flattens all `timestamps` arrays from all `MetadataRecord`s.
- Sorts by `Date` ascending.
- Renders as a vertical list with file colour coding and field labels.

### `InferencePanel`
- Pure function component: takes all `MetadataRecord[]` and renders sentences.
- Each inference maps to a named rule in `inference.ts` (testable in isolation).

### `scrubber.worker.ts`
- Receives `{ files: { id, arrayBuffer, type }[] }` from main thread.
- For images: creates `OffscreenCanvas`, draws `ImageBitmap`, re-encodes via `OffscreenCanvas.convertToBlob`.
- For PDFs: `PDFDocument.load(arrayBuffer)` → `PDFDocument.create()` → copy pages → save.
- Posts back `{ id, cleanArrayBuffer }[]`.

---

## Scrubbing Pipeline Detail

### Image (JPEG / PNG)
```
ArrayBuffer
  → createImageBitmap()          # decode, strips all metadata headers
  → OffscreenCanvas(w, h)
  → ctx.drawImage(bitmap)
  → canvas.convertToBlob({ type, quality })
  → Blob (clean)
```
`createImageBitmap` discards the EXIF/XMP/IPTC APP markers during decode; the re-encoded blob from canvas contains only raw pixel data plus the target format's minimal headers.

### PDF
```
ArrayBuffer
  → PDFDocument.load()           # parse existing PDF
  → PDFDocument.create()         # brand-new document, no metadata
  → copyPages(src, [0..n-1])     # copy page content without annotations metadata
  → addPage() for each copy
  → save()                       # serialise; no setTitle/setAuthor called → empty
  → Uint8Array (clean)
```

---

## Map Design

- **Projection**: `geoNaturalEarth1` — aesthetically balanced, familiar to non-specialists.
- **Dataset**: `world-atlas` `countries-110m.json` — ~100 KB, bundled as a static JSON import.
- **Interaction**: SVG zoom/pan via `d3-zoom` applied to a `<g>` transform.
- **Pins**: `<circle r="6">` with a pulsing CSS animation (haunted aesthetic) and `<title>` for native tooltip accessibility.
- **No tiles, no CDN, no network**: the entire map is SVG paths derived from TopoJSON.

---

## Inference Engine

Each rule is a pure function `(records: MetadataRecord[]) => string | null`.

| Rule ID | Input condition | Output sentence |
|---|---|---|
| `FREQ_LOCATION` | ≥ 2 GPS coords within 1 km (Haversine) | "Files suggest a frequent location near [lat], [lon]." |
| `COMMUTE_HOURS` | ≥ 2 timestamps in 06:00–09:00 or 17:00–20:00 | "Active hours suggest a commuting pattern." |
| `NOCTURNAL` | ≥ 2 timestamps in 22:00–06:00 | "Nocturnal activity pattern detected." |
| `PRIMARY_DEVICE` | ≥ 2 files with same make+model | "Primary device appears to be [Make Model]." |
| `AUTHOR_ID` | author field present in any file | "Files are attributed to '[Author]'." |
| `EDIT_SOFTWARE` | software field matches known editing tool | "Post-processing detected via [Software]." |

---

## Synthetic Sample Files (Build-Time Generation)

A Vite plugin or Node script (`scripts/generate-samples.ts`) uses `sharp` + `pdf-lib` at build time to produce four minimal synthetic files with injected EXIF/XMP metadata. These are committed as binary assets under `src/data/samples/`. The script is deterministic so outputs are reproducible.

| File | Injected metadata |
|---|---|
| `haunted_portrait.jpg` | GPS 48.8566°N 2.3522°E (Paris), DateTimeOriginal 2024-03-15T08:23:00, Make: Apple, Model: iPhone 15 Pro |
| `device_sync.png` | Software: Adobe Lightroom 7.0, XMP:HistoryAction: ["exported","adjusted"], CreateDate: 2024-03-15T17:45:00 |
| `travel_notes.pdf` | Author: "J. Moriarty", CreationDate: 2024-01-10T23:14:00, Subject: "Alpine route notes" |
| `receipts_scan.jpg` | GPS 48.8744°N 2.3026°E (near Paris), Make: Apple, Model: iPhone 15 Pro, SerialNumber: X7R2K9P4, DateTimeOriginal: 2024-03-16T08:55:00 |

The two JPEGs share the same device (triggering `PRIMARY_DEVICE`) and nearby GPS coordinates (triggering `FREQ_LOCATION`). The timestamps span morning and late-night (triggering `COMMUTE_HOURS` and `NOCTURNAL`).

---

## Property-Based Test Strategy

```typescript
// fast-check arbitraries
const metaArbitrary = fc.record({
  gps: fc.option(fc.record({ lat: fc.float({min:-90,max:90}), lon: fc.float({min:-180,max:180}) })),
  author: fc.option(fc.string()),
  make: fc.option(fc.string()),
  model: fc.option(fc.string()),
  serial: fc.option(fc.string()),
  software: fc.option(fc.string()),
  timestamps: fc.array(fc.date()),
});

// Property: scrub(embed(meta)) re-parsed has no GPS/author/device fields
fc.assert(fc.asyncProperty(metaArbitrary, async (meta) => {
  const file = await embedMetadataIntoSyntheticImage(meta);
  const clean = await scrubImage(file);
  const after = await extractMetadata(clean);
  return (
    after.gps === undefined &&
    after.author === undefined &&
    after.device?.make === undefined &&
    after.device?.model === undefined &&
    after.device?.serial === undefined
  );
}));
```

The `embedMetadataIntoSyntheticImage` helper writes a minimal valid JPEG/PNG with EXIF injected via a test-only writer (or by using `piexifjs` in test scope only).

---

## Visual Design

The UI uses a **haunted forensic dossier** aesthetic:

- Background: near-black (`#0d0d0f`)
- Primary text: off-white (`#e8e6e3`)
- Accent: sickly green (`#39ff14` neon green) for active/found states
- Warning: amber (`#f59e0b`) for survived metadata
- Danger: crimson (`#dc2626`) for scrub failures
- Font: `JetBrains Mono` (monospace) for metadata fields; `Inter` for prose
- Map: dark ocean (`#1a1f2e`), muted land (`#2d3340`), neon pin pulses
- All transitions: 150 ms ease; pins animate with a CSS `@keyframes pulse` ring

---

## Content Security Policy

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data:;
connect-src 'none';
worker-src 'self' blob:;
font-src 'self';
```

Injected via `<meta http-equiv="Content-Security-Policy">` in `index.html`. `connect-src 'none'` ensures no fetch/XHR can reach external servers even if a dependency attempts it.
