/**
 * Physics proxy for the temple.
 *
 * Deliberately crude next to the visual mesh: a dozen boxes stand in for a
 * few thousand stones. Collision only has to answer "can I be here", and a
 * trimesh of the real masonry would cost orders of magnitude more for no
 * difference the player can feel. This is also what lets the visual temple be
 * swapped for a loaded .glb without touching physics.
 *
 * The approach stair is a **smooth ramp**, not a stack of step colliders. A
 * dynamic capsule climbing discrete 26 cm risers snags and jitters; a ramp at
 * the same pitch walks cleanly, and the visual treads sit within a couple of
 * centimetres of its surface.
 */
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { PLINTH_COURSES, PLINTH_TOP, TEMPLE, TEMPLE_METRICS } from './templeConfig'
import { HALL_CENTER_Z, HALL_HALF_Z } from './TempleHall'
import { FLAG_POLE_POSITIONS } from './TempleDetails'

/** Where the stair ramp meets courtyard level and platform level. */
const STAIR_BOTTOM_Z = TEMPLE.steps.startZ + TEMPLE.steps.tread
const STAIR_TOP_Z = TEMPLE.steps.startZ - (TEMPLE.steps.count - 1) * TEMPLE.steps.tread
const STAIR_RUN = STAIR_BOTTOM_Z - STAIR_TOP_Z
const STAIR_ANGLE = Math.atan2(PLINTH_TOP, STAIR_RUN)
const STAIR_LENGTH = Math.hypot(STAIR_RUN, PLINTH_TOP)
const STAIR_THICKNESS = 0.25

export function TempleColliders() {
  const { hall, porch, shikhara, steps } = TEMPLE
  const topCourse = PLINTH_COURSES[PLINTH_COURSES.length - 1]

  // Push the ramp down along its own normal so its *top* face is the walking
  // surface rather than its centre plane.
  const rampCenter: [number, number, number] = [
    0,
    PLINTH_TOP / 2 - STAIR_THICKNESS * Math.cos(STAIR_ANGLE),
    (STAIR_BOTTOM_Z + STAIR_TOP_Z) / 2 - STAIR_THICKNESS * Math.sin(STAIR_ANGLE),
  ]

  const porchFront = TEMPLE_METRICS.porchFrontZ
  // Covers the base mouldings, which project ~0.3 m at the foot.
  const towerPad = 0.35

  let courseY = 0

  return (
    <RigidBody type="fixed" colliders={false} name="temple-collision">
      {/* Platform: one box per course. The stair is the way up. */}
      {PLINTH_COURSES.map((course, index) => {
        const center = courseY + course.height / 2
        courseY += course.height
        return (
          <CuboidCollider
            key={`plinth-${index}`}
            args={[course.halfX, course.height / 2, course.halfZ]}
            position={[0, center, 0]}
          />
        )
      })}

      {/* Hall. */}
      <CuboidCollider
        args={[hall.halfX + 0.3, hall.height / 2, HALL_HALF_Z + 0.3]}
        position={[0, PLINTH_TOP + hall.height / 2, HALL_CENTER_Z]}
      />

      {/* Porch, up to its front face. */}
      <CuboidCollider
        args={[porch.halfX + 0.15, porch.height / 2, (porchFront - hall.frontZ) / 2 + 0.1]}
        position={[0, PLINTH_TOP + porch.height / 2, (porchFront + hall.frontZ) / 2]}
      />

      {/* Tower: only the lower storeys are reachable, so one box suffices. */}
      <CuboidCollider
        args={[shikhara.halfX + towerPad, 3, shikhara.halfZ + towerPad]}
        position={[0, PLINTH_TOP + 3, shikhara.centerZ]}
      />

      {/* Approach stair, as a single inclined slab. */}
      <CuboidCollider
        args={[steps.halfWidth, STAIR_THICKNESS, STAIR_LENGTH / 2]}
        position={rampCenter}
        rotation={[STAIR_ANGLE, 0, 0]}
      />

      {/* Landing between the top of the ramp and the platform. */}
      <CuboidCollider
        args={[steps.halfWidth, PLINTH_TOP / 2, (STAIR_TOP_Z - topCourse.halfZ) / 2 + 0.2]}
        position={[0, PLINTH_TOP / 2, (STAIR_TOP_Z + topCourse.halfZ) / 2]}
      />

      {/* Stair cheek parapets, so a sprinting player cannot run off the side
          of the flight into the platform. */}
      {[-1, 1].map((side) => (
        <CuboidCollider
          key={`cheek-${side}`}
          args={[0.38, PLINTH_TOP / 2 + 0.6, STAIR_RUN / 2 + 0.6]}
          position={[side * (steps.halfWidth + 0.38), PLINTH_TOP / 2 + 0.2, (STAIR_BOTTOM_Z + STAIR_TOP_Z) / 2]}
        />
      ))}

      {FLAG_POLE_POSITIONS.map(([x, z]) => (
        <CuboidCollider key={`pole-${x}`} args={[0.4, 0.6, 0.4]} position={[x, PLINTH_TOP + 0.6, z]} />
      ))}
    </RigidBody>
  )
}
