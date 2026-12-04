import { useCallback, useState } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext'
import { extractMeta } from '../lib/extraction'

// Vite ?url imports for pre-bundled sample files (emitted as real assets in production)
import hauntedPortraitUrl from '../data/samples/haunted_portrait.jpg?url'
import deviceSyncUrl from '../data/samples/device_sync.png?url'
import travelNotesUrl from '../data/samples/travel_notes.pdf?url'
import receiptsScanUrl from '../data/samples/receipts_scan.jpg?url'

const SAMPLES = [
  { url: hauntedPortraitUrl, name: 'haunted_portrait.jpg', type: 'image/jpeg' },
  { url: deviceSyncUrl, name: 'device_sync.png', type: 'image/png' },
  { url: travelNotesUrl, name: 'travel_notes.pdf', type: 'application/pdf' },
  { url: receiptsScanUrl, name: 'receipts_scan.jpg', type: 'image/jpeg' },
]

/**
 * Convert a data: URL to a Blob without fetch().
 * Production CSP connect-src 'self' blocks fetch('data:...'), which Vite may
 * produce when assets are smaller than the inline limit.
 */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) throw new Error('Invalid data URL')

  const header = dataUrl.slice(0, comma)
  const payload = dataUrl.slice(comma + 1)
  const mime = header.match(/data:([^;,]+)/)?.[1] ?? 'application/octet-stream'
  const isBase64 = /;base64/i.test(header)

  if (isBase64) {
    const binary = atob(payload)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type: mime })
  }

  return new Blob([decodeURIComponent(payload)], { type: mime })
}

async function urlToFile(url: string, name: string, type: string): Promise<File> {
  if (url.startsWith('data:')) {
    return new File([dataUrlToBlob(url)], name, { type })
  }

  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to load sample ${name}`)
  const blob = await res.blob()
  return new File([blob], name, { type })
}

export default function SampleLoader() {
  const dispatch = useAppDispatch()
  const { phase } = useAppState()
  const [loading, setLoading] = useState(false)

  const loadSamples = useCallback(async () => {
    setLoading(true)
    try {
      const files: File[] = await Promise.all(
        SAMPLES.map(({ url, name, type }) => urlToFile(url, name, type)),
      )

      dispatch({ type: 'ADD_FILES', files })

      for (const file of files) {
        const id = `${file.name}-${file.size}-${file.lastModified}`
        try {
          const meta = await extractMeta(file)
          dispatch({ type: 'SET_META', fileId: id, meta })
        } catch (err) {
          dispatch({
            type: 'SET_ERROR',
            fileId: id,
            error: err instanceof Error ? err.message : 'Extraction failed',
          })
        }
      }
    } finally {
      setLoading(false)
    }
  }, [dispatch])

  const isDisabled = loading || phase === 'scrubbing'

  return (
    <button
      onClick={loadSamples}
      disabled={isDisabled}
      className="ghost-btn-secondary flex items-center gap-2 group"
      aria-label="Load haunted sample case with 4 pre-bundled synthetic files"
    >
      <svg
        className={`w-4 h-4 transition-transform ${loading ? 'animate-spin' : 'group-hover:rotate-12'}`}
        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        aria-hidden="true"
      >
        {loading
          ? <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3m0 12v3M3 12h3m12 0h3M6.343 6.343l2.121 2.121m7.072 7.072l2.121 2.121M6.343 17.657l2.121-2.121m7.072-7.072l2.121-2.121" />
          : <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
        }
      </svg>
      {loading ? 'Loading...' : 'Load Haunted Sample Case'}
    </button>
  )
}
