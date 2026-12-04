import { useState } from 'react'
import type { MetadataRecord } from '../../lib/types'
import WorldMap from './WorldMap'
import Timeline from './Timeline'
import DevicePanel from './DevicePanel'
import InferencePanel from './InferencePanel'
import XRayScanOverlay from '../XRayScanOverlay'

interface Props {
  records: MetadataRecord[]
  scanTrigger?: number
}

type Tab = 'map' | 'timeline' | 'devices' | 'inferences'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'map', label: 'Map', icon: '🌍' },
  { id: 'timeline', label: 'Timeline', icon: '⏱' },
  { id: 'devices', label: 'Devices', icon: '📱' },
  { id: 'inferences', label: 'Inferences', icon: '🔍' },
]

export default function Dossier({ records, scanTrigger = 0 }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('map')

  return (
    <section
      aria-label="Ghost's Dossier"
      className="ghost-panel overflow-hidden relative"
    >
      <XRayScanOverlay trigger={scanTrigger} />

      {/* Header */}
      <div className="px-5 py-4 border-b border-ghost-border">
        <h2 className="font-mono text-sm font-medium text-ghost-neon uppercase tracking-widest">
          👻 The Ghost's Dossier
        </h2>
        <p className="font-mono text-xs text-ghost-muted mt-0.5">
          Cross-file metadata correlation
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-ghost-border" role="tablist" aria-label="Dossier sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`tabpanel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`
              flex items-center gap-2 px-5 py-3 font-mono text-xs uppercase tracking-widest
              border-b-2 transition-colors duration-150 focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-ghost-neon focus-visible:ring-inset
              ${activeTab === tab.id
                ? 'border-ghost-neon text-ghost-neon'
                : 'border-transparent text-ghost-muted hover:text-ghost-text hover:border-ghost-border'
              }
            `}
          >
            <span aria-hidden="true">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div className="p-5">
        <div
          id="tabpanel-map"
          role="tabpanel"
          aria-labelledby="tab-map"
          hidden={activeTab !== 'map'}
        >
          <WorldMap records={records} />
        </div>

        <div
          id="tabpanel-timeline"
          role="tabpanel"
          aria-labelledby="tab-timeline"
          hidden={activeTab !== 'timeline'}
        >
          <Timeline records={records} />
        </div>

        <div
          id="tabpanel-devices"
          role="tabpanel"
          aria-labelledby="tab-devices"
          hidden={activeTab !== 'devices'}
        >
          <DevicePanel records={records} />
        </div>

        <div
          id="tabpanel-inferences"
          role="tabpanel"
          aria-labelledby="tab-inferences"
          hidden={activeTab !== 'inferences'}
        >
          <InferencePanel records={records} />
        </div>
      </div>
    </section>
  )
}
