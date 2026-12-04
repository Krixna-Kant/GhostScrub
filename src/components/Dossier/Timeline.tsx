import type { MetadataRecord } from '../../lib/types'

interface Props {
  records: MetadataRecord[]
}

const FILE_COLORS = [
  'border-ghost-neon text-ghost-neon',
  'border-blue-400 text-blue-400',
  'border-purple-400 text-purple-400',
  'border-orange-400 text-orange-400',
  'border-pink-400 text-pink-400',
  'border-teal-400 text-teal-400',
]

export default function Timeline({ records }: Props) {
  const fileColorMap = new Map(
    records.map((r, i) => [r.fileId, FILE_COLORS[i % FILE_COLORS.length]]),
  )

  const events = records
    .flatMap((r) =>
      r.timestamps.map((t) => ({
        fileId: r.fileId,
        fileName: r.fileName,
        field: t.field,
        value: t.value,
      })),
    )
    .sort((a, b) => a.value.getTime() - b.value.getTime())

  if (events.length === 0) {
    return (
      <div className="flex items-center justify-center h-32">
        <p className="font-mono text-ghost-muted text-sm">No timestamps found</p>
      </div>
    )
  }

  return (
    <ol className="relative pl-6 space-y-4" aria-label="Chronological activity timeline">
      {/* Vertical line */}
      <div className="absolute left-2 top-2 bottom-2 w-px bg-ghost-border" aria-hidden="true" />

      {events.map((event, i) => {
        const color = fileColorMap.get(event.fileId) ?? FILE_COLORS[0]
        return (
          <li key={`${event.fileId}-${event.field}-${i}`} className="relative flex gap-4">
            {/* Dot */}
            <div className={`absolute -left-4 mt-1.5 w-2 h-2 rounded-full border-2 bg-ghost-bg ${color.split(' ')[0]}`}
              aria-hidden="true" />

            <div className="min-w-0 flex-1">
              <time
                dateTime={event.value.toISOString()}
                className="font-mono text-xs text-ghost-muted block"
              >
                {event.value.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC')}
              </time>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className={`font-mono text-xs font-medium ${color.split(' ')[1]}`}>
                  {event.fileName}
                </span>
                <span className="font-mono text-xs text-ghost-muted">·</span>
                <span className="font-mono text-xs text-ghost-muted">{event.field}</span>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
