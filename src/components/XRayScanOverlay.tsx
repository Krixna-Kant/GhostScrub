interface Props {
  /** Increment to replay the ~1.2s laser sweep. */
  trigger: number
}

/**
 * Single glowing horizontal X-ray sweep (~1.2s).
 * Parent must be `position: relative` with overflow clipped as needed.
 */
export default function XRayScanOverlay({ trigger }: Props) {
  if (trigger <= 0) return null

  return (
    <div className="xray-scan-overlay" aria-hidden="true" key={trigger}>
      <div className="xray-scan-beam" />
    </div>
  )
}
