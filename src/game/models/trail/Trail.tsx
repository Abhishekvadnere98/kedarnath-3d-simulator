/**
 * The pilgrim path.
 *
 * Pure visual: the stones and what stands beside them. The ground it runs on
 * is part of the terrain (the height field applies `trailTroughAt`), and the
 * physics is in `TrailCollision`, so this can be exported to GLB on its own.
 */
import type { QualitySettings } from '@/types/game'
import { TrailScenery } from './TrailScenery'
import { TrailSurface } from './TrailSurface'

export function Trail({ settings }: { settings: QualitySettings }) {
  return (
    <group name="trail">
      <TrailSurface />
      <TrailScenery settings={settings} />
    </group>
  )
}
