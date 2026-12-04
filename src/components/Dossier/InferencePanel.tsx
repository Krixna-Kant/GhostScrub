import type { MetadataRecord } from '../../lib/types'
import { runInferences, type Inference } from '../../lib/inference'

interface Props {
  records: MetadataRecord[]
}

const SEVERITY_STYLES: Record<Inference['severity'], string> = {
  high: 'border-ghost-crimson/40 bg-ghost-crimson/5 text-ghost-text',
  medium: 'border-ghost-amber/40 bg-ghost-amber/5 text-ghost-text',
  low: 'border-ghost-border bg-ghost-surface text-ghost-muted',
}

const SEVERITY_ICON: Record<Inference['severity'], string> = {
  high: '⚠',
  medium: '◈',
  low: '◇',
}

export default function InferencePanel({ records }: Props) {
  const inferences = runInferences(records)

  if (inferences.length === 0) {
    return (
      <div className="flex items-center justify-center h-32">
        <p className="font-mono text-ghost-muted text-sm">
          {records.length === 0
            ? 'Load files to see privacy inferences'
            : 'No privacy patterns detected'
          }
        </p>
      </div>
    )
  }

  return (
    <ul className="space-y-2" aria-label="Privacy inferences">
      {inferences.map((inf) => (
        <li
          key={inf.id}
          className={`flex items-start gap-3 border rounded-lg px-4 py-3 ${SEVERITY_STYLES[inf.severity]}`}
          role="listitem"
        >
          <span className="font-mono text-sm mt-0.5 flex-shrink-0" aria-hidden="true">
            {SEVERITY_ICON[inf.severity]}
          </span>
          <div>
            <p className="font-sans text-sm">{inf.text}</p>
            <p className="font-mono text-xs text-ghost-muted mt-0.5">{inf.id}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
