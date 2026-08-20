import type { Decision, Proposal, ProposalAction } from '../model/proposals'
import type { Session } from '../model/session'
import { periodIndex, type Period } from '../model/periods'

/**
 * THE DECISION RECORD AS THE ASSET THAT COMPOUNDS.
 *
 * A decision here is applied and then forgotten, which is what every one of
 * these processes does today, and the cost of it is not bookkeeping. It is that
 * every approval starts from nothing: somebody has to establish afresh what the
 * bank has already decided about a question of this shape, and *that* is the
 * part that takes the weeks. A proposal that arrives with the comparable
 * earlier decisions already on it turns approving from an **investigation**
 * into a **decision**.
 *
 * The consequence for the business case is worth stating plainly, because it is
 * a different and stronger argument than the usual one: the return is not
 * linear but cumulative. Each decision makes the next one cheaper, and the case
 * can be made without naming a euro of saved headcount.
 *
 * **Nothing here is stored beyond what the decision itself carries.** A
 * precedent is the session's own decisions, read at a period, filtered to the
 * ones answering the same question — counted at the moment it is shown like
 * every other figure in this environment. What the decision carries is the one
 * thing that genuinely cannot be re-derived: the proposal as it stood when
 * somebody decided it. By the time a later proposal wants to cite it, the term
 * may have been approved and the proposal may not be made at all any more, so
 * re-deriving it would cite what the environment would say today rather than
 * what was on the table then.
 *
 * **It does not invent one.** A first decision of its kind has no precedent,
 * and the honest answer is an empty list and a screen that says so. An
 * environment that reached for the nearest thing that looked like a precedent
 * would be worse than one with none at all, because the invented one gets
 * cited.
 */

export interface Precedent {
  /** The proposal that was decided, so a reader can go and find it. */
  proposalId: string
  /** What was proposed, in the words it was proposed in. */
  proposed: string
  action: ProposalAction
  /** The desk it was settled at. A role, never a person. */
  desk: string
  /**
   * The grounds, as recorded — and where none were recorded, that.
   *
   * An acceptance with nothing typed against it has no stated grounds, and this
   * says so rather than borrowing the proposal's own reasoning to fill the gap.
   * A record that dresses *somebody pressed accept* as *decided on these
   * grounds* is a record that will eventually be cited for something it never
   * said, which is a worse failure than having no record.
   */
  grounds: string
  period: Period
}

const NO_GROUNDS = 'Taken as proposed, with nothing recorded beyond the acceptance itself.'

function groundsOf(decision: Decision): string {
  return decision.adjustment ?? decision.reason ?? NO_GROUNDS
}

/**
 * One decision, as something a later proposal can cite — or null where it
 * cannot be cited at all.
 *
 * A decision from a session written before any of this existed carries no
 * record of what it settled, and it is left out rather than guessed at from its
 * effect. That is the same refusal `grounds` makes one line up.
 */
function asPrecedent(decision: Decision): Precedent | null {
  if (decision.settles === undefined || decision.proposed === undefined) return null

  return {
    proposalId: decision.proposalId,
    proposed: decision.proposed,
    action: decision.action,
    desk: decision.settles.desk,
    grounds: groundsOf(decision),
    period: decision.period,
  }
}

/**
 * The comparable earlier decisions standing behind one proposal, most recent
 * first.
 *
 * *Comparable* is the same class of question rather than the same kind of
 * effect, which is the distinction the whole idea rests on: approving a term in
 * the lexicon queue and taking a requirement whose term nobody has agreed are
 * two acts on two screens settling one question, and a record that filed them
 * apart would have reproduced the exact problem it is meant to solve.
 *
 * As at the period, like everything else. A decision taken in June 2026 was not
 * standing behind anything in March 2023, and citing it there would date the
 * bank's own reasoning wrongly on the one screen whose subject is that
 * reasoning.
 */
export function precedentsFor(session: Session, proposal: Proposal, period: Period): Precedent[] {
  const now = periodIndex(period)

  return session.decisions
    .filter((decision) => decision.proposalId !== proposal.id)
    .filter((decision) => decision.settles?.question === proposal.settles.question)
    .filter((decision) => periodIndex(decision.period) <= now)
    .sort((left, right) => periodIndex(right.period) - periodIndex(left.period))
    .flatMap((decision) => {
      const cited = asPrecedent(decision)
      return cited === null ? [] : [cited]
    })
}
