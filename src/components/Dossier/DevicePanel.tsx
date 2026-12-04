import type { MetadataRecord } from '../../lib/types'

interface Props {
  records: MetadataRecord[]
}

interface DeviceEntry {
  make?: string
  model?: string
  serial?: string
  software?: string
  fileNames: string[]
}

export default function DevicePanel({ records }: Props) {
  // Deduplicate by make+model+serial
  const deviceMap = new Map<string, DeviceEntry>()

  for (const r of records) {
    if (!r.device) continue
    const key = [r.device.make, r.device.model, r.device.serial, r.device.software]
      .filter(Boolean)
      .join('|')
    if (!key) continue

    if (deviceMap.has(key)) {
      deviceMap.get(key)!.fileNames.push(r.fileName)
    } else {
      deviceMap.set(key, {
        make: r.device.make,
        model: r.device.model,
        serial: r.device.serial,
        software: r.device.software,
        fileNames: [r.fileName],
      })
    }
  }

  const devices = [...deviceMap.values()]

  if (devices.length === 0) {
    return (
      <div className="flex items-center justify-center h-32">
        <p className="font-mono text-ghost-muted text-sm">No device fingerprints found</p>
      </div>
    )
  }

  return (
    <ul className="space-y-3" aria-label="Device fingerprints">
      {devices.map((device, i) => (
        <li key={i} className="ghost-panel p-4">
          <div className="grid grid-cols-2 gap-x-6 gap-y-2">
            {device.make && (
              <>
                <span className="field-label">Make</span>
                <span className="field-value">{device.make}</span>
              </>
            )}
            {device.model && (
              <>
                <span className="field-label">Model</span>
                <span className="field-value">{device.model}</span>
              </>
            )}
            {device.serial && (
              <>
                <span className="field-label">Serial</span>
                <span className="field-value text-ghost-amber">{device.serial}</span>
              </>
            )}
            {device.software && (
              <>
                <span className="field-label">Software</span>
                <span className="field-value">{device.software}</span>
              </>
            )}
            <span className="field-label">Found in</span>
            <div className="flex flex-wrap gap-1">
              {device.fileNames.map((name) => (
                <span key={name} className="font-mono text-xs px-1.5 py-0.5 rounded bg-ghost-border text-ghost-text">
                  {name}
                </span>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
