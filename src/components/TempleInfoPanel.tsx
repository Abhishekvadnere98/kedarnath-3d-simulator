/**
 * The temple information panel, opened with E at the entrance.
 *
 * Two things it deliberately does not do: claim the model is a survey-accurate
 * reconstruction, and pretend to show the interior. The sanctum is an active
 * place of worship with restricted access and no reference material that would
 * justify inventing one, so "darshan" here is what a visitor standing in the
 * courtyard actually sees - the exterior, framed.
 */
import { useGameStore } from '@/store/gameStore'

interface Fact {
  label: string
  value: string
}

const FACTS: Fact[] = [
  { label: 'Elevation', value: '3,583 m' },
  { label: 'Dedicated to', value: 'Shiva' },
  { label: 'Region', value: 'Garhwal Himalaya' },
  { label: 'Open season', value: 'Apr/May to Oct/Nov' },
]

export function TempleInfoPanel() {
  const setInfoOpen = useGameStore((state) => state.setInfoOpen)
  const enterDarshan = useGameStore((state) => state.enterDarshan)
  const topic = useGameStore((state) => state.infoTopic)

  if (topic === 'nandi') return <NandiPanel onClose={() => setInfoOpen(false)} />

  return (
    <div className="scrim">
      <div className="panel" role="dialog" aria-modal="true" aria-labelledby="temple-info-title">
        <div className="panel__head">
          <p className="eyebrow">Char Dham &middot; Panch Kedar</p>
          <h2 className="display-title panel__title" id="temple-info-title">
            Kedarnath Temple
          </h2>
        </div>

        <div className="panel__body">
          <p>
            Kedarnath stands at the head of the Mandakini valley, beneath the peak that gives it its
            name. It is the highest of the twelve Jyotirlingas and one of the four shrines of the
            Char Dham, reached on foot or horseback along a steep sixteen-kilometre climb from
            Gaurikund.
          </p>
          <p>
            The temple is built from enormous interlocking slabs of grey stone, laid without mortar
            and dressed so closely that the joints are barely a finger wide. That construction is
            why it is still standing: in the floods of June 2013 the valley above gave way, and the
            debris flow that destroyed much of the settlement split around the building and left the
            shrine itself substantially intact.
          </p>

          <dl className="panel__facts">
            {FACTS.map((fact) => (
              <div className="panel__fact" key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>

          <p>
            The approach runs up a stone stair to a terrace that wraps the building, past the Nandi
            facing the sanctum. Above the hall rises the steep slab roof; behind it, the stepped
            tower carries the gold kalash and trident that catch the first light in the valley.
          </p>

          <div className="panel__note">
            This is an artist's interpretation built from reference photography, not a measured
            survey. The massing, silhouette and sequence of elements follow the real building; the
            carving is invention. The sanctum interior is not modelled.
          </div>
        </div>

        <div className="panel__foot">
          <button className="button button--ghost" onClick={() => setInfoOpen(false)}>
            Close
          </button>
          <button
            className="button button--primary"
            onClick={() => {
              setInfoOpen(false)
              enterDarshan()
            }}
          >
            Take darshan
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * The shorter note shown at the Nandi shrine. A separate panel rather than a
 * tab, because it is a different kind of object and deserves its own framing.
 */
function NandiPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="scrim">
      <div className="panel" role="dialog" aria-modal="true" aria-labelledby="nandi-title">
        <div className="panel__head">
          <p className="eyebrow">Courtyard</p>
          <h2 className="display-title panel__title" id="nandi-title">
            Nandi
          </h2>
        </div>
        <div className="panel__body">
          <p>
            Nandi, the bull, is Shiva's mount and the guardian of his shrines. At every Shiva temple
            he sits on the central axis facing the sanctum, which is why the figure here looks away
            from you and toward the doorway.
          </p>
          <p>
            Pilgrims traditionally approach him first, and the custom at many shrines is to look
            toward the sanctum past his shoulder rather than step between him and the doorway.
          </p>
          <div className="panel__note">
            The figure is modelled from photographs of the Kedarnath courtyard. Proportions follow
            the original; surface carving is interpretation.
          </div>
        </div>
        <div className="panel__foot">
          <button className="button button--primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
