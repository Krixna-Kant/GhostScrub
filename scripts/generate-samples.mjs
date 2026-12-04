/**
 * Generates 4 synthetic sample files with injected metadata for GhostScrub.
 * Run with: node scripts/generate-samples.mjs
 *
 * Uses only built-in Node.js APIs + pdf-lib (already in devDependencies).
 * Images are created as valid minimal JPEGs/PNGs with EXIF data injected manually.
 */

import { createWriteStream, mkdirSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = resolve(__dirname, '../src/data/samples')

mkdirSync(OUT_DIR, { recursive: true })

// ─── Minimal JPEG builder with EXIF ──────────────────────────────────────────
// A 1×1 white JPEG with an APP1/EXIF segment injected

function writeUint16BE(buf, offset, value) {
  buf[offset] = (value >> 8) & 0xff
  buf[offset + 1] = value & 0xff
}

function writeUint32BE(buf, offset, value) {
  buf[offset] = (value >> 24) & 0xff
  buf[offset + 1] = (value >> 16) & 0xff
  buf[offset + 2] = (value >> 8) & 0xff
  buf[offset + 3] = value & 0xff
}

function writeUint32LE(buf, offset, value) {
  buf[offset] = value & 0xff
  buf[offset + 1] = (value >> 8) & 0xff
  buf[offset + 2] = (value >> 16) & 0xff
  buf[offset + 3] = (value >> 24) & 0xff
}

function writeUint16LE(buf, offset, value) {
  buf[offset] = value & 0xff
  buf[offset + 1] = (value >> 8) & 0xff
}

// IFD entry: tag, type, count, value/offset
// type: 2=ASCII, 5=RATIONAL, 7=UNDEFINED
function ifdEntry(tag, type, count, valueOrOffset) {
  const e = new Uint8Array(12)
  writeUint16LE(e, 0, tag)
  writeUint16LE(e, 2, type)
  writeUint32LE(e, 4, count)
  writeUint32LE(e, 8, valueOrOffset)
  return e
}

function asciiLen(s) {
  return s.length + 1 // null-terminated
}

function writeAscii(buf, offset, s) {
  for (let i = 0; i < s.length; i++) buf[offset + i] = s.charCodeAt(i)
  buf[offset + s.length] = 0
  return offset + s.length + 1
}

/**
 * Build a minimal EXIF IFD0 block.
 * Returns a Buffer containing the full EXIF payload (after the "Exif\0\0" header).
 */
function buildExif(opts) {
  const {
    make = '',
    model = '',
    software = '',
    datetime = '',
    gpsLat = null,  // decimal degrees
    gpsLon = null,
    gpsAlt = null,
    serial = '',
    artist = '',
  } = opts

  // We'll build the TIFF structure in a scratch buffer
  // IFD0 entries (sorted by tag):
  // 0x010F Make (ASCII)
  // 0x0110 Model (ASCII)
  // 0x0131 Software (ASCII)
  // 0x013B Artist (ASCII)
  // 0x0132 DateTime (ASCII, exactly 20 bytes: "YYYY:MM:DD HH:MM:SS\0")
  // 0x9003 DateTimeOriginal → goes in SubIFD (ExifIFD)
  // 0x8769 ExifIFD offset
  // 0x8825 GPS IFD offset (if GPS)

  // For simplicity, flatten everything into IFD0 + SubIFD + GPS IFD

  const TIFF_HEADER_SIZE = 8  // 4 byte order + 2 magic + 4 offset-to-IFD0

  // --- Collect ASCII strings ---
  const makeStr = make || 'Unknown'
  const modelStr = model || 'Unknown'
  const dtStr = datetime || '2024:01:01 00:00:00'
  const swStr = software || ''
  const artistStr = artist || ''
  const serialStr = serial || ''

  // We'll figure out the data area offset after counting IFD entries
  // IFD0 entries (12 bytes each):
  const ifd0Tags = []
  if (makeStr) ifd0Tags.push(0x010F)
  if (modelStr) ifd0Tags.push(0x0110)
  if (dtStr) ifd0Tags.push(0x0132)
  if (swStr) ifd0Tags.push(0x0131)
  if (artistStr) ifd0Tags.push(0x013B)
  // ExifIFD pointer
  ifd0Tags.push(0x8769)
  // GPS IFD pointer (if GPS present)
  const hasGps = gpsLat !== null && gpsLon !== null
  if (hasGps) ifd0Tags.push(0x8825)
  // CameraSerialNumber lives in MakerNote / Exif – we put it in ExifIFD as tag 0xA431
  if (serialStr) ifd0Tags.push(0xC62F) // 50735 = BodySerialNumber (DNG tag, widely read)

  ifd0Tags.sort((a, b) => a - b)

  // ExifIFD entries
  const exifTags = [0x9003, 0x9004] // DateTimeOriginal, DateTimeDigitized
  exifTags.sort((a, b) => a - b)

  // GPS IFD entries (if applicable)
  // 0x0001 GPSLatitudeRef, 0x0002 GPSLatitude, 0x0003 GPSLongitudeRef, 0x0004 GPSLongitude
  // 0x0005 GPSAltitudeRef, 0x0006 GPSAltitude
  const gpsTags = hasGps
    ? [0x0001, 0x0002, 0x0003, 0x0004, ...(gpsAlt !== null ? [0x0005, 0x0006] : [])]
    : []

  // IFD sizes
  const ifd0Size = 2 + ifd0Tags.length * 12 + 4  // count + entries + next IFD ptr
  const exifIfdSize = 2 + exifTags.length * 12 + 4
  const gpsIfdSize = hasGps ? 2 + gpsTags.length * 12 + 4 : 0

  // Offsets relative to start of TIFF data (which starts right after "Exif\0\0")
  const ifd0Offset = TIFF_HEADER_SIZE  // 8
  const exifIfdOffset = ifd0Offset + ifd0Size
  const gpsIfdOffset = exifIfdOffset + exifIfdSize
  const dataAreaOffset = gpsIfdOffset + gpsIfdSize

  // --- Measure the data area ---
  // Each string needs to be in the data area if length > 4
  const strings = {
    make: makeStr,
    model: modelStr,
    dt: dtStr,       // exactly 20 chars
    sw: swStr,
    artist: artistStr,
    serial: serialStr,
    dtOrig: dtStr,
    dtDig: dtStr,
  }

  let dataOffset = dataAreaOffset
  const strOffsets = {}
  for (const [key, s] of Object.entries(strings)) {
    if (!s) continue
    strOffsets[key] = dataOffset
    dataOffset += asciiLen(s)
  }

  // GPS rational data: each GPS coordinate = 3 rationals (degrees, minutes, seconds)
  // rational = 8 bytes (2 × uint32)
  let latRatOffset, lonRatOffset, altRatOffset
  if (hasGps) {
    latRatOffset = dataOffset; dataOffset += 24  // 3 rationals
    lonRatOffset = dataOffset; dataOffset += 24
    if (gpsAlt !== null) { altRatOffset = dataOffset; dataOffset += 8 }
  }

  const totalSize = dataOffset
  const buf = new Uint8Array(totalSize)

  // --- TIFF header (little-endian) ---
  buf[0] = 0x49; buf[1] = 0x49  // "II" = little-endian
  buf[2] = 0x2A; buf[3] = 0x00  // TIFF magic
  writeUint32LE(buf, 4, ifd0Offset)  // offset to IFD0

  // ---- Helper: write IFD ----
  function writeIFD(ifdOffset, tags, getEntry) {
    let pos = ifdOffset
    writeUint16LE(buf, pos, tags.length); pos += 2
    for (const tag of tags) {
      const { type, count, value } = getEntry(tag)
      writeUint16LE(buf, pos, tag); pos += 2
      writeUint16LE(buf, pos, type); pos += 2
      writeUint32LE(buf, pos, count); pos += 4
      writeUint32LE(buf, pos, value); pos += 4
    }
    writeUint32LE(buf, pos, 0)  // next IFD = none
  }

  // ---- Helper: write rational (degrees, minutes, seconds) from decimal degrees ----
  function writeRationals(offset, decDeg) {
    const abs = Math.abs(decDeg)
    const deg = Math.floor(abs)
    const minF = (abs - deg) * 60
    const min = Math.floor(minF)
    const sec = Math.round((minF - min) * 60 * 1000)  // *1000 for 1000 denominator
    // deg: num=deg den=1
    writeUint32LE(buf, offset, deg); writeUint32LE(buf, offset + 4, 1)
    // min: num=min den=1
    writeUint32LE(buf, offset + 8, min); writeUint32LE(buf, offset + 12, 1)
    // sec: num=sec den=1000
    writeUint32LE(buf, offset + 16, sec); writeUint32LE(buf, offset + 20, 1000)
  }

  // ---- Write ASCII data area ----
  for (const [key, s] of Object.entries(strings)) {
    if (!s || strOffsets[key] === undefined) continue
    writeAscii(buf, strOffsets[key], s)
  }

  // ---- Write GPS rationals ----
  if (hasGps) {
    writeRationals(latRatOffset, gpsLat)
    writeRationals(lonRatOffset, gpsLon)
    if (gpsAlt !== null && altRatOffset !== undefined) {
      const altCm = Math.round(Math.abs(gpsAlt) * 100)
      writeUint32LE(buf, altRatOffset, altCm)
      writeUint32LE(buf, altRatOffset + 4, 100)
    }
  }

  // ---- Write GPS IFD ----
  if (hasGps) {
    const latRef = gpsLat >= 0 ? 'N\0' : 'S\0'
    const lonRef = gpsLon >= 0 ? 'E\0' : 'W\0'

    // We write the ref strings inline (2 bytes ≤ 4, can fit in value field)
    function refValue(ref) {
      return ref.charCodeAt(0) | (0 << 8)  // LE: first char in LSB
    }

    writeIFD(gpsIfdOffset, gpsTags, (tag) => {
      if (tag === 0x0001) return { type: 2, count: 2, value: refValue(latRef) }
      if (tag === 0x0002) return { type: 5, count: 3, value: latRatOffset }
      if (tag === 0x0003) return { type: 2, count: 2, value: refValue(lonRef) }
      if (tag === 0x0004) return { type: 5, count: 3, value: lonRatOffset }
      if (tag === 0x0005) return { type: 1, count: 1, value: 0 }  // above sea level
      if (tag === 0x0006) return { type: 5, count: 1, value: altRatOffset }
      return { type: 2, count: 1, value: 0 }
    })
  }

  // ---- Write ExifIFD ----
  writeIFD(exifIfdOffset, exifTags, (tag) => {
    if (tag === 0x9003) return { type: 2, count: asciiLen(dtStr), value: strOffsets.dtOrig }
    if (tag === 0x9004) return { type: 2, count: asciiLen(dtStr), value: strOffsets.dtDig }
    return { type: 2, count: 1, value: 0 }
  })

  // ---- Write IFD0 ----
  writeIFD(ifd0Offset, ifd0Tags, (tag) => {
    if (tag === 0x010F) return { type: 2, count: asciiLen(makeStr), value: strOffsets.make }
    if (tag === 0x0110) return { type: 2, count: asciiLen(modelStr), value: strOffsets.model }
    if (tag === 0x0132) return { type: 2, count: asciiLen(dtStr), value: strOffsets.dt }
    if (tag === 0x0131) return { type: 2, count: asciiLen(swStr), value: strOffsets.sw }
    if (tag === 0x013B) return { type: 2, count: asciiLen(artistStr), value: strOffsets.artist }
    if (tag === 0x8769) return { type: 4, count: 1, value: exifIfdOffset }
    if (tag === 0x8825) return { type: 4, count: 1, value: gpsIfdOffset }
    if (tag === 0xC62F) return { type: 2, count: asciiLen(serialStr), value: strOffsets.serial }
    return { type: 2, count: 1, value: 0 }
  })

  return buf
}

function buildJpegWithExif(exifOpts) {
  const exifPayload = buildExif(exifOpts)

  // "Exif\0\0" header
  const exifHeader = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00])
  const app1Data = new Uint8Array(exifHeader.length + exifPayload.length)
  app1Data.set(exifHeader, 0)
  app1Data.set(exifPayload, exifHeader.length)

  // APP1 marker + length (length includes the 2-byte length field itself)
  const app1Length = 2 + app1Data.length
  const app1Marker = new Uint8Array([0xFF, 0xE1, (app1Length >> 8) & 0xFF, app1Length & 0xFF])

  // Minimal 1×1 white JPEG body (SOF0, DHT, SOS, compressed data, EOI)
  // This is a known-good minimal JPEG for a 1×1 white pixel
  const minimalJpegBody = new Uint8Array([
    // SOI
    0xFF, 0xD8,
    // APP0/JFIF (we'll insert APP1 right after SOI)
    // ... APP1 goes here ...
    // SOF0 (1×1, 1 component)
    0xFF, 0xC0, 0x00, 0x0B, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00,
    // DHT (minimal Huffman table)
    0xFF, 0xC4, 0x00, 0x1F,
    0x00, 0x00, 0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06,
    0x07, 0x08, 0x09, 0x0A, 0x0B,
    // DQT (minimal quantization table)
    0xFF, 0xDB, 0x00, 0x43, 0x00,
    0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09, 0x09,
    0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12, 0x13,
    0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20, 0x24,
    0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29, 0x2C,
    0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32, 0x3C,
    0x2E, 0x33, 0x34, 0x32,
    // SOS
    0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00,
    // Minimal compressed data for 1×1 white pixel
    0xF8, 0x7F,
    // EOI
    0xFF, 0xD9,
  ])

  // SOI is bytes 0-1, then we insert APP1
  const soi = minimalJpegBody.slice(0, 2)
  const rest = minimalJpegBody.slice(2)

  const total = soi.length + app1Marker.length + app1Data.length + rest.length
  const jpeg = new Uint8Array(total)
  let pos = 0
  jpeg.set(soi, pos); pos += soi.length
  jpeg.set(app1Marker, pos); pos += app1Marker.length
  jpeg.set(app1Data, pos); pos += app1Data.length
  jpeg.set(rest, pos)

  return Buffer.from(jpeg)
}

// ─── Minimal PNG builder with iTXt metadata chunks ───────────────────────────

import { createHash } from 'crypto'

function crc32(buf) {
  // Simple CRC32 implementation
  let crc = 0xFFFFFFFF
  for (const byte of buf) {
    crc ^= byte
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0)
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii')
  const dataBytes = Buffer.isBuffer(data) ? data : Buffer.from(data)
  const crcInput = Buffer.concat([typeBytes, dataBytes])
  const crc = crc32(crcInput)
  const chunk = Buffer.allocUnsafe(4 + 4 + dataBytes.length + 4)
  chunk.writeUInt32BE(dataBytes.length, 0)
  typeBytes.copy(chunk, 4)
  dataBytes.copy(chunk, 8)
  chunk.writeUInt32BE(crc, 8 + dataBytes.length)
  return chunk
}

function buildPng(textPairs) {
  // PNG signature
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  // IHDR: 1×1, 8-bit RGB
  const ihdrData = Buffer.allocUnsafe(13)
  ihdrData.writeUInt32BE(1, 0)   // width
  ihdrData.writeUInt32BE(1, 4)   // height
  ihdrData[8] = 8                // bit depth
  ihdrData[9] = 2                // color type: RGB
  ihdrData[10] = 0               // compression
  ihdrData[11] = 0               // filter
  ihdrData[12] = 0               // interlace

  const ihdr = pngChunk('IHDR', ihdrData)

  // tEXt chunks for metadata
  const textChunks = textPairs.map(([key, value]) => {
    const kv = Buffer.concat([Buffer.from(key, 'ascii'), Buffer.from([0]), Buffer.from(value, 'utf8')])
    return pngChunk('tEXt', kv)
  })

  // IDAT: compressed 1×1 white pixel
  // Raw scanline: filter byte (0) + 3 bytes (white = 255,255,255)
  // We need to deflate this — use a stored (uncompressed) deflate block
  const raw = Buffer.from([0, 255, 255, 255])  // filter=0, R=255, G=255, B=255
  // zlib deflate: CMF=0x78, FLG=0x9C, then stored block
  const adler32 = (() => {
    let s1 = 1, s2 = 0
    for (const b of raw) { s1 = (s1 + b) % 65521; s2 = (s2 + s1) % 65521 }
    return (s2 << 16) | s1
  })()
  const deflateStored = Buffer.allocUnsafe(5 + raw.length)
  deflateStored[0] = 0x01  // BFINAL=1, BTYPE=00 (no compression)
  deflateStored.writeUInt16LE(raw.length, 1)
  deflateStored.writeUInt16LE(~raw.length & 0xFFFF, 3)
  raw.copy(deflateStored, 5)

  const zlibData = Buffer.allocUnsafe(2 + deflateStored.length + 4)
  zlibData[0] = 0x78; zlibData[1] = 0x9C
  deflateStored.copy(zlibData, 2)
  zlibData.writeUInt32BE(adler32, 2 + deflateStored.length)

  const idat = pngChunk('IDAT', zlibData)
  const iend = pngChunk('IEND', Buffer.alloc(0))

  return Buffer.concat([sig, ihdr, ...textChunks, idat, iend])
}

// ─── PDF builder ─────────────────────────────────────────────────────────────

async function buildPdf(opts) {
  // Dynamic import of pdf-lib from node_modules
  const { createRequire } = await import('module')
  const require = createRequire(import.meta.url)
  const { PDFDocument, StandardFonts } = require('pdf-lib')

  const doc = await PDFDocument.create()
  if (opts.title) doc.setTitle(opts.title)
  if (opts.author) doc.setAuthor(opts.author)
  if (opts.subject) doc.setSubject(opts.subject)
  if (opts.keywords) doc.setKeywords(opts.keywords)
  if (opts.creator) doc.setCreator(opts.creator)
  if (opts.creationDate) doc.setCreationDate(opts.creationDate)
  if (opts.modDate) doc.setModificationDate(opts.modDate)

  const page = doc.addPage([612, 792])
  const font = await doc.embedFont(StandardFonts.Helvetica)
  page.drawText(opts.content || 'Synthetic document', {
    x: 72, y: 720, size: 14, font,
  })

  return Buffer.from(await doc.save())
}

// ─── Write files ─────────────────────────────────────────────────────────────

import { writeFileSync } from 'fs'

console.log('Generating synthetic sample files...')

// 1. haunted_portrait.jpg — GPS Paris, morning timestamp, Apple iPhone
const portrait = buildJpegWithExif({
  make: 'Apple',
  model: 'iPhone 15 Pro',
  datetime: '2024:03:15 08:23:00',
  gpsLat: 48.8566,
  gpsLon: 2.3522,
  gpsAlt: 35,
  software: 'iOS 17.3.1',
  artist: '',
  serial: '',
})
writeFileSync(resolve(OUT_DIR, 'haunted_portrait.jpg'), portrait)
console.log('  ✓ haunted_portrait.jpg')

// 2. device_sync.png — Software XMP with Lightroom, afternoon edit
const deviceSync = buildPng([
  ['Software', 'Adobe Lightroom Classic 7.0'],
  ['Author', ''],
  ['Create Date', '2024:03:15 17:45:00'],
  ['Modify Date', '2024:03:15 18:02:00'],
  ['History Action', 'exported; color-adjusted; cropped'],
  ['History Changed', '/metadata; /'],
])
writeFileSync(resolve(OUT_DIR, 'device_sync.png'), deviceSync)
console.log('  ✓ device_sync.png')

// 3. travel_notes.pdf — Author Moriarty, late night creation
const travelNotes = await buildPdf({
  title: 'Alpine Route Notes',
  author: 'J. Moriarty',
  subject: 'Travel documentation',
  keywords: ['travel', 'alpine', 'route'],
  creator: 'Microsoft Word 2019',
  creationDate: new Date('2024-01-10T23:14:00'),
  modDate: new Date('2024-01-11T00:03:00'),
  content: 'Route notes for the alpine crossing.\nCoordinates: 48.8744 N, 2.3026 E',
})
writeFileSync(resolve(OUT_DIR, 'travel_notes.pdf'), travelNotes)
console.log('  ✓ travel_notes.pdf')

// 4. receipts_scan.jpg — same device as portrait, nearby GPS, serial, morning
const receipts = buildJpegWithExif({
  make: 'Apple',
  model: 'iPhone 15 Pro',
  datetime: '2024:03:16 08:55:00',
  gpsLat: 48.8744,
  gpsLon: 2.3026,
  gpsAlt: 42,
  software: 'iOS 17.3.1',
  serial: 'X7R2K9P4',
  artist: '',
})
writeFileSync(resolve(OUT_DIR, 'receipts_scan.jpg'), receipts)
console.log('  ✓ receipts_scan.jpg')

console.log(`\nAll samples written to: ${OUT_DIR}`)
