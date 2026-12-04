// Central type definitions for GhostScrub

export interface GpsCoord {
  lat: number
  lon: number
  alt?: number
}

export interface TimestampEntry {
  field: string
  value: Date
}

export interface DeviceInfo {
  make?: string
  model?: string
  serial?: string
  software?: string
}

export interface MetadataRecord {
  fileId: string
  fileName: string
  fileType: 'jpeg' | 'png' | 'pdf'
  raw: Record<string, unknown>

  // Normalised fields
  gps?: GpsCoord
  timestamps: TimestampEntry[]
  device?: DeviceInfo
  author?: string
  editHistory: string[]
}

export interface DiffEntry {
  field: string
  before: unknown
  after: unknown
  scrubbed: boolean  // was present before, gone after
  survived: boolean  // present in both before and after
}

export interface ScrubResult {
  fileId: string
  cleanBlob: Blob
  afterMeta: MetadataRecord
  diff: DiffEntry[]
}

export interface FileEntry {
  id: string
  file: File
  meta?: MetadataRecord
  scrubResult?: ScrubResult
  error?: string
}

export type AppPhase = 'idle' | 'extracting' | 'extracted' | 'scrubbing' | 'done'

export interface AppState {
  files: FileEntry[]
  phase: AppPhase
}

export type AppAction =
  | { type: 'ADD_FILES'; files: File[] }
  | { type: 'SET_META'; fileId: string; meta: MetadataRecord }
  | { type: 'SET_ERROR'; fileId: string; error: string }
  | { type: 'SET_PHASE'; phase: AppPhase }
  | { type: 'SET_SCRUB_RESULT'; fileId: string; result: ScrubResult }
  | { type: 'RESET' }
