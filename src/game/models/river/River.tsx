/**
 * The Mandakini.
 *
 * Pure visual: the water ribbon and the stones. The channel itself is part
 * of the terrain (the height field subtracts `riverCarveAt`), and keeping
 * the player out of the water is the controller's job, so there is no
 * physics here at all.
 */
import type { QualitySettings } from '@/types/game'
import { RiverBanks } from './RiverBanks'
import { RiverWater } from './RiverWater'

export function River({ settings }: { settings: QualitySettings }) {
  return (
    <group name="river">
      <RiverWater />
      <RiverBanks settings={settings} />
    </group>
  )
}
