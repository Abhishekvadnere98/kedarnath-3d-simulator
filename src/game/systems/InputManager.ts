/**
 * Keyboard, mouse and pointer-lock handling.
 *
 * A plain class rather than React state, on purpose: input is read every
 * frame by the controller and the camera, and routing it through `useState`
 * would re-render the tree on every keystroke. The class owns raw DOM
 * listeners and exposes a mutable snapshot the frame loop can poll.
 *
 * Mouse motion and wheel are **consumed** rather than read: the reader takes
 * the accumulated delta and zeroes it, so motion is never applied twice or
 * dropped when several frames land between events.
 */

export interface MovementAxes {
  /** +1 forward, -1 back. */
  forward: number
  /** +1 right, -1 left. */
  strafe: number
}

/**
 * There is deliberately no jump. This is a pilgrimage walk, not a platformer:
 * hopping around a working shrine reads as disrespectful, and removing it also
 * means the player can never clip onto the roofs or over the balustrade.
 */
export type InputBinding = 'forward' | 'back' | 'left' | 'right' | 'sprint' | 'interact' | 'pause'

const KEY_BINDINGS: Record<string, InputBinding> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyE: 'interact',
  Escape: 'pause',
}

export interface InputManagerCallbacks {
  onInteract?: () => void
  onPause?: () => void
  onPointerLockChange?: (locked: boolean) => void
}

export class InputManager {
  private readonly held = new Set<InputBinding>()
  private element: HTMLElement | null = null
  private callbacks: InputManagerCallbacks = {}

  private pendingMouseX = 0
  private pendingMouseY = 0
  private pendingWheel = 0

  /** True while the browser has the pointer captured by our canvas. */
  pointerLocked = false
  /** Set false while a menu is open, so gameplay keys stop registering. */
  enabled = true

  attach(element: HTMLElement, callbacks: InputManagerCallbacks = {}) {
    this.detach()
    this.element = element
    this.callbacks = callbacks

    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
    element.addEventListener('mousedown', this.onMouseDown)
    element.addEventListener('wheel', this.onWheel, { passive: false })
    document.addEventListener('mousemove', this.onMouseMove)
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    document.removeEventListener('pointerlockchange', this.onPointerLockChange)
    document.removeEventListener('mousemove', this.onMouseMove)
    this.element?.removeEventListener('mousedown', this.onMouseDown)
    this.element?.removeEventListener('wheel', this.onWheel)
    this.element = null
    this.held.clear()
  }

  requestPointerLock() {
    // Chrome rejects the promise if a lock request arrives too soon after an
    // unlock; swallowing it is correct - the player simply clicks again.
    void this.element?.requestPointerLock?.()
  }

  exitPointerLock() {
    if (document.pointerLockElement) document.exitPointerLock()
  }

  /** Current movement axes, already normalised to -1..1 per axis. */
  getAxes(): MovementAxes {
    if (!this.enabled) return { forward: 0, strafe: 0 }
    const forward = (this.held.has('forward') ? 1 : 0) - (this.held.has('back') ? 1 : 0)
    const strafe = (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0)
    return { forward, strafe }
  }

  isSprinting() {
    return this.enabled && this.held.has('sprint')
  }

  /** Accumulated pointer movement since the last call, in pixels. */
  consumeMouseDelta(): { x: number; y: number } {
    const delta = { x: this.pendingMouseX, y: this.pendingMouseY }
    this.pendingMouseX = 0
    this.pendingMouseY = 0
    return delta
  }

  /** Accumulated wheel movement since the last call. */
  consumeWheel(): number {
    const wheel = this.pendingWheel
    this.pendingWheel = 0
    return wheel
  }

  /** Drop any buffered motion - used when control is handed back to the player. */
  clearMotion() {
    this.pendingMouseX = 0
    this.pendingMouseY = 0
    this.pendingWheel = 0
  }

  /* ---------------- listeners ---------------- */

  private onKeyDown = (event: KeyboardEvent) => {
    // Space is unbound but would still scroll the page behind the canvas, or
    // re-press whichever button last had focus.
    if (event.code === 'Space') event.preventDefault()

    const binding = KEY_BINDINGS[event.code]
    if (!binding) return

    if (binding === 'pause') {
      this.callbacks.onPause?.()
      return
    }

    if (!this.enabled) return

    if (binding === 'interact') {
      if (!event.repeat) this.callbacks.onInteract?.()
      return
    }

    this.held.add(binding)
  }

  private onKeyUp = (event: KeyboardEvent) => {
    const binding = KEY_BINDINGS[event.code]
    if (binding) this.held.delete(binding)
  }

  /** Releasing every key on blur stops the player sliding away when the tab loses focus. */
  private onBlur = () => {
    this.held.clear()
    this.clearMotion()
  }

  private onMouseDown = () => {
    if (this.enabled && !this.pointerLocked) this.requestPointerLock()
  }

  private onMouseMove = (event: MouseEvent) => {
    if (!this.pointerLocked || !this.enabled) return
    this.pendingMouseX += event.movementX
    this.pendingMouseY += event.movementY
  }

  private onWheel = (event: WheelEvent) => {
    if (!this.enabled) return
    event.preventDefault()
    this.pendingWheel += event.deltaY
  }

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.element
    if (!this.pointerLocked) this.clearMotion()
    this.callbacks.onPointerLockChange?.(this.pointerLocked)
  }
}
