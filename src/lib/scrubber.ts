import type { FileEntry, ScrubResult } from './types'
// extraction and diff are only imported in the high-level scrubFiles function
// so they don't load in Worker/test contexts that only need the pure scrubbers

export interface ScrubMessage {
  type: 'SCRUB'
  files: Array<{ id: string; arrayBuffer: ArrayBuffer; fileType: string; fileName: string }>
}

export interface ScrubResultMessage {
  type: 'SCRUB_RESULT'
  id: string
  cleanArrayBuffer: ArrayBuffer
  error?: string
}

export interface ScrubProgressMessage {
  type: 'SCRUB_PROGRESS'
  id: string
  status: 'done' | 'error'
  error?: string
}

/** Scrub images using OffscreenCanvas — runs in a Worker context. */
export async function scrubImageInWorker(
  arrayBuffer: ArrayBuffer,
  fileType: string,
): Promise<ArrayBuffer> {
  const blob = new Blob([arrayBuffer], { type: fileType })
  const bitmap = await createImageBitmap(blob)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not get 2D context from OffscreenCanvas')
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()

  const mimeType = fileType === 'image/png' ? 'image/png' : 'image/jpeg'
  const quality = mimeType === 'image/jpeg' ? 0.95 : undefined
  const cleanBlob = await canvas.convertToBlob({ type: mimeType, quality })
  return cleanBlob.arrayBuffer()
}

/** Scrub a PDF by copying pages into a new document with empty metadata. */
export async function scrubPdfInWorker(arrayBuffer: ArrayBuffer): Promise<ArrayBuffer> {
  // Dynamic import so this only loads in contexts that need it
  const { PDFDocument } = await import('pdf-lib')

  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
  const cleanDoc = await PDFDocument.create()

  // Copy all pages — content only, no metadata
  const pageCount = srcDoc.getPageCount()
  const pageIndices = Array.from({ length: pageCount }, (_, i) => i)
  const copiedPages = await cleanDoc.copyPages(srcDoc, pageIndices)
  for (const page of copiedPages) {
    cleanDoc.addPage(page)
  }

  // Explicitly empty all metadata fields
  cleanDoc.setTitle('')
  cleanDoc.setAuthor('')
  cleanDoc.setSubject('')
  cleanDoc.setKeywords([])
  cleanDoc.setCreator('')
  cleanDoc.setProducer('')

  const uint8 = await cleanDoc.save()
  return uint8.buffer as ArrayBuffer
}

/** Main-thread orchestration: runs the scrubber worker and re-extracts metadata. */
export async function scrubFiles(
  entries: FileEntry[],
  onProgress?: (fileId: string, done: number, total: number) => void,
): Promise<ScrubResult[]> {
  // Dynamically import to avoid loading exifr in Worker/test contexts
  const { extractMeta } = await import('./extraction')
  const { computeDiff } = await import('./diff')

  const results: ScrubResult[] = []
  const total = entries.length

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    if (!entry.meta) continue

    try {
      const ab = await entry.file.arrayBuffer()
      let cleanAb: ArrayBuffer

      if (entry.meta.fileType === 'pdf') {
        cleanAb = await scrubPdfInWorker(ab)
      } else {
        cleanAb = await scrubImageInWorker(ab, entry.file.type || 'image/jpeg')
      }

      const cleanBlob = new Blob([cleanAb], { type: entry.file.type || 'application/octet-stream' })
      const cleanFile = new File([cleanBlob], entry.file.name, { type: entry.file.type })
      const afterMeta = await extractMeta(cleanFile)
      const diff = computeDiff(entry.meta, afterMeta)

      results.push({ fileId: entry.id, cleanBlob, afterMeta, diff })
    } catch (err) {
      console.error(`Failed to scrub ${entry.file.name}:`, err)
    }

    onProgress?.(entry.id, i + 1, total)
  }

  return results
}
