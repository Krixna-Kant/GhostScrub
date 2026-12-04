---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css", "tailwind.config.js"]
---

# Haunted UI Design System — Forensic X-Ray Darkroom Aesthetic

GhostScrub's visual identity is a forensic darkroom crossed with ghost-hunting equipment: near-black backgrounds, neon green readouts, monospace data fields, and amber/crimson warnings. Every design decision should feel like a CRT monitor in a dark lab reading evidence files.

## Color Tokens

These are the canonical values. Use the Tailwind aliases (`ghost-*`) in components — never hardcode hex values.

| Token | Tailwind class | Hex | Usage |
|---|---|---|---|
| Background | `bg-ghost-bg` | `#0d0d0f` | Page background, deepest layer |
| Surface | `bg-ghost-surface` | `#13141a` | Cards, panels, modals |
| Border | `border-ghost-border` | `#1e2030` | Panel outlines, dividers, table rows |
| Primary text | `text-ghost-text` | `#e8e6e3` | Body copy, field values |
| Muted text | `text-ghost-muted` | `#6b7280` | Labels, placeholders, secondary info |
| Neon green | `text-ghost-neon` / `bg-ghost-neon` | `#39ff14` | Active state, found metadata, success, map pins, the brand accent |
| Neon dim | `text-ghost-neon-dim` | `#1a7a08` | Neon hover states, subtle neon backgrounds |
| Amber | `text-ghost-amber` | `#f59e0b` | Warnings, survived metadata fields, residue badges |
| Crimson | `text-ghost-crimson` | `#dc2626` | Errors, scrub failures, the Exorcise button |
| Crimson dim | `bg-ghost-crimson-dim` | `#7f1d1d` | Crimson backgrounds, danger zones |
| Blue | `text-ghost-blue` | `#3b82f6` | Secondary file colour in timeline |

**Never use pure white (`#ffffff`) as a text colour on dark backgrounds** — use `ghost-text` (`#e8e6e3`) instead. Pure white breaks the darkroom atmosphere.

## Typography

### Typefaces

- **Monospace (data/code):** `JetBrains Mono`, fallback chain: `Fira Code`, `Consolas`, `monospace`
  - Apply via `font-mono` Tailwind class
  - Use for: all extracted metadata values, field labels, timestamps, GPS coordinates, file names, status badges, button text, the app title
- **Sans-serif (prose):** `Inter`, fallback: `system-ui`, `sans-serif`
  - Apply via `font-sans`
  - Use for: inference sentences in the Privacy Inferences panel, long-form descriptions

### Type scale rules

- App title: `text-lg font-bold tracking-widest uppercase font-mono text-ghost-neon`
- Section headings: `text-sm font-medium uppercase tracking-widest font-mono text-ghost-neon`
- Field labels: `text-xs uppercase tracking-widest font-mono text-ghost-muted` (use the `.field-label` component class)
- Field values: `text-sm font-mono text-ghost-text break-all` (use the `.field-value` component class)
- Body/inference text: `text-sm font-sans text-ghost-text`
- Timestamps and coordinates: always `font-mono text-xs`

## Component Patterns

### Panels

All content panels use the `.ghost-panel` component class:
```
bg-ghost-surface border border-ghost-border rounded-lg
```
No drop shadows. Borders only — the dark surface is the shadow.

### Buttons

| Variant | Class | When to use |
|---|---|---|
| Primary | `.ghost-btn-primary` | Download, positive confirmation |
| Danger | `.ghost-btn-danger` | Exorcise (destructive-feeling action) |
| Secondary | `.ghost-btn-secondary` | Load Sample, Reset, secondary actions |

All buttons use `font-mono text-sm`. The Exorcise button is always crimson (`.ghost-btn-danger`) — it must never look like a safe action.

### Status indicators

- **Active / found / clean:** neon green (`ghost-neon`)
- **Warning / residue / survived field:** amber (`ghost-amber`)
- **Error / failure:** crimson (`ghost-crimson`)
- **Pending / scanning:** `animate-ping` on a small neon dot
- **In progress:** `animate-spin` on an SVG icon

### Badges

Type badges (JPEG, PNG, PDF) use:
```
font-mono text-xs px-1.5 py-0.5 rounded bg-ghost-border text-ghost-muted uppercase
```

## Map Design

- Ocean/background: `#1a1f2e` (deep navy, not pure black)
- Land fill: `#2d3340` (dark slate)
- Country borders: `#3a4155`
- Graticule lines: `#1e2535`
- GPS pins: neon green core (`#39ff14`), white inner dot, pulsing ring via `map-pin-ring` CSS class
- Pin animation: `@keyframes map-pin-pulse` — scales between r=5 and r=8 with opacity fade over 2s

## Interaction & Motion

- All transitions: `duration-150 ease` — fast, never sluggish
- No decorative animations on content panels (no fade-in, no slide)
- The scan-line overlay (`.scan-overlay::after`) is optional and should only appear on the main drop zone or map, not on data tables
- Focus rings: `outline: 2px solid #39ff14; outline-offset: 2px` — the neon colour reinforces that focus is an active, intentional state

## Spacing

- Section gaps: `space-y-6` between major sections in the main layout
- Panel internal padding: `px-5 py-4` for headers, `p-5` for content areas
- Table cells: `px-5 py-2` (data-dense, scannable)

## Anti-patterns to Avoid

- No gradients on text or backgrounds (except the scan-line, which is functional)
- No border-radius larger than `rounded-xl` on the drop zone; panels use `rounded-lg`
- No coloured backgrounds on data panels — only `ghost-surface`
- No `font-bold` on metadata values — use `font-medium` at most; dense data reads better at regular weight
- No decorative icons in data tables — only status dots and chevrons
