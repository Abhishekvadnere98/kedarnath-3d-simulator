/**
 * `useFrame` ordering for the per-frame systems.
 *
 * All values are **negative on purpose**. In React Three Fiber, registering
 * any `useFrame` callback with a priority above zero switches off the built-in
 * render call - R3F assumes you are now rendering manually. Positive values
 * here would leave the canvas showing whatever was last drawn (in practice, a
 * black frame) while physics and input carry on invisibly underneath.
 *
 * Negative priorities run before the default (0) callbacks and the automatic
 * render, which is exactly the order we need:
 *
 *   controller -> model -> follow camera -> scripted camera -> render
 */
export const FRAME_PRIORITY = {
  /** Reads the physics body, writes position/velocity to the runtime. */
  controller: -40,
  /** Places and animates the visible body from the runtime. */
  model: -30,
  /** Orbit boom; reads the freshly written position. */
  camera: -20,
  /** Scripted shots run last so they override the follow camera. */
  director: -10,
} as const
