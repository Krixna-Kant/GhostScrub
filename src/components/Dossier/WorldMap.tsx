import { useEffect, useRef, useState } from 'react'
import * as d3geo from 'd3-geo'
import * as topojson from 'topojson-client'
import type { MetadataRecord } from '../../lib/types'
import { formatCoord } from '../../lib/geo'

interface Props {
  records: MetadataRecord[]
}

interface TooltipState {
  x: number
  y: number
  content: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WorldTopology = any

export default function WorldMap({ records }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [dims, setDims] = useState({ width: 800, height: 420 })
  const [topo, setTopo] = useState<WorldTopology | null>(null)
  const [topoError, setTopoError] = useState(false)

  const coords = records.flatMap((r) =>
    r.gps ? [{ coord: r.gps, fileName: r.fileName, fileId: r.fileId }] : [],
  )

  // Load bundled TopoJSON from public/ (same-origin, offline-safe)
  useEffect(() => {
    fetch('/world-110m.json')
      .then((r) => r.json())
      .then((data) => setTopo(data))
      .catch(() => setTopoError(true))
  }, [])

  useEffect(() => {
    if (!containerRef.current) return
    const obs = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) setDims({ width: rect.width, height: Math.max(rect.width * 0.52, 300) })
    })
    obs.observe(containerRef.current)
    return () => obs.disconnect()
  }, [])

  const { width, height } = dims
  const projection = d3geo
    .geoNaturalEarth1()
    .scale(width / 6.3)
    .translate([width / 2, height / 2])

  const pathGen = d3geo.geoPath().projection(projection)

  const coordinateList = coords
    .map((c) => `${formatCoord(c.coord.lat, c.coord.lon)} (${c.fileName})`)
    .join('; ')

  if (topoError) {
    return (
      <div className="flex items-center justify-center h-48">
        <p className="font-mono text-ghost-muted text-sm">Map data unavailable</p>
      </div>
    )
  }

  const countries = topo ? topojson.feature(topo, topo.objects.countries) : null
  const borders = topo ? topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b) : null

  return (
    <div ref={containerRef} className="relative w-full">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full rounded-lg overflow-hidden bg-[#1a1f2e]"
        aria-label={`World map with ${coords.length} location pin${coords.length !== 1 ? 's' : ''}`}
        role="img"
      >
        {!topo && (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="#6b7280" fontSize={12}
            fontFamily="monospace">
            Loading map…
          </text>
        )}

        {topo && (
          <>
            {/* Graticule */}
            <path
              d={pathGen(d3geo.geoGraticule()()) ?? undefined}
              fill="none"
              stroke="#1e2535"
              strokeWidth={0.5}
            />

            {/* Countries */}
            {countries && 'features' in countries && Array.isArray(countries.features) &&
              countries.features.map((feature: d3geo.GeoPermissibleObjects, i: number) => (
                <path
                  key={i}
                  d={pathGen(feature) ?? undefined}
                  fill="#2d3340"
                  stroke="#1a1f2e"
                  strokeWidth={0.5}
                />
              ))
            }

            {/* Country borders */}
            {borders && (
              <path
                d={pathGen(borders) ?? undefined}
                fill="none"
                stroke="#3a4155"
                strokeWidth={0.3}
              />
            )}
          </>
        )}

        {/* GPS pins — render even without topo */}
        {coords.map((c, i) => {
          const projected = projection([c.coord.lon, c.coord.lat])
          if (!projected) return null
          const [px, py] = projected
          return (
            <g
              key={`pin-${c.fileId}-${i}`}
              transform={`translate(${px}, ${py})`}
              className="cursor-pointer"
              onMouseEnter={(e) => {
                const rect = svgRef.current?.getBoundingClientRect()
                if (rect) {
                  setTooltip({
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top - 10,
                    content: `${c.fileName}\n${formatCoord(c.coord.lat, c.coord.lon)}`,
                  })
                }
              }}
              onMouseLeave={() => setTooltip(null)}
              role="img"
              aria-label={`Pin for ${c.fileName} at ${formatCoord(c.coord.lat, c.coord.lon)}`}
            >
              {/* Pulse ring */}
              <circle
                r={10}
                fill="none"
                stroke="#39ff14"
                strokeWidth={1}
                opacity={0.3}
                className="map-pin-ring"
              />
              {/* Core dot */}
              <circle r={5} fill="#39ff14" opacity={0.9} />
              {/* Inner bright dot */}
              <circle r={2} fill="#ffffff" opacity={0.8} />
              <title>{`${c.fileName}: ${formatCoord(c.coord.lat, c.coord.lon)}`}</title>
            </g>
          )
        })}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute pointer-events-none ghost-panel px-3 py-2 font-mono text-xs whitespace-pre z-10"
          style={{ left: tooltip.x + 10, top: tooltip.y - 40 }}
          aria-hidden="true"
        >
          {tooltip.content}
        </div>
      )}

      {/* Accessible coordinate list */}
      <div
        className="sr-only"
        aria-live="polite"
        aria-label="GPS coordinates on map"
      >
        {coords.length === 0
          ? 'No GPS coordinates found'
          : `Plotted coordinates: ${coordinateList}`
        }
      </div>

      {coords.length === 0 && topo && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="font-mono text-ghost-muted text-sm">No GPS coordinates found</p>
        </div>
      )}
    </div>
  )
}
