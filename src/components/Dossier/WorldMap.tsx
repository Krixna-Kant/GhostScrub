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
  fileName: string
  coords: string
  lat: number
  lon: number
}

interface PinPoint {
  coord: { lat: number; lon: number; alt?: number }
  fileName: string
  fileId: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WorldTopology = any

export default function WorldMap({ records }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [activePin, setActivePin] = useState<string | null>(null)
  const [dims, setDims] = useState({ width: 800, height: 420 })
  const [topo, setTopo] = useState<WorldTopology | null>(null)
  const [topoError, setTopoError] = useState(false)

  const coords: PinPoint[] = records.flatMap((r) =>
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
  const sweepR = Math.min(width, height) * 0.42

  const updateTooltip = (c: PinPoint, e: React.MouseEvent) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    setActivePin(`${c.fileId}`)
    setTooltip({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top - 10,
      fileName: c.fileName,
      coords: formatCoord(c.coord.lat, c.coord.lon),
      lat: c.coord.lat,
      lon: c.coord.lon,
    })
  }

  return (
    <div className="space-y-3">
      {/* Tactical HUD status strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-widest text-ghost-muted">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-ghost-neon">
            <span className="w-1.5 h-1.5 rounded-full bg-ghost-neon animate-pulse" aria-hidden="true" />
            Geo lock
          </span>
          <span className="text-ghost-border">|</span>
          <span>
            Pins <span className="text-ghost-text tabular-nums">{coords.length}</span>
          </span>
          <span className="text-ghost-border">|</span>
          <span className="hidden sm:inline">Proj NaturalEarth1 · Offline</span>
        </div>
        <span className="text-ghost-neon/70">
          {coords.length > 0 ? 'Signal active' : 'Awaiting coordinates'}
        </span>
      </div>

      <div ref={containerRef} className="map-crt-frame map-hud-frame relative w-full">
        {/* Corner brackets */}
        <span className="map-hud-corner map-hud-tl" aria-hidden="true" />
        <span className="map-hud-corner map-hud-tr" aria-hidden="true" />
        <span className="map-hud-corner map-hud-bl" aria-hidden="true" />
        <span className="map-hud-corner map-hud-br" aria-hidden="true" />

        <svg
          ref={svgRef}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full rounded-lg overflow-hidden bg-[#1a1f2e]"
          aria-label={`World map with ${coords.length} location pin${coords.length !== 1 ? 's' : ''}`}
          role="img"
        >
          <defs>
            {/* Soft neon glow for pins */}
            <filter id="pin-glow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            {/* Land subtle inner edge */}
            <linearGradient id="ocean-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#151a28" />
              <stop offset="50%" stopColor="#1a1f2e" />
              <stop offset="100%" stopColor="#121722" />
            </linearGradient>
            {/* Radar sweep wedge */}
            <linearGradient id="radar-sweep-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#39ff14" stopOpacity="0" />
              <stop offset="70%" stopColor="#39ff14" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#39ff14" stopOpacity="0.28" />
            </linearGradient>
          </defs>

          {/* Ocean fill */}
          <rect width={width} height={height} fill="url(#ocean-sheen)" />

          {!topo && (
            <text
              x={width / 2}
              y={height / 2}
              textAnchor="middle"
              fill="#6b7280"
              fontSize={12}
              fontFamily="monospace"
            >
              Loading tactical map…
            </text>
          )}

          {topo && (
            <>
              {/* Graticule */}
              <path
                d={pathGen(d3geo.geoGraticule().step([20, 20])()) ?? undefined}
                fill="none"
                stroke="#1e2535"
                strokeWidth={0.6}
                opacity={0.9}
              />

              {/* Countries */}
              {countries && 'features' in countries && Array.isArray(countries.features) &&
                countries.features.map((feature: d3geo.GeoPermissibleObjects, i: number) => (
                  <path
                    key={i}
                    d={pathGen(feature) ?? undefined}
                    className="map-land"
                    fill="#2d3340"
                    stroke="#252b38"
                    strokeWidth={0.4}
                  />
                ))
              }

              {/* Country borders — neon-dim edge */}
              {borders && (
                <path
                  d={pathGen(borders) ?? undefined}
                  fill="none"
                  stroke="#3a4155"
                  strokeWidth={0.45}
                  opacity={0.95}
                />
              )}

              {/* Subtle equator / prime meridian emphasis */}
              <path
                d={pathGen(d3geo.geoGraticule().step([90, 90])()) ?? undefined}
                fill="none"
                stroke="#39ff14"
                strokeWidth={0.35}
                opacity={0.12}
              />
            </>
          )}

          {/* Rotating radar sweep (visual only) */}
          {coords.length > 0 && (
            <g
              className="map-radar-sweep"
              style={{ transformOrigin: `${width / 2}px ${height / 2}px` }}
              aria-hidden="true"
            >
              <circle
                cx={width / 2}
                cy={height / 2}
                r={sweepR}
                fill="none"
                stroke="#39ff14"
                strokeWidth={0.5}
                opacity={0.08}
              />
              <circle
                cx={width / 2}
                cy={height / 2}
                r={sweepR * 0.66}
                fill="none"
                stroke="#39ff14"
                strokeWidth={0.4}
                opacity={0.06}
              />
              <path
                d={`M ${width / 2} ${height / 2} L ${width / 2} ${height / 2 - sweepR} A ${sweepR} ${sweepR} 0 0 1 ${width / 2 + sweepR * 0.35} ${height / 2 - sweepR * 0.94} Z`}
                fill="url(#radar-sweep-grad)"
              />
            </g>
          )}

          {/* Crosshair reticles + GPS pins */}
          {coords.map((c, i) => {
            const projected = projection([c.coord.lon, c.coord.lat])
            if (!projected) return null
            const [px, py] = projected
            const label = formatCoord(c.coord.lat, c.coord.lon)
            const pinKey = c.fileId
            const isActive = activePin === pinKey

            return (
              <g
                key={`pin-${c.fileId}-${i}`}
                transform={`translate(${px}, ${py})`}
                className={`cursor-pointer map-pin-group ${isActive ? 'map-pin-active' : ''}`}
                onMouseEnter={(e) => updateTooltip(c, e)}
                onMouseMove={(e) => updateTooltip(c, e)}
                onMouseLeave={() => {
                  setTooltip(null)
                  setActivePin(null)
                }}
                role="img"
                aria-label={`Pin for ${c.fileName} at ${label}`}
              >
                {/* Target crosshair */}
                <g className="map-crosshair" opacity={isActive ? 0.9 : 0.35}>
                  <line x1={-14} y1={0} x2={-7} y2={0} stroke="#39ff14" strokeWidth={1} />
                  <line x1={7} y1={0} x2={14} y2={0} stroke="#39ff14" strokeWidth={1} />
                  <line x1={0} y1={-14} x2={0} y2={-7} stroke="#39ff14" strokeWidth={1} />
                  <line x1={0} y1={7} x2={0} y2={14} stroke="#39ff14" strokeWidth={1} />
                  <rect
                    x={-11}
                    y={-11}
                    width={22}
                    height={22}
                    fill="none"
                    stroke="#39ff14"
                    strokeWidth={0.6}
                    opacity={0.4}
                  />
                </g>

                {/* Pulsing concentric radar rings */}
                <circle className="radar-ring" r={4} />
                <circle className="radar-ring radar-ring-delay-1" r={4} />
                <circle className="radar-ring radar-ring-delay-2" r={4} />

                <circle
                  r={10}
                  fill="none"
                  stroke="#39ff14"
                  strokeWidth={1}
                  opacity={0.3}
                  className="map-pin-ring"
                />

                {/* Glow core */}
                <circle r={7} fill="#39ff14" opacity={0.15} filter="url(#pin-glow)" />
                <circle r={5} fill="#39ff14" opacity={0.95} filter="url(#pin-glow)" />
                <circle r={2} fill="#e8e6e3" opacity={0.95} />

                <title>{`${c.fileName}: ${label}`}</title>
              </g>
            )
          })}

          {/* Edge tick marks */}
          <g aria-hidden="true" opacity={0.35}>
            {[0.15, 0.35, 0.5, 0.65, 0.85].map((t) => (
              <g key={t}>
                <line x1={width * t} y1={0} x2={width * t} y2={6} stroke="#39ff14" strokeWidth={1} />
                <line x1={width * t} y1={height} x2={width * t} y2={height - 6} stroke="#39ff14" strokeWidth={1} />
                <line x1={0} y1={height * t} x2={6} y2={height * t} stroke="#39ff14" strokeWidth={1} />
                <line x1={width} y1={height * t} x2={width - 6} y2={height * t} stroke="#39ff14" strokeWidth={1} />
              </g>
            ))}
          </g>
        </svg>

        {/* Hover tooltip — forensic readout card */}
        {tooltip && (
          <div
            className="map-tooltip absolute pointer-events-none z-20"
            style={{
              left: Math.min(tooltip.x + 14, dims.width - 200),
              top: Math.max(tooltip.y - 72, 8),
            }}
            aria-hidden="true"
          >
            <p className="font-mono text-[9px] uppercase tracking-widest text-ghost-neon/80 mb-1">
              Target acquired
            </p>
            <p className="font-mono text-xs text-ghost-neon truncate max-w-[170px]">
              {tooltip.fileName}
            </p>
            <p className="font-mono text-xs text-ghost-text mt-1 tabular-nums">
              {tooltip.coords}
            </p>
            <p className="font-mono text-[10px] text-ghost-muted mt-1 tabular-nums">
              LAT {tooltip.lat.toFixed(5)} · LON {tooltip.lon.toFixed(5)}
            </p>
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
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="text-center px-4">
              <p className="font-mono text-ghost-neon/60 text-xs uppercase tracking-widest mb-1">
                No signal
              </p>
              <p className="font-mono text-ghost-muted text-sm">
                No GPS coordinates found in scanned files
              </p>
            </div>
          </div>
        )}

        {/* Bottom coordinate legend chips */}
        {coords.length > 0 && (
          <div className="absolute bottom-2 left-2 right-2 z-10 flex flex-wrap gap-1.5 pointer-events-none">
            {coords.slice(0, 4).map((c, i) => (
              <span
                key={`${c.fileId}-chip-${i}`}
                className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-ghost-bg/80 border border-ghost-neon/25 text-ghost-neon/90 truncate max-w-[140px]"
              >
                ● {c.fileName}
              </span>
            ))}
            {coords.length > 4 && (
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-ghost-bg/80 border border-ghost-border text-ghost-muted">
                +{coords.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
