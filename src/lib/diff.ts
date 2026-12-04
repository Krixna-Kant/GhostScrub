import type { MetadataRecord, DiffEntry } from './types'

/** Flatten a MetadataRecord into a key→value map of all notable fields. */
function flattenMeta(meta: MetadataRecord): Map<string, unknown> {
  const m = new Map<string, unknown>()

  if (meta.gps) {
    m.set('GPS Latitude', meta.gps.lat)
    m.set('GPS Longitude', meta.gps.lon)
    if (meta.gps.alt !== undefined) m.set('GPS Altitude', meta.gps.alt)
  }

  for (const { field, value } of meta.timestamps) {
    m.set(`Timestamp: ${field}`, value)
  }

  if (meta.device) {
    if (meta.device.make) m.set('Device Make', meta.device.make)
    if (meta.device.model) m.set('Device Model', meta.device.model)
    if (meta.device.serial) m.set('Device Serial', meta.device.serial)
    if (meta.device.software) m.set('Software', meta.device.software)
  }

  if (meta.author) m.set('Author', meta.author)

  for (const [i, entry] of meta.editHistory.entries()) {
    m.set(`Edit History [${i}]`, entry)
  }

  // Also include raw fields that aren't captured above
  const knownKeys = new Set([
    'latitude', 'longitude', 'GPSLatitude', 'GPSLongitude', 'GPSAltitude',
    'DateTimeOriginal', 'CreateDate', 'ModifyDate', 'DateTime', 'GPSDateStamp',
    'Make', 'Model', 'SerialNumber', 'CameraSerialNumber', 'Software',
    'Artist', 'Creator', 'Author', 'By-line',
    'Title', 'Subject', 'Keywords', 'Producer',
    'CreationDate', 'ModificationDate',
    'History', 'HistoryAction',
  ])
  for (const key of knownKeys) {
    if (key in meta.raw && !m.has(key)) {
      const val = meta.raw[key]
      if (val !== undefined && val !== null && val !== '') {
        m.set(key, val)
      }
    }
  }

  return m
}

/** Compute a before/after diff between two MetadataRecords. */
export function computeDiff(before: MetadataRecord, after: MetadataRecord): DiffEntry[] {
  const beforeMap = flattenMeta(before)
  const afterMap = flattenMeta(after)

  const allFields = new Set([...beforeMap.keys(), ...afterMap.keys()])
  const entries: DiffEntry[] = []

  for (const field of allFields) {
    const beforeVal = beforeMap.get(field)
    const afterVal = afterMap.get(field)

    // Only include fields that existed before scrubbing
    if (beforeVal === undefined) continue

    const scrubbed = afterVal === undefined
    const survived = !scrubbed && afterVal !== undefined && afterVal !== ''

    entries.push({ field, before: beforeVal, after: afterVal, scrubbed, survived })
  }

  return entries.sort((a, b) => a.field.localeCompare(b.field))
}

/** Returns true if any sensitive field survived scrubbing. */
export function hasSurvivedSensitiveFields(diff: DiffEntry[]): boolean {
  const sensitivePatterns = [/gps/i, /latitude/i, /longitude/i, /author/i, /serial/i, /make/i, /model/i]
  return diff.some(
    (e) => e.survived && sensitivePatterns.some((p) => p.test(e.field)),
  )
}

/** Format a diff value as a readable string. */
export function formatDiffValue(value: unknown): string {
  if (value === undefined) return '—'
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'number') return value.toFixed(6)
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}
