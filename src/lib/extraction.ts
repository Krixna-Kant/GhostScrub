import exifr from 'exifr'
import { PDFDocument } from 'pdf-lib'
import type { MetadataRecord, GpsCoord, TimestampEntry, DeviceInfo } from './types'

/** Stable file ID from name + size. */
function makeFileId(file: File): string {
  return `${file.name}-${file.size}`
}

function detectImageType(file: File): 'jpeg' | 'png' | null {
  if (file.type === 'image/jpeg' || file.name.match(/\.jpe?g$/i)) return 'jpeg'
  if (file.type === 'image/png' || file.name.match(/\.png$/i)) return 'png'
  return null
}

const EDIT_SOFTWARE_PATTERNS = [
  'photoshop', 'lightroom', 'gimp', 'capture one', 'darktable',
  'luminar', 'affinity', 'pixelmator', 'rawtherapee', 'acdsee',
]

function detectEditSoftware(software?: string): boolean {
  if (!software) return false
  const lower = software.toLowerCase()
  return EDIT_SOFTWARE_PATTERNS.some((p) => lower.includes(p))
}

function safeDate(raw: unknown): Date | null {
  if (!raw) return null
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw
  if (typeof raw === 'string' || typeof raw === 'number') {
    const d = new Date(raw)
    return isNaN(d.getTime()) ? null : d
  }
  return null
}

function extractTimestamps(raw: Record<string, unknown>): TimestampEntry[] {
  const dateFields = [
    'DateTimeOriginal', 'CreateDate', 'ModifyDate', 'DateTime',
    'GPSDateStamp', 'DateCreated', 'MetadataDate', 'HistoryWhen',
    'xmp:CreateDate', 'xmp:ModifyDate',
  ]
  const entries: TimestampEntry[] = []
  for (const field of dateFields) {
    if (field in raw) {
      const d = safeDate(raw[field])
      if (d) entries.push({ field, value: d })
    }
  }
  return entries
}

function extractGps(raw: Record<string, unknown>): GpsCoord | undefined {
  // exifr normalises GPS to top-level latitude/longitude
  const lat = raw['latitude'] ?? raw['GPSLatitude']
  const lon = raw['longitude'] ?? raw['GPSLongitude']
  if (typeof lat === 'number' && typeof lon === 'number') {
    return {
      lat,
      lon,
      alt: typeof raw['GPSAltitude'] === 'number' ? raw['GPSAltitude'] : undefined,
    }
  }
  return undefined
}

function extractDevice(raw: Record<string, unknown>): DeviceInfo | undefined {
  const make = raw['Make'] ?? raw['make']
  const model = raw['Model'] ?? raw['model']
  const serial = raw['SerialNumber'] ?? raw['CameraSerialNumber'] ?? raw['BodySerialNumber']
  const software = raw['Software'] ?? raw['software']

  if (!make && !model && !serial && !software) return undefined
  return {
    make: typeof make === 'string' ? make.trim() : undefined,
    model: typeof model === 'string' ? model.trim() : undefined,
    serial: typeof serial === 'string' ? serial.trim() : undefined,
    software: typeof software === 'string' ? software.trim() : undefined,
  }
}

function extractAuthor(raw: Record<string, unknown>): string | undefined {
  const author =
    raw['Artist'] ??
    raw['Creator'] ??
    raw['Author'] ??
    raw['By-line'] ??
    raw['XPAuthor'] ??
    raw['dc:creator']
  return typeof author === 'string' && author.trim() ? author.trim() : undefined
}

function extractEditHistory(raw: Record<string, unknown>): string[] {
  const history = raw['History'] ?? raw['HistoryAction'] ?? raw['xmpMM:History']
  if (Array.isArray(history)) {
    return history.map((h) => (typeof h === 'string' ? h : JSON.stringify(h)))
  }
  if (typeof history === 'string') return [history]
  return []
}

/** Extract metadata from a JPEG or PNG File using exifr. */
export async function extractImageMeta(file: File): Promise<MetadataRecord> {
  const imageType = detectImageType(file)
  if (!imageType) throw new Error(`Unsupported image type: ${file.type}`)

  let raw: Record<string, unknown> = {}
  try {
    const parsed = await exifr.parse(file, {
      tiff: true,
      xmp: true,
      icc: false,
      iptc: true,
      jfif: false,
      ihdr: true,
      gps: true,
      sanitize: false,
      mergeOutput: true,
    })
    if (parsed && typeof parsed === 'object') {
      raw = parsed as Record<string, unknown>
    }
  } catch {
    // Some files have no metadata — that's fine, raw stays empty
  }

  const device = extractDevice(raw)
  const software = device?.software
  const isEditSoftware = detectEditSoftware(software)

  return {
    fileId: makeFileId(file),
    fileName: file.name,
    fileType: imageType,
    raw,
    gps: extractGps(raw),
    timestamps: extractTimestamps(raw),
    device,
    author: extractAuthor(raw),
    editHistory: isEditSoftware
      ? [...extractEditHistory(raw), `Processed with ${software}`]
      : extractEditHistory(raw),
  }
}

/** Extract metadata from a PDF File using pdf-lib. */
export async function extractPdfMeta(file: File): Promise<MetadataRecord> {
  const arrayBuffer = await file.arrayBuffer()
  let raw: Record<string, unknown> = {}

  try {
    const doc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
    raw = {
      Title: doc.getTitle(),
      Author: doc.getAuthor(),
      Subject: doc.getSubject(),
      Keywords: doc.getKeywords(),
      Creator: doc.getCreator(),
      Producer: doc.getProducer(),
      CreationDate: doc.getCreationDate(),
      ModificationDate: doc.getModificationDate(),
    }

    // Try to extract raw XMP if present
    try {
      const catalog = doc.context.lookup(doc.context.trailerInfo.Root)
      if (catalog && typeof catalog === 'object' && 'get' in catalog) {
        // @ts-expect-error – pdf-lib PDFDict internal
        const metadataRef = catalog.get(PDFDocument.PDFName?.of('Metadata'))
        if (metadataRef) {
          raw['_hasXmp'] = true
        }
      }
    } catch {
      // XMP extraction is best-effort
    }
  } catch {
    // Encrypted or corrupt — return empty
  }

  // Normalise PDF-specific field names to our standard keys
  const normalised: Record<string, unknown> = { ...raw }
  if (raw['Author']) normalised['Artist'] = raw['Author']
  if (raw['CreationDate']) normalised['DateTimeOriginal'] = raw['CreationDate']
  if (raw['ModificationDate']) normalised['ModifyDate'] = raw['ModificationDate']

  return {
    fileId: makeFileId(file),
    fileName: file.name,
    fileType: 'pdf',
    raw,
    gps: undefined, // PDFs rarely embed GPS; would need full XMP parse
    timestamps: extractTimestamps(normalised),
    device: extractDevice(raw),
    author: extractAuthor(normalised),
    editHistory: [],
  }
}

/** Extract metadata from any supported file. */
export async function extractMeta(file: File): Promise<MetadataRecord> {
  if (file.type === 'application/pdf' || file.name.match(/\.pdf$/i)) {
    return extractPdfMeta(file)
  }
  return extractImageMeta(file)
}
