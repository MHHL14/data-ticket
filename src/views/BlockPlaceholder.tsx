import type { ViewState } from '../routes'
import type { BlockId } from '../model/types'
import { blockById, BUILT_BLOCK } from '../model/blocks'
import { blockCount, termTotalAsAt } from '../derive/counts'
import { periodLabel, type Period } from '../model/periods'

/**
 * What a block says before it has a screen.
 *
 * The alternative — render the one built view whatever the nav says — is
 * worse than an empty room. It puts the nav and the heading in open
 * disagreement, and a visitor with no guide has no way to tell which of the
 * two is lying to them. From that point on every other number on the screen is
 * suspect too, which is a high price for hiding three unfinished blocks.
 *
 * So this screen tells the truth in the block's own name, and then does the
 * one thing that keeps it from being a dead end: it hands the visitor back to
 * the block that works. Nowhere in this environment may a path end in
 * something you cannot leave.
 *
 * It also accounts for the number the nav shows beside the block. A count
 * nobody can explain is how an invented figure looks, and this environment
 * only survives on the opposite impression.
 */
export function BlockPlaceholder({
  blockId,
  view,
  onChange,
}: {
  /**
   * Named rather than read off the view. The view's destination may name one
   * of the three places underneath the environment, which is not a block and
   * would send `blockById` looking for something that does not exist — so the
   * caller that has already narrowed it says which block this is, and the
   * narrowing happens once, in the open.
   */
  blockId: BlockId
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  const block = blockById(blockId)
  const count = blockCount(block.id, view.period)

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{block.label}</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          This block answers <strong>{block.question}</strong>.
        </p>
      </header>

      <div className="placeholder">
        <p className="placeholder__line">
          It will hold {block.holds}.
        </p>

        <p className="placeholder__line placeholder__line--plain">
          <strong>It is not built yet.</strong> The model underneath this environment already carries the periods, the
          entities and their deliveries, so this block computes rather than illustrates once its screens exist — but
          today there is nothing here to click, and saying so is cheaper than pretending otherwise.
        </p>

        <p className="placeholder__count" data-testid="placeholder-count">
          {/*
            The dash branch names no population on purpose. It used to say that
            no data product existed to be counted, which was true of Integration
            at the time and is not true of anything now — every block carries a
            counted figure. A sentence that explains an absence has to be
            rewritten the moment the absence ends, so this one explains the rule
            instead and cannot go stale.
          */}
          {count === null
            ? 'The nav shows no number beside this block because there is nothing in the model to count yet, and a figure written down by hand would be the one invented number in an environment that counts everything else.'
            : `The ${count} beside this block in the nav is counted from the model, and this is what it counts: ${countExplanation(block.id, count, view.period)}.`}
        </p>

        <button
          className="button"
          type="button"
          onClick={() => onChange({ ...view, destination: BUILT_BLOCK.id, selected: null })}
        >
          Open {BUILT_BLOCK.label}
        </button>
      </div>
    </section>
  )
}

/**
 * What the nav's number actually counts, in words, so the figure and the
 * screen can be checked against each other by anyone who cares to.
 *
 * THE CONFLICT SENTENCE IS THE REQUIREMENTS SCREEN'S, NOT A SECOND WORDING OF
 * IT. That screen carries the note recording why the old phrasing was wrong
 * twice: "N of those 179 are defined differently by more than one consumer"
 * set a count of terms against a count of attributes, and "more than one
 * consumer" is false of eight of the nine — each carries exactly one deviating
 * consumer, and the second reading is the lexicon's, which is not a consumer.
 * That screen was corrected and this one went on saying it, one click away,
 * about the same nine terms and with the same figure beside it.
 *
 * The denominator is the lexicon as at the period, for the same reason it is
 * there: a numerator that belongs to this month over a total that belongs to
 * June 2026 is one fraction making two claims about two different months.
 */
function countExplanation(blockId: string, count: number, period: Period): string {
  switch (blockId) {
    case 'sourcing':
      return `the ${count} entities delivering into the estate as at ${periodLabel(period)}, each from its own onboarding month`
    case 'quality':
      return `the ${count} of the ${termTotalAsAt(period)} terms then in force that at least one consumer reads in a way that departs from the agreed definition, which is the only thing in this block the model can already count`
    default:
      return `${count} records in the model`
  }
}
