import { useEffect, useRef, useState } from 'react'
import { useAppState, useAppDispatch } from './context/AppContext'
import DropZone from './components/DropZone'
import SampleLoader from './components/SampleLoader'
import FileList from './components/FileList'
import Dossier from './components/Dossier/Dossier'
import ExorciseButton from './components/ExorciseButton'
import DiffPanel from './components/DiffPanel'
import ExposureBanner from './components/ExposureBanner'
import HomeHero from './components/HomeHero'
import { useForensicAudio } from './hooks/useForensicAudio'

function AppContent() {
  const { files, phase } = useAppState()
  const dispatch = useAppDispatch()
  const { soundOn, toggleSound, playScanHum, playExorciseChime } = useForensicAudio()

  const [scanTrigger, setScanTrigger] = useState(0)
  const prevPhase = useRef(phase)
  const bootHumPlayed = useRef(false)

  const records = files.flatMap((f) => (f.meta ? [f.meta] : []))
  const hasFiles = files.length > 0
  const hasMeta = records.length > 0

  useEffect(() => {
    if (bootHumPlayed.current) return
    bootHumPlayed.current = true
    const t = window.setTimeout(() => playScanHum(), 400)
    return () => window.clearTimeout(t)
  }, [playScanHum])

  useEffect(() => {
    const enteringScan =
      (phase === 'extracting' || phase === 'scrubbing') &&
      prevPhase.current !== phase

    if (enteringScan) {
      setScanTrigger((n) => n + 1)
      playScanHum()
    }

    if (phase === 'done' && prevPhase.current === 'scrubbing') {
      playExorciseChime()
    }

    prevPhase.current = phase
  }, [phase, playScanHum, playExorciseChime])

  return (
    <div className="min-h-screen bg-ghost-bg text-ghost-text">
      <header
        className={`
          sticky top-0 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-4 relative z-30
          bg-ghost-bg/90 backdrop-blur-sm
          ${hasFiles ? 'border-b border-ghost-border' : 'border-b border-ghost-border/60'}
        `}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-2xl flex-shrink-0" aria-hidden="true">👻</span>
          <div className="min-w-0">
            <p className="font-mono text-lg font-bold text-ghost-neon tracking-widest uppercase">
              GhostScrub
            </p>
            <p className="font-mono text-xs text-ghost-muted hidden sm:block">Metadata Exorcist</p>
          </div>
        </div>

        {!hasFiles && (
          <nav
            className="hidden md:flex items-center gap-5 font-mono text-[11px] uppercase tracking-widest text-ghost-muted"
            aria-label="Landing"
          >
            <a href="#why" className="hover:text-ghost-neon transition-colors">Why</a>
            <a href="#how-it-works" className="hover:text-ghost-neon transition-colors">How</a>
            <a href="#intake" className="hover:text-ghost-neon transition-colors">Scan</a>
          </nav>
        )}

        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            className="ghost-btn-secondary text-xs px-2.5 py-1.5"
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute forensic audio' : 'Enable forensic audio'}
            title={soundOn ? 'Sound on' : 'Sound off'}
          >
            {soundOn ? '🔊 Sound On' : '🔇 Sound Off'}
          </button>
          <span className="font-mono text-xs text-ghost-muted px-2 py-1 rounded border border-ghost-border hidden lg:inline-block">
            100% client-side · zero uploads
          </span>
          {hasFiles && (
            <button
              onClick={() => dispatch({ type: 'RESET' })}
              className="ghost-btn-secondary text-xs"
              aria-label="Reset — clear all files and start over"
            >
              Reset
            </button>
          )}
        </div>
      </header>

      {!hasFiles ? (
        <HomeHero />
      ) : (
        <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
          <section aria-label="File intake">
            <DropZone />
            <div className="flex items-center justify-center mt-4">
              <SampleLoader />
            </div>
          </section>

          <FileList scanTrigger={scanTrigger} />

          {phase === 'extracting' && (
            <div
              className="flex items-center gap-3 justify-center"
              aria-live="polite"
              aria-label="Extracting metadata"
            >
              <div className="w-3 h-3 rounded-full bg-ghost-neon animate-ping" aria-hidden="true" />
              <span className="font-mono text-sm text-ghost-muted">Scanning metadata...</span>
            </div>
          )}

          {hasMeta && <ExposureBanner />}
          {hasMeta && <Dossier records={records} scanTrigger={scanTrigger} />}
          {hasMeta && <ExorciseButton />}
          {phase === 'done' && <DiffPanel />}
        </main>
      )}

      <footer className="border-t border-ghost-border px-6 py-4 text-center relative z-10">
        <p className="font-mono text-xs text-ghost-muted">
          GhostScrub · All processing happens locally · No data ever leaves your device
        </p>
      </footer>
    </div>
  )
}

import { AppProvider } from './context/AppContext'

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  )
}
