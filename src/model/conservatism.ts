import { useCases } from './useCases'

/**
 * AN OPEN ITEM COSTS CAPITAL, NOT EFFORT.
 *
 * The sentence §6.5 puts against an unresolved deviation is the most useful
 * thing in the whole situation, and it is the one every quality dashboard in
 * this trade leaves out: a data quality issue that has not been resolved
 * *"should be addressed in the risk quantification by an additional margin of
 * conservatism"*. Not *somebody should look at it*. Not *it is on the backlog*.
 * An additional margin of conservatism, which is capital the bank holds because
 * it cannot rely on its own figure.
 *
 * That reframes the whole decision. A screen that reports a deviation as a task
 * has told a reader it costs a person's afternoon; the same deviation reported
 * against the returns it feeds has told them it costs money every quarter it
 * stays open. The second is true, and it is the reason a decision is worth
 * taking today rather than at the next close.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHICH IS ONLY A CLAIM IF THE ENVIRONMENT CAN SAY WHERE IT LANDS
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A margin of conservatism is added to a *risk quantification*, so a deviation
 * on a datum that reaches one is a different finding from a deviation on a
 * datum that reaches none. This file draws that line where the record already
 * draws it: the own-funds returns, the models the bank builds, and the capital
 * adequacy assessment it runs its own scenarios through. Everything else —
 * statistical returns, accounting, investor reporting, internal steering —
 * consumes a figure without turning it into a capital number.
 *
 * **Model validation is deliberately not one of them**, which is the only line
 * here somebody could reasonably draw differently. Validation is where a margin
 * gets challenged rather than where it is held: a backtest that reads poor data
 * produces a finding about the model, and the conservatism that answers it is
 * added in the model, which is already on this list.
 *
 * So the sentence moves. It names the quantifications the datum actually
 * reaches, it says plainly when it reaches none, and it says something else
 * again when nothing carries the datum anywhere at all.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND IT DOES NOT SIZE THE MARGIN, BECAUSE NOTHING HERE COULD
 * ─────────────────────────────────────────────────────────────────────────
 *
 * There is no capital model in this environment and there is not going to be
 * one. How large an addition an open deviation warrants is a judgement made
 * against a model, by people whose job that is, and a figure invented here
 * would be precisely the claim §9 forbids: an environment asserting something
 * it has not counted, on the screen whose whole argument is that it counts
 * everything it prints. What is said instead is where the margin lands and what
 * nothing here can tell you about how big it is.
 *
 * Nothing in this file reads the estate. It takes the consumers a deviation
 * reaches and gives sentences back.
 */

/**
 * Whether a consumer turns a figure into a capital number.
 *
 * The two kinds the record already distinguishes: the own-funds returns and the
 * models the bank builds and validates. A margin of conservatism is added to a
 * quantification of risk, and those are the two places one exists.
 */
const QUANTIFIES: readonly string[] = ['capital', 'model', 'scenario']

export function bearsARiskQuantification(useCaseId: string): boolean {
  const useCase = useCases.find((candidate) => candidate.id === useCaseId)
  return useCase !== undefined && QUANTIFIES.includes(useCase.kind)
}

export interface OpenItemCost {
  /** The consumers downstream that carry a risk quantification, by id. */
  quantifications: readonly string[]
  /** Every consumer downstream of the datum, however it receives it. */
  downstream: readonly string[]
  /**
   * WHAT LEAVING IT OPEN COSTS, IN ONE LINE.
   *
   * One line and not three, because this is the finding rather than the
   * argument: it is drawn in the row itself, beside the name, on a table that
   * reaches a thousand rows. A paragraph there is a paragraph nobody reads and
   * a column nobody can scan.
   */
  says: string
  /** The argument under it — where it lands, and what nothing here can tell anybody. */
  detail: string
}

const NAMES = new Map(useCases.map((useCase) => [useCase.id, useCase.name]))

/** A consumer's name, or its id where the record has never heard of it. */
function nameOf(useCaseId: string): string {
  return NAMES.get(useCaseId) ?? useCaseId
}

function listed(useCaseIds: readonly string[]): string {
  return useCaseIds.map(nameOf).join(' · ')
}

/**
 * WHAT LEAVING THIS ONE OPEN COSTS.
 *
 * Both halves of what is downstream, because they are downstream differently
 * and the difference is the whole of the sourcing argument elsewhere in this
 * environment: one set receives the datum through a data set somebody built,
 * and the other asked for it and takes an extract nothing here models. For this
 * question they cost the same — a figure that feeds a capital calculation feeds
 * it whether or not anybody drew the pipe — so they are added together and the
 * distinction is left where it belongs, on the deviation's own proposal.
 */
export function costOfLeavingOpen(
  consumers: readonly string[],
  takingAnExtract: readonly string[],
): OpenItemCost {
  const downstream = [...new Set([...consumers, ...takingAnExtract])]
  const quantifications = downstream.filter(bearsARiskQuantification)

  const says =
    quantifications.length === 0
      ? 'Left open, this costs an additional margin of conservatism — with nothing downstream yet to hold it.'
      : `Left open, this costs an additional margin of conservatism in ${quantifications.length} risk ${
          quantifications.length === 1 ? 'quantification' : 'quantifications'
        }.`

  const where =
    downstream.length === 0
      ? 'Nothing carries this datum to a consumer at all, so there is no quantification standing on it today — and settling it now is the cheapest it will ever be.'
      : quantifications.length === 0
        ? `It reaches ${listed(downstream)}, none of which turns a figure into a capital number. The day one of them does, the margin lands retrospectively.`
        : `It reaches ${listed(downstream)}, of which ${listed(quantifications)} would carry one.`

  return {
    quantifications,
    downstream,
    says,
    detail: `An unresolved data quality issue is to be addressed in the risk quantification by an additional margin of conservatism, which is capital rather than an afternoon of somebody's time. ${where} How large that margin should be is a judgement made against a capital model, and there is no capital model here — nothing in this environment sizes it, and a figure invented for one would be the single thing it may never do.`,
  }
}
