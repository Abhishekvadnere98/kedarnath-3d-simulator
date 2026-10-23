/**
 * Shown when WebGL is unavailable or the renderer fails to start.
 *
 * Checked before the canvas is created rather than caught afterwards: a failed
 * context leaves a blank black page, which reads as a broken site rather than
 * an unsupported one.
 */
export function WebGLFallback({ message }: { message: string }) {
  return (
    <div className="fatal">
      <div className="fatal__inner">
        <h2>This experience needs WebGL</h2>
        <p>{message}</p>
        <p>
          Try a recent desktop version of Chrome, Edge, Firefox or Safari, and check that hardware
          acceleration is enabled in your browser settings.
        </p>
      </div>
    </div>
  )
}

/** Probe for a working WebGL context without keeping one around. */
export function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const context =
      canvas.getContext('webgl2') ?? canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl')
    return Boolean(context)
  } catch {
    return false
  }
}
