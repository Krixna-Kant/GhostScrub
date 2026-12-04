import { useAppState, useAppDispatch } from './context/AppContext'
import DropZone from './components/DropZone'
import SampleLoader from './components/SampleLoader'
import FileList from './components/FileList'
import Dossier from './components/Dossier/Dossier'
import ExorciseButton from './components/ExorciseButton'
import DiffPanel from './components/DiffPanel'

function AppContent() {
  const { files, phase } = useAppState()
  const dispatch = useAppDispatch()

  const records = files.flatMap((f) => (f.meta ? [f.meta] : []))
  const hasFiles = files.length > 0
  const hasMeta = records.length > 0

  return (
    <div className="min-h-screen bg-ghost-bg text-ghost-text">
      {/* Header */}
      <header className="border-b border-ghost-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl" aria-hidden="true">👻</span>
          <div>
            <h1 className="font-mono text-lg font-bold text-ghost-neon tracking-widest uppercase">
              GhostScrub
            </h1>
            <p className="font-mono text-xs text-ghost-muted">Metadata Exorcist</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-ghost-muted px-2 py-1 rounded border border-ghost-border hidden sm:inline-block">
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

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* Intro */}
        {!hasFiles && (
          <section className="text-center space-y-2 py-4" aria-label="Introduction">
            <p className="font-mono text-ghost-muted text-sm max-w-xl mx-auto">
              Drop JPEG, PNG, or PDF files to extract and visualise their embedded metadata.
              Then exorcise it — permanently — without leaving your device.
            </p>
          </section>
        )}

        {/* Upload area */}
        <section aria-label="File intake">
          <DropZone />
          <div className="flex items-center justify-center mt-4">
            <SampleLoader />
          </div>
        </section>

        {/* File list */}
        {hasFiles && <FileList />}

        {/* Loading indicator */}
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

        {/* Dossier */}
        {hasMeta && <Dossier records={records} />}

        {/* Exorcise button */}
        {hasMeta && <ExorciseButton />}

        {/* Diff panel */}
        {phase === 'done' && <DiffPanel />}
      </main>

      {/* Footer */}
      <footer className="border-t border-ghost-border mt-16 px-6 py-4 text-center">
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
