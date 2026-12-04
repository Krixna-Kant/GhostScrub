# GhostScrub

**Client-side metadata forensics and scrubbing for JPEG, PNG, and PDF.**

I built GhostScrub because I kept seeing the same quiet failure mode: people share a photo or a PDF that looks harmless, and the file still carries GPS coordinates, device serials, author names, and edit history. GhostScrub is my answer to that — a browser-only tool that helps you **find** those leaks, **understand** what they imply, and **remove** them without uploading anything.

<p align="center">
  <img src="docs/screenshots/01-homepage-hero.jpg" alt="GhostScrub landing hero" width="900" />
</p>

<p align="center">
  <a href="#built-with-kiro">Built with Kiro</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#privacy-model">Privacy model</a> ·
  <a href="#testing">Testing</a>
</p>

---

## Built with Kiro

I started GhostScrub in **[Kiro](https://kiro.dev)** for the **Kiro Hackathon**. The core product shape — requirements, design decisions, task breakdown, privacy rules, and UI steering — began there before I continued iterating on the implementation.

What I kept in the repo from that Kiro workflow:

| Artifact | Path | Role |
|---|---|---|
| Specs | [`.kiro/specs/ghostscrub/`](.kiro/specs/ghostscrub/) | Requirements, design, and implementation tasks I used to scope the forensic pipeline |
| Steering | [`.kiro/steering/privacy-architecture.md`](.kiro/steering/privacy-architecture.md) | Non-negotiable offline / client-side privacy constraints |
| Steering | [`.kiro/steering/haunted-ui-design.md`](.kiro/steering/haunted-ui-design.md) | Forensic darkroom visual system (tokens, typography, map rules) |
| Hooks | [`.kiro/hooks/`](.kiro/hooks/) | Save-time checks — property-based tests on `src/lib/` changes, and a network-audit reminder for UI components |

Working in Kiro helped me lock the privacy architecture early (no uploads, canvas re-encode for images, PDF rebuild instead of in-place Info edits) so the UI work later could stay dramatic without weakening the security model.

---

## Why I built this

Embedded metadata is useful for creators and painful for privacy. A single JPEG can expose:

| Leak class | What I look for | Why it matters |
|---|---|---|
| Location | GPS latitude / longitude | Places where you live, work, or travel |
| Device | Make, model, serial, software | Fingerprints that tie files to hardware |
| Identity | Author, producer, edit history | Names and tooling trails left in the file |

I wanted a tool that stays honest about those risks, visualizes them clearly, and then proves the cleanup with a before/after diff — all while keeping processing on the user’s machine.

---

## What GhostScrub does

1. **Scan** — Drop JPEG, PNG, or PDF files (or load the bundled sample case).
2. **Reveal** — Inspect cross-file correlation in the dossier: offline world map, timeline, devices, and privacy inferences.
3. **Exorcise** — Strip sensitive metadata with canvas re-encoding (images) or document rebuild (PDFs).
4. **Verify** — Review a field-level before/after diff and download clean files (including a ZIP of everything).

<p align="center">
  <img src="docs/screenshots/03-dossier-map.jpg" alt="Ghost dossier with offline GPS map" width="900" />
</p>

<p align="center">
  <em>Figure: After a scan, the dossier plots GPS pins on a fully offline tactical map.</em>
</p>

---

## Screenshots

### Landing

The homepage explains the threat model, the three-step protocol, and the offline guarantee before you drop a single file.

<p align="center">
  <img src="docs/screenshots/02-homepage-full.jpg" alt="Full GhostScrub landing page" width="900" />
</p>

### Exposure readout

Once files are scanned, I surface a live exposure score with counters for GPS pins, devices, and identity residue.

<p align="center">
  <img src="docs/screenshots/06-exposure-banner.jpg" alt="Critical exposure threat banner with leak counters" width="900" />
</p>

### After exorcism

When scrubbing finishes, the banner settles to a clean status and the verification panel appears below the dossier.

<p align="center">
  <img src="docs/screenshots/05-exorcised-status.jpg" alt="Exorcised status and dossier after scrubbing" width="900" />
</p>

### Verification diff

Every removed (or surviving) field is listed so you can confirm the result yourself before downloading.

<p align="center">
  <img src="docs/screenshots/04-verification-diff.jpg" alt="Before vs after metadata verification diff" width="900" />
</p>

---

## How it works

```mermaid
flowchart LR
  A[Drop files<br/>JPEG · PNG · PDF] --> B[Extract metadata<br/>exifr / pdf-lib]
  B --> C[Dossier view<br/>Map · Timeline · Devices · Inferences]
  C --> D[Exorcise]
  D --> E{File type?}
  E -->|Image| F[OffscreenCanvas<br/>re-encode]
  E -->|PDF| G[PDFDocument.create<br/>copy pages · clear Info]
  F --> H[Re-extract + diff]
  G --> H
  H --> I[Download clean files]
```

### End-to-end pipeline

```mermaid
sequenceDiagram
  participant U as You (browser)
  participant UI as GhostScrub UI
  participant X as Extraction
  participant S as Scrubber
  participant D as Diff

  U->>UI: Drop or load sample files
  UI->>X: Read ArrayBuffer locally
  X-->>UI: MetadataRecord[]
  UI-->>U: Dossier + exposure score
  U->>UI: Exorcise Files
  UI->>S: Scrub in-browser
  S-->>UI: Clean Blob + afterMeta
  UI->>D: Compare before vs after
  D-->>U: Verification table + downloads
  Note over U,D: No file bytes leave the browser
```

### Scrubbing strategy (by design)

| Format | Approach | Intent |
|---|---|---|
| JPEG / PNG | `createImageBitmap` → `OffscreenCanvas` → `convertToBlob` | Decode discards metadata headers; re-encode produces a clean raster |
| PDF | `PDFDocument.load` → `PDFDocument.create` → `copyPages` → clear Info fields → `save` | Rebuild the document instead of mutating Info/XMP in place |

I intentionally avoid “strip EXIF in place” shortcuts for images. Re-encoding through the canvas pipeline is the reliable way to leave residual XMP/IPTC behind.

---

## Architecture

```mermaid
flowchart TB
  subgraph Browser["Browser (single origin)"]
    direction TB
    App[React App<br/>AppState / phases]
    Comp[UI components<br/>Home · FileList · Dossier · Diff]
    Lib[Core libraries<br/>extraction · inference · scrubber · diff · geo]
    Assets[Bundled assets<br/>world-110m.json · sample files]

    App --> Comp
    Comp --> Lib
    Comp --> Assets
  end

  External((Internet)) -.->|blocked for file data| Browser
```

| Layer | Responsibility |
|---|---|
| `src/components/` | Presentation only — landing, intake, dossier, exposure banner, verification |
| `src/lib/extraction.ts` | Read-only metadata extraction |
| `src/lib/inference.ts` | Cross-file privacy inferences |
| `src/lib/scrubber.ts` | Image canvas scrub + PDF rebuild |
| `src/lib/diff.ts` | Before/after field comparison |
| `src/lib/geo.ts` | Coordinate helpers / clustering |
| `public/world-110m.json` | Offline TopoJSON for the map (same-origin) |

---

## Privacy model

GhostScrub is built around a non-negotiable rule: **user file data never leaves the browser**.

- Extraction and scrubbing run locally in memory.
- Sensitive metadata is not written to `localStorage`, `sessionStorage`, IndexedDB, or cookies.
- The world map uses a bundled TopoJSON asset — no tile servers, no external map APIs.
- Fonts use system / self-hosted stacks — no third-party font CDNs.
- Content Security Policy is configured to keep the app same-origin.

If you disconnect from the network after the first load (and the app + map asset are cached), the forensics workflow still makes sense as a local tool.

---

## Tech stack

- **UI:** React 19, TypeScript, Tailwind CSS, Vite
- **Images:** `exifr`, `OffscreenCanvas`
- **PDF:** `pdf-lib`
- **Map:** `d3-geo`, `topojson-client`, bundled `world-atlas` geometry
- **Tests:** Vitest, fast-check (property-based scrubbing tests)

---

## Getting started

### Prerequisites

- Node.js 18+ (Node 20 recommended)
- npm

### Install and run

```bash
git clone https://github.com/Krixna-Kant/GhostScrub.git
cd GhostScrub
npm install
npm run dev
```

Open the URL Vite prints (typically `http://localhost:5173`).

### Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local development server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview the production build |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Watch mode |
| `npm run generate-samples` | Regenerate synthetic sample files |

### Try it without your own files

On the landing page, use **Load Haunted Sample Case**. I ship four synthetic files so you can explore the dossier, map, and scrub path immediately.

---

## Testing

I keep the scrubbing path under property-based tests so cleanup stays honest as the code evolves:

```bash
npm test
```

Coverage focuses on:

- PDF author / device / GPS fields disappearing after rebuild
- Diff correctness for scrubbed vs survived fields
- Geo clustering helpers
- Inference triggers for location, device, and identity patterns

---

## Project layout

```text
GhostScrub/
├── .kiro/                  # Kiro specs, steering docs, and agent hooks
│   ├── specs/ghostscrub/   # Requirements · design · tasks
│   ├── steering/           # Privacy + haunted UI design rules
│   └── hooks/              # Post-save PBT + network-audit hooks
├── public/                 # Static assets (map TopoJSON, icon)
├── docs/screenshots/       # README screenshots
├── src/
│   ├── components/         # UI (landing, dossier, diff, exposure)
│   ├── context/            # In-memory app state
│   ├── hooks/              # Optional Web Audio feedback
│   ├── lib/                # Extraction, scrubbing, inference, diff, geo
│   ├── data/samples/       # Bundled sample case
│   └── tests/              # Unit + property-based tests
├── scripts/                # Sample generation
└── package.json
```

---

## Roadmap ideas

These are directions I may pursue next — not promises:

- Stronger PDF residue handling where Info fields survive rebuild edge cases
- Optional batch folders via File System Access API (still local)
- Exportable forensic reports (JSON) with values redacted by default
- Additional container formats only if they can stay fully offline

---

## License

MIT. See [`LICENSE`](LICENSE).

---

## Acknowledgements

GhostScrub began as a **Kiro Hackathon** project. I used Kiro to turn the idea into specs, steering documents, and hooks before shipping the forensic UI and scrubbing pipeline.

I also rely on excellent open-source building blocks — especially `exifr`, `pdf-lib`, `d3-geo`, and the Natural Earth–derived geometries in `world-atlas` — to keep GhostScrub offline, inspectable, and practical.

If GhostScrub helps you catch a leak before a file leaves your machine, it did what I set out to build.
