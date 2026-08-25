import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withDecision, withDemand, type Session } from '../model/session'
import { decide } from '../model/proposals'
import { CURRENT_PERIOD } from '../model/periods'
import { situationById, situations } from '../model/situations'
import { attributes } from '../model/attributes'
import { controls } from '../model/controls'
import { lineageNodeId } from '../model/nodeIds'
import { sources } from '../model/sources'
import { agents } from '../model/agents'
import type { ActionOutcome, Runnable } from '../model/actions'
import { isAnswered, problemsWith } from '../model/fields'
import { SITUATION_RUNS, situationRunFor } from './index'

/**
 * THE EIGHT CHAINS, RUN.
 *
 * Everything here runs the declarations directly, over a session built the way
 * the shell builds one — the shell itself is pinned in `ui/Action.test.tsx` and
 * the machinery in `model/chain.test.ts`. What this file is for is the claims
 * that are about the eight *as a set*: that all eight run, that each one's
 * agents are its situation's chain in its situation's order, that what one
 * agent hands the next is real, and that a decision taken between two of them
 * changes what the second receives.
 */

const AT = CURRENT_PERIOD

/** What the shell does when the button is pressed, without the shell. */
function work(
  situationId: string,
  answers: Record<string, string | string[]> = {},
  start: Session = EMPTY_SESSION,
): { run: Runnable; session: Session; subject: string | null; outcome: ActionOutcome } {
  const run = situationRunFor(situationId)!
  let session = start

  const subject =
    run.runs.commit === undefined
      ? null
      : run.runs.commit(answers, {
          estate: estateWith(session),
          raiseDemand: (demand) => {
            session = withDemand(session, demand)
          },
          period: AT,
        })

  const known = run.runs.knows?.prefill(estateWith(session).bankProfile()) ?? {}

  return {
    run,
    session,
    subject,
    outcome: run.runs.run({ answers, known, estate: estateWith(session), period: AT, subject }),
  }
}

describe('the eight situations run', () => {
  test('every one of the eight has a declaration, and nothing else does', () => {
    expect(SITUATION_RUNS.map((run) => run.id).sort()).toEqual(situations.map((situation) => situation.id).sort())
  })

  test('each one runs the chain its situation declares, in that order', () => {
    for (const run of SITUATION_RUNS) {
      expect(run.runs.agents.map((agent) => agent.capabilityId)).toEqual(situationById(run.id).chain)
    }
  })

  test('each one is marked as the situation it is, so its own heading carries the star', () => {
    for (const run of SITUATION_RUNS) expect(run.situationId).toBe(run.id)
  })

  test('every agent it names is one of the twelve, and every one has a block of its own to fill', () => {
    const known = agents().map((agent) => agent.id)

    for (const run of SITUATION_RUNS) {
      for (const agent of run.runs.agents) {
        expect(known).toContain(agent.capabilityId)
        expect(agent.title.trim()).not.toBe('')
        expect(agent.lead.trim()).not.toBe('')
        expect(agent.emptyBecause.trim()).not.toBe('')
      }
    }
  })

  /** The name of the work, never Run — §2 step 4. */
  test('the button names the work', () => {
    for (const run of SITUATION_RUNS) {
      expect(run.button.trim()).not.toBe('')
      expect(run.button.toLowerCase()).not.toBe('run')
      expect(run.question.trim()).not.toBe('')
      expect(run.returns.trim()).not.toBe('')
    }
  })

  /**
   * AND EVERY ONE OF THEM ANSWERS SOMETHING.
   *
   * Eight chains that render is not the claim; eight chains that *run* is. Each
   * one is set going with what it asks for pre-filled, and every agent in it
   * either comes back with something it found or says which condition it is
   * waiting on. An agent with neither is an agent that was drawn and never ran.
   */
  test('every agent in every chain either answers or says what it is waiting for', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        const answer = outcome[agent.capabilityId]
        expect(answer, `${situation.id} · ${agent.capabilityId}`).toBeDefined()
        if (answer?.waiting === undefined) {
          expect(answer?.found, `${situation.id} · ${agent.capabilityId}`).toBeTruthy()
        } else {
          expect(answer.rows).toEqual([])
        }
      }
    }
  })

  test('at least one agent in every chain comes back with rows', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})
      const rows = run.runs.agents.reduce((total, agent) => total + (outcome[agent.capabilityId]?.rows.length ?? 0), 0)

      expect(rows, situation.id).toBeGreaterThan(0)
    }
  })
})

describe('what one agent hands the next', () => {
  test('every agent that takes from another names one that runs before it in the same chain', () => {
    for (const run of SITUATION_RUNS) {
      const order = run.runs.agents.map((agent) => agent.capabilityId)

      run.runs.agents.forEach((agent, at) => {
        for (const from of agent.takesFrom ?? []) expect(order.indexOf(from)).toBeGreaterThanOrEqual(0)
        for (const from of agent.takesFrom ?? []) expect(order.indexOf(from)).toBeLessThan(at)
      })
    }
  })

  test('what is handed over names what it carries, and every item carries every named field', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        const parcel = outcome[agent.capabilityId]?.hands
        if (parcel === undefined) continue

        expect(parcel.carries.length, `${situation.id} · ${agent.capabilityId}`).toBeGreaterThan(0)
        expect(parcel.of.trim()).not.toBe('')
        for (const item of parcel.items) {
          for (const name of parcel.carries) expect(Object.keys(item.says)).toContain(name)
        }
      }
    }
  })

  /**
   * AND SOMEBODY DOWNSTREAM ACTUALLY TAKES IT.
   *
   * A parcel nobody picks up is a caption. Every handover in the eight is read
   * by an agent that declares it takes from the one that handed it.
   */
  test('every parcel is taken by somebody', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        if (outcome[agent.capabilityId]?.hands === undefined) continue
        expect(
          run.runs.agents.some((other) => (other.takesFrom ?? []).includes(agent.capabilityId)),
          `${situation.id} · ${agent.capabilityId} handed something on and nobody takes it`,
        ).toBe(true)
      }
    }
  })
})

/**
 * THE WAITING STATE, WHICH IS THE ARGUMENT RATHER THAN THE DECORATION.
 *
 * Three of the eight chains hold an agent that runs only under a condition, and
 * every one of those conditions comes out of the design's own text: the golden
 * source agent runs only for what availability cannot answer at home, the
 * lineage agent comes into motion only when a check falls, and the sourcing
 * impact agent stands down where the change never reaches the supply.
 */
describe('an agent that runs only under a condition', () => {
  test('at least one chain declares one, and it says what it runs only for', () => {
    const conditions = SITUATION_RUNS.flatMap((run) =>
      run.runs.agents.map((agent) => ({ situation: run.id, agent })),
    ).filter((entry) => outcomeOf(entry.situation)[entry.agent.capabilityId]?.condition !== undefined)

    expect(conditions.length).toBeGreaterThan(0)
    for (const entry of conditions) {
      expect(outcomeOf(entry.situation)[entry.agent.capabilityId]?.condition).toMatch(/^Runs only /)
    }
  })

  /**
   * THE ONE THE DESIGN ARGUES ON, WALKED.
   *
   * Ask the sourcing chain about data the store already answers for, and the
   * agent that goes looking outside the domain never starts — it says which
   * condition it is waiting on and how many were answered at home. That is the
   * behaviour that makes the cross-domain agent affordable, and it is the whole
   * reason the third state exists.
   */
  test('the golden source agent stands down where availability answered at home', () => {
    const answered = attributes
      .filter((attribute) => !attribute.orphan)
      .map((attribute) => attribute.id)
      .filter((id) => estateWith(EMPTY_SESSION).whatItWouldTake(estateWith(EMPTY_SESSION).availabilityBasis(id, AT).degree) === 'usable')
      .slice(0, 2)

    const { outcome } = work('source-a-data-gap', { attributes: answered, from: AT })

    expect(outcome['availability-readiness']?.rows).toHaveLength(2)
    expect(outcome['golden-source']?.waiting).toBe(
      'Runs only for what availability cannot answer at home — availability answered all 2 of them at home, so there is nothing to go looking for.',
    )
    /* And the chain falls quiet behind it rather than the next agent inventing work. */
    expect(outcome['sourcing-agreement-consistency']?.waiting).toContain('Runs only where there is a source to agree')
  })

  test('and it runs where availability could not', () => {
    const { outcome } = work('source-a-data-gap', { attributes: ['days-past-due'], from: AT })

    expect(outcome['golden-source']?.waiting).toBeUndefined()
    expect(outcome['golden-source']?.rows.length).toBeGreaterThan(0)
  })

  test('a waiting agent states its condition and what came back instead, and returns nothing', () => {
    const { outcome } = work('change-a-use-case', {
      useCase: A_REPORT,
      trigger: 'interpretation',
      from: AT,
      added: [],
      dropped: [],
    })
    const waiting = Object.values(outcome).filter((answer) => answer.waiting !== undefined)

    expect(waiting.length).toBeGreaterThan(0)
    for (const answer of waiting) {
      expect(answer.waiting).toMatch(/^Runs only /)
      /* The reason names what actually came back rather than stopping at the condition. */
      expect(answer.waiting!.length).toBeGreaterThan((answer.condition ?? '').length + 3)
      expect(answer.rows).toEqual([])
      expect(answer.found).toBeUndefined()
    }
  })
})

/**
 * WHAT ONLY YOU KNOW, PER SITUATION.
 *
 * Computed from *a situation names its agents* against *a field names its
 * readers*, so what is pinned here is that the computation is wired up at all
 * and that what it produces is answerable — not a second table of which
 * situation asks which fact, which is the thing `bankProfile.ts` exists to
 * avoid.
 */
describe('the block that arrives answered', () => {
  test('every situation whose agents read a registered fact asks for it, pre-filled', () => {
    for (const run of SITUATION_RUNS) {
      const knows = run.runs.knows
      expect(knows, run.id).toBeDefined()

      const answers = knows!.prefill(estateWith(EMPTY_SESSION).bankProfile())
      for (const field of knows!.fields) {
        expect(problemsWith(field)).toEqual([])
        expect(isAnswered(field, answers[field.id]), `${run.id} · ${field.id}`).toBe(true)
      }
    }
  })

  test('a chain only asks for a fact one of its own agents reads', () => {
    for (const run of SITUATION_RUNS) {
      const chain = situationById(run.id).chain
      for (const field of run.runs.knows?.fields ?? []) {
        expect(field.readBy.some((reader) => chain.includes(reader)), `${run.id} · ${field.id}`).toBe(true)
      }
    }
  })
})

/**
 * A DECISION BETWEEN TWO AGENTS CHANGES WHAT THE NEXT ONE RECEIVES.
 *
 * The claim the whole chain model exists for, walked on the longest of the
 * eight: turn one derived requirement down between the intake agent and the
 * mapping agent, and the mapping agent works on one fewer — with everything
 * downstream of it following.
 */
/**
 * WHAT THE PERSON SUPPLIES CHANGES WHAT COMES BACK.
 *
 * One control, one situation, and the claim §6.5 makes hardest.
 */
describe('the supply reaches the agents', () => {
  /** And the one comparison this situation cannot make says so rather than drawing it. */
  test('the same report on both sides is refused rather than reconciled with itself', () => {
    const { outcome } = work('reconcile-two-reports', { left: A_REPORT, right: A_REPORT, period: AT })

    expect(outcome['reconciliation-explanation']?.rows).toEqual([])
    expect(outcome['reconciliation-explanation']?.headline).toContain('the same report')
  })

  /**
   * AND A CHECK THAT COULD NOT RUN IS NOT A CHECK THAT FAILED.
   *
   * §6.5 is hard about this. The second reading of the severity control brings
   * in the checks that never ran — an entity that was not delivering that month
   * — and they arrive as their own rows saying *did not run* rather than being
   * counted among the breaks.
   */
  test('the severity control changes what comes back, and a check that did not run says so', () => {
    const deviated = work('perform-a-quality-check', { period: AT, floor: 'errors' })
    const both = work('perform-a-quality-check', { period: AT, floor: 'all' })

    const first = deviated.outcome['dq-monitoring']!.rows.length
    const second = both.outcome['dq-monitoring']!.rows.length
    expect(second).toBeGreaterThan(first)
    expect(both.outcome['dq-monitoring']!.rows.some((row) => row.says.includes('did not run'))).toBe(true)
    expect(deviated.outcome['dq-monitoring']!.rows.some((row) => row.says.includes('did not run'))).toBe(false)
  })
})

describe('deciding between two agents', () => {
  /**
   * The same run, recomputed over a session that now holds one decision — which
   * is exactly what the shell does when somebody takes a row: the answer is a
   * pure function of the estate, and the estate is where a decision lives. The
   * demand is *not* raised a second time, because a second demand would be a
   * different subject and the comparison would be between two different runs.
   */
  function again(run: Runnable, answers: Record<string, string | string[]>, session: Session, subject: string | null) {
    const known = run.runs.knows?.prefill(estateWith(session).bankProfile()) ?? {}
    return run.runs.run({ answers, known, estate: estateWith(session), period: AT, subject })
  }

  test('a requirement turned down does not reach the agent after it', () => {
    const first = work('set-up-a-use-case', DEMAND)
    const handed = first.outcome['intake-agent']?.hands
    expect(handed?.items.length).toBeGreaterThan(1)

    const turned = first.outcome['intake-agent']!.rows.find((row) => row.proposal !== null)!
    const after = withDecision(
      first.session,
      decide(turned.proposal!, 'reject', { reason: 'This one is already covered by the quarterly return.' }, AT),
    )

    const outcome = again(first.run, DEMAND, after, first.subject)

    expect(outcome['intake-agent']?.hands?.items.length).toBe(handed!.items.length - 1)
    expect(outcome['frim-bldm-proposal']?.rows.length).toBe(first.outcome['frim-bldm-proposal']!.rows.length - 1)
  })

  test('and an adjustment goes on in the words it was adjusted to', () => {
    const first = work('set-up-a-use-case', DEMAND)
    const row = first.outcome['intake-agent']!.rows.find((entry) => entry.proposal !== null)!

    const after = withDecision(
      first.session,
      decide(row.proposal!, 'adjust', { adjustment: 'At counterparty level rather than per instrument.' }, AT),
    )

    const outcome = again(first.run, DEMAND, after, first.subject)
    const carried = outcome['intake-agent']!.hands!.items.map((item) => Object.values(item.says).join(' '))

    expect(carried.join(' ')).toContain('At counterparty level rather than per instrument.')
  })
})

/**
 * WHAT EACH SITUATION IS SET GOING WITH.
 *
 * Every one of them is answered out of the record rather than with made-up
 * strings — the report the estate holds, the register it holds, the control it
 * holds — because a sweep that ran eight chains over ids nothing recognises
 * would pass while every chain came back empty, which is the failure it exists
 * to catch.
 */
const A_REPORT = 'anacredit'
const ANOTHER_REPORT = 'corep-credit'
const A_SOURCE = sources[0]!.id
const A_CONTROL = controls[0]!.id
const CRITICAL = attributes.filter((attribute) => attribute.cde && !attribute.orphan).slice(0, 3).map((attribute) => attribute.id)

const DEMAND: Record<string, string | string[]> = {
  name: 'Internal credit risk MI — concentration and early warning',
  kind: 'internal',
  cadence: 'Monthly',
  granularity: 'Portfolio',
  purpose: 'Steering the book against the concentration limits, monthly.',
  wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
  basis: ['credit-risk-definitions-policy:cl-5-1'],
  inherits: '',
  outside: '',
  entities: ['nl-retail', 'nl-corporate'],
  portfolios: [],
  from: AT,
  listName: '',
  listRows: '',
}

const supplied: Record<string, Record<string, string | string[]>> = {
  'set-up-a-use-case': DEMAND,
  'change-a-use-case': {
    useCase: A_REPORT,
    trigger: 'scope',
    from: AT,
    added: CRITICAL.slice(0, 1),
    dropped: [],
  },
  'source-a-data-gap': { attributes: CRITICAL, from: AT },
  'define-source-impact': { origin: lineageNodeId('source', A_SOURCE), class: 'another-source', from: AT },
  'perform-a-quality-check': { period: AT, floor: 'errors' },
  'reconcile-two-reports': { left: A_REPORT, right: ANOTHER_REPORT, period: AT },
  'validate-controls': { control: A_CONTROL, period: AT, audience: 'supervisor' },
  'establish-lineage': { cdes: CRITICAL, period: AT },
}

/** One run's outcome, computed once per situation for the sweeps that only read it. */
const outcomes = new Map<string, ActionOutcome>()

function outcomeOf(situationId: string): ActionOutcome {
  const held = outcomes.get(situationId)
  if (held !== undefined) return held

  const { outcome } = work(situationId, supplied[situationId] ?? {})
  outcomes.set(situationId, outcome)
  return outcome
}

