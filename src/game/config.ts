/**
 * World constants for Phase 1.
 *
 * One rule governs this file: **the temple sits on the world origin, facing
 * +Z.** Every other dimension is expressed relative to that. When the map is
 * extended in a later phase - a longer approach, trails, a river - the new
 * terrain is laid out around these same coordinates and nothing in the temple
 * or character code has to move.
 *
 * Units are metres throughout.
 */
import type { InteractionTarget, Vec3 } from '@/types/game'

export const WORLD = {
  /** Courtyard surface height. The temple plinth rises from here. */
  groundY: 0,

  /**
   * Paved courtyard. Extends mostly in front of (+Z) the temple so the
   * building reads as the focal point from anywhere the player can stand.
   */
  courtyard: {
    center: [0, 0, 14] as Vec3,
    sizeX: 62,
    sizeZ: 70,
  },

  /**
   * The landscape's own dimensions live with the terrain model, in
   * `models/terrain/valleyHeight.ts` - the height field, its radius and its
   * resolution bands belong together. Only the skyline distance is repeated
   * here, because the camera's far plane has to clear it.
   */
  terrain: {
    skylineRadius: 8200,
  },

  /**
   * Soft boundary. Wide enough to walk west to the river bank and look at
   * the water from a few metres, which is why the ground outside the
   * courtyard now needs real collision - see models/terrain/TerrainCollision.
   */
  playableRadius: 118,

  player: {
    spawn: [4.5, 1.4, 36] as Vec3,
    /** Well below the lowest walkable ground. Past this the player is respawned. */
    fallLimitY: -60,
    /**
     * Initial **camera** yaw. 0 places the camera behind the player looking
     * down -Z, straight at the temple facade. The body's own facing is this
     * plus PI, since the camera looks at the character's back.
     */
    spawnYaw: 0,
    /** Capsule: total height = 2 * (radius + halfHeight). */
    radius: 0.32,
    halfHeight: 0.52,
    eyeHeight: 1.62,
    walkSpeed: 3.1,
    runSpeed: 6.2,
    /** How fast horizontal velocity converges on the input direction. */
    acceleration: 12,
    /** Radians per second the body turns to face its travel direction. */
    turnSpeed: 9,
  },

  physics: {
    gravity: [0, -22, 0] as Vec3,
  },

  camera: {
    fov: 55,
    near: 0.1,
    /** Clears the 8.2 km skyline with room for the massif's height. */
    far: 13000,
    /** Orbit distance from the character. */
    distance: 6.2,
    minDistance: 2.4,
    maxDistance: 16,
    zoomSpeed: 1.1,
    /** Look target offset above the character's feet. */
    heightOffset: 1.5,
    pitchMin: -0.55,
    pitchMax: 1.15,
    mouseSensitivity: 0.0022,
    /** Position smoothing half-life in seconds; lower is snappier. */
    smoothing: 0.085,
    /** Clearance kept between the camera and any wall it would clip. */
    collisionPadding: 0.4,
  },

  /** Where the opening shot sits before the player takes control. */
  establishingShot: {
    position: [17, 6, 50] as Vec3,
    lookAt: [0, 10, 0] as Vec3,
  },

  lighting: {
    /**
     * Morning sun from the south-east, as in the reference photographs: it
     * rakes across the facade and leaves the west flank in shade, which is
     * what shows off the block relief.
     */
    sunPosition: [70, 64, 58] as Vec3,
    sunIntensity: 3.1,
    sunColor: '#fff1dc',
    ambientIntensity: 0.55,
    skyColor: '#a9cbef',
    groundColor: '#7a6f58',
    /** Shadow camera half-extent; sized to the courtyard, not the whole world. */
    shadowExtent: 55,
    exposure: 1.0,
  },

  /**
   * Exponential-squared fog, for aerial perspective rather than concealment.
   *
   * Linear fog could not do this job: tuned to haze the 4 km massif it also
   * fogged the courtyard, and tuned to leave the courtyard clear it left the
   * furthest ridge as saturated as the nearest. The squared falloff is close
   * to how real atmosphere scatters - negligible up close, strong at range.
   *
   * At this density: ~1% haze at 700 m, 19% at the massif (4.2 km), 55% at
   * the skyline (8.2 km). Pushed down from 0.00016, which combined with the
   * baked haze in the terrain palette to wash the snowfields flat grey.
   */
  fog: {
    color: '#bcd3e8',
    density: 0.0001,
  },
} as const

/** Interaction hotspots present in Phase 1. */
export const INTERACTIONS: InteractionTarget[] = [
  {
    id: 'temple-entrance',
    label: 'Offer darshan at the temple entrance',
    // Centred on the stair landing in front of the porch door.
    position: [0, 1.8, 14.5],
    radius: 6.5,
  },
  {
    id: 'nandi',
    label: 'Examine the Nandi shrine',
    position: [0, 1.2, 22],
    radius: 4.5,
  },
]

/**
 * Scripted camera used by darshan mode.
 *
 * Framed from just behind and above the Nandi, looking past its shoulder to
 * the doorway - the traditional line of sight to a Shiva sanctum - with the
 * tower and its kalash filling the upper frame.
 */
export const DARSHAN_VIEW = {
  position: [1.4, 3.4, 26.5] as Vec3,
  lookAt: [0, 7.5, 6] as Vec3,
  fov: 50,
}
