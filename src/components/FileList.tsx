import { useAppState } from '../context/AppContext'
import { fileLeakCount } from './exposure'
import XRayScanOverlay from './XRayScanOverlay'

const TYPE_BADGE: Record<string, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'application/pdf': 'PDF',
}

function StatusBadge({ entry }: { entry: ReturnType<typeof useAppState>['files'][0] }) {
  if (entry.error) {
    return <span className="badge-error">Error</span>
  }

  if (entry.scrubResult) {
    const survived = entry.scrubResult.diff.some((d) => d.survived)
    if (survived) {
      return <span className="badge-residue">Residue</span>
    }
    return <span className="badge-exorcised">Exorcised (0 leaks)</span>
  }

  if (entry.meta) {
    const leaks = fileLeakCount(entry)
    return (
      <span className="badge-haunted">
        Haunted ({leaks} leak{leaks !== 1 ? 's' : ''})
      </span>
    )
  }

  return (
    <span className="badge-scanning inline-flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-ghost-neon animate-ping" aria-hidden="true" />
      Scanning…
    </span>
  )
}

interface Props {
  scanTrigger?: number
}

export default function FileList({ scanTrigger = 0 }: Props) {
  const { files } = useAppState()
  if (files.length === 0) return null

  return (
    <ul
      className="ghost-panel divide-y divide-ghost-border relative overflow-hidden"
      aria-label="Loaded files"
    >
      <XRayScanOverlay trigger={scanTrigger} />
      {files.map((entry) => (
        <li key={entry.id} className="flex items-center justify-between px-4 py-3 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-ghost-border text-ghost-muted uppercase flex-shrink-0">
              {TYPE_BADGE[entry.file.type] ?? entry.file.name.split('.').pop()?.toUpperCase() ?? '?'}
            </span>
            <span className="font-mono text-sm text-ghost-text truncate" title={entry.file.name}>
              {entry.file.name}
            </span>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="font-mono text-xs text-ghost-muted">
              {(entry.file.size / 1024).toFixed(1)} KB
            </span>
            <StatusBadge entry={entry} />
          </div>
        </li>
      ))}
    </ul>
  )
}
