import type { GpsCoord } from './types'

const EARTH_RADIUS_KM = 6371

/** Haversine distance between two GPS coordinates in kilometres. */
export function haversineKm(a: GpsCoord, b: GpsCoord): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const sinDLat = Math.sin(dLat / 2)
  const sinDLon = Math.sin(dLon / 2)
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLon * sinDLon
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

export interface CoordCluster {
  centroid: GpsCoord
  coords: GpsCoord[]
  fileIds: string[]
}

/**
 * Groups GPS coordinates into clusters where every pair within
 * the cluster is within `thresholdKm` of the centroid.
 * Uses a simple greedy single-link approach.
 */
export function clusterCoords(
  entries: Array<{ coord: GpsCoord; fileId: string }>,
  thresholdKm = 1,
): CoordCluster[] {
  const clusters: CoordCluster[] = []

  for (const entry of entries) {
    let placed = false
    for (const cluster of clusters) {
      if (haversineKm(entry.coord, cluster.centroid) <= thresholdKm) {
        cluster.coords.push(entry.coord)
        cluster.fileIds.push(entry.fileId)
        // Recompute centroid as mean
        cluster.centroid = {
          lat: cluster.coords.reduce((s, c) => s + c.lat, 0) / cluster.coords.length,
          lon: cluster.coords.reduce((s, c) => s + c.lon, 0) / cluster.coords.length,
        }
        placed = true
        break
      }
    }
    if (!placed) {
      clusters.push({
        centroid: { lat: entry.coord.lat, lon: entry.coord.lon },
        coords: [entry.coord],
        fileIds: [entry.fileId],
      })
    }
  }

  return clusters
}

/** Format a decimal coordinate as a readable string. */
export function formatCoord(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S'
  const lonDir = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lon).toFixed(4)}°${lonDir}`
}
