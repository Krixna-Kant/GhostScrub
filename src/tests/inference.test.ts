import { describe, it, expect } from 'vitest'
import {
  inferFrequentLocation,
  inferCommuteHours,
  inferNocturnal,
  inferPrimaryDevice,
  inferAuthorId,
  inferEditSoftware,
  runInferences,
} from '../lib/inference'
import type { MetadataRecord } from '../lib/types'

function makeRecord(overrides: Partial<MetadataRecord>): MetadataRecord {
  return {
    fileId: Math.random().toString(36).slice(2),
    fileName: 'test.jpg',
    fileType: 'jpeg',
    raw: {},
    timestamps: [],
    editHistory: [],
    ...overrides,
  }
}

function makeDate(hour: number): Date {
  // Use local time so getHours() returns the expected hour in inference.ts
  const d = new Date(2024, 2, 15, hour, 0, 0, 0)  // month is 0-indexed
  return d
}

// ─── inferFrequentLocation ────────────────────────────────────────────────────

describe('inferFrequentLocation', () => {
  it('fires when ≥2 files have GPS coords within 1 km', () => {
    const records = [
      makeRecord({ gps: { lat: 48.8566, lon: 2.3522 } }),  // Paris
      makeRecord({ gps: { lat: 48.8570, lon: 2.3530 } }),  // ~90m away
    ]
    const result = inferFrequentLocation(records)
    expect(result).not.toBeNull()
    expect(result?.id).toBe('FREQ_LOCATION')
    expect(result?.text).toContain('frequent location')
  })

  it('does not fire when coords are more than 1 km apart', () => {
    const records = [
      makeRecord({ gps: { lat: 48.8566, lon: 2.3522 } }),  // Paris
      makeRecord({ gps: { lat: 51.5074, lon: -0.1278 } }),  // London
    ]
    expect(inferFrequentLocation(records)).toBeNull()
  })

  it('does not fire with only one GPS coord', () => {
    const records = [makeRecord({ gps: { lat: 48.8566, lon: 2.3522 } })]
    expect(inferFrequentLocation(records)).toBeNull()
  })

  it('does not fire when no GPS coords present', () => {
    const records = [makeRecord({}), makeRecord({})]
    expect(inferFrequentLocation(records)).toBeNull()
  })
})

// ─── inferCommuteHours ────────────────────────────────────────────────────────

describe('inferCommuteHours', () => {
  it('fires for morning commute timestamps (06:00–09:00)', () => {
    const records = [
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(7) }] }),
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(8) }] }),
    ]
    expect(inferCommuteHours(records)).not.toBeNull()
  })

  it('fires for evening commute timestamps (17:00–20:00)', () => {
    const records = [
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(17) }] }),
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(18) }] }),
    ]
    expect(inferCommuteHours(records)).not.toBeNull()
  })

  it('does not fire for midday timestamps', () => {
    const records = [
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(11) }] }),
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(15) }] }),
    ]
    expect(inferCommuteHours(records)).toBeNull()
  })

  it('does not fire with fewer than 2 commute-time events', () => {
    const records = [
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(7) }] }),
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(14) }] }),
    ]
    expect(inferCommuteHours(records)).toBeNull()
  })
})

// ─── inferNocturnal ───────────────────────────────────────────────────────────

describe('inferNocturnal', () => {
  it('fires when ≥2 timestamps fall between 22:00–06:00', () => {
    const records = [
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(23) }] }),
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(2) }] }),
    ]
    expect(inferNocturnal(records)).not.toBeNull()
    expect(inferNocturnal(records)?.id).toBe('NOCTURNAL')
  })

  it('does not fire for daytime timestamps', () => {
    const records = [
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(10) }] }),
      makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: makeDate(15) }] }),
    ]
    expect(inferNocturnal(records)).toBeNull()
  })
})

// ─── inferPrimaryDevice ───────────────────────────────────────────────────────

describe('inferPrimaryDevice', () => {
  it('fires when ≥2 files share the same make+model', () => {
    const records = [
      makeRecord({ device: { make: 'Apple', model: 'iPhone 15 Pro' } }),
      makeRecord({ device: { make: 'Apple', model: 'iPhone 15 Pro' } }),
    ]
    const result = inferPrimaryDevice(records)
    expect(result).not.toBeNull()
    expect(result?.text).toContain('Apple iPhone 15 Pro')
  })

  it('does not fire when devices differ', () => {
    const records = [
      makeRecord({ device: { make: 'Apple', model: 'iPhone 15 Pro' } }),
      makeRecord({ device: { make: 'Samsung', model: 'Galaxy S24' } }),
    ]
    expect(inferPrimaryDevice(records)).toBeNull()
  })

  it('does not fire with only one file', () => {
    const records = [makeRecord({ device: { make: 'Apple', model: 'iPhone 15 Pro' } })]
    expect(inferPrimaryDevice(records)).toBeNull()
  })
})

// ─── inferAuthorId ────────────────────────────────────────────────────────────

describe('inferAuthorId', () => {
  it('fires when any file has an author field', () => {
    const records = [
      makeRecord({ author: 'J. Moriarty' }),
      makeRecord({}),
    ]
    const result = inferAuthorId(records)
    expect(result).not.toBeNull()
    expect(result?.text).toContain('J. Moriarty')
  })

  it('does not fire when no author field is present', () => {
    const records = [makeRecord({}), makeRecord({})]
    expect(inferAuthorId(records)).toBeNull()
  })
})

// ─── inferEditSoftware ────────────────────────────────────────────────────────

describe('inferEditSoftware', () => {
  it('fires when software matches a known editing tool', () => {
    const records = [
      makeRecord({ device: { software: 'Adobe Lightroom Classic 7.0' } }),
    ]
    const result = inferEditSoftware(records)
    expect(result).not.toBeNull()
    expect(result?.text).toContain('Adobe Lightroom Classic 7.0')
  })

  it('does not fire for non-editing software', () => {
    const records = [
      makeRecord({ device: { software: 'iOS 17.3.1' } }),
    ]
    expect(inferEditSoftware(records)).toBeNull()
  })

  it('does not fire when no software field is present', () => {
    const records = [makeRecord({})]
    expect(inferEditSoftware(records)).toBeNull()
  })
})

// ─── runInferences ────────────────────────────────────────────────────────────

describe('runInferences', () => {
  it('returns multiple inferences for the sample scenario', () => {
    const records = [
      makeRecord({
        fileName: 'haunted_portrait.jpg',
        gps: { lat: 48.8566, lon: 2.3522 },
        device: { make: 'Apple', model: 'iPhone 15 Pro', software: 'iOS 17.3.1' },
        timestamps: [{ field: 'DateTimeOriginal', value: makeDate(8) }],
      }),
      makeRecord({
        fileName: 'receipts_scan.jpg',
        gps: { lat: 48.8571, lon: 2.3528 },  // ~90m away — within 1 km cluster
        device: { make: 'Apple', model: 'iPhone 15 Pro', software: 'iOS 17.3.1' },
        timestamps: [{ field: 'DateTimeOriginal', value: makeDate(8) }],
      }),
      makeRecord({
        fileName: 'travel_notes.pdf',
        fileType: 'pdf',
        author: 'J. Moriarty',
        timestamps: [{ field: 'DateTimeOriginal', value: makeDate(23) }],
      }),
      makeRecord({
        fileName: 'device_sync.png',
        fileType: 'png',
        device: { software: 'Adobe Lightroom Classic 7.0' },
        timestamps: [{ field: 'DateTimeOriginal', value: makeDate(17) }],
      }),
    ]

    const inferences = runInferences(records)
    const ids = inferences.map((i) => i.id)

    expect(ids).toContain('FREQ_LOCATION')
    expect(ids).toContain('PRIMARY_DEVICE')
    expect(ids).toContain('AUTHOR_ID')
    expect(ids).toContain('EDIT_SOFTWARE')
  })

  it('returns empty array when no records', () => {
    expect(runInferences([])).toHaveLength(0)
  })
})
