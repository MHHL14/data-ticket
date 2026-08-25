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
 * draws it: the capital returns and the models are the two kinds of consumer
 * that quantify risk, and everything else — statistical returns, accounting,
 * investor reporting, internal steering — consumes a figure without turning it
 * into a capital number.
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
export function bearsARiskQuantification(useCaseId: string): boolean {
  const useCase = useCases.find((candidate) => candidate.id === useCaseId)
  return useCase !== undefined && (useCase.kind === 'capital' || useCase.kind === 'model')
}

export interface OpenItemCost {
  /** The consumers downstream that carry a risk quantification, by id. */
  quantifications: readonly string[]
  /** Every consumer downstream of the datum, however it receives it. */
  downstream: readonly string[]
  /** What leaving it open costs, in the terms the source puts it in. */
  says: string
  /** What nothing here can tell anybody about it. Never empty. */
  cannotSay: string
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
    downstream.length === 0
      ? 'Nothing carries this datum to a consumer at all, so no risk quantification is standing on it today. Left open it still costs a margin of conservatism the moment anything is built on it — which is the cheapest moment to settle it and the one nobody uses.'
      : quantifications.length === 0
        ? `Left open, this is to be addressed in the risk quantification by an additional margin of conservatism. Nothing downstream of it quantifies risk today — it reaches ${listed(downstream)} — so the margin has nowhere to land yet, and the day one of them does it lands retrospectively.`
        : `Left open, this is to be addressed in the risk quantification by an additional margin of conservatism. It reaches ${quantifications.length} ${
            quantifications.length === 1 ? 'quantification' : 'quantifications'
          } that would carry one: ${listed(quantifications)}.`

  return {
    quantifications,
    downstream,
    says,
    cannotSay:
      'How large that margin should be is a judgement made against a capital model, and there is no capital model here. Nothing in this environment sizes it, and a figure invented for it would be the one thing this environment may never do.',
  }
}
