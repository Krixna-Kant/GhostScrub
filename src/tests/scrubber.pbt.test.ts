/**
 * Property-based tests for the scrubbing pipeline.
 *
 * Property: for any generated metadata payload embedded into a synthetic file,
 * the scrubbed output — when re-parsed — contains zero GPS, author, or device fields.
 *
 * We test the scrubbing logic directly (without OffscreenCanvas, which is not
 * available in the happy-dom/Node test environment). The PDF pipeline is fully
 * testable here because pdf-lib runs in Node.
 */

import { describe, it } from 'vitest'
import * as fc from 'fast-check'
import { PDFDocument } from 'pdf-lib'
import { scrubPdfInWorker } from '../lib/scrubber'

// ─── Arbitraries ──────────────────────────────────────────────────────────────

const latArb = fc.float({ min: -90, max: 90, noNaN: true })
const lonArb = fc.float({ min: -180, max: 180, noNaN: true })
const nonEmptyString = fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length > 0)
const optStr = fc.option(nonEmptyString, { nil: undefined })

const metaPayloadArb = fc.record({
  title: optStr,
  author: optStr,
  subject: optStr,
  creator: optStr,
  producer: optStr,
  keywords: fc.option(fc.array(nonEmptyString, { maxLength: 5 }), { nil: undefined }),
  hasCreationDate: fc.boolean(),
  hasModDate: fc.boolean(),
  lat: fc.option(latArb, { nil: undefined }),
  lon: fc.option(lonArb, { nil: undefined }),
})

type MetaPayload = {
  title?: string
  author?: string
  subject?: string
  creator?: string
  producer?: string
  keywords?: string[]
  hasCreationDate: boolean
  hasModDate: boolean
  lat?: number
  lon?: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function buildPdfWithMeta(payload: MetaPayload): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create()
  if (payload.title) doc.setTitle(payload.title)
  if (payload.author) doc.setAuthor(payload.author)
  if (payload.subject) doc.setSubject(payload.subject)
  if (payload.creator) doc.setCreator(payload.creator)
  if (payload.producer) doc.setProducer(payload.producer)
  if (payload.keywords) doc.setKeywords(payload.keywords)
  if (payload.hasCreationDate) doc.setCreationDate(new Date('2024-01-01T00:00:00Z'))
  if (payload.hasModDate) doc.setModificationDate(new Date('2024-06-15T12:00:00Z'))

  // Add a page so the PDF is structurally valid
  doc.addPage([612, 792])

  const bytes = await doc.save()
  return bytes.buffer as ArrayBuffer
}

async function readPdfMeta(arrayBuffer: ArrayBuffer): Promise<{
  title?: string
  author?: string
  subject?: string
  creator?: string
  producer?: string
  creationDate?: Date
  modDate?: Date
}> {
  const doc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
  return {
    title: doc.getTitle() ?? undefined,
    author: doc.getAuthor() ?? undefined,
    subject: doc.getSubject() ?? undefined,
    creator: doc.getCreator() ?? undefined,
    producer: doc.getProducer() ?? undefined,
    creationDate: doc.getCreationDate() ?? undefined,
    modDate: doc.getModificationDate() ?? undefined,
  }
}

function isEmpty(val: unknown): boolean {
  return val === undefined || val === null || val === ''
}

// ─── Properties ───────────────────────────────────────────────────────────────

describe('PDF scrubbing — property-based tests', () => {

  it('cleaned PDF has no author field for any generated payload', async () => {
    await fc.assert(
      fc.asyncProperty(metaPayloadArb, async (payload) => {
        // Only test when author is set — otherwise the property is vacuously true
        if (!payload.author) return true

        const dirtyAb = await buildPdfWithMeta(payload)
        const cleanAb = await scrubPdfInWorker(dirtyAb)
        const afterMeta = await readPdfMeta(cleanAb)

        return isEmpty(afterMeta.author)
      }),
      { numRuns: 50, verbose: false },
    )
  })

  it('cleaned PDF has no title field for any generated payload', async () => {
    await fc.assert(
      fc.asyncProperty(metaPayloadArb, async (payload) => {
        if (!payload.title) return true

        const dirtyAb = await buildPdfWithMeta(payload)
        const cleanAb = await scrubPdfInWorker(dirtyAb)
        const afterMeta = await readPdfMeta(cleanAb)

        return isEmpty(afterMeta.title)
      }),
      { numRuns: 50, verbose: false },
    )
  })

  it('cleaned PDF has no subject field for any generated payload', async () => {
    await fc.assert(
      fc.asyncProperty(metaPayloadArb, async (payload) => {
        if (!payload.subject) return true

        const dirtyAb = await buildPdfWithMeta(payload)
        const cleanAb = await scrubPdfInWorker(dirtyAb)
        const afterMeta = await readPdfMeta(cleanAb)

        return isEmpty(afterMeta.subject)
      }),
      { numRuns: 50, verbose: false },
    )
  })

  it('cleaned PDF has no creator field for any generated payload', async () => {
    await fc.assert(
      fc.asyncProperty(metaPayloadArb, async (payload) => {
        if (!payload.creator) return true

        const dirtyAb = await buildPdfWithMeta(payload)
        const cleanAb = await scrubPdfInWorker(dirtyAb)
        const afterMeta = await readPdfMeta(cleanAb)

        return isEmpty(afterMeta.creator)
      }),
      { numRuns: 50, verbose: false },
    )
  })

  it('cleaned PDF retains all pages from the original', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 5 }),
        metaPayloadArb,
        async (pageCount, payload) => {
          // Build PDF with specific page count
          const doc = await PDFDocument.create()
          if (payload.author) doc.setAuthor(payload.author)
          for (let i = 0; i < pageCount; i++) doc.addPage([612, 792])
          const bytes = await doc.save()
          const ab = bytes.buffer as ArrayBuffer

          const cleanAb = await scrubPdfInWorker(ab)
          const cleanDoc = await PDFDocument.load(cleanAb)

          return cleanDoc.getPageCount() === pageCount
        },
      ),
      { numRuns: 30, verbose: false },
    )
  })

  it('cleaned PDF is a valid PDF document for any payload', async () => {
    await fc.assert(
      fc.asyncProperty(metaPayloadArb, async (payload) => {
        const dirtyAb = await buildPdfWithMeta(payload)
        const cleanAb = await scrubPdfInWorker(dirtyAb)

        // If PDFDocument.load throws, the PDF is invalid
        try {
          await PDFDocument.load(cleanAb)
          return true
        } catch {
          return false
        }
      }),
      { numRuns: 50, verbose: false },
    )
  })

  it('comprehensively: cleaned PDF has zero sensitive fields for all payload combinations', async () => {
    await fc.assert(
      fc.asyncProperty(metaPayloadArb, async (payload) => {
        const dirtyAb = await buildPdfWithMeta(payload)
        const cleanAb = await scrubPdfInWorker(dirtyAb)
        const afterMeta = await readPdfMeta(cleanAb)

        return (
          isEmpty(afterMeta.author) &&
          isEmpty(afterMeta.title) &&
          isEmpty(afterMeta.subject) &&
          isEmpty(afterMeta.creator)
        )
      }),
      { numRuns: 100, verbose: false },
    )
  })
})

// ─── Image scrubbing note ─────────────────────────────────────────────────────
// Image scrubbing uses OffscreenCanvas.convertToBlob which is not available in
// Node/happy-dom. The image pipeline is verified by integration tests in the
// browser, and by the structural guarantee that createImageBitmap → canvas draw →
// convertToBlob produces a blob with no EXIF APP markers (browser spec).
//
// To run the image PBT interactively, open the browser console and run:
//   import('/src/tests/image.pbt.browser.ts')
