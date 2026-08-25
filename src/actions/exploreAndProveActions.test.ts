import { actionById, type Action, type ActionOutcome, type ActionRun } from '../model/actions'
import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, type Session } from '../model/session'
import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { capabilityById } from '../model/capabilities'
import { attributes } from '../model/attributes'
import { controls } from '../model/controls'
import { transformations } from '../model/transformations'
import { terms } from '../model/terms'

/**
 * THE ONES THAT LOOK THINGS UP, AND THE ONES THAT PROVE THEM.
 *
 * Rungs 1, 2 and 4 of the ladder — retrieve, compare, draft — and almost all of
 * it is already derived somewhere in `derive/`. So the property this file
 * defends hardest is not that the answers are right; it is that **each of these
 * is a declaration over an answer that already exists** rather than a second
 * expression of it. Six rounds of this project have found the same failure, one
 * quantity computed in two places, and an action is the easiest place in the
 * environment to reintroduce it: a declaration that counted its own deviations
 * or walked its own chain would look exactly like one that asked.
 *
 * Two other things are pinned here because they are properties of the *kind* of
 * action rather than of any one of them.
 *
 * **Explore asks what is.** Its answer must be identical at two periods, and
 * not by accident of the address: the declarations read the estate as it stands
 * rather than at whatever month happened to be in the view, because a search
 * answered differently in June and in March would be the ambient period back
 * under another name.
 *
 * **Prove refuses to print a figure for a past close.** No snapshot of a close
 * is held anywhere in this bank, so an environment that put the number as it
 * stood beside the number as it would stand would be inventing the one on the
 * left. Every Prove path here names the reasons it would differ and shows no
 * figure, and that survival is checked rather than trusted.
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
  period = AT,
): { action: Declared; outcome: ActionOutcome; subject: string | null } {
  const action = declared(id)
  const session: Session = EMPTY_SESSION
  const estate = estateWith(session)

  const subject =
    action.runs.commit === undefined
      ? null
      : action.runs.commit(answers, { estate, raiseDemand: () => {}, period })

  return { action, subject, outcome: action.runs.run({ answers, estate, period, subject }) }
}

/** Every sentence an outcome puts in front of somebody, as one string. */
function said(outcome: ActionOutcome): string {
  return Object.values(outcome)
    .flatMap((answer) => [
      answer.found,
      answer.headline ?? '',
      ...answer.rows.flatMap((row) => [row.says, ...row.notes.flatMap((note) => [note.says, note.detail ?? ''])]),
    ])
    .join(' ')
}

const EXPLORE = ['search-the-repository', 'check-availability', 'explain-this-transformation', 'show-the-rules']
const PROVE = [
  'show-the-definition-as-it-stood',
  'trace-to-source',
  'show-the-build-chain',
  'assemble-the-evidence-pack',
]

/** One set of answers per action, chosen so that every one of them has something to say. */
const ANSWERS: Record<string, Record<string, string | string[]>> = {
  'search-the-repository': { wording: 'default' },
  'check-availability': { attribute: 'default-status' },
  'explain-this-transformation': { step: transformations[0]!.id },
  'show-the-rules': { attribute: 'default-status' },
  'show-the-definition-as-it-stood': { term: 'default-status', period: '2024-06' },
  'trace-to-source': { attribute: 'default-status', period: '2024-06' },
  'show-the-build-chain': { attribute: 'default-status', period: '2024-06' },
  'assemble-the-evidence-pack': { control: controls[0]!.id, period: '2024-06' },
}

/* ==================================================== the eight, as a family */

describe('the four Explore and the four Prove actions', () => {
  test('are declared, one per block per trigger', () => {
    expect(EXPLORE.map((id) => declared(id).block).sort()).toEqual([
      'integration',
      'quality',
      'requirements',
      'sourcing',
    ])
    expect(PROVE.map((id) => declared(id).block).sort()).toEqual([
      'integration',
      'quality',
      'requirements',
      'sourcing',
    ])

    for (const id of EXPLORE) expect(declared(id).trigger).toBe('explore')
    for (const id of PROVE) expect(declared(id).trigger).toBe('prove')
  })

  test('every one of them names capabilities from the catalogue and comes back with a block from each', () => {
    for (const id of [...EXPLORE, ...PROVE]) {
      const { action, outcome } = work(id, ANSWERS[id]!)

      expect(action.runs.agents.length).toBeGreaterThan(0)
      for (const agent of action.runs.agents) {
        expect(capabilityById(agent.capabilityId).name.trim()).not.toBe('')
        expect(outcome[agent.capabilityId]).toBeDefined()
        /* Optional on the type, because a block with no agent behind it has no finishing line. Never optional for an agent. */
        expect(outcome[agent.capabilityId]!.found).toBeDefined()
        expect(outcome[agent.capabilityId]!.found!.trim()).not.toBe('')
        expect(outcome[agent.capabilityId]!.rows.length).toBeGreaterThan(0)
      }
    }
  })

  test('and each asks the person for something before it runs', () => {
    for (const id of [...EXPLORE, ...PROVE]) {
      const fields = declared(id).runs.asks.flatMap((ask) => ask.fields)
      expect(fields.some((field) => field.required === true)).toBe(true)
    }
  })
})

/* ============================== returned from the derivation, not recomputed */

/**
 * THE ONE FAILURE THIS PROJECT KEEPS FINDING, CHECKED AT THE ONE PLACE IT WOULD
 * NEXT ARRIVE.
 *
 * Each of these asserts that what the action says is what the derivation says —
 * not a figure of the same size, the same sentence or the same count read
 * through `estateWith`. A declaration that computed its own would pass a test
 * asserting "a number appears" and fail these the moment the derivation moved.
 */
describe('each action returns from the derivation that already answers it', () => {
  const estate = estateWith(EMPTY_SESSION)

  test('the repository search is the estate’s own lookup', () => {
    const { outcome } = work('search-the-repository', { wording: 'default' })
    const answer = estate.lookUp('default', AT)

    expect(said(outcome)).toContain(answer.says)
    /* Every hit the lookup found is a row, and no row is anything else. */
    const rows = outcome['availability-readiness']!.rows.map((row) => row.id)
    for (const hit of answer.hits) expect(rows).toContain(`hit:${hit.kind}:${hit.id}`)
  })

  test('availability is the seven-degree answer the estate already gives', () => {
    const { outcome } = work('check-availability', { attribute: 'default-status' })
    const basis = estate.availabilityBasis('default-status', AT)

    expect(said(outcome)).toContain(estate.availabilityLabel(basis.degree))
    for (const row of basis.judged) {
      expect(outcome['availability-readiness']!.rows.map((entry) => entry.id)).toContain(`entity:${row.entityId}`)
    }
  })

  test('the transformation is explained out of the chain the build derivation walks', () => {
    const step = transformations.find((candidate) => candidate.documented)!
    const { outcome } = work('explain-this-transformation', { step: step.id })

    expect(said(outcome)).toContain(step.what)
  })

  test('the rules are the rules standing over the attribute, and the coverage is the estate’s', () => {
    const { outcome } = work('show-the-rules', { attribute: 'default-status' })
    const coverage = estate.coverageForAttribute('default-status', AT)

    expect(coverage.length).toBeGreaterThan(0)
    expect(outcome['smart-control-framework']!.rows.length).toBeGreaterThan(0)
  })

  test('the definition as it stood is the wording the term model holds for that month', () => {
    const { outcome } = work('show-the-definition-as-it-stood', ANSWERS['show-the-definition-as-it-stood']!, '2024-06')
    /* Read through the same door the action reads it through, so the two cannot drift apart. */
    const then = estate.definitionAt(terms.find((term) => term.id === 'default-status')!, '2024-06')

    expect(then).not.toBeNull()
    expect(said(outcome)).toContain(then!)
  })

  test('the trace is the estate’s own walk, breaks and all', () => {
    const { outcome } = work('trace-to-source', ANSWERS['trace-to-source']!, '2024-06')
    const origin = estate.originOf(estate.lineageNodeId('attribute', 'default-status'), '2024-06')

    expect(said(outcome)).toContain(origin.says)
    expect(outcome['lineage-qa']!.rows.length).toBe(origin.walk.steps.length + origin.walk.breaks.length)
  })

  test('the build chain is the same walk read forwards', () => {
    const { outcome } = work('show-the-build-chain', ANSWERS['show-the-build-chain']!, '2024-06')
    const build = estate.buildFor('default-status', '2024-06')

    for (const step of build.chain.steps) {
      expect(outcome['lineage-qa']!.rows.map((row) => row.id)).toContain(`step:${step.id}`)
    }
  })

  test('the evidence pack is the assembly the prove derivation already costs', () => {
    const control = controls[0]!
    const { outcome } = work('assemble-the-evidence-pack', { control: control.id, period: '2024-06' }, '2024-06')
    const assembly = estate.packAssembly(control.id, '2024-06')!

    expect(said(outcome)).toContain(assembly.says)
  })
})

/* ================================================ Explore asks what *is* */

describe('an Explore answer never claims a period', () => {
  test.each(EXPLORE)('%s answers identically at two periods', (id) => {
    const early = work(id, ANSWERS[id]!, '2022-06')
    const late = work(id, ANSWERS[id]!, '2026-06')

    expect(said(early.outcome)).toBe(said(late.outcome))
  })

  test('and none of the four asks for a month', () => {
    for (const id of EXPLORE) {
      const fields = declared(id).runs.asks.flatMap((ask) => ask.fields)
      expect(fields.some((field) => field.kind === 'period')).toBe(false)
    }
  })
})

/* =========================================== Prove asks about a moment */

describe('a Prove answer is about a month, and says which', () => {
  test.each(PROVE)('%s asks for the month as part of the question', (id) => {
    const fields = declared(id).runs.asks.flatMap((ask) => ask.fields)
    expect(fields.some((field) => field.kind === 'period')).toBe(true)
  })

  test.each(PROVE)('%s names the month it read', (id) => {
    const { outcome } = work(id, ANSWERS[id]!, '2024-06')
    expect(said(outcome)).toContain(periodLabel('2024-06'))
  })

  test.each(PROVE)('%s answers differently at two months', (id) => {
    const early = work(id, { ...ANSWERS[id]!, period: '2022-06' }, '2022-06')
    const late = work(id, { ...ANSWERS[id]!, period: '2026-06' }, '2026-06')

    expect(said(early.outcome)).not.toBe(said(late.outcome))
  })
})

/* ===================================================== the honesty that stays */

/**
 * THE ONE THING NEITHER OF THESE MAY QUIETLY UNDO.
 *
 * There is no point-in-time snapshot store in this estate, so nothing holds the
 * figures as they stood at a close. Proving what a definition said is therefore
 * possible — the lexicon keeps its versions — and proving what the number was
 * is not. Both Prove paths that touch a past close say so out loud and print no
 * figure beside it, and this is what stops a later kindness from putting one
 * there.
 */
describe('no figure is invented for a past close', () => {
  test('showing the definition as it stood says what cannot be shown beside it', () => {
    const { outcome } = work('show-the-definition-as-it-stood', ANSWERS['show-the-definition-as-it-stood']!, '2024-06')
    expect(said(outcome)).toMatch(/snapshot/i)
  })

  test('and the derivation it rests on still refuses to print two figures', () => {
    const estate = estateWith(EMPTY_SESSION)
    const reproduction = estate.reproduce('corep-credit', '2024-06')

    expect(reproduction.reproduces).toMatch(/inventing the one on the left/)
    for (const difference of reproduction.differences) expect(difference.because.trim()).not.toBe('')
  })
})

/* ============================================================== the artefact */

describe('a Prove artefact is something you send on', () => {
  test('every Prove action names the file it produces', () => {
    for (const id of PROVE) expect(declared(id).runs.exportAs.trim()).not.toBe('')
  })

  test('and the rows it exports carry the chain and the pack rather than a summary', () => {
    const { outcome } = work('trace-to-source', ANSWERS['trace-to-source']!, '2024-06')
    const rows = Object.values(outcome).flatMap((answer) => answer.rows)

    expect(rows.length).toBeGreaterThan(1)
    for (const row of rows) expect(row.says.trim()).not.toBe('')
  })
})

/* ============================================================ nothing to say */

describe('an answer that comes back empty', () => {
  test('a search that matches nothing still answers rather than returning an empty block', () => {
    const { outcome } = work('search-the-repository', { wording: 'zzzzz' })
    expect(said(outcome).trim()).not.toBe('')
  })

  test('a datum no product publishes says why rather than drawing nothing', () => {
    const orphan = attributes.find((attribute) => attribute.orphan)!
    const { outcome } = work('show-the-build-chain', { attribute: orphan.id, period: AT })

    expect(said(outcome).trim()).not.toBe('')
  })
})

/* ------------------------------------------- a nought said as a contradiction */

/**
 * WHAT A CHAIN WITH NOTHING WRONG WITH IT SAID ABOUT ITSELF.
 *
 * The lineage block reports two different failures — steps nobody wrote down,
 * and consumers reading an extract nothing models — and either of them on its
 * own filled the block. So an element whose every step is documented, but whose
 * far end is a set of extracts, was headed *0 of 3 steps behind days past due
 * exist only as code. The chain runs; it cannot be explained.* A nought and a
 * contradiction in one sentence, over the first element anybody picks.
 */
describe('the build chain, where nothing is undocumented', () => {
  const withNoUndocumented = attributes
    .map((attribute) => ({ attribute, run: work('show-the-build-chain', { attribute: attribute.id, period: AT }) }))
    .find(({ run }) => {
      const answer = run.outcome['lineage-qa']
      return (
        answer !== undefined &&
        answer.rows.length > 0 &&
        !answer.rows.some((row) => row.id.startsWith('undocumented:'))
      )
    })

  test('there is such an element, so the case is a real one rather than a hypothetical', () => {
    expect(withNoUndocumented).toBeDefined()
  })

  test('says what cannot be read rather than counting nought of something', () => {
    const answer = withNoUndocumented!.run.outcome['lineage-qa']!

    expect(answer.headline).not.toMatch(/\b0 of \d+ steps/)
    expect(answer.headline).not.toContain('it cannot be explained')
    expect(answer.headline).toContain('Every step behind')
    expect(answer.found).not.toMatch(/^0 undocumented/)
  })
})

/* -------------------------------------- a sentence pointing at another screen */

/**
 * The extract note said the consumer was "downstream of every break above".
 * There are no breaks above: this is the chain, and the breaks are in the
 * month's checks two actions away. It was written for the screen that lists
 * them and carried over unread, which left a reader looking up the page for
 * something that was never on it.
 */
test('the build chain points at nothing it does not itself show', () => {
  for (const attribute of attributes.slice(0, 40)) {
    const { outcome } = work('show-the-build-chain', { attribute: attribute.id, period: AT })
    expect(said(outcome)).not.toContain('break above')
  }
})
