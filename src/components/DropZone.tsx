import React, { useCallback, useRef, useState } from 'react'
import { useAppDispatch, useAppState } from '../context/AppContext'
import { extractMeta } from '../lib/extraction'

const ACCEPTED = ['image/jpeg', 'image/png', 'application/pdf']
const MAX_FILES = 20

function isAccepted(file: File): boolean {
  return (
    ACCEPTED.includes(file.type) ||
    /\.(jpe?g|png|pdf)$/i.test(file.name)
  )
}

interface Props {
  /** Larger forensic intake surface for the empty-state hero. */
  variant?: 'default' | 'hero'
}

export default function DropZone({ variant = 'default' }: Props) {
  const dispatch = useAppDispatch()
  const { files, phase } = useAppState()
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const isHero = variant === 'hero'

  const processFiles = useCallback(
    async (incoming: File[]) => {
      const accepted = incoming.filter(isAccepted)
      if (accepted.length === 0) return

      const slots = MAX_FILES - files.length
      const toProcess = accepted.slice(0, slots)

      dispatch({ type: 'ADD_FILES', files: toProcess })

      for (const file of toProcess) {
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
    },
    [dispatch, files.length],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragging(false)
      const dropped = Array.from(e.dataTransfer.files)
      processFiles(dropped)
    },
    [processFiles],
  )

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(e.target.files ?? [])
      processFiles(selected)
      e.target.value = ''
    },
    [processFiles],
  )

  const isDisabled = phase === 'scrubbing'

  return (
    <div
      role="region"
      aria-label="File drop zone"
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !isDisabled && inputRef.current?.click()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click() }}
      tabIndex={isDisabled ? -1 : 0}
      className={`
        relative scan-overlay overflow-hidden border-2 border-dashed rounded-xl text-center cursor-pointer
        transition-all duration-200 select-none
        ${isHero ? 'p-12 sm:p-14 bg-ghost-bg/55 backdrop-blur-[2px]' : 'p-10'}
        ${dragging
          ? 'border-ghost-neon bg-ghost-neon/5 shadow-[0_0_40px_rgba(57,255,20,0.2)]'
          : isHero
            ? 'border-ghost-neon/35 hover:border-ghost-neon/70 hover:bg-ghost-surface/40 shadow-[0_0_30px_rgba(57,255,20,0.06)]'
            : 'border-ghost-border hover:border-ghost-neon/50 hover:bg-ghost-surface/50'
        }
        ${isDisabled ? 'pointer-events-none opacity-40' : ''}
      `}
    >
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        multiple
        accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
        onChange={handleChange}
        aria-hidden="true"
      />

      <div className="flex flex-col items-center gap-3 pointer-events-none">
        <svg
          className={`transition-colors ${isHero ? 'w-16 h-16' : 'w-14 h-14'} ${
            dragging ? 'text-ghost-neon' : isHero ? 'text-ghost-neon/70' : 'text-ghost-muted'
          }`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M12 3v12m0 0l-4-4m4 4l4-4M4 20h16" />
        </svg>

        <div>
          <p className={`text-ghost-text font-mono ${isHero ? 'text-base sm:text-lg tracking-wide' : 'text-sm'}`}>
            {dragging ? 'Release to scan' : 'Drop files here or click to browse'}
          </p>
          <p className="text-ghost-muted font-mono text-xs mt-1.5 tracking-wider uppercase">
            JPEG · PNG · PDF &nbsp;·&nbsp; up to {MAX_FILES} files
          </p>
        </div>

        {files.length >= MAX_FILES && (
          <p className="text-ghost-amber font-mono text-xs">
            Maximum {MAX_FILES} files reached
          </p>
        )}
      </div>
    </div>
  )
}
