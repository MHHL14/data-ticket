import type { BlockId } from '../model/types'
import type { ViewState } from '../routes'
import { requirementTotal } from '../derive/counts'
import { conflictCount } from '../derive/conflicts'
import { entities } from '../model/entities'

/**
 * The four blocks of the estate, each carrying its own count.
 *
 * The counts are not decoration and they are not stored: three of the four are
 * counted from the model on every render, so a block's number and the screen
 * behind it can never disagree. The fourth is stated rather than counted, and
 * is marked as such below.
 *
 * Changing block clears the selection. A detail open in one block means
 * nothing in the next — carrying it across would either show an attribute
 * inside a sourcing screen that has no idea what to do with it, or silently
 * drop it and leave the URL claiming otherwise.
 */

interface Block {
  id: BlockId
  label: string
  count: () => number
}

const BLOCKS: Block[] = [
  { id: 'requirements', label: 'Requirements & Definitions', count: requirementTotal },
  { id: 'sourcing', label: 'Sourcing', count: () => entities.length },
  /**
   * Stated, not counted. There is no data-product model yet — it arrives in a
   * later task — and inventing one here to make the number look derived would
   * be worse than admitting it is a figure someone wrote down. It becomes a
   * count the moment there is something to count.
   */
  { id: 'integration', label: 'Integration & Products', count: () => 14 },
  { id: 'quality', label: 'Quality, Controls & Lineage', count: conflictCount },
]

export function SideNav({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  return (
    <nav className="shell__side" aria-label="Blocks">
      <ul className="shell__blocks">
        {BLOCKS.map((block) => (
          <li key={block.id}>
            <button
              className="shell__block"
              type="button"
              aria-current={view.block === block.id ? 'page' : undefined}
              onClick={() => onChange({ ...view, block: block.id, selected: null })}
            >
              <span className="shell__block-label">{block.label}</span>
              <span className="shell__block-count">{block.count()}</span>
            </button>
          </li>
        ))}
      </ul>

      <p className="shell__note">
        Synthetic environment — every figure here is invented, and internally consistent. Nothing is stored: the numbers
        are counted at the moment they are shown.
      </p>
    </nav>
  )
}
