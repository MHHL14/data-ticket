import type { BlockId } from '../model/types'
import { actionsForBlock } from '../model/actions'
import { blockById } from '../model/blocks'
import { CURRENT_PERIOD } from '../model/periods'
import type { ViewState } from '../routes'
import { useEstate } from './SessionContext'

/**
 * WHAT YOU CAN DO IN THIS BLOCK.
 *
 * The triggers were a navigation group — pick a way in, then pick a block —
 * so a visitor chose twice before seeing anything, and *do we already have
 * this* read as a fifth part of the estate rather than as a thing you do in
 * one of the four. This is where they went: the block is where you are, and
 * the action is what you do there.
 *
 * **All fifteen open now, and they open in place.** Each is declared in
 * `model/actions.ts` and run by the one shell — its sub-questions, its named
 * agents, its result blocks and its decisions — inside the block, at an address
 * that survives being forwarded. There was a spell when eleven of them were
 * named here and marked *not built yet*, which was the candid thing to draw
 * while it was true; a button that lights up and does nothing does not read as
 * candid but as broken.
 *
 * **The figure beside an action is the one that used to sit beside the nav
 * group**, and it is here for the reason it was there: it is a count of what
 * that action has waiting, and the Run one is the number a visitor can move
 * themselves — approve a break and it falls, which is what tells them the
 * decision landed rather than lit up. An action with nothing waiting carries
 * no figure at all rather than a nought, under the rule the nav follows: a
 * count of nothing and nothing to count are different statements.
 */
export function BlockActions({
  blockId,
  view,
  onChange,
}: {
  blockId: BlockId
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  const estate = useEstate()
  const actions = actionsForBlock(blockId)
  const block = blockById(blockId)

  return (
    <section className="actions" data-testid={`block-actions-${blockId}`} aria-labelledby={`actions-${blockId}`}>
      <h2 className="actions__title" id={`actions-${blockId}`}>
        What you can do here
      </h2>
      <ul className="actions__list">
        {actions.map((action) => {
          /*
            Counted at the latest close, like everything else on a block
            screen: this says how much is waiting in the estate as it stands,
            not in a month somebody picked. Where the action itself asks a
            month — Run does — it asks it after it opens.
          */
          const waiting = action.answeredBy === null ? null : estate.wayInCount(action.answeredBy, CURRENT_PERIOD)

          return (
            <li className="actions__item" key={action.id}>
              <p className="actions__question">{action.question}</p>

              <p className="actions__name">
                <button
                  className="button"
                  type="button"
                  /*
                    The selection is dropped. A row open in the block means
                    nothing inside an action, and carrying it across would
                    leave the URL claiming a drawer the action has never
                    heard of — the same rule the nav follows across a block
                    change.
                  */
                  onClick={() =>
                    onChange({
                      ...view,
                      do: action.trigger,
                      selected: null,
                      /*
                        A path or a flow left over would open one of the older
                        screens instead of the action that was just asked for,
                        and a demand left over would resume a run of it from a
                        moment ago rather than starting a new one.
                      */
                      path: undefined,
                      demand: undefined,
                      flow: undefined,
                      step: undefined,
                      askedPeriod: undefined,
                    })
                  }
                >
                  {action.button}
                </button>
                {waiting !== null && waiting > 0 && (
                  <span className="actions__count" data-testid={`action-count-${action.id}`}>
                    {waiting} waiting
                  </span>
                )}
              </p>

              <p className="actions__returns">{action.returns}</p>
            </li>
          )
        })}
      </ul>

      {/*
        THE MISSING FOURTH, SAID OUT LOUD.

        Integration & Products has three where the others have four. The
        absence is the finding rather than an oversight: no capability in the
        catalogue answers "was it built properly this month", and drawing a
        fourth would fill the grid at the cost of hiding the one thing this
        block is here to show — that it is served entirely by its neighbours'
        agents and owns none of its own.
      */}
      {actions.length < 4 && (
        <p className="actions__note">
          Three, not four. Nothing here answers <em>was it built properly this month</em> — no capability in the
          catalogue stands behind that question, and an action with no agent behind it is worse than no action. The
          questions this block does answer are answered by {block.label === 'Integration & Products' ? 'its neighbours’' : 'other blocks’'}{' '}
          agents, which is the finding rather than a gap in the drawing.
        </p>
      )}
    </section>
  )
}

/**
 * The way back out of an open action, into the block that owns it.
 *
 * Named for the block rather than reading "Back", because an action is not a
 * modal and a visitor may have arrived at it from a forwarded link with no
 * history to go back through — "Back" would then be a button pointing at
 * nowhere.
 */
export function CloseAction({
  blockId,
  view,
  onChange,
}: {
  blockId: BlockId
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  return (
    <button
      className="button button--quiet actions__close"
      type="button"
      onClick={() => onChange({ ...view, do: undefined, selected: null, path: undefined, askedPeriod: undefined })}
    >
      ← Back to {blockById(blockId).label}
    </button>
  )
}
