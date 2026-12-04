import { useCallback, useState } from 'react'
import JSZip from 'jszip'
import { useAppState } from '../context/AppContext'

export default function DownloadButton() {
  const { files, phase } = useAppState()
  const [busy, setBusy] = useState(false)

  const scrubbed = files.filter((f) => f.scrubResult)
  if (phase !== 'done' || scrubbed.length === 0) return null

  const handleDownload = useCallback(async () => {
    setBusy(true)
    try {
      const zip = new JSZip()
      for (const entry of scrubbed) {
        const result = entry.scrubResult!
        const ab = await result.cleanBlob.arrayBuffer()
        zip.file(`clean_${entry.file.name}`, ab)
      }

      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      })

      const date = new Date().toISOString().slice(0, 10)
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ghostscrub_clean_${date}.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } finally {
      setBusy(false)
    }
  }, [scrubbed])

  return (
    <button
      onClick={handleDownload}
      disabled={busy}
      className="ghost-btn-primary flex items-center gap-2"
      aria-label={`Download all ${scrubbed.length} clean file${scrubbed.length !== 1 ? 's' : ''} as ZIP`}
      aria-busy={busy}
    >
      {busy ? (
        <>
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round"
              d="M12 3v3m0 12v3M3 12h3m12 0h3M6.343 6.343l2.121 2.121m7.072 7.072l2.121 2.121M6.343 17.657l2.121-2.121m7.072-7.072l2.121-2.121" />
          </svg>
          Packing...
        </>
      ) : (
        <>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download All Clean ({scrubbed.length})
        </>
      )}
    </button>
  )
}
