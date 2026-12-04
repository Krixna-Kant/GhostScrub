import { describe, it, expect } from 'vitest'
import { computeDiff, hasSurvivedSensitiveFields, formatDiffValue } from '../lib/diff'
import type { MetadataRecord } from '../lib/types'

function makeRecord(overrides: Partial<MetadataRecord>): MetadataRecord {
  return {
    fileId: 'test-id',
    fileName: 'test.jpg',
    fileType: 'jpeg',
    raw: {},
    timestamps: [],
    editHistory: [],
    ...overrides,
  }
}

describe('computeDiff', () => {
  it('marks GPS fields as scrubbed when absent in after', () => {
    const before = makeRecord({ gps: { lat: 48.8566, lon: 2.3522 } })
    const after = makeRecord({})
    const diff = computeDiff(before, after)

    const latEntry = diff.find((e) => e.field === 'GPS Latitude')
    const lonEntry = diff.find((e) => e.field === 'GPS Longitude')

    expect(latEntry?.scrubbed).toBe(true)
    expect(lonEntry?.scrubbed).toBe(true)
  })

  it('marks fields as survived when present in both before and after', () => {
    const before = makeRecord({ author: 'J. Moriarty' })
    const after = makeRecord({ author: 'J. Moriarty' })
    const diff = computeDiff(before, after)

    const authorEntry = diff.find((e) => e.field === 'Author')
    expect(authorEntry?.survived).toBe(true)
    expect(authorEntry?.scrubbed).toBe(false)
  })

  it('does not include fields absent in before', () => {
    const before = makeRecord({})
    const after = makeRecord({ author: 'Ghost' })
    const diff = computeDiff(before, after)
    expect(diff.find((e) => e.field === 'Author')).toBeUndefined()
  })

  it('handles timestamps in diff', () => {
    const date = new Date('2024-03-15T08:23:00Z')
    const before = makeRecord({ timestamps: [{ field: 'DateTimeOriginal', value: date }] })
    const after = makeRecord({})
    const diff = computeDiff(before, after)

    const tsEntry = diff.find((e) => e.field === 'Timestamp: DateTimeOriginal')
    expect(tsEntry).toBeDefined()
    expect(tsEntry?.scrubbed).toBe(true)
  })

  it('sorts entries alphabetically by field name', () => {
    const before = makeRecord({
      gps: { lat: 48.8566, lon: 2.3522 },
      author: 'Test',
      device: { make: 'Apple', model: 'iPhone' },
    })
    const after = makeRecord({})
    const diff = computeDiff(before, after)
    const fields = diff.map((e) => e.field)
    expect(fields).toEqual([...fields].sort())
  })
})

describe('hasSurvivedSensitiveFields', () => {
  it('returns true when GPS field survived', () => {
    const diff = [{ field: 'GPS Latitude', before: 48.8566, after: 48.8566, scrubbed: false, survived: true }]
    expect(hasSurvivedSensitiveFields(diff)).toBe(true)
  })

  it('returns false when only non-sensitive fields survived', () => {
    const diff = [{ field: 'Title', before: 'Doc', after: 'Doc', scrubbed: false, survived: true }]
    expect(hasSurvivedSensitiveFields(diff)).toBe(false)
  })

  it('returns false when all sensitive fields were scrubbed', () => {
    const diff = [
      { field: 'GPS Latitude', before: 48.8566, after: undefined, scrubbed: true, survived: false },
      { field: 'Author', before: 'J. Moriarty', after: undefined, scrubbed: true, survived: false },
    ]
    expect(hasSurvivedSensitiveFields(diff)).toBe(false)
  })
})

describe('formatDiffValue', () => {
  it('formats undefined as —', () => {
    expect(formatDiffValue(undefined)).toBe('—')
  })

  it('formats Date as ISO string', () => {
    const d = new Date('2024-03-15T08:23:00.000Z')
    expect(formatDiffValue(d)).toBe('2024-03-15T08:23:00.000Z')
  })

  it('formats number with 6 decimal places', () => {
    expect(formatDiffValue(48.8566)).toBe('48.856600')
  })

  it('formats string as-is', () => {
    expect(formatDiffValue('Apple')).toBe('Apple')
  })
})
