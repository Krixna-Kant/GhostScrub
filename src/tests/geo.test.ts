import { describe, it, expect } from 'vitest'
import { haversineKm, clusterCoords, formatCoord } from '../lib/geo'

describe('haversineKm', () => {
  it('returns ~0 for identical coordinates', () => {
    expect(haversineKm({ lat: 48.8566, lon: 2.3522 }, { lat: 48.8566, lon: 2.3522 })).toBeCloseTo(0, 3)
  })

  it('returns ~341 km between Paris and London', () => {
    const paris = { lat: 48.8566, lon: 2.3522 }
    const london = { lat: 51.5074, lon: -0.1278 }
    // Actual haversine distance is ~343 km (straight line through Earth's surface)
    const dist = haversineKm(paris, london)
    expect(dist).toBeGreaterThan(330)
    expect(dist).toBeLessThan(360)
  })

  it('returns ~0.09 km for two very close Paris coordinates', () => {
    const a = { lat: 48.8566, lon: 2.3522 }
    const b = { lat: 48.8570, lon: 2.3530 }
    expect(haversineKm(a, b)).toBeLessThan(0.15)
  })

  it('handles antipodal points (~20015 km)', () => {
    const a = { lat: 0, lon: 0 }
    const b = { lat: 0, lon: 180 }
    expect(haversineKm(a, b)).toBeCloseTo(20015, -2)
  })
})

describe('clusterCoords', () => {
  it('groups two nearby coords into one cluster', () => {
    const entries = [
      { coord: { lat: 48.8566, lon: 2.3522 }, fileId: 'f1' },
      { coord: { lat: 48.8570, lon: 2.3530 }, fileId: 'f2' },
    ]
    const clusters = clusterCoords(entries, 1)
    expect(clusters).toHaveLength(1)
    expect(clusters[0].fileIds).toHaveLength(2)
  })

  it('creates separate clusters for distant coords', () => {
    const entries = [
      { coord: { lat: 48.8566, lon: 2.3522 }, fileId: 'f1' },  // Paris
      { coord: { lat: 51.5074, lon: -0.1278 }, fileId: 'f2' }, // London
    ]
    const clusters = clusterCoords(entries, 1)
    expect(clusters).toHaveLength(2)
  })

  it('returns empty array for empty input', () => {
    expect(clusterCoords([], 1)).toHaveLength(0)
  })

  it('returns single-element clusters for each lone point', () => {
    const entries = [
      { coord: { lat: 0, lon: 0 }, fileId: 'f1' },
      { coord: { lat: 10, lon: 10 }, fileId: 'f2' },
      { coord: { lat: 20, lon: 20 }, fileId: 'f3' },
    ]
    expect(clusterCoords(entries, 1)).toHaveLength(3)
  })
})

describe('formatCoord', () => {
  it('formats northern/eastern coordinates', () => {
    expect(formatCoord(48.8566, 2.3522)).toBe('48.8566°N, 2.3522°E')
  })

  it('formats southern/western coordinates', () => {
    expect(formatCoord(-33.8688, -70.6693)).toBe('33.8688°S, 70.6693°W')
  })
})
