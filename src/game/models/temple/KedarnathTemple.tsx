/**
 * The Kedarnath Temple.
 *
 * A self-contained building. It knows nothing about the courtyard, the
 * character, the camera or the UI, so it can be dropped anywhere in a larger
 * world with a `position` and `rotation` - and exported to a .glb on its own.
 *
 * Composition, front to back (see docs/models/temple.md):
 *
 *   TempleBase       stepped platform, approach stair, parapets, paving
 *   TemplePorch      projecting entrance, painted door frame, niches, bells
 *   TempleHall       mandapa walls, moulded base, cornice, flank niches
 *   TempleRoof       low gable over the hall, pediment with carved arch & head
 *   TempleShikhara   curvilinear tower, sukanasa niche, chhatri, gold kalash
 *   TempleDetails    frieze, flag poles
 *   TempleColliders  simplified physics proxy (not part of the visual model)
 */
import type { Vec3 } from '@/types/game'
import { TempleBase } from './TempleBase'
import { TempleColliders } from './TempleColliders'
import { TempleDetails } from './TempleDetails'
import { TempleHall } from './TempleHall'
import { TemplePorch } from './TemplePorch'
import { TempleRoof } from './TempleRoof'
import { TempleShikhara } from './TempleShikhara'

export interface KedarnathTempleProps {
  position?: Vec3
  /** Rotation about Y, in radians. The entrance faces +Z at rotation 0. */
  rotation?: number
  /** Set false to render the building without its physics proxy (e.g. for export). */
  withColliders?: boolean
}

/** The visual building only: no physics, safe to render into any scene. */
export function KedarnathTempleModel() {
  return (
    <group name="kedarnath-temple">
      <TempleBase />
      <TempleHall />
      <TemplePorch />
      <TempleRoof />
      <TempleShikhara />
      <TempleDetails />
    </group>
  )
}

export function KedarnathTemple({ position = [0, 0, 0], rotation = 0, withColliders = true }: KedarnathTempleProps) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <KedarnathTempleModel />
      {withColliders && <TempleColliders />}
    </group>
  )
}
