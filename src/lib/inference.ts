import type { MetadataRecord } from './types'
import { clusterCoords, formatCoord } from './geo'

export interface Inference {
  id: string
  severity: 'high' | 'medium' | 'low'
  text: string
}

const EDIT_SOFTWARE_PATTERNS = [
  'photoshop', 'lightroom', 'gimp', 'capture one', 'darktable',
  'luminar', 'affinity', 'pixelmator', 'rawtherapee', 'acdsee',
]

function inHourRange(date: Date, startHour: number, endHour: number): boolean {
  const h = date.getHours()
  if (startHour <= endHour) return h >= startHour && h < endHour
  // Wraps midnight (e.g. 22–6)
  return h >= startHour || h < endHour
}

/** FR-3.4-1: Frequent location */
export function inferFrequentLocation(records: MetadataRecord[]): Inference | null {
  const entries = records
    .filter((r) => r.gps)
    .map((r) => ({ coord: r.gps!, fileId: r.fileId }))

  const clusters = clusterCoords(entries, 1)
  const multi = clusters.find((c) => new Set(c.fileIds).size >= 2)
  if (!multi) return null

  return {
    id: 'FREQ_LOCATION',
    severity: 'high',
    text: `Files suggest a frequent location near ${formatCoord(multi.centroid.lat, multi.centroid.lon)}.`,
  }
}

/** FR-3.4-2: Commuting hours (06–09 or 17–20) */
export function inferCommuteHours(records: MetadataRecord[]): Inference | null {
  const allDates = records.flatMap((r) => r.timestamps.map((t) => t.value))
  const commuteTimes = allDates.filter(
    (d) => inHourRange(d, 6, 9) || inHourRange(d, 17, 20),
  )
  if (commuteTimes.length < 2) return null

  return {
    id: 'COMMUTE_HOURS',
    severity: 'medium',
    text: 'Active hours suggest a commuting pattern.',
  }
}

/** FR-3.4-3: Nocturnal (22–06) */
export function inferNocturnal(records: MetadataRecord[]): Inference | null {
  const allDates = records.flatMap((r) => r.timestamps.map((t) => t.value))
  const nocturnalTimes = allDates.filter((d) => inHourRange(d, 22, 6))
  if (nocturnalTimes.length < 2) return null

  return {
    id: 'NOCTURNAL',
    severity: 'medium',
    text: 'Nocturnal activity pattern detected.',
  }
}

/** FR-3.4-4: Primary device */
export function inferPrimaryDevice(records: MetadataRecord[]): Inference | null {
  const deviceCounts = new Map<string, number>()
  for (const r of records) {
    if (r.device?.make && r.device?.model) {
      const key = `${r.device.make} ${r.device.model}`
      deviceCounts.set(key, (deviceCounts.get(key) ?? 0) + 1)
    }
  }
  const [topDevice, count] = [...deviceCounts.entries()].sort((a, b) => b[1] - a[1])[0] ?? []
  if (!topDevice || count < 2) return null

  return {
    id: 'PRIMARY_DEVICE',
    severity: 'high',
    text: `Primary device appears to be ${topDevice}.`,
  }
}

/** FR-3.4-5: Author identity */
export function inferAuthorId(records: MetadataRecord[]): Inference | null {
  const authors = [...new Set(records.flatMap((r) => (r.author ? [r.author] : [])))]
  if (authors.length === 0) return null

  return {
    id: 'AUTHOR_ID',
    severity: 'high',
    text: `Files are attributed to '${authors.join(', ')}'.`,
  }
}

/** FR-3.4-6: Edit software */
export function inferEditSoftware(records: MetadataRecord[]): Inference | null {
  const softwares = records
    .flatMap((r) => (r.device?.software ? [r.device.software] : []))
    .filter((s) => EDIT_SOFTWARE_PATTERNS.some((p) => s.toLowerCase().includes(p)))
  if (softwares.length === 0) return null

  const unique = [...new Set(softwares)]
  return {
    id: 'EDIT_SOFTWARE',
    severity: 'low',
    text: `Post-processing detected via ${unique.join(', ')}.`,
  }
}

/** Run all inference rules and return non-null results. */
export function runInferences(records: MetadataRecord[]): Inference[] {
  return [
    inferFrequentLocation(records),
    inferPrimaryDevice(records),
    inferAuthorId(records),
    inferCommuteHours(records),
    inferNocturnal(records),
    inferEditSoftware(records),
  ].filter((i): i is Inference => i !== null)
}
