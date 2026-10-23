/**
 * Dimension sheet for the Kedarnath Temple.
 *
 * Every sub-component reads from here rather than hard-coding numbers, so the
 * building's proportions can be tuned in one place and the collision shapes
 * stay in step with the visual mesh.
 *
 * The massing follows the reference render in `public/reference_images/` and
 * published descriptions of the shrine (see docs/temple-model.md):
 *
 *   front  ── porch ──── mandapa (hall) ──── garbhagriha + shikhara ──  back
 *            (+Z)        low gable roof,      tall curvilinear tower,
 *                        stone pediment       pillared chhatri, kalash
 *
 * all standing on one stepped stone platform. Local origin is the centre of
 * the platform at courtyard level; the entrance faces +Z (south, toward the
 * approach path), and Kedarnath peak lies behind it at -Z.
 *
 * These are an artist's proportions read off photographs, not a survey. The
 * overall height (~24 m to the kalash) matches the commonly quoted 80-85 ft.
 */

export interface PlinthCourse {
  halfX: number
  halfZ: number
  height: number
}

/** Stepped platform the whole building stands on, bottom course first. */
export const PLINTH_COURSES: PlinthCourse[] = [
  { halfX: 9.6, halfZ: 13.4, height: 0.5 },
  { halfX: 9.1, halfZ: 12.9, height: 0.45 },
  { halfX: 8.7, halfZ: 12.5, height: 0.45 },
  { halfX: 8.4, halfZ: 12.2, height: 0.4 },
]

/** Height of the platform's walking surface above courtyard level. */
export const PLINTH_TOP = PLINTH_COURSES.reduce((sum, c) => sum + c.height, 0)

export const TEMPLE = {
  /** The mandapa: the pilgrims' hall in front of the sanctum. */
  hall: {
    halfX: 6.3,
    /** Front and back wall faces along Z. */
    frontZ: 7.8,
    backZ: -1.8,
    /** Wall height above the platform. */
    height: 6.2,
  },

  /** Projecting entrance porch on the front of the hall. */
  porch: {
    halfX: 3.5,
    depth: 3.2,
    height: 4.9,
  },

  /** Two projecting courses capping each wall head. */
  cornice: {
    courses: [
      { project: 0.2, height: 0.3 },
      { project: 0.38, height: 0.24 },
    ],
  },

  /** Coursing that drives block instancing across the hall and porch. */
  masonry: {
    courseHeight: 0.55,
    minBlockLength: 0.8,
    maxBlockLength: 1.7,
    /** Blocks overlap by this much so surface displacement never opens a gap. */
    overlap: 0.06,
    variantCount: 6,
  },

  /** Doorway through the porch front. */
  doorway: {
    halfWidth: 1.05,
    height: 3.3,
  },

  /** Low-pitched gable roof over the hall. */
  roof: {
    /** Overhang beyond the wall face at the eaves and front. */
    overhang: 0.6,
    /** Ridge height above the cornice - a shallow pitch, about 18 degrees. */
    rise: 2.3,
    slabThickness: 0.24,
    /** Number of slab rows up each pitch. */
    courses: 7,
    /** Height of the painted band along the eaves and rake. */
    trimHeight: 0.28,
  },

  /**
   * The tower over the sanctum. It rises from the platform, not from the
   * hall roof: from the front the hall sits against its lower third.
   */
  shikhara: {
    /** Places the tower's front face flush with the hall's back wall (z = -1.8). */
    centerZ: -6.6,
    /** Half-extents of the plan at the foot of the tower. */
    halfX: 5.0,
    halfZ: 4.8,
    /** Height of the curved body, platform to the top course. */
    height: 18.6,
    /**
     * Plan scale at the top of the curve, relative to the foot. The profile
     * is near-vertical for the lower half and draws in sharply above it.
     */
    topScale: 0.5,
    /** Curvature exponent: higher keeps the walls upright for longer. */
    curve: 2.3,
    /** The pillared chhatri (canopy) that crowns the tower. */
    pavilion: {
      height: 1.45,
      /** Roof overhang beyond the drum. */
      overhang: 0.7,
    },
  },

  /** Approach steps from the courtyard up to the platform. */
  steps: {
    count: 7,
    halfWidth: 4.2,
    tread: 0.66,
    /** Z of the bottom riser - the flight runs from here back to the platform. */
    startZ: 18.0,
  },
} as const

/** Values derived once, so collision, camera and interaction code agree. */
export const TEMPLE_METRICS = {
  plinthTop: PLINTH_TOP,
  /** Top of the hall walls. */
  hallTopY: PLINTH_TOP + TEMPLE.hall.height,
  /** Top of the hall cornice, where the roof springs. */
  roofBaseY:
    PLINTH_TOP + TEMPLE.hall.height + TEMPLE.cornice.courses.reduce((sum, c) => sum + c.height, 0),
  /** Front face of the porch, where the doorway is. */
  porchFrontZ: TEMPLE.hall.frontZ + TEMPLE.porch.depth,
  /** Top of the tower's curved body. */
  towerTopY: PLINTH_TOP + TEMPLE.shikhara.height,
  /** Z of the top step, where the platform walking surface begins. */
  stairTopZ: TEMPLE.steps.startZ - TEMPLE.steps.count * TEMPLE.steps.tread,
}

/**
 * Half-width multiplier of the tower plan at a height `h` above the platform.
 *
 * `1 - k * t^curve` stays close to 1 for small `t` and drops quickly near the
 * top: the convex, bullet-like rekha profile rather than a straight pyramid.
 * Shared by the tower mesh, the sukanasa niche and the collider so they never
 * disagree about where the wall is.
 */
export function towerScaleAt(h: number): number {
  const { height, topScale, curve } = TEMPLE.shikhara
  const t = Math.min(1, Math.max(0, h / height))
  return 1 - (1 - topScale) * Math.pow(t, curve)
}
