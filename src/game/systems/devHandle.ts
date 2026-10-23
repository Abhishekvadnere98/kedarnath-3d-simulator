/**
 * Development-only hooks for automated smoke tests.
 *
 * A headless browser cannot see inside the frame loop, so in `vite dev` the
 * character runtime, its rigid body, the renderer and the store are exposed on
 * `window.__kedarnath`. The `import.meta.env.DEV` guard is a compile-time
 * constant, so production builds drop the body of `exposeForTesting` and
 * nothing outside this module can ever flip `devFlags`.
 */

/** Switches a test harness can flip from the console. */
export const devFlags = {
  /**
   * When true, neither the follow camera nor the scripted director touches
   * the camera, so a test can place it precisely for inspection shots.
   */
  freeCamera: false,
}

export function exposeForTesting(key: string, value: unknown) {
  if (!import.meta.env.DEV) return
  const host = window as unknown as { __kedarnath?: Record<string, unknown> }
  host.__kedarnath ??= {}
  host.__kedarnath[key] = value
  host.__kedarnath.flags = devFlags
}
