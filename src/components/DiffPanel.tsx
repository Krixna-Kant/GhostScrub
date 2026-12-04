import { useState } from 'react'
import { useAppState } from '../context/AppContext'
import { hasSurvivedSensitiveFields, formatDiffValue } from '../lib/diff'
import DownloadButton from './DownloadButton'

export default function DiffPanel() {
  const { files, phase } = useAppState()
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  if (phase !== 'done') return null

  const scrubbed = files.filter((f) => f.scrubResult)

  if (scrubbed.length === 0) return null

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  return (
    <section aria-label="Before vs After verification" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-mono text-sm font-medium text-ghost-neon uppercase tracking-widest">
            🔬 Verification Diff
          </h2>
          <p className="font-mono text-xs text-ghost-muted mt-0.5">Before vs. After metadata</p>
        </div>
        <DownloadButton />
      </div>

      {scrubbed.map((entry) => {
        const result = entry.scrubResult!
        const hasSurvived = hasSurvivedSensitiveFields(result.diff)
        const isOpen = expanded.has(entry.id)
        const scrubbedCount = result.diff.filter((d) => d.scrubbed).length
        const survivedCount = result.diff.filter((d) => d.survived).length

        return (
          <div key={entry.id} className="ghost-panel overflow-hidden">
            {/* File header */}
            <button
              onClick={() => toggleExpand(entry.id)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-ghost-border/20
                         transition-colors focus-visible:ring-2 focus-visible:ring-ghost-neon focus-visible:ring-inset"
              aria-expanded={isOpen}
              aria-controls={`diff-${entry.id}`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${hasSurvived ? 'bg-ghost-amber' : 'bg-ghost-neon'}`}
                  aria-hidden="true"
                />
                <span className="font-mono text-sm text-ghost-text">{entry.file.name}</span>
                {hasSurvived ? (
                  <span className="badge-residue">⚠ Residue detected</span>
                ) : (
                  <span className="badge-exorcised">Clean</span>
                )}
              </div>

              <div className="flex items-center gap-4">
                <span className="font-mono text-xs text-ghost-neon">
                  {scrubbedCount} field{scrubbedCount !== 1 ? 's' : ''} removed
                </span>
                {survivedCount > 0 && (
                  <span className="font-mono text-xs text-ghost-amber">
                    {survivedCount} survived
                  </span>
                )}
                <span className="text-ghost-muted" aria-hidden="true">{isOpen ? '▲' : '▼'}</span>
              </div>
            </button>

            {/* Diff table — high contrast before/after */}
            <div id={`diff-${entry.id}`} hidden={!isOpen}>
              <div className="border-t border-ghost-border overflow-x-auto">
                <table className="w-full text-xs font-mono" aria-label={`Metadata diff for ${entry.file.name}`}>
                  <thead>
                    <tr className="border-b border-ghost-border bg-ghost-bg/40">
                      <th scope="col" className="px-5 py-2 text-left text-ghost-muted font-normal uppercase tracking-widest w-1/4">
                        Field
                      </th>
                      <th scope="col" className="px-4 py-2 text-left text-ghost-muted font-normal uppercase tracking-widest w-5/12">
                        Before
                      </th>
                      <th scope="col" className="px-4 py-2 text-left text-ghost-muted font-normal uppercase tracking-widest w-5/12">
                        After
                      </th>
                      <th scope="col" className="px-4 py-2 text-left text-ghost-muted font-normal uppercase tracking-widest">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ghost-border">
                    {result.diff.map((diffEntry, i) => (
                      <tr
                        key={i}
                        className={
                          diffEntry.survived
                            ? 'diff-row-survived'
                            : diffEntry.scrubbed
                              ? 'diff-row-scrubbed'
                              : ''
                        }
                      >
                        <td className="px-5 py-2.5 text-ghost-muted truncate max-w-[200px]" title={diffEntry.field}>
                          {diffEntry.field}
                        </td>
                        <td className="px-4 py-2.5 break-all diff-before">
                          {formatDiffValue(diffEntry.before)}
                        </td>
                        <td className="px-4 py-2.5 break-all">
                          {diffEntry.scrubbed
                            ? <span className="diff-after-gone">— CLEARED —</span>
                            : <span className={diffEntry.survived ? 'text-ghost-amber font-medium' : 'text-ghost-muted'}>
                                {formatDiffValue(diffEntry.after)}
                              </span>
                          }
                        </td>
                        <td className="px-4 py-2.5">
                          {diffEntry.survived
                            ? <span className="text-ghost-amber font-medium">⚠ Survived</span>
                            : diffEntry.scrubbed
                              ? <span className="text-ghost-neon font-medium">✓ Removed</span>
                              : <span className="text-ghost-muted">—</span>
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Per-file download */}
              <div className="flex justify-end px-5 py-3 border-t border-ghost-border">
                <a
                  href={URL.createObjectURL(result.cleanBlob)}
                  download={`clean_${entry.file.name}`}
                  className="ghost-btn-secondary text-xs"
                  aria-label={`Download clean version of ${entry.file.name}`}
                >
                  ↓ Download clean file
                </a>
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
