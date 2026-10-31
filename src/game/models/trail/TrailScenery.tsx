/**
 * What stands beside the path in the reference photo: grey boulders on the
 * turf and one small red-roofed shelter. Placement is in `trailPlacement`.
 */
import { useEffect, useMemo } from 'react'
import { createRockGeometry, disposeAll } from '@/utils/geometry'
import { ShelterModel } from '@/game/models/props/Shelter'
import { InstancedRocks } from '@/game/models/stone/InstancedRocks'
import type { QualitySettings } from '@/types/game'
import { BOULDER_VARIANTS, trailBoulders, trailShelterPosition } from './trailPlacement'

export function TrailScenery({ settings }: { settings: QualitySettings }) {
  const geometries = useMemo(
    () =>
      Array.from({ length: BOULDER_VARIANTS }, (_, i) =>
        createRockGeometry(1, { seed: 131 + i * 7, detail: 2, amplitude: 0.42, flatten: 0.74 }),
      ),
    [],
  )
  useEffect(() => () => disposeAll(geometries), [geometries])

  const boulders = useMemo(() => trailBoulders(settings.scatterDensity), [settings.scatterDensity])
  const shelter = useMemo(() => trailShelterPosition(), [])

  return (
    <group name="trail-scenery">
      <InstancedRocks geometries={geometries} placements={boulders} castShadow={settings.detailShadows} />
      <group position={shelter}>
        <ShelterModel />
      </group>
    </group>
  )
}
