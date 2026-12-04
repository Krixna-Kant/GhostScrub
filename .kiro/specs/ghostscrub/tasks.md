# GhostScrub — Tasks

## Phase 0: Project Bootstrap

- [x] Write requirements.md
- [x] Write design.md
- [x] Write tasks.md
- [x] 0.1: Scaffold Vite + React + TypeScript project (`npm create vite@latest`)
- [x] 0.2: Install all dependencies (exifr, pdf-lib, d3-geo, d3-zoom, topojson-client, world-atlas, jszip, fast-check, vitest, tailwindcss)
- [x] 0.3: Configure Tailwind, PostCSS, and path aliases
- [x] 0.4: Add CSP `<meta>` tag to `index.html`; configure Vite to serve offline
- [x] 0.5: Set up Vitest config with happy-dom and coverage

## Phase 1: Core Data Layer

- [x] 1.1: Implement `src/lib/extraction.ts` — exifr image extraction returning `MetadataRecord`
- [x] 1.2: Extend `extraction.ts` — pdf-lib PDF extraction returning `MetadataRecord`
- [x] 1.3: Implement `src/lib/geo.ts` — Haversine distance and coordinate clustering
- [x] 1.4: Implement `src/lib/inference.ts` — all 6 inference rules as pure functions
- [x] 1.5: Implement `src/lib/diff.ts` — before/after diff computation
- [x] 1.6: Write unit tests for inference rules (each rule: 1 positive + 1 negative case)
- [x] 1.7: Write unit tests for extraction (known fixture files → expected fields)

## Phase 2: Scrubbing Pipeline

- [x] 2.1: Implement `src/workers/scrubber.worker.ts` — image scrubbing via OffscreenCanvas
- [x] 2.2: Extend scrubber worker — PDF scrubbing via pdf-lib copy-and-rebuild
- [x] 2.3: Implement `src/lib/scrubber.ts` — main-thread worker orchestration (post/receive messages)
- [x] 2.4: Write PBT tests for image scrubbing (fast-check: embed arbitrary meta → scrub → re-parse → zero sensitive fields)
- [x] 2.5: Write PBT tests for PDF scrubbing (same guarantee for PDFs)

## Phase 3: Synthetic Sample Files

- [x] 3.1: Create `scripts/generate-samples.mjs` — Node script using pdf-lib to produce 4 synthetic files with injected metadata
- [x] 3.2: Run sample generation; commit binary outputs to `src/data/samples/`
- [x] 3.3: Verify sample files parse correctly through the extraction pipeline

## Phase 4: UI Components

- [x] 4.1: Implement `AppState` context (React context + useReducer)
- [x] 4.2: Implement `DropZone.tsx` — drag-and-drop + file picker + per-file status badges
- [x] 4.3: Implement `SampleLoader.tsx` — loads the 4 bundled sample files into AppState
- [x] 4.4: Implement `WorldMap.tsx` — bundled TopoJSON SVG map with d3-geo, coordinate pins, tooltip, aria-live region
- [x] 4.5: Implement `Timeline.tsx` — sorted chronological event list
- [x] 4.6: Implement `DevicePanel.tsx` — deduplicated device fingerprints
- [x] 4.7: Implement `InferencePanel.tsx` — renders inference engine output
- [x] 4.8: Implement `Dossier.tsx` — tab container for Map / Timeline / Devices / Inferences
- [x] 4.9: Implement `ExorciseButton.tsx` — triggers scrubbing, shows progress
- [x] 4.10: Implement `DiffPanel.tsx` — before/after comparison per file, survived-field warnings
- [x] 4.11: Implement `DownloadButton.tsx` — JSZip packaging + per-file links
- [x] 4.12: Implement `App.tsx` — wire all components, global layout, haunted aesthetic

## Phase 5: Styling & Polish

- [x] 5.1: Apply haunted-forensic Tailwind theme (dark bg, neon green accents, monospace fields)
- [x] 5.2: Add CSS `@keyframes pulse` animation for map pins
- [x] 5.3: Add JetBrains Mono + Inter font references (via system font stack)
- [x] 5.4: Keyboard-accessibility pass: tab order, focus rings, ARIA labels
- [ ] 5.5: WCAG contrast check on all text/background colour pairs

## Phase 6: Integration & Verification

- [ ] 6.1: End-to-end manual smoke test: drop sample files → Dossier renders → Exorcise → verify diff shows all fields removed → download ZIP
- [ ] 6.2: Run full test suite; fix any failures
- [ ] 6.3: Run Lighthouse audit; fix performance and accessibility issues
- [ ] 6.4: Verify CSP blocks all external requests (devtools network tab, offline mode)
- [ ] 6.5: Bundle size check — confirm gzipped output ≤ 2 MB

## Dependency Map

```
Phase 0 → Phase 1 → Phase 2
Phase 1 → Phase 4 (components consume MetadataRecord)
Phase 2 → Phase 4 (ExorciseButton, DiffPanel consume ScrubResult)
Phase 3 → Phase 4 (SampleLoader imports binary assets)
Phase 4 → Phase 5 → Phase 6
```

## Key Interfaces (reference for all phases)

```typescript
// src/lib/types.ts (single source of truth)

export interface MetadataRecord {
  fileId: string;
  fileName: string;
  fileType: 'jpeg' | 'png' | 'pdf';
  raw: Record<string, unknown>;
  gps?: { lat: number; lon: number; alt?: number };
  timestamps: { field: string; value: Date }[];
  device?: { make?: string; model?: string; serial?: string; software?: string };
  author?: string;
  editHistory: string[];
}

export interface DiffEntry {
  field: string;
  before: unknown;
  after: unknown;
  scrubbed: boolean;
  survived: boolean;
}

export interface ScrubResult {
  fileId: string;
  cleanBlob: Blob;
  afterMeta: MetadataRecord;
  diff: DiffEntry[];
}

export interface FileEntry {
  id: string;
  file: File;
  meta?: MetadataRecord;
  scrubResult?: ScrubResult;
}

export type AppPhase = 'idle' | 'extracted' | 'scrubbing' | 'done';

export interface AppState {
  files: FileEntry[];
  phase: AppPhase;
}
```
