import { actionById, actionsForBlock, actionsForTrigger, type Action, type ActionOutcome, type ActionRun } from '../model/actions'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withDecision, type Session } from '../model/session'
import { decide } from '../model/proposals'
import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { capabilities, capabilityById } from '../model/capabilities'

/**
 * THE THREE YOU ACT IN.
 *
 * Run is the only trigger that changes anything, and what it changes is smaller
 * and more honest than it first looks. **None of the three actions makes a check
 * stop failing**: the records deviated, they deviated on that volume, and the
 * quality block will go on saying so whatever anybody decides. What a decision
 * moves is that the break is no longer sitting on a desk with nobody's view on
 * it — and that correcting it or re-requesting the delivery *adds* to the queue
 * of things waiting on somebody, which is the lead-time argument of this whole
 * environment in miniature.
 *
 * **Three and not four.** Integration & Products has no Run action, because no
 * capability in the catalogue answers *was it built properly this month*. That
 * is the finding the block exists to make — it is served entirely by its
 * neighbours' agents and owns none of its own — and a sixteenth action invented
 * to fill the grid would hide it.
 *
 * **Each of the three carries its month as part of the question**, and says
 * which month it read. A Run answer that did not name its close would be the
 * ambient period switch back under another name, on the three screens where the
 * month genuinely is the question.
 */

const AT = CURRENT_PERIOD

type Declared = Action & { runs: ActionRun }

function declared(id: string): Declared {
  const action = actionById(id)
  if (action === null || action.runs === undefined) throw new Error(`${id} is not declared`)
  return action as Declared
}

function work(
  id: string,
  answers: Record<string, string | string[]>,
  period: string = AT,
  session: Session = EMPTY_SESSION,
): { action: Declared; outcome: ActionOutcome } {
  const action = declared(id)
  return {
    action,
    outcome: action.runs.run({ answers, estate: estateWith(session), period, subject: null }),
  }
}

function said(outcome: ActionOutcome): string {
  return Object.values(outcome)
    .flatMap((answer) => [
      answer.found,
      answer.headline ?? '',
      ...answer.rows.flatMap((row) => [row.says, ...row.notes.flatMap((note) => [note.says, note.detail ?? ''])]),
    ])
    .join(' ')
}

const RUN = ['check-the-approval-queue', 'check-this-periods-deliveries', 'run-the-checks']

/** The half of the deliveries answer that no agent is credited with. */
const ARRIVALS = 'arrivals'

/* ========================================================= three, not four */

describe('the Run actions', () => {
  test('there are three of them, one each for Requirements, Sourcing and Quality', () => {
    expect(actionsForTrigger('run').map((action) => action.id).sort()).toEqual([...RUN].sort())
    expect(actionsForTrigger('run').map((action) => action.block).sort()).toEqual([
      'quality',
      'requirements',
      'sourcing',
    ])
  })

  /**
   * The absence is the finding. Nothing in the catalogue answers *was it built
   * properly this month*, and an action with no agent behind it is worse than
   * an absent one.
   */
  test('Integration & Products has none, and shows three actions in total', () => {
    expect(actionsForBlock('integration')).toHaveLength(3)
    expect(actionsForBlock('integration').map((action) => action.trigger).sort()).toEqual([
      'change',
      'explore',
      'prove',
    ])
  })

  test('every one of them is declared, names catalogue capabilities and comes back from each', () => {
    for (const id of RUN) {
      const { action, outcome } = work(id, { period: AT })

      expect(action.runs.agents.length).toBeGreaterThan(0)
      for (const agent of action.runs.agents) {
        expect(capabilityById(agent.capabilityId).name.trim()).not.toBe('')
        expect(outcome[agent.capabilityId]).toBeDefined()
        expect(outcome[agent.capabilityId]!.found).toBeDefined()
        expect(outcome[agent.capabilityId]!.found!.trim()).not.toBe('')
      }
    }
  })
})

/* ============================================== the month is the question */

describe('a Run action carries its month', () => {
  test.each(RUN)('%s asks for the month as part of the question', (id) => {
    const fields = declared(id).runs.asks.flatMap((ask) => ask.fields)
    expect(fields.filter((field) => field.kind === 'period')).toHaveLength(1)
  })

  test.each(RUN)('%s names the month it read', (id) => {
    const { outcome } = work(id, { period: '2024-06' }, '2024-06')
    expect(said(outcome)).toContain(periodLabel('2024-06'))
  })

  test.each(RUN)('%s answers differently at two months', (id) => {
    const early = work(id, { period: '2023-03' }, '2023-03')
    const late = work(id, { period: '2026-06' }, '2026-06')

    expect(said(early.outcome)).not.toBe(said(late.outcome))
  })

  /** And never in the phrasing that made the global switch invisible. */
  test.each(RUN)('%s never says "this period" without naming it', (id) => {
    const { outcome } = work(id, { period: AT })
    expect(said(outcome)).not.toMatch(/this period/i)
  })
})

/* ================================================== reading the derivation */

describe('each Run action returns from the derivation that already answers it', () => {
  const estate = estateWith(EMPTY_SESSION)

  test('the approval queue is the queue the estate already counts', () => {
    const { outcome } = work('check-the-approval-queue', { period: AT })
    const waiting = estate.termApprovalProposals(AT)

    expect(waiting.length).toBeGreaterThan(0)
    const rows = outcome['frim-bldm-proposal']!.rows
    expect(rows).toHaveLength(waiting.length)
    for (const proposal of waiting) expect(rows.some((row) => row.proposal?.id === proposal.id)).toBe(true)
  })

  test('the deliveries are the month’s own arrivals', () => {
    const { outcome } = work('check-this-periods-deliveries', { period: AT })
    const month = estate.periodRun(AT)

    expect(month.arrivals.length).toBeGreaterThan(0)
    for (const arrival of month.arrivals) {
      expect(outcome[ARRIVALS]!.rows.map((row) => row.id)).toContain(`arrival:${arrival.entityId}`)
    }
  })

  /*
    The rows carrying a decision, and only those. One agent watches the month
    now — its owners merged the rule checks and the search for what no rule
    covers into one capability — so its block reports two populations under one
    heading: the breaks a person has to take a view on, and the breaks that
    have been failing so long that proposing the correction again proposes what
    has already not happened. Only the first carries a proposal, which is what
    separates them here. What is pinned is unchanged: the breaks are the
    estate's own proposals, in the estate's own order, and this screen does not
    re-rank them.
  */
  test('the checks are the month’s own deviations, worst first', () => {
    const { outcome } = work('run-the-checks', { period: AT })
    const proposals = estate.deviationProposals(AT)

    expect(proposals.length).toBeGreaterThan(0)
    expect(
      outcome['dq-monitoring']!.rows.filter((row) => row.proposal !== null).map((row) => row.proposal!.id),
    ).toEqual(proposals.map((proposal) => proposal.id))
  })
})

/* ================================== the one act that changes something */

/**
 * WHAT A DECISION ON A BREAK MOVES, AND WHAT IT DELIBERATELY DOES NOT.
 *
 * The count of deviations found is not a figure any decision can change — the
 * records deviated. What falls is the count *waiting on somebody*, and what
 * rises is the queue of work handed to a named desk. An environment that moved
 * the first would be claiming a button had repaired a book.
 */
describe('a deviation gets a decision', () => {
  const estate = estateWith(EMPTY_SESSION)

  test('the row carries the three verbs a break actually has', () => {
    const { outcome } = work('run-the-checks', { period: AT })
    const row = outcome['dq-monitoring']!.rows.find((candidate) => candidate.proposal !== null)!

    expect(row.proposal!.wording).toBeDefined()
    expect(row.proposal!.wording!.accept).toBe('Correct it')
    expect(row.proposal!.wording!.adjust).toBe('Re-request the delivery')
    expect(row.proposal!.wording!.reject).toBe('Accept it, with a reason')
  })

  test('deciding one changes what waits on somebody, and does not change what deviated', () => {
    const { outcome } = work('run-the-checks', { period: AT })
    const row = outcome['dq-monitoring']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estateWith(EMPTY_SESSION)
    const after = estateWith(withDecision(EMPTY_SESSION, decide(row.proposal!, 'accept', {}, AT)))

    /* One fewer break with nobody's view on it. */
    expect(after.undecidedDeviations(AT).length).toBe(before.undecidedDeviations(AT).length - 1)
    /* And exactly as many breaks as there were, because deciding is not repairing. */
    expect(after.openDeviations(AT).length).toBe(before.openDeviations(AT).length)
  })

  /**
   * And the direction the lead-time argument turns on: correcting *adds* to the
   * queue. The break comes off the pile nobody has taken a view on and lands on
   * the desk of the people who hold the records, which is where it will sit.
   */
  test('correcting it adds to the handover queue rather than emptying anything', () => {
    const { outcome } = work('run-the-checks', { period: AT })
    const row = outcome['dq-monitoring']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estateWith(EMPTY_SESSION).waitingOn(AT).length
    const after = estateWith(withDecision(EMPTY_SESSION, decide(row.proposal!, 'accept', {}, AT)))

    expect(after.waitingOn(AT).length).toBe(before + 1)
    expect(after.waitingOn(AT).some((entry) => entry.waitingOn.includes('data owner'))).toBe(true)
  })

  test('accepting it with a reason settles it without handing it to anybody', () => {
    const { outcome } = work('run-the-checks', { period: AT })
    const row = outcome['dq-monitoring']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estateWith(EMPTY_SESSION)
    const after = estateWith(
      withDecision(EMPTY_SESSION, decide(row.proposal!, 'reject', { reason: 'The book is right; the check is not.' }, AT)),
    )

    expect(after.undecidedDeviations(AT).length).toBe(before.undecidedDeviations(AT).length - 1)
    expect(after.waitingOn(AT).length).toBe(before.waitingOn(AT).length)
  })

  test('and it lands in the trail, in the verbs a break is decided in', () => {
    const { outcome } = work('run-the-checks', { period: AT })
    const row = outcome['dq-monitoring']!.rows.find((candidate) => candidate.proposal !== null)!

    const after = estateWith(withDecision(EMPTY_SESSION, decide(row.proposal!, 'adjust', { adjustment: 'March again, in full.' }, AT)))
    const trail = after.whatYouDecided(AT)

    expect(trail.acts).toHaveLength(1)
    expect(trail.acts[0]!.said).toBe('re-requested the delivery')
    expect(trail.acts[0]!.where).toBe('run')
    expect(trail.moved.some((moved) => /waiting on a decision/i.test(moved.what))).toBe(true)
  })

  /** A term settled from the approval queue moves the lexicon, through the same card. */
  test('a term approved in the queue moves the lexicon and shortens the queue', () => {
    const { outcome } = work('check-the-approval-queue', { period: AT })
    const row = outcome['frim-bldm-proposal']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estate
    const after = estateWith(withDecision(EMPTY_SESSION, decide(row.proposal!, 'accept', {}, AT)))

    expect(after.termTotalAsAt(AT)).toBe(before.termTotalAsAt(AT) + 1)
    expect(after.termsAwaitingApproval(AT).length).toBe(before.termsAwaitingApproval(AT).length - 1)
  })
})

/* ============================================================== emptiness */

describe('a month with nothing in it', () => {
  test('the earliest close in the record still answers rather than drawing nothing', () => {
    for (const id of RUN) {
      const { outcome } = work(id, { period: '2022-01' }, '2022-01')
      expect(said(outcome).trim()).not.toBe('')
    }
  })
})

/* ---------------------------------------------- two rows that read as one row */

/**
 * TWO RULES OVER ONE ELEMENT AT ONE BOOK.
 *
 * The anomaly block said *"Days past due at AAHG has failed every month since
 * Oct 2025"* — and said it twice, because a completeness rule and a validity
 * rule can both stand over the same element at the same book and both can have
 * been failing for years. Two rows, identical words, identical note. Read cold
 * that is not a list with a repeat in it; it is a screen a reader stops
 * trusting to count.
 */
describe('the breaks that have stopped being incidents', () => {
  const { outcome } = work('run-the-checks', { period: AT })
  /*
    The standing half of the one block, picked out by its row ids. The two
    halves shared a screen and are one capability now; a test that read the
    whole block would be asserting the sentence convention of the standing
    breaks against rows that were never written to it.
  */
  const rows = outcome['dq-monitoring']!.rows.filter((row) => row.id.startsWith('standing:'))

  test('no two of them say the same sentence', () => {
    const said = rows.map((row) => row.says)
    expect(new Set(said).size).toBe(said.length)
  })

  test('each quotes the check that has been failing, not only the element and the book', () => {
    expect(rows.length).toBeGreaterThan(1)
    for (const row of rows) expect(row.says).toMatch(/ — “.+” has failed every month since /)
  })
})

/* ------------------------------------------------- a figure printed two ways */

/**
 * "1068 checks ran" stood beside "8,594,466 records" on one screen. One
 * convention printed two ways is small to read past and exactly the kind of
 * small thing that makes a reader wonder which of the two was typed by hand.
 */
test('four-figure counts are grouped wherever they are printed', () => {
  const { outcome } = work('run-the-checks', { period: AT })
  const headline = outcome['dq-monitoring']!.headline!

  expect(headline).toMatch(/\d,\d{3} checks ran/)
  expect(headline).not.toMatch(/(^|\s)\d{4} checks ran/)
})

/* ------------------------- the half of this answer nobody was selected for */

/**
 * ONE ACTION, TWO HALVES, AND ONLY ONE OF THEM BOUGHT.
 *
 * *What arrived this month* declared a single agent block, credited to the
 * agent that holds the delivery paperwork consistent with itself, and that
 * block did both halves of the work: the month's arrivals read against what
 * was signed, and the three artefacts read against each other. The second half
 * is genuinely that agent's and is on the selected list. The first is not —
 * watching what turned up against what was promised was modelled as a
 * capability of its own, put in front of the room, and left out of the
 * thirteen — and the panel went on crediting the survivor with it one commit
 * after the same clause was struck out of that agent's purpose for exactly
 * this reason.
 *
 * So the arrivals rows stay, because a person reading a close still has to see
 * what landed and when, and the attribution goes. What is pinned is the split
 * itself: which rows are the agent's, which are nobody's, that the agent's own
 * words no longer reach across into arrivals, and that nothing in the
 * unattributed half asks anybody to decide anything — nobody proposed it.
 */
describe('what arrived is counted here and credited to nobody', () => {
  const deliveries = declared('check-this-periods-deliveries').runs
  const { outcome } = work('check-this-periods-deliveries', { period: AT })

  test('the agreement agent is credited with the paperwork and with nothing else', () => {
    expect(deliveries.agents).toHaveLength(1)
    const [agent] = deliveries.agents
    expect(agent!.capabilityId).toBe('sourcing-agreement-consistency')

    for (const said of [agent!.title, agent!.reads, agent!.doing, agent!.lead, agent!.emptyBecause]) {
      expect(said).not.toMatch(/\barriv|\blanded\b|\blate\b|\bdeadline\b|turned up/i)
    }
  })

  test('and its block holds the disagreements between the artefacts, not the arrivals', () => {
    const rows = outcome['sourcing-agreement-consistency']!.rows.map((row) => row.id)

    expect(rows.length).toBeGreaterThan(0)
    for (const id of rows) expect(id).toMatch(/^(drift:|agreeing$)/)
  })

  test('the arrivals are a block of their own, declared as counted rather than as an agent', () => {
    expect(deliveries.counted).toHaveLength(1)
    expect(deliveries.counted![0]!.id).toBe(ARRIVALS)

    const rows = outcome[ARRIVALS]!.rows.map((row) => row.id)
    expect(rows.length).toBeGreaterThan(0)
    for (const id of rows) expect(id).toMatch(/^(arrival:|nobody$)/)
  })

  /**
   * The claim, pinned rather than the wording, on the same terms the four
   * screens that already make this move are pinned on: nothing on the selected
   * list answers it, and no capability in the catalogue may be named as though
   * something did.
   */
  test('and it says nothing on the selected list is watching them', () => {
    const arrivals = deliveries.counted![0]!

    expect(arrivals.unanswered).toMatch(/nothing on the selected list/i)
    for (const capability of capabilities) {
      expect(arrivals.unanswered).not.toContain(capability.name)
      expect(arrivals.lead).not.toContain(capability.name)
      expect(arrivals.title).not.toContain(capability.name)
    }
  })

  /**
   * Nothing proposed these, so there is nothing to accept, adjust or reject
   * about them. A decision under a row nobody proposed would be this
   * environment asking for a view it has nowhere to record and nobody to send
   * it to.
   */
  test('nothing in it asks for a decision', () => {
    for (const row of outcome[ARRIVALS]!.rows) expect(row.proposal).toBeNull()
  })

  /** It did not run, so it has no line to report having finished. */
  test('it reports no finishing line, because nothing of it ran', () => {
    expect(outcome[ARRIVALS]!.found).toBeUndefined()
  })

  test('both halves still name the month they were read at', () => {
    for (const key of ['sourcing-agreement-consistency', ARRIVALS]) {
      expect(outcome[key]!.headline!).toContain(periodLabel(AT))
    }
  })
})
