import type { ViewState } from '../routes'
import { blocks } from '../model/blocks'
import { blockCount } from '../derive/counts'

/**
 * The four blocks of the estate, each carrying its own count.
 *
 * The counts are not decoration and they are not stored: they are counted from
 * the model on every render, at the period the visitor has chosen, so a block's
 * number and the screen behind it can never disagree and the Quality count
 * moves as conflicts appear over the history. Where there is nothing to count
 * the block shows a dash rather than a figure someone wrote down — see
 * blockCount.
 *
 * Changing block clears the selection. A detail open in one block means
 * nothing in the next — carrying it across would either show an attribute
 * inside a sourcing screen that has no idea what to do with it, or silently
 * drop it and leave the URL claiming otherwise.
 */
export function SideNav({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  return (
    <nav className="shell__side" aria-label="Blocks">
      <ul className="shell__blocks">
        {blocks.map((block) => {
          const count = blockCount(block.id, view.period)

          return (
            <li key={block.id}>
              <button
                className="shell__block"
                type="button"
                aria-current={view.block === block.id ? 'page' : undefined}
                onClick={() => onChange({ ...view, block: block.id, selected: null })}
              >
                <span className="shell__block-label">{block.label}</span>
                <span className="shell__block-count" aria-hidden={count === null ? true : undefined}>
                  {count === null ? '—' : count}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <p className="shell__note">
        Synthetic environment — every figure here is invented, and internally consistent. Nothing is stored: the numbers
        are counted at the moment they are shown.
      </p>
    </nav>
  )
}
