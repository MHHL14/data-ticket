import type { Chain } from '../model/transformations'

/**
 * The ordered steps between a register and a published product, drawn once.
 *
 * **Two drawers show this and they must not be able to disagree.** The
 * attribute drawer answers *how does this datum get built*; the product drawer
 * answers *how does this product get built*; for an attribute in that product
 * those are the same chain, and a reader who opens one after the other is
 * checking exactly that. Two renderings that read the same list would agree on
 * the day they were written and drift the first time one of them gained a
 * marker — which is how an environment comes to show two different-looking
 * answers to one question, on the argument that the same figure counted twice
 * must agree.
 *
 * So there is one component and both call it with the chain the same function
 * produced. They cannot disagree, because there is only one of them.
 *
 * Numbered rather than bulleted: the order is part of the answer, and a set
 * cannot say which step runs second. The markers sit on the line with the
 * step's name so that "nobody wrote it down" is beside the step it is about
 * and not beside whichever one a wrapped line left it next to.
 */
export function BuildChain({
  chain,
  onOpenStep,
}: {
  chain: Chain
  /** Opens one step, where the drawer has somewhere to send a reader. */
  onOpenStep?: (transformationId: string) => void
}) {
  /*
    NOTHING RATHER THAN AN EMPTY LIST.

    A chain with no steps rendered `<ol class="chain"></ol>`, which draws as a
    blank strip under a heading — the exact shape of a screen that has broken
    rather than a screen with nothing to say. Whatever the reason for the
    absence is, it belongs in the sentence above this, where a reader can read
    it; it does not belong in an empty box. The audit in
    `fourQuestions.test.tsx` found this at the opening month of the record,
    which is the first place anybody puts the period switch.
  */
  if (chain.steps.length === 0) return null

  return (
    <ol className="chain" data-testid="chain">
      {chain.steps.map((step) => (
        <li key={step.id}>
          {onOpenStep ? (
            <button className="table__name" type="button" onClick={() => onOpenStep(step.id)}>
              {step.name}
            </button>
          ) : (
            <span className="chain__name">{step.name}</span>
          )}
          {!step.documented && (
            <span className="tag tag--warn" data-testid="undocumented-step">
              nobody wrote it down
            </span>
          )}
          {step.where === 'outside-platform' && <span className="tag">outside the platform</span>}
          <span className="chain__what">
            {step.documented ? step.what : 'The logic exists only as code; nothing describes what it does.'}
          </span>
        </li>
      ))}
    </ol>
  )
}

/**
 * The sentence above the chain, which both drawers also share.
 *
 * It says how many steps there are and how many nobody wrote down — and then
 * says, in the same breath, that this has nothing to do with whether the chain
 * runs. It runs every month. A reader who takes "not documented" for "broken"
 * has been misled by the screen, and the correction has to sit where the claim
 * does rather than in a footnote further down.
 */
export function chainSummary(chain: Chain): string {
  /*
    AN ABSENCE WITH A REASON, NOT A SHRUG.

    This said "nothing in this environment builds it, so there is no chain to
    walk", which states an absence and explains none of it. Read at the opening
    of the record it is also actively misleading: the reason there is no chain
    is usually that the thing did not exist yet, which is a fact about the
    calendar rather than a gap in the estate — and the caller that knows which
    of the two it is says so before reaching this line.

    What is left for this sentence is the genuine gap: the object stands, and
    nothing here models the steps that make it. So it says what would close it,
    because "we do not have this" is only half an answer without "and here is
    what it would take" — which is the rule the whole environment is built on.
  */
  if (chain.steps.length === 0) {
    return 'Nothing in this environment models the steps that build it. Closing that would mean registering each transformation between its inputs and the published product, in the order they run — which is what makes a chain walkable at all.'
  }

  const steps = `${chain.steps.length} ${chain.steps.length === 1 ? 'step' : 'steps'}`
  if (chain.documented) return `${steps}, in the order they run, and every one of them has a description behind it.`

  const missing = chain.undocumented.length
  return `${steps}, in the order they run. ${missing} of them ${
    missing === 1 ? 'has' : 'have'
  } never been written down, so the chain cannot be read end to end — which says nothing about whether it runs. It runs every month.`
}
