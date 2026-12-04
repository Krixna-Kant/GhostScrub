import { useAppState } from '../context/AppContext'
import { computeExposure } from './exposure'

const LEVEL_CLASS: Record<string, string> = {
  CLEAR: 'text-ghost-neon border-ghost-neon/40 bg-ghost-neon/5',
  LOW: 'text-ghost-neon border-ghost-neon/40 bg-ghost-neon/5',
  ELEVATED: 'text-ghost-amber border-ghost-amber/40 bg-ghost-amber/5',
  HIGH: 'text-ghost-crimson border-ghost-crimson/50 bg-ghost-crimson-dim/40',
  CRITICAL: 'text-ghost-crimson border-ghost-crimson/60 bg-ghost-crimson-dim/50',
}

export default function ExposureBanner() {
  const { files, phase } = useAppState()
  const records = files.flatMap((f) => (f.meta ? [f.meta] : []))

  if (records.length === 0) return null

  const exorcised = phase === 'done'
  const { score, level, counts } = computeExposure(records)

  return (
    <aside
      className={`
        ghost-panel overflow-hidden transition-colors duration-500
        ${exorcised
          ? 'border-ghost-neon/50 bg-ghost-neon/5'
          : LEVEL_CLASS[level]
        }
      `}
      aria-label={exorcised ? 'Exposure status: exorcised' : `Exposure level: ${level}`}
      aria-live="polite"
    >
      <div className="px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Primary readout */}
        <div className="min-w-0">
          {exorcised ? (
            <p className="font-mono text-sm font-medium tracking-widest uppercase text-ghost-neon">
              Status: Exorcised — 0 leaks remaining
            </p>
          ) : (
            <p className={`font-mono text-sm font-medium tracking-widest uppercase ${
              level === 'CRITICAL' || level === 'HIGH' ? 'text-ghost-crimson' :
              level === 'ELEVATED' ? 'text-ghost-amber' : 'text-ghost-neon'
            }`}>
              Exposure Level: {level}
              <span className="text-ghost-muted mx-2">—</span>
              <span className="tabular-nums">{score}/100</span>
            </p>
          )}
          <p className="font-mono text-xs text-ghost-muted mt-1 tracking-wide">
            {exorcised
              ? 'All tracked metadata signatures neutralized'
              : 'Live forensic threat assessment'}
          </p>
        </div>

        {/* Counters */}
        <div className="flex flex-wrap gap-4 sm:gap-6 font-mono text-xs">
          <Counter
            label="GPS Pins"
            value={exorcised ? 0 : counts.gps}
            calm={exorcised}
          />
          <Counter
            label="Devices"
            value={exorcised ? 0 : counts.devices}
            calm={exorcised}
          />
          <Counter
            label="Identity"
            value={exorcised ? 0 : counts.identity}
            calm={exorcised}
          />
        </div>
      </div>

      {/* Threat meter bar */}
      <div className="h-1 bg-ghost-border/60" aria-hidden="true">
        <div
          className={`h-full transition-all duration-700 ease-out ${
            exorcised
              ? 'bg-ghost-neon w-0'
              : level === 'CRITICAL' || level === 'HIGH'
                ? 'bg-ghost-crimson'
                : level === 'ELEVATED'
                  ? 'bg-ghost-amber'
                  : 'bg-ghost-neon'
          }`}
          style={{ width: exorcised ? '0%' : `${score}%` }}
        />
      </div>
    </aside>
  )
}

function Counter({
  label,
  value,
  calm,
}: {
  label: string
  value: number
  calm: boolean
}) {
  return (
    <div className="flex flex-col items-start sm:items-end">
      <span className="text-ghost-muted uppercase tracking-widest">{label}</span>
      <span
        className={`text-base tabular-nums font-medium transition-colors duration-500 ${
          calm
            ? 'text-ghost-neon'
            : value > 0
              ? 'text-ghost-crimson'
              : 'text-ghost-muted'
        }`}
      >
        {value}
      </span>
    </div>
  )
}
