import { actionById, type Action, type ActionOutcome, type ActionRun } from '../model/actions'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withDecision, withDemand, type Session } from '../model/session'
import { decide } from '../model/proposals'
import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { useCases } from '../model/useCases'
import { capabilityById } from '../model/capabilities'
import { attributes } from '../model/attributes'

/**
 * THE FOUR RICHEST CELLS OF THE GRID.
 *
 * Requirements · Sourcing · Integration · Quality, each with its Change action,
 * and the first of them is the acceptance criterion for the whole plan: a
 * person states a reporting demand and **four agents answer four different
 * kinds of question about one requirement** — the requirement itself with the
 * clause it came from, the term and the attribute behind it, the criticality
 * and the quality regime that follow, and whether it can actually be delivered.
 * Each with its own reasoning, and each attributable to the agent that produced
 * it.
 *
 * **The conflict is the payload.** Raise an internal steering report under the
 * internal steering clause — the reasonable thing for an internal report to do
 * — and the environment says, against the row that caused it and with dates,
 * that a fourth reading of default status has just come into being and which
 * reports stop reconciling because of it. That arrives at intake rather than in
 * production, which is the entire argument.
 *
 * Everything below runs the declarations directly, over a session built the way
 * the shell builds one. The shell itself is pinned in `ui/Action.test.tsx`, and
 * the two together are the acceptance test walked in `deriveDataRequirements.test.tsx`.
 */

const AT = CURRENT_PERIOD

type Declared = Action & { runs: ActionRun }

function declared(id: string): Declared {
  const action = actionById(id)
  if (action === null || action.runs === undefined) throw new Error(`${id} is not declared`)
  return action as Declared
}

/** What the shell does when the button is pressed, without the shell. */
function work(
  id: string,
  answers: Record<string, string | string[]>,
): { action: Declared; session: Session; subject: string | null; outcome: ActionOutcome } {
  const action = declared(id)
  let session: Session = EMPTY_SESSION

  const subject =
    action.runs.commit === undefined
      ? null
      : action.runs.commit(answers, {
          estate: estateWith(session),
          raiseDemand: (demand) => {
            session = withDemand(session, demand)
          },
          period: AT,
        })

  return { action, session, subject, outcome: action.runs.run({ answers, estate: estateWith(session), period: AT, subject }) }
}

/**
 * The demand the whole path is walked with, and the one the design puts in
 * front of somebody: an internal steering report raised under the internal
 * steering clause rather than under the prudential article.
 */
const STEERING: Record<string, string | string[]> = {
  name: 'Internal credit risk MI — concentration and early warning',
  kind: 'internal',
  cadence: 'Monthly',
  granularity: 'Portfolio',
  purpose: 'Steering the book against the concentration limits, monthly.',
  wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
  basis: ['credit-risk-definitions-policy:cl-5-1', 'statistical-credit-reporting:art-14'],
  inherits: '',
  outside: '',
  entities: ['mainbank', 'ics'],
  portfolios: ['commercial-real-estate'],
  from: '2026-01',
  listName: '',
  listRows: '',
}

/* ========================================== 1 · derive data requirements */

describe('four agents, four kinds of suggestion, one requirement', () => {
  test('names four agents and comes back with a block from each', () => {
    const { action, outcome } = work('derive-data-requirements', STEERING)

    expect(action.runs.agents.map((agent) => agent.capabilityId)).toEqual([
      'intake-agent',
      'frim-bldm-proposal',
      'control-quality-requirements',
      'availability-readiness',
    ])

    for (const agent of action.runs.agents) {
      expect(outcome[agent.capabilityId]).toBeDefined()
      expect(outcome[agent.capabilityId]!.rows.length).toBeGreaterThan(0)
      /* Optional on the type, because a block with no agent behind it has no finishing line. Never optional for an agent. */
      expect(outcome[agent.capabilityId]!.found).toBeDefined()
      expect(outcome[agent.capabilityId]!.found!.trim()).not.toBe('')
    }
  })

  /**
   * Separately attributable, which is the property the whole provenance
   * argument rests on. Four agents said four different things about one datum,
   * and a page that credited "the agents" for all of it would have thrown away
   * the only thing that makes any of it checkable.
   */
  test('every block is attributable to one named capability, and no two share one', () => {
    const { action, outcome } = work('derive-data-requirements', STEERING)
    const named = action.runs.agents.map((agent) => agent.capabilityId)

    expect(new Set(named).size).toBe(named.length)
    for (const id of named) {
      expect(capabilityById(id).name.trim()).not.toBe('')
      expect(Object.keys(outcome)).toContain(id)
    }
  })

  test('the same requirement is answered by all four', () => {
    const { outcome } = work('derive-data-requirements', STEERING)

    /* Every block says something about default status, and each says a different thing. */
    const said = ['intake-agent', 'frim-bldm-proposal', 'control-quality-requirements', 'availability-readiness'].map(
      (id) => outcome[id]!.rows.find((row) => row.id.includes('default-status'))?.says ?? '',
    )

    for (const sentence of said) expect(sentence).not.toBe('')
    expect(new Set(said).size).toBe(4)
  })

  test('the intake agent carries the clause each requirement came out of', () => {
    const { outcome } = work('derive-data-requirements', STEERING)
    const row = outcome['intake-agent']!.rows.find((candidate) => candidate.id.includes('default-status'))!

    expect(row.proposal).not.toBeNull()
    const cited = row.proposal!.basis.map((line) => `${line.what} ${line.detail}`).join(' ')
    expect(cited).toContain('Clause 5.1')
  })

  test('the availability agent answers in the seven degrees rather than yes or no', () => {
    const { outcome } = work('derive-data-requirements', STEERING)
    const rows = outcome['availability-readiness']!.rows

    expect(rows.length).toBeGreaterThan(0)
    /* Never a bare yes or no anywhere in the block. */
    for (const row of rows) expect(row.says).not.toMatch(/^(Yes|No)\b/)
    expect(outcome['availability-readiness']!.found).toMatch(/usable|decision|agreement/)
  })

  test('the quality agent says what is critical and drafts what follows from it', () => {
    const { outcome } = work('derive-data-requirements', STEERING)
    const block = outcome['control-quality-requirements']!

    expect(block.found).toMatch(/critical/i)
    expect(block.rows.some((row) => row.notes.length > 0 || /check/i.test(row.says))).toBe(true)
  })
})

/* ------------------------------------------------------- the conflict */

describe('a requirement touching a term already read differently', () => {
  test('raises it inline, on the row that caused it', () => {
    const { outcome } = work('derive-data-requirements', STEERING)
    const row = outcome['frim-bldm-proposal']!.rows.find((candidate) => candidate.id.includes('default-status'))!

    const conflict = row.notes.find((note) => note.tone === 'conflict')
    expect(conflict).toBeDefined()
    expect(conflict!.says).toContain('fourth definition of default status')
  })

  test('and dates it — since when, and from when the new one holds', () => {
    const { outcome } = work('derive-data-requirements', STEERING)
    const conflict = outcome['frim-bldm-proposal']!.rows
      .flatMap((row) => row.notes)
      .find((note) => note.tone === 'conflict')!

    /* The month this report is asked to serve from is stated, in words rather than as a code. */
    expect(conflict.detail).toContain(periodLabel('2026-01'))
    expect(conflict.detail).not.toContain('2026-01')
    /* And every reading already in force carries the month it took effect. */
    expect(conflict.table).toBeDefined()
    expect(conflict.table!.head).toContain('Since')
    expect(conflict.table!.rows.length).toBeGreaterThan(1)
  })

  test('and names the reports that stop reconciling', () => {
    const { outcome } = work('derive-data-requirements', STEERING)
    const conflict = outcome['frim-bldm-proposal']!.rows
      .flatMap((row) => row.notes)
      .find((note) => note.tone === 'conflict')!

    expect(conflict.list).toBeDefined()
    expect(conflict.list!.length).toBeGreaterThan(0)
    for (const entry of conflict.list!) {
      expect(useCases.some((useCase) => useCase.name === entry.what)).toBe(true)
      expect(entry.says).toMatch(/\b(19|20)\d\d\b|lexicon/)
    }
  })

  /**
   * A report that inherits another's definitions creates nothing new, and that
   * is the argument for inheriting rather than a technicality. If the conflict
   * appeared either way it would be decoration.
   */
  test('and says nothing where the demand inherited a report’s definitions instead', () => {
    const { outcome } = work('derive-data-requirements', {
      ...STEERING,
      basis: [],
      inherits: 'corep-credit',
    })

    const conflicts = outcome['frim-bldm-proposal']!.rows
      .flatMap((row) => row.notes)
      .filter((note) => note.tone === 'conflict')

    expect(conflicts).toEqual([])
  })
})

/* --------------------------------------------- decisions and the session */

describe('what a decision taken here does', () => {
  test('flows through the session layer and moves the requirement total', () => {
    const { outcome, session } = work('derive-data-requirements', STEERING)
    const row = outcome['intake-agent']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estateWith(session).requirementTotal(AT)
    const after = withDecision(session, decide(row.proposal!, 'accept', {}, AT))

    expect(estateWith(after).requirementTotal(AT)).toBe(before + 1)
  })

  test('a term approved in the FRIM block moves the lexicon and the queue', () => {
    const { outcome, session } = work('derive-data-requirements', STEERING)
    const row = outcome['frim-bldm-proposal']!.rows.find((candidate) => candidate.proposal !== null)

    /* Only where the demand actually reaches a term nobody has agreed yet. */
    if (row === undefined) return

    const before = estateWith(session)
    const after = estateWith(withDecision(session, decide(row.proposal!, 'accept', {}, AT)))

    expect(after.termTotalAsAt(AT)).toBe(before.termTotalAsAt(AT) + 1)
    expect(after.termsAwaitingApproval(AT).length).toBe(before.termsAwaitingApproval(AT).length - 1)
  })

  test('and no proposal is offered twice under two different rows', () => {
    const { action, outcome } = work('derive-data-requirements', STEERING)
    const ids = action.runs.agents.flatMap((agent) =>
      (outcome[agent.capabilityId]?.rows ?? []).flatMap((row) => (row.proposal === null ? [] : [row.proposal.id])),
    )

    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('the report this creates', () => {
  test('is a consumer of the estate like the ten that shipped', () => {
    const { session, subject } = work('derive-data-requirements', STEERING)
    const estate = estateWith(session)

    const consumers = estate.consumers(AT)
    expect(consumers).toHaveLength(useCases.length + 1)

    const mine = consumers.find((consumer) => consumer.id === subject)!
    /* Every field a shipped consumer carries, this one carries too. */
    for (const key of Object.keys(useCases[0]!)) expect(mine).toHaveProperty(key)
    expect(mine.provenance).toBe('assumed')
    /* And exactly one field marks it as the visitor's, which is the only way to tell. */
    expect(mine.userCreated).toBe(true)
  })

  test('and answers every question the other ten answer', () => {
    const { outcome, session, subject } = work('derive-data-requirements', STEERING)
    const row = outcome['intake-agent']!.rows.find((candidate) => candidate.proposal !== null)!
    const estate = estateWith(withDecision(session, decide(row.proposal!, 'accept', {}, AT)))

    expect(estate.reportRun(subject!, AT).useCaseName).toBe(STEERING.name)
    expect(estate.reproduce(subject!, AT)).not.toBeNull()
    expect(Object.values(estate.portfolioAvailability(subject!, AT)).reduce((a, b) => a + b, 0)).toBe(1)
  })
})

/* ================================================ 2 · the golden source */

describe('propose the golden source', () => {
  const ANSWERS = { attribute: 'collateral-value', entities: ['mainbank'], from: '2026-01' }

  test('names the register of record with its reasoning, and drafts the amendment', () => {
    const { action, outcome } = work('propose-the-golden-source', ANSWERS)

    expect(action.runs.agents.map((agent) => agent.capabilityId)).toEqual([
      'golden-source',
      'sourcing-agreement-consistency',
    ])
    expect(outcome['golden-source']!.rows.length).toBeGreaterThan(0)
    expect(outcome['sourcing-agreement-consistency']!.rows.length).toBeGreaterThan(0)
  })

  /**
   * A CELL CALLED *PROPOSE* PROPOSES.
   *
   * This test replaces one that read *"a datum no register claims says so
   * rather than proposing one"*. That title was the gap rather than a property:
   * the whole criticism this environment answers is that the built thing reads
   * and does not act, and three of the four Change actions ended in reading.
   * What the old test was defending is still defended below — an estate that
   * holds no candidate may not invent one — and what has changed is that saying
   * so is now a proposal somebody can take, with what it would need in order to
   * name a register said out loud.
   */
  test('proposes which register should be the record where two of them claim it', () => {
    const { outcome } = work('propose-the-golden-source', { ...ANSWERS, attribute: 'days-past-due' })
    const row = outcome['golden-source']!.rows.find((candidate) => candidate.proposal !== null)

    expect(row, 'the contest comes back with nothing to settle').toBeDefined()
    const proposal = row!.proposal!

    /* The earlier of the two claimants, and the reasoning said rather than implied. */
    expect(proposal.proposes).toContain('arrears and past-due register')
    expect(proposal.basis.length).toBeGreaterThan(1)
    expect(proposal.openQuestion).not.toBeNull()
    expect(proposal.settles.desk.trim()).not.toBe('')

    /* And the fact it turns on is the other claimant's own registration, as a thing in the estate. */
    expect(proposal.wouldChange.turnsOn).toBe('source:collections-register')
    expect(proposal.wouldChange.otherwise).toContain('collections and recovery register')
  })

  test('a datum no register claims proposes the search, and names no register', () => {
    const estate = estateWith(EMPTY_SESSION)
    const unsourced = attributes.find((attribute) => estate.goldenSourceAsAt(attribute.id, AT).status === 'none')!

    const { outcome } = work('propose-the-golden-source', { ...ANSWERS, attribute: unsourced.id })
    const said = outcome['golden-source']!.rows.map((row) => row.says).join(' ')
    expect(said + outcome['golden-source']!.found).toMatch(/no register/i)

    const proposal = outcome['golden-source']!.rows.find((row) => row.proposal !== null)?.proposal
    expect(proposal, 'nothing to settle where the estate holds no source at all').toBeDefined()
    /* It may not invent a candidate, and it has to say what naming one would need. */
    expect(proposal!.basis.map((line) => `${line.what} ${line.detail}`).join(' ')).toMatch(/would need/i)
    expect(proposal!.effect).toEqual({ kind: 'settle-source', attributeId: unsourced.id, sourceId: null })
  })

  /**
   * The amendment is the other half of the answer and it is a draft, so it is
   * something to take rather than something to read. Mainbank's authorised
   * source list still names the register that was retired in May 2024 and has
   * never been told about the one that replaced it — which is the drift the
   * record authors and the change this proposal would write through.
   */
  test('drafts the amendment as a proposal where the artefacts do not already provide for it', () => {
    const { outcome } = work('propose-the-golden-source', ANSWERS)
    const row = outcome['sourcing-agreement-consistency']!.rows.find((candidate) => candidate.proposal !== null)

    expect(row, 'the amendment comes back with nothing to settle').toBeDefined()
    expect(row!.proposal!.proposes).toContain('Mainbank')
    expect(row!.proposal!.effect).toEqual({
      kind: 'amend-agreement',
      entityId: 'mainbank',
      attributeId: 'collateral-value',
    })
  })

  /**
   * And a decision on either flows through the session layer, so a counted
   * figure moves. Nothing here writes to a register — rung six of the ladder
   * stays empty — so what moves is whose desk the change is on, which is the
   * figure beside Change in the nav and the one the closing panel counts.
   */
  test('a decision on either moves a counted figure through the session layer', () => {
    const { outcome, session } = work('propose-the-golden-source', ANSWERS)
    const row = outcome['sourcing-agreement-consistency']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estateWith(session)
    const after = estateWith(withDecision(session, decide(row.proposal!, 'accept', {}, AT)))

    expect(after.waitingOn(AT).length).toBe(before.waitingOn(AT).length + 1)
    expect(after.wayInCount('change', AT)).toBe(after.waitingOn(AT).length)
    expect(after.whatYouDecided(AT).moved.length).toBeGreaterThan(before.whatYouDecided(AT).moved.length)
  })
})

/* ==================================================== 3 · the mapping */

describe('propose the mapping', () => {
  test('says where it would land and what the step would have to do', () => {
    const { action, outcome } = work('propose-the-mapping', { attribute: 'default-status' })

    expect(action.runs.agents.map((agent) => agent.capabilityId)).toEqual([
      'pdm-functional-mapping',
      'lineage-qa',
    ])
    for (const agent of action.runs.agents) expect(outcome[agent.capabilityId]!.rows.length).toBeGreaterThan(0)
  })

  test('asks one sub-question, because one is all it needs', () => {
    expect(declared('propose-the-mapping').runs.asks).toHaveLength(1)
  })

  /**
   * AND IT PROPOSES A MAPPING, WHICH IS THE NAME OF THE CELL.
   *
   * A datum nothing publishes is the case the action exists for, and the
   * proposal has to name a product rather than describe an absence. Which one
   * follows the register: the product this datum should land in is the one the
   * register of record for it already feeds, because that chain runs every
   * month and the alternative is building a second one.
   */
  test('proposes where a datum nothing publishes should land', () => {
    const { outcome } = work('propose-the-mapping', { attribute: 'suspense-amount' })
    const row = outcome['pdm-functional-mapping']!.rows.find((candidate) => candidate.proposal !== null)

    expect(row, 'a datum in no product comes back with nothing to settle').toBeDefined()
    const proposal = row!.proposal!

    expect(proposal.effect).toEqual({
      kind: 'settle-mapping',
      attributeId: 'suspense-amount',
      productId: 'forbearance-and-workout',
    })
    expect(proposal.wouldChange.turnsOn).toBe('source:lending-register')
    expect(proposal.openQuestion).not.toBeNull()
  })

  /**
   * And where the datum already lands somewhere but the chain into it cannot be
   * read, the proposal is the description of the steps that exist only as code
   * — which is the payload of this block and the answer an examiner is given
   * today. It says what it cannot do: nothing here holds the logic, so the
   * environment can put the work on a desk and cannot draft the words.
   */
  test('and proposes the description where the chain into the product cannot be read', () => {
    const { outcome } = work('propose-the-mapping', { attribute: 'collateral-value' })
    const row = outcome['pdm-functional-mapping']!.rows.find((candidate) => candidate.proposal !== null)

    expect(row, 'an unreadable chain comes back with nothing to settle').toBeDefined()
    expect(row!.proposal!.proposes).toMatch(/Realign the pledge identifiers/)
    expect(row!.proposal!.basis.map((line) => `${line.what} ${line.detail}`).join(' ')).toMatch(
      /cannot do.*Draft the description/is,
    )
  })

  test('a decision on the mapping moves a counted figure through the session layer', () => {
    const { outcome, session } = work('propose-the-mapping', { attribute: 'suspense-amount' })
    const row = outcome['pdm-functional-mapping']!.rows.find((candidate) => candidate.proposal !== null)!

    const before = estateWith(session)
    const after = estateWith(withDecision(session, decide(row.proposal!, 'accept', {}, AT)))

    expect(after.waitingOn(AT).length).toBe(before.waitingOn(AT).length + 1)
    expect(after.whatYouDecided(AT).moved.some((moved) => /[Mm]apping/.test(moved.what))).toBe(true)
  })
})

/* ================================================ 4 · the DQ requirements */

describe('propose DQ requirements', () => {
  test('drafts checks out of the definition and the criticality', () => {
    const { action, outcome } = work('propose-dq-requirements', { attribute: 'default-status' })

    expect(action.runs.agents.map((agent) => agent.capabilityId)).toEqual([
      'control-quality-requirements',
      'smart-control-framework',
    ])
    expect(outcome['control-quality-requirements']!.rows.length).toBeGreaterThan(0)
    expect(outcome['control-quality-requirements']!.rows.every((row) => row.says.trim() !== '')).toBe(true)
  })

  test('and says what already stands over it, so nothing is drafted twice', () => {
    const { outcome } = work('propose-dq-requirements', { attribute: 'default-status' })
    expect(outcome['smart-control-framework']!.found!.trim()).not.toBe('')
  })

  /**
   * A DRAFT IS SOMETHING TO TAKE, NOT SOMETHING TO READ.
   *
   * Every check drafted from the definition and the criticality carries its own
   * proposal, one per category, because a category is what the coverage
   * analysis counts by and what stops one click settling five checks at once.
   */
  test('every drafted check is a proposal in its own right', () => {
    const { outcome } = work('propose-dq-requirements', { attribute: 'default-status' })
    const rows = outcome['control-quality-requirements']!.rows

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.proposal, `${row.id} drafts a check and offers nothing to do with it`).not.toBeNull()
      expect(row.proposal!.effect.kind).toBe('settle-check')
      expect(row.proposal!.wouldChange.hinges.trim()).not.toBe('')
      expect(row.proposal!.openQuestion).not.toBeNull()
    }

    /* One per category, and no category proposed twice. */
    const categories = rows.map((row) => (row.proposal!.effect.kind === 'settle-check' ? row.proposal!.effect.category : ''))
    expect(new Set(categories).size).toBe(categories.length)
  })

  /**
   * And the validity check turns on the wording it would be written against —
   * a term nobody has approved is a definition that may still move, and a check
   * written against it is a placeholder rather than a control. That is a fact
   * the visitor can flip two clicks away, in the approval queue.
   */
  test('a check drafted against a wording nobody has agreed says so, and turns on the term', () => {
    const { outcome } = work('propose-dq-requirements', { attribute: 'pd-ifrs9-lifetime' })
    const validity = outcome['control-quality-requirements']!.rows.find((row) => row.id.includes('validity'))

    expect(validity, 'no validity check is drafted for a term nobody has approved').toBeDefined()
    expect(validity!.proposal!.wouldChange.turnsOn).toBe('term:pd-ifrs9-lifetime')
    expect(validity!.proposal!.confidence.level).not.toBe('high')
  })

  test('a decision on a drafted check moves a counted figure through the session layer', () => {
    const { outcome, session } = work('propose-dq-requirements', { attribute: 'default-status' })
    const row = outcome['control-quality-requirements']!.rows[0]!

    const before = estateWith(session)
    const after = estateWith(withDecision(session, decide(row.proposal!, 'accept', {}, AT)))

    expect(after.waitingOn(AT).length).toBe(before.waitingOn(AT).length + 1)
    expect(after.whatYouDecided(AT).moved.some((moved) => /check/i.test(moved.what))).toBe(true)
  })
})

/* ============================================ the four, as a family */

/**
 * WHAT THE BROWSER SAW THAT THE TESTS DID NOT.
 *
 * Every one of these was found by running the three actions at 1440×860 and
 * reading what came back, and none of them could have been found by asserting
 * on a field: they are all one fact said twice, or a fact said in the model's
 * words rather than in anybody's.
 */
describe('what a reader is actually shown', () => {
  const RUNS: [string, Record<string, string | string[]>][] = [
    ['propose-the-golden-source', { attribute: 'days-past-due', entities: ['mainbank'], from: '2026-06' }],
    ['propose-the-golden-source', { attribute: 'collateral-value', entities: ['mainbank'], from: '2026-06' }],
    ['propose-the-mapping', { attribute: 'suspense-amount' }],
    ['propose-the-mapping', { attribute: 'collateral-value' }],
    ['propose-dq-requirements', { attribute: 'pd-ifrs9-lifetime' }],
    ['propose-dq-requirements', { attribute: 'default-status' }],
  ]

  /**
   * A paragraph under the row and the same paragraph in the card two inches
   * below it does not read as a layout repeating itself — it reads as two
   * different reasons that happen to be identical. The card is where the
   * reasoning belongs, because it travels with the proposal into the export;
   * the note is for rows that have no card to carry it.
   */
  test('no row says the same thing twice, once as a note and once as its own basis', () => {
    const repeated: string[] = []

    for (const [id, answers] of RUNS) {
      const { action, outcome } = work(id, answers)
      for (const agent of action.runs.agents) {
        for (const row of outcome[agent.capabilityId]?.rows ?? []) {
          if (row.proposal === null) continue
          const basis = row.proposal.basis.map((line) => line.detail.trim())
          for (const note of row.notes) {
            if (note.detail !== undefined && basis.includes(note.detail.trim())) repeated.push(`${id} · ${row.id}`)
          }
        }
      }
    }

    expect(repeated).toEqual([])
  })

  /** And one finding is stated once, not once per row it happens to be about. */
  test('the contest between two registers is stated once, not under every claimant', () => {
    const { outcome } = work('propose-the-golden-source', {
      attribute: 'days-past-due',
      entities: ['mainbank'],
      from: '2026-06',
    })

    const conflicts = outcome['golden-source']!.rows.flatMap((row) =>
      row.notes.filter((note) => note.tone === 'conflict'),
    )
    expect(conflicts).toHaveLength(1)
  })

  /**
   * *No control framework claims it — nothing-checks-it* went out in front of a
   * reader: a model key, hyphens and all, inside an otherwise plain paragraph.
   * The sentence for each reason already existed in `coverageOfControls`.
   */
  test('no model identifier is printed where a sentence was meant', () => {
    const said: string[] = []

    for (const [id, answers] of RUNS) {
      const { action, outcome } = work(id, answers)
      for (const agent of action.runs.agents) {
        for (const row of outcome[agent.capabilityId]?.rows ?? []) {
          said.push(row.says, ...row.notes.flatMap((note) => [note.says, note.detail ?? '']))
          if (row.proposal !== null) {
            said.push(
              row.proposal.proposes,
              row.proposal.confidence.because,
              row.proposal.openQuestion ?? '',
              ...row.proposal.basis.map((line) => line.detail),
            )
          }
        }
      }
    }

    /*
      The keys themselves, read off the record rather than typed out here, so a
      fourth reason cannot be added without this test knowing about it. Not a
      regular expression over hyphens: this estate is full of hyphenated
      English — point-in-time, unlikely-to-pay — and a rule that caught those
      would be a rule somebody turns off.
    */
    const keys = new Set(estateWith(EMPTY_SESSION).uncoveredAsAt(AT).map((element) => element.reason))
    expect(keys.size).toBeGreaterThan(0)

    for (const sentence of said) {
      for (const key of keys) expect(sentence, `${key} reached a reader`).not.toContain(key)
    }
  })

  /**
   * A change to a document is not a document. Naming one register on the
   * authorised source list and taking a withdrawn one off it are two edits to
   * one artefact, and the row counted them as two of the three.
   */
  test('the amendment counts artefacts rather than edits', () => {
    const { outcome } = work('propose-the-golden-source', {
      attribute: 'collateral-value',
      entities: ['mainbank'],
      from: '2026-06',
    })

    const row = outcome['sourcing-agreement-consistency']!.rows.find((candidate) => candidate.proposal !== null)!
    expect(row.says).toContain('2 changes to 1 of the three artefacts')
    expect(row.says).toContain('the authorised source list')
  })

  /**
   * And a wording nobody has approved is not a reading in force. The headline
   * said it was, two lines above a card saying — correctly — that nobody had
   * agreed it.
   */
  test('a wording nobody has agreed is not described as in force', () => {
    const { outcome } = work('propose-dq-requirements', { attribute: 'pd-ifrs9-lifetime' })
    const headline = outcome['control-quality-requirements']!.headline ?? ''

    expect(headline).toContain('nobody has agreed')
    expect(headline).not.toContain('in force')
  })
})

describe('the four Change actions', () => {
  const CHANGE = ['derive-data-requirements', 'propose-the-golden-source', 'propose-the-mapping', 'propose-dq-requirements']

  test('are declared, one per block', () => {
    expect(CHANGE.map((id) => declared(id).block).sort()).toEqual([
      'integration',
      'quality',
      'requirements',
      'sourcing',
    ])
    for (const id of CHANGE) expect(declared(id).trigger).toBe('change')
  })

  test('every agent any of them names is a capability that would have to be built', () => {
    for (const id of CHANGE) {
      for (const agent of declared(id).runs.agents) {
        expect(capabilityById(agent.capabilityId).status).toBe('to-build')
      }
    }
  })

  test('and every one of them asks the person for something before it runs', () => {
    for (const id of CHANGE) {
      const fields = declared(id).runs.asks.flatMap((ask) => ask.fields)
      expect(fields.some((field) => field.required === true)).toBe(true)
    }
  })
})
