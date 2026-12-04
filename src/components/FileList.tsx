import { useAppState } from '../context/AppContext'

const TYPE_BADGE: Record<string, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'application/pdf': 'PDF',
}

function statusColor(entry: ReturnType<typeof useAppState>['files'][0]): string {
  if (entry.error) return 'text-ghost-crimson'
  if (entry.scrubResult) {
    const survived = entry.scrubResult.diff.some((d) => d.survived)
    return survived ? 'text-ghost-amber' : 'text-ghost-neon'
  }
  if (entry.meta) return 'text-ghost-neon'
  return 'text-ghost-muted'
}

function statusLabel(entry: ReturnType<typeof useAppState>['files'][0]): string {
  if (entry.error) return 'Error'
  if (entry.scrubResult) {
    const survived = entry.scrubResult.diff.some((d) => d.survived)
    return survived ? 'Residue detected' : 'Exorcised'
  }
  if (entry.meta) return 'Scanned'
  return 'Scanning...'
}

export default function FileList() {
  const { files } = useAppState()
  if (files.length === 0) return null

  return (
    <ul className="ghost-panel divide-y divide-ghost-border" aria-label="Loaded files">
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
            <span className={`font-mono text-xs font-medium ${statusColor(entry)}`}>
              {statusLabel(entry)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}
