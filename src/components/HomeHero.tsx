import DropZone from './DropZone'
import SampleLoader from './SampleLoader'

const THREATS = [
  {
    code: 'GPS',
    title: 'Exact locations',
    text: 'Photos often embed latitude and longitude — enough to map where you live, work, or travel.',
  },
  {
    code: 'DEV',
    title: 'Device fingerprints',
    text: 'Make, model, and serial numbers can link files back to a specific camera or phone.',
  },
  {
    code: 'ID',
    title: 'Identity residue',
    text: 'Author names, software trails, and edit history quietly name who created a file.',
  },
] as const

const STEPS = [
  {
    n: '01',
    title: 'Scan',
    text: 'Drop JPEG, PNG, or PDF files. GhostScrub reads embedded metadata entirely in your browser.',
  },
  {
    n: '02',
    title: 'Reveal',
    text: 'See the Ghost’s Dossier — map pins, timeline, devices, and privacy inferences in one view.',
  },
  {
    n: '03',
    title: 'Exorcise',
    text: 'Strip the leaks, verify with a before/after diff, and download clean files. Nothing is uploaded.',
  },
] as const

/**
 * Scrollable landing: hero → why → how → privacy → intake CTA.
 */
export default function HomeHero() {
  return (
    <div className="home-landing">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section
        className="home-hero relative min-h-[calc(100vh-4.5rem)] flex flex-col justify-center overflow-hidden"
        aria-label="GhostScrub home"
      >
        <div className="home-hero-stage absolute inset-0 pointer-events-none" aria-hidden="true">
          <svg
            className="home-hero-visual absolute inset-0 w-full h-full"
            viewBox="0 0 1200 800"
            preserveAspectRatio="xMidYMid slice"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <radialGradient id="hero-glow" cx="50%" cy="42%" r="45%">
                <stop offset="0%" stopColor="#39ff14" stopOpacity="0.14" />
                <stop offset="45%" stopColor="#1a7a08" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#0d0d0f" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="hero-beam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#39ff14" stopOpacity="0" />
                <stop offset="50%" stopColor="#39ff14" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
              </linearGradient>
            </defs>

            <rect width="1200" height="800" fill="#0d0d0f" />
            <rect width="1200" height="800" fill="url(#hero-glow)" />

            <g opacity="0.22" stroke="#39ff14" strokeWidth="0.6" fill="none">
              {Array.from({ length: 12 }).map((_, i) => (
                <line
                  key={`h-${i}`}
                  x1="0"
                  y1={420 + i * 32}
                  x2="1200"
                  y2={460 + i * 28}
                />
              ))}
              {Array.from({ length: 17 }).map((_, i) => {
                const x = 100 + i * 65
                return (
                  <line
                    key={`v-${i}`}
                    x1={x}
                    y1="420"
                    x2={200 + (i - 8) * 90}
                    y2="800"
                  />
                )
              })}
            </g>

            <g transform="translate(600 300)" className="home-hero-reticle">
              <circle r="118" fill="none" stroke="#39ff14" strokeWidth="1" opacity="0.25" />
              <circle r="88" fill="none" stroke="#39ff14" strokeWidth="1.2" opacity="0.4" className="home-hero-ring" />
              <circle r="52" fill="none" stroke="#39ff14" strokeWidth="1.5" opacity="0.55" />
              <line x1="-160" y1="0" x2="-100" y2="0" stroke="#39ff14" strokeWidth="1.5" opacity="0.5" />
              <line x1="100" y1="0" x2="160" y2="0" stroke="#39ff14" strokeWidth="1.5" opacity="0.5" />
              <line x1="0" y1="-160" x2="0" y2="-100" stroke="#39ff14" strokeWidth="1.5" opacity="0.5" />
              <line x1="0" y1="100" x2="0" y2="160" stroke="#39ff14" strokeWidth="1.5" opacity="0.5" />
              <foreignObject x="-40" y="-40" width="80" height="80">
                <div className="home-hero-ghost-mark">
                  <span>👻</span>
                </div>
              </foreignObject>
            </g>

            <rect
              className="home-hero-beam"
              x="0"
              y="0"
              width="1200"
              height="48"
              fill="url(#hero-beam)"
              opacity="0.7"
            />

            <g stroke="#39ff14" strokeWidth="1" opacity="0.3">
              <path d="M40 40 h28 M40 40 v28" fill="none" strokeWidth="2" opacity="0.7" />
              <path d="M1160 40 h-28 M1160 40 v28" fill="none" strokeWidth="2" opacity="0.7" />
              <path d="M40 760 h28 M40 760 v-28" fill="none" strokeWidth="2" opacity="0.7" />
              <path d="M1160 760 h-28 M1160 760 v-28" fill="none" strokeWidth="2" opacity="0.7" />
            </g>
          </svg>
          <div className="home-hero-crt" />
        </div>

        <div className="relative z-10 w-full max-w-3xl mx-auto px-4 py-16 sm:py-20 text-center">
          <p className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.35em] text-ghost-neon/80 mb-4 home-hero-fade">
            Forensic darkroom · 100% offline
          </p>

          <h1 className="font-mono text-4xl sm:text-6xl md:text-7xl font-bold tracking-widest uppercase text-ghost-neon home-hero-brand">
            GhostScrub
          </h1>

          <p className="mt-5 font-mono text-sm sm:text-base text-ghost-text tracking-wide home-hero-fade">
            See the ghosts in your files. Then erase them.
          </p>

          <p className="mt-3 font-sans text-sm text-ghost-muted max-w-lg mx-auto home-hero-fade">
            A client-side metadata exorcist for JPEG, PNG, and PDF — find hidden location,
            device, and identity leaks before you share.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 home-hero-cta">
            <a href="#intake" className="ghost-btn-primary px-6 py-3">
              Start scanning ↓
            </a>
            <a href="#how-it-works" className="ghost-btn-secondary px-6 py-3">
              How it works
            </a>
          </div>
        </div>

        <a
          href="#why"
          className="home-scroll-hint absolute bottom-6 left-1/2 -translate-x-1/2 z-10 font-mono text-[10px] uppercase tracking-[0.3em] text-ghost-muted hover:text-ghost-neon transition-colors"
          aria-label="Scroll to learn more"
        >
          Scroll
          <span className="home-scroll-chevron block mx-auto mt-2" aria-hidden="true" />
        </a>
      </section>

      {/* ── Why it matters ───────────────────────────────────── */}
      <section
        id="why"
        className="home-section border-t border-ghost-border"
        aria-labelledby="why-heading"
      >
        <div className="max-w-5xl mx-auto px-4 py-16 sm:py-20">
          <p className="field-label mb-3">The problem</p>
          <h2
            id="why-heading"
            className="font-mono text-xl sm:text-2xl font-medium text-ghost-neon uppercase tracking-widest"
          >
            Your files talk behind your back
          </h2>
          <p className="mt-3 font-sans text-sm sm:text-base text-ghost-muted max-w-2xl">
            Sharing a photo or PDF can also share where it was taken, which device shot it,
            and who authored it — even when the image looks harmless.
          </p>

          <ul className="mt-10 divide-y divide-ghost-border border-y border-ghost-border">
            {THREATS.map((t) => (
              <li
                key={t.code}
                className="py-6 sm:py-7 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-8"
              >
                <span className="font-mono text-xs text-ghost-crimson tracking-widest uppercase shrink-0 w-16">
                  {t.code}
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-sm text-ghost-text tracking-wide">{t.title}</p>
                  <p className="mt-1.5 font-sans text-sm text-ghost-muted max-w-xl">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section
        id="how-it-works"
        className="home-section border-t border-ghost-border bg-ghost-surface/40"
        aria-labelledby="how-heading"
      >
        <div className="max-w-5xl mx-auto px-4 py-16 sm:py-20">
          <p className="field-label mb-3">Protocol</p>
          <h2
            id="how-heading"
            className="font-mono text-xl sm:text-2xl font-medium text-ghost-neon uppercase tracking-widest"
          >
            How GhostScrub works
          </h2>
          <p className="mt-3 font-sans text-sm sm:text-base text-ghost-muted max-w-2xl">
            Three steps. No account. No server. Files stay on your machine the entire time.
          </p>

          <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {STEPS.map((s) => (
              <li key={s.n} className="relative">
                <p className="font-mono text-3xl text-ghost-neon/25 tracking-widest">{s.n}</p>
                <h3 className="mt-2 font-mono text-sm uppercase tracking-widest text-ghost-neon">
                  {s.title}
                </h3>
                <p className="mt-3 font-sans text-sm text-ghost-muted leading-relaxed">
                  {s.text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Privacy ──────────────────────────────────────────── */}
      <section
        className="home-section border-t border-ghost-border"
        aria-labelledby="privacy-heading"
      >
        <div className="max-w-5xl mx-auto px-4 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="field-label mb-3">Guarantee</p>
            <h2
              id="privacy-heading"
              className="font-mono text-xl sm:text-2xl font-medium text-ghost-neon uppercase tracking-widest"
            >
              Zero uploads. Zero cloud.
            </h2>
            <p className="mt-4 font-sans text-sm sm:text-base text-ghost-muted leading-relaxed">
              Extraction and scrubbing run in your browser. There is no backend for your
              files to hit — GhostScrub is built so sensitive metadata never leaves the device.
            </p>
          </div>

          <dl className="mt-10 grid gap-6 sm:grid-cols-3 font-mono text-xs">
            <div>
              <dt className="text-ghost-muted uppercase tracking-widest">Network</dt>
              <dd className="mt-1 text-ghost-neon text-sm tracking-wide">Client-side only</dd>
            </div>
            <div>
              <dt className="text-ghost-muted uppercase tracking-widest">Storage</dt>
              <dd className="mt-1 text-ghost-neon text-sm tracking-wide">Memory, then gone</dd>
            </div>
            <div>
              <dt className="text-ghost-muted uppercase tracking-widest">Formats</dt>
              <dd className="mt-1 text-ghost-neon text-sm tracking-wide">JPEG · PNG · PDF</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ── Intake CTA ───────────────────────────────────────── */}
      <section
        id="intake"
        className="home-section border-t border-ghost-border"
        aria-labelledby="intake-heading"
      >
        <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20 text-center">
          <p className="field-label mb-3">Begin</p>
          <h2
            id="intake-heading"
            className="font-mono text-xl sm:text-2xl font-medium text-ghost-neon uppercase tracking-widest"
          >
            Drop evidence. Start the scan.
          </h2>
          <p className="mt-3 font-sans text-sm text-ghost-muted max-w-md mx-auto">
            Or load the haunted sample case to see the full dossier without using your own files.
          </p>

          <div className="mt-8 text-left sm:text-center">
            <DropZone variant="hero" />
            <div className="mt-4 flex justify-center">
              <SampleLoader />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
