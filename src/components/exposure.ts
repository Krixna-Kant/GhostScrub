import type { FileEntry, MetadataRecord } from '../lib/types'

export interface LeakCounts {
  gps: number
  devices: number
  identity: number
  total: number
}

export interface ExposureReport {
  score: number
  level: 'CLEAR' | 'LOW' | 'ELEVATED' | 'HIGH' | 'CRITICAL'
  counts: LeakCounts
}

/** Count forensic leak categories for a single metadata record. */
export function countLeaksForRecord(meta: MetadataRecord): LeakCounts {
  const gps = meta.gps ? 1 : 0
  const hasDevice =
    Boolean(meta.device?.make) ||
    Boolean(meta.device?.model) ||
    Boolean(meta.device?.serial) ||
    Boolean(meta.device?.software)
  const devices = hasDevice ? 1 : 0
  const identity =
    (meta.author ? 1 : 0) + (meta.device?.serial ? 1 : 0)
  return {
    gps,
    devices,
    identity,
    total: gps + devices + identity + (meta.editHistory.length > 0 ? 1 : 0),
  }
}

/** Aggregate leak counters across all extracted records. */
export function aggregateLeaks(records: MetadataRecord[]): LeakCounts {
  return records.reduce<LeakCounts>(
    (acc, r) => {
      const c = countLeaksForRecord(r)
      return {
        gps: acc.gps + c.gps,
        devices: acc.devices + c.devices,
        identity: acc.identity + c.identity,
        total: acc.total + c.total,
      }
    },
    { gps: 0, devices: 0, identity: 0, total: 0 },
  )
}

/** Dramatic 0–100 exposure score for the threat banner. */
export function computeExposure(records: MetadataRecord[]): ExposureReport {
  const counts = aggregateLeaks(records)

  // Weighted forensic scoring — GPS and identity dominate
  const raw =
    counts.gps * 28 +
    counts.identity * 22 +
    counts.devices * 12 +
    Math.min(records.reduce((n, r) => n + r.editHistory.length, 0), 4) * 5

  const score = Math.min(100, Math.round(raw))

  let level: ExposureReport['level']
  if (score === 0) level = 'CLEAR'
  else if (score <= 30) level = 'LOW'
  else if (score <= 60) level = 'ELEVATED'
  else if (score <= 85) level = 'HIGH'
  else level = 'CRITICAL'

  return { score, level, counts }
}

/** Per-file leak total used by HAUNTED badges. */
export function fileLeakCount(entry: FileEntry): number {
  if (!entry.meta) return 0
  return countLeaksForRecord(entry.meta).total
}
