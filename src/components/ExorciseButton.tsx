import { useCallback, useState } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext'
import { scrubFiles } from '../lib/scrubber'

export default function ExorciseButton() {
  const dispatch = useAppDispatch()
  const { files, phase } = useAppState()
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const canExorcise = phase === 'extracted' || phase === 'done'
  const isExorcising = phase === 'scrubbing'

  const handleExorcise = useCallback(async () => {
    const toScrub = files.filter((f) => f.meta)
    if (toScrub.length === 0) return

    dispatch({ type: 'SET_PHASE', phase: 'scrubbing' })
    setProgress({ done: 0, total: toScrub.length })

    const results = await scrubFiles(toScrub, (_fileId, done, total) => {
      setProgress({ done, total })
    })

    for (const result of results) {
      dispatch({ type: 'SET_SCRUB_RESULT', fileId: result.fileId, result })
    }

    setProgress(null)
  }, [dispatch, files])

  if (!canExorcise && !isExorcising) return null

  return (
    <button
      onClick={handleExorcise}
      disabled={isExorcising}
      className={`
        ghost-btn-danger flex items-center gap-3 w-full justify-center py-3 text-base
        ${!isExorcising ? 'exorcise-pulse' : ''}
      `}
      aria-label="Exorcise all files — strip all metadata"
      aria-busy={isExorcising}
    >
      {isExorcising ? (
        <>
          <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 3v3m0 12v3M3 12h3m12 0h3M6.343 6.343l2.121 2.121m7.072 7.072l2.121 2.121M6.343 17.657l2.121-2.121m7.072-7.072l2.121-2.121" />
          </svg>
          Exorcising{progress ? ` (${progress.done}/${progress.total})` : '...'}
        </>
      ) : (
        <>
          <span aria-hidden="true">👻</span>
          Exorcise Files
        </>
      )}
    </button>
  )
}
