import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withDecision, withDemand, type Session } from '../model/session'
import { decide } from '../model/proposals'
import { CURRENT_PERIOD } from '../model/periods'
import { situationById, situations } from '../model/situations'
import { attributes } from '../model/attributes'
import { entities } from '../model/entities'
import { lineageNodeId } from '../model/nodeIds'
import { sources } from '../model/sources'
import { agents } from '../model/agents'
import {
  ACTIONS,
  bulkFaults,
  needsNobodyOn,
  standingOf,
  STANDING_TABS,
  tallyOf,
  wholeRows,
  type ActionOutcome,
  type RowStanding,
  type Runnable,
} from '../model/actions'
import { library } from '../model/policyLibrary'
import { ISSUE_REGISTER_FIELDS } from '../model/issueRegister'
import { tabNames } from '../ui/xlsx'
import { isAnswered, problemsWith } from '../model/fields'
import { SITUATION_RUNS, situationRunFor } from './index'
import { SOLO_RUNS } from '../solo'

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
const CRITICAL = attributes.filter((attribute) => attribute.cde && !attribute.orphan).slice(0, 3).map((attribute) => attribute.id)

const DEMAND: Record<string, string | string[]> = {
  name: 'Internal credit risk MI — concentration and early warning',
  kind: 'internal',
  cadence: 'Monthly',
  granularity: 'Portfolio',
  purpose: 'Steering the book against the concentration limits, monthly.',
  wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
  /*
    THE WHOLE LIBRARY, WHICH IS WHAT A NEW REPORTING DEMAND ACTUALLY RESTS ON.

    One clause was the fixture for a long time and it produced two rows — a
    demand small enough that no agent in the chain was ever content with a row,
    so §7's bulk sentence, the most valuable line on the whole outcome screen,
    was true of nothing on the path a visitor walks. Widening it is not
    manufacturing a result: a new supervisory report rests on a reporting
    regulation, a capital regulation, a supervisory guide and the bank's own
    policies at once, which is exactly what this library holds. Seventeen rows
    come back and seven of them need nobody.

    The internal steering clause is still in it, so the conflict this situation
    exists to raise is still raised.
  */
  basis: library.flatMap((document) => document.articles.map((article) => article.id)),
  inherits: '',
  outside: '',
  /*
    Entities out of the register, which they were not: the scope named two
    portfolio ids and the availability agent, once it started reading the scope,
    answered over a population of nobody. A fixture naming something the record
    does not hold is a sweep that runs and proves nothing.
  */
  entities: ['mainbank', 'ics', 'new10'],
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
  'validate-controls': { report: A_REPORT, period: AT, closes: '3', audience: 'supervisor', testing: 'operating' },
  'establish-lineage': {
    cdes: CRITICAL,
    rationale: 'These three carry the loan-by-loan submission and every capital figure that rests on it.',
    report: A_REPORT,
    period: AT,
    gaps: 'include',
  },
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


/**
 * A COUNT IN A SUMMARY LINE IS A COUNT OF THE ROWS UNDERNEATH IT.
 *
 * The line above a block and the rows inside it are two readings of one set,
 * and the only defensible relationship between them is that the first is
 * counted from the second. It was not, once: the availability block on *Set up
 * a new use case* said *5 need a decision* over six rows every one of which
 * read *Ready*, because the summary came out of the derivation's own three-way
 * tally while the rows carried a standing computed separately beside it. One
 * quantity, two expressions, and a screen contradicting itself on the one
 * environment whose whole argument is that every figure was counted.
 *
 * WHY THIS IS A SWEEP RATHER THAN SIX ASSERTIONS. Pinning the availability
 * block would pin the instance and not the fault. What is checked here is the
 * relationship, over all eight chains and every block in them: wherever a
 * summary line uses one of the phrases below with a number in front of it, that
 * number is the number of rows in that block standing at exactly what the
 * phrase names. Add a ninth chain, or a fifth block to an existing one, and it
 * is checked the moment it says one of these things.
 *
 * WHY THE VOCABULARY IS SHORT. Only phrases that name a standing can be checked
 * this way, and only where they name the same standing in every chain that uses
 * them — *read two ways* means a conflict in one block and a difference to
 * settle in another, so it is not in here. Three phrases carry the three
 * answers the seven degrees are read as, which is where this fault was and
 * where the next one of its kind will be.
 */
const COUNTS_ROWS_STANDING: readonly { claim: RegExp; standing: RowStanding }[] = [
  { claim: /(\d+) (?:of these )?(?:is |are )?usable tomorrow/g, standing: 'ready' },
  { claim: /(\d+) (?:of these )?(?:need|needs|needing) a decision/g, standing: 'decide' },
  /* And the words the availability block moved to when its own sentence had to stop reading as the tab. */
  { claim: /(\d+)(?: that)? would take a decision/g, standing: 'decide' },
  { claim: /(\d+) (?:of them )?(?:need|needs|needing) a delivery agreement/g, standing: 'sourcing' },
]

describe('what a block says about itself', () => {
  test('every count in a summary line equals the rows in that block it claims to count', () => {
    let checked = 0

    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        const answer = outcome[agent.capabilityId]
        if (answer === undefined) continue

        const tally = tallyOf(answer.rows)
        const line = `${answer.found ?? ''} ${answer.headline ?? ''}`

        for (const { claim, standing } of COUNTS_ROWS_STANDING) {
          for (const said of line.matchAll(claim)) {
            checked += 1
            expect(
              Number(said[1]),
              `${situation.id} · ${agent.capabilityId} · “${said[0]}” against ${answer.rows.length} rows`,
            ).toBe(tally[standing])
          }
        }
      }
    }

    /* A sweep that matched nothing would pass for ever and check nothing. */
    expect(checked).toBeGreaterThan(0)
  })

  /**
   * AND WHEN A LINE SPEAKS IN THE TABLE'S OWN WORDS, IT IS COUNTING THE
   * TABLE'S OWN ROWS.
   *
   * The sweep above holds a block's sentence to the block's own rows, which is
   * right and is not enough. A chain draws four blocks into one table, and over
   * that table sits a strip of tabs counting the *whole* row — the worst
   * standing any of the four gave it, which is what `wholeRows` computes and
   * what `STANDING_TABS` names. So there are two tallies of one word on one
   * screen, and on the flagship chain they disagreed: the availability block
   * said *10 need a decision* and the tab two inches below it read *Needs a
   * decision 14*, because every row also carried a proposal from the intake
   * agent and a decision at the front of the chain outranks a reading at the
   * back of it.
   *
   * Both figures were correct and the screen was not, which is the exact
   * failure this environment has now had seven of. **Neither tally is wrong,
   * so the fix is not arithmetic: it is that a block's sentence may not be
   * phrased as though it were counting the tab.** The blocks have their own
   * vocabulary for their own findings — availability answers *what it would
   * take*, which is a different question from *what still needs you* — and
   * where a line reaches for the tab's words instead, the number in front of
   * them has to be the tab's number.
   *
   * The claim is asked of the phrases a reader would take for a tab, not of
   * every figure in a sentence: *3 of 17 terms are measured on an accounting
   * framework* is a fact about terms and no tab counts it.
   */
  const READS_AS_A_TAB: readonly { claim: RegExp; standing: RowStanding }[] = [
    { claim: /(\d+)(?: of \w+)? (?:need|needs|needing) a decision/g, standing: 'decide' },
    { claim: /(\d+)(?: of \w+)? (?:need|needs|needing) sourcing/g, standing: 'sourcing' },
    { claim: /(\d+)(?: of \w+)? (?:is|are) ready/g, standing: 'ready' },
  ]

  test('a summary line that speaks in a tab’s words carries that tab’s figure', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})
      if (run.runs.about === undefined) continue

      /* The tally the strip over the table actually draws, built the way `OutcomeTable` builds it. */
      const joined = wholeRows(
        run.runs.agents.map((agent) => ({ key: agent.capabilityId, takesFrom: agent.takesFrom })),
        outcome,
        () => null,
      )

      for (const agent of run.runs.agents) {
        const answer = outcome[agent.capabilityId]
        if (answer === undefined) continue

        const line = `${answer.found ?? ''} ${answer.headline ?? ''}`

        for (const { claim, standing } of READS_AS_A_TAB) {
          for (const said of line.matchAll(claim)) {
            expect(
              Number(said[1]),
              `${situation.id} · ${agent.capabilityId} · “${said[0]}” against the ${STANDING_TABS[standing]} tab`,
            ).toBe(joined.filter((row) => row.standing === standing).length)
          }
        }
      }
    }
  })

  /** And the same line reads as English at one as it does at six. */
  test('no summary line puts a plural verb on a single row', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        const line = `${outcome[agent.capabilityId]?.found ?? ''} ${outcome[agent.capabilityId]?.headline ?? ''}`
        expect(line, `${situation.id} · ${agent.capabilityId}`).not.toMatch(/\b1 (?:of these )?are\b/)
        expect(line, `${situation.id} · ${agent.capabilityId}`).not.toMatch(/\b1 (?:of these )?need\b/)
        /*
          And the form these lines actually take once a block starts counting a
          subset of what it was handed: *1 of 17 terms are measured*. The two
          above only catch a bare "1", which is the shape the first of these
          faults happened to have; a count of one against a total is the shape
          every one since has had.
        */
        expect(line, `${situation.id} · ${agent.capabilityId}`).not.toMatch(
          /\b1 of \d+ \w+ (?:are|rest|have|need|carry)\b/,
        )
      }
    }
  })
})

/**
 * THE WHOLE JUDGEMENT PER ROW, WITHOUT CLICKING.
 *
 * §7 asks for term · basis · critical · quality · availability at a glance, and
 * every block in this environment answered it with one prose cell holding all
 * of it. One cell is the right shape for four rows and the wrong shape for the
 * number these lists actually reach: nobody scans a thousand sentences for the
 * word *critical*, and a table whose only column is a paragraph is a stack of
 * cards wearing a table's markup.
 *
 * So a block with more than one thing to say per row declares what its columns
 * are called and hands each row one short cell per column. What is pinned here
 * is the invariant that keeps that from going wrong quietly — a row with fewer
 * cells than the block declared draws blanks in the last columns, and a row
 * with more silently loses them, because `OutcomeTable` reads the cells against
 * the columns rather than off the row. It has to: a row that could add a column
 * of its own halfway down a thousand is what takes this table over the right
 * edge of the narrowest screen this environment states.
 */
describe('the whole judgement per row', () => {
  /**
   * AND THE COLUMNS ARE THE AGENT'S RATHER THAN THE ANSWER'S.
   *
   * Declared with the agent because of the third state: an agent that stood
   * down behind its condition computed nothing, so columns arriving with its
   * findings would make a chain where the expensive agent did not run draw a
   * table one agent narrower — and the behaviour this environment is proudest
   * of would show up as a missing column rather than as a column saying why.
   */
  test('every chain agent declares its columns, and gives every row exactly that many cells', () => {
    let checked = 0

    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        expect(agent.columns, `${situation.id} · ${agent.capabilityId}`).toBeDefined()
        /* And not with the answer as well, or the two would come to differ about how wide the agent is. */
        expect(outcome[agent.capabilityId]?.columns, `${situation.id} · ${agent.capabilityId}`).toBeUndefined()

        checked += 1
        for (const row of outcome[agent.capabilityId]?.rows ?? []) {
          expect(row.cells, `${situation.id} · ${agent.capabilityId} · ${row.id}`).toHaveLength(
            agent.columns!.length,
          )
          for (const cell of row.cells ?? []) {
            expect(cell.trim(), `${situation.id} · ${agent.capabilityId} · ${row.id}`).not.toBe('')
          }
        }
      }
    }

    expect(checked).toBeGreaterThan(0)
  })

  /**
   * ONE TABLE PER CHAIN, WHICH IS ONE THING EVERY ROW IS ABOUT.
   *
   * §7 asks for term · basis · critical · quality · availability on one row,
   * and those are four agents' findings about one datum. So every chain says
   * what its rows are about and every row of every agent says which of those
   * things it is — the join, and it is identity on the id the parcels already
   * carry rather than a match on anything.
   */
  test('every chain says what one row of it is about, and every row says which one it is', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      expect(run.runs.about, situation.id).toBeDefined()
      expect(run.runs.about!.column.trim(), situation.id).not.toBe('')

      for (const agent of run.runs.agents) {
        for (const row of outcome[agent.capabilityId]?.rows ?? []) {
          expect(row.about, `${situation.id} · ${agent.capabilityId} · ${row.id}`).toBeDefined()
          expect(run.runs.about!.name(row.about!).trim(), `${situation.id} · ${row.about}`).not.toBe('')
        }
      }
    }
  })

  /**
   * AND NO AGENT ANSWERS ABOUT ONE THING TWICE.
   *
   * A second row about the same thing has nowhere to go: one of the two would
   * fill the agent's columns and the other would vanish, which is the one
   * behaviour a table of a thousand rows cannot have. Where an agent's own work
   * is finer than what the chain is about — an agreement per supplier, a
   * deviation per entity — what it hands the table is one row per thing with
   * the fan-out counted in the cell and named in the note the row opens to.
   */
  test('no agent comes back with two rows about one thing', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        const about = (outcome[agent.capabilityId]?.rows ?? []).map((row) => row.about)
        expect(new Set(about).size, `${situation.id} · ${agent.capabilityId}`).toBe(about.length)
      }
    }
  })

  /**
   * A CELL IS A CELL AND NOT A PARAGRAPH THAT HAPPENED TO BE SHORT.
   *
   * The whole gain of the columns is that a row can be read across rather than
   * read through, and one block quietly putting its old sentence into the first
   * cell would take that back for the rows nobody checked. The bound is
   * generous on purpose — a regime is a list of framework names and a degree is
   * a phrase — and what it catches is a sentence.
   */
  test('and no cell in any of them is a paragraph', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        const answer = outcome[agent.capabilityId]
        if (answer?.columns === undefined) continue

        for (const row of answer.rows) {
          for (const cell of row.cells ?? []) {
            expect(cell.length, `${situation.id} · ${agent.capabilityId} · ${row.id} · “${cell}”`).toBeLessThan(90)
          }
        }
      }
    }
  })
})

/**
 * THE SENTENCE THAT SETTLES THE REST, SWEPT OVER ALL EIGHT.
 *
 * §7's bulk row — *"19 rows refer to an existing term, are covered by a check
 * that already runs, and are present for every entity. Those rows need nothing
 * from you."* with a button that takes exactly those — is what makes a
 * thousand-row outcome workable, and it is the one line on an outcome screen
 * that is worse than useless when it is nearly right.
 *
 * What may go wrong, and what `bulkFaults` refuses, is written where the rule
 * is. What this sweep adds is that the rule is applied to the eight chains
 * somebody will actually run rather than to a chain in a test: every block of
 * every one of them, over the answers the demo supplies.
 *
 * **No chain declares one today, and that is a finding rather than an
 * omission.** §7's criterion conjoins three different agents' findings, so it
 * can only be evaluated where the chain has finished — and in all eight, the
 * block that has something to accept and the block that has the whole judgement
 * are never the same block. That is not an accident of these declarations: it
 * falls out of the rule the chains rest on, that a requirement you turn down
 * must not reach the agents after it, which puts the deciding at the front and
 * the knowing at the back. The sweep is written to be exactly as true of a
 * chain that has one, and it is what will catch the first attempt to put one
 * where it cannot be true.
 */
describe('the sentence that settles the rest', () => {
  test('every block of every chain is entitled to whatever it claims about the rows that need nobody', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      expect(bulkFaults(run.runs, outcome), situation.id).toEqual([])
    }
  })

  /**
   * AND THE HALF OF IT THAT IS ABOUT WHAT COMES AFTER.
   *
   * Stated on its own because it is the property the rule stands in for. A
   * block carrying the sentence is claiming that a set of rows will still need
   * nobody once the last agent has spoken — so no agent after it may raise a
   * conflict, a gap or a step nobody wrote down. Asserted here against the eight
   * as they actually run, so that a chain which grows an agent behind an
   * existing bulk row fails on the agent rather than on the sentence.
   */
  test('and nothing after a block that carries it comes back to take a swept row away', () => {
    /* The three standings that are a later agent saying a row is not settled after all. */
    const TAKES_IT_BACK: readonly RowStanding[] = ['conflict', 'sourcing', 'uncited']

    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      run.runs.agents.forEach((agent, at) => {
        if (outcome[agent.capabilityId]?.bulk === undefined) return

        for (const later of run.runs.agents.slice(at + 1)) {
          const raised = (outcome[later.capabilityId]?.rows ?? []).filter(
            (row) =>
              TAKES_IT_BACK.includes(standingOf(row, false)) ||
              row.notes.some((note) => note.tone === 'conflict' || note.tone === 'warn'),
          )
          const where = `${situation.id} · ${agent.capabilityId} → ${later.capabilityId}`

          expect(raised.map((row) => row.id), where).toEqual([])
        }
      })
    }
  })
})

/**
 * AND THE ONE CHAIN THAT CARRIES IT, READ BACK OFF ITS OWN CELLS.
 *
 * §7's sentence is *"19 rows refer to an existing term, are covered by a check
 * that already runs, and are present for every entity. Those rows need nothing
 * from you."* Three clauses and three different agents, which is exactly why it
 * could not be written while every agent had a table of its own: the only block
 * with anything to accept is the first, and it knows none of the three.
 *
 * What is checked here is the thing that matters and the thing a guard cannot
 * check — that the criterion is **true of the rows it sweeps and of no others**.
 * The three clauses are read back off the table the visitor is looking at: the
 * mapping agent's *wording* cell, the quality generator's *checks standing
 * today* cell, and what availability left the row still needing. A sentence
 * that drifted from what the agents actually put in those columns would pass
 * every other test in this file.
 *
 * Asked over a demand with the whole library behind it, because the criterion
 * is a claim about a run rather than a fixed set: ask this chain about two data
 * on a perimeter that includes an entity that went live last month and nothing
 * meets it, ask it about seventeen and seven do.
 */
describe('the criterion the sentence names', () => {
  /**
   * The demand the rest of this file supplies, on the two entities the demo
   * scopes to. It used to be a fixture of its own because the default demand
   * rested on one clause and no row in it ever needed nobody; the default is
   * now the whole library, so what is left here is the scope.
   */
  const A_FULL_DEMAND: Record<string, string | string[]> = { ...DEMAND, entities: ['mainbank', 'ics'] }

  /** One agent's cell on one row, by the name of the column it is under. */
  function cell(run: Runnable, outcome: ActionOutcome, capabilityId: string, about: string, column: string): string {
    const agent = run.runs.agents.find((candidate) => candidate.capabilityId === capabilityId)!
    const row = (outcome[capabilityId]?.rows ?? []).find((candidate) => candidate.about === about)

    return row?.cells?.[agent.columns!.indexOf(column)] ?? ''
  }

  test('the three clauses are true of every row the sentence sweeps, and of no other row', () => {
    const { run, outcome } = work('set-up-a-use-case', A_FULL_DEMAND)
    expect(run.runs.bulk, 'the chain §7 is written about carries no sentence').toBeDefined()

    const rows = wholeRows(
      run.runs.agents.map((agent) => ({ key: agent.capabilityId, takesFrom: agent.takesFrom })),
      outcome,
      () => null,
    )

    /** The sentence's own three clauses, read off the columns a visitor is looking at. */
    const meetsIt = (about: string) => {
      const term = cell(run, outcome, 'frim-bldm-proposal', about, 'The term it reads')

      return (
        /* A term the lexicon holds, and one it has agreed: the cell names it, and says so when nobody has. */
        term !== '' &&
        term !== 'no term names it' &&
        !term.endsWith(', not agreed') &&
        cell(run, outcome, 'control-quality-requirements', about, 'Checks today') !== 'Nothing stands over it' &&
      /*
        The third is *can be delivered for every entity in scope*, which is the
        seven degrees rather than a phrase: the weakest entity in scope settles
        the degree, so a row availability leaves needing nothing is a row every
        entity in scope has.
      */
        (outcome['availability-readiness']?.rows ?? []).find((row) => row.about === about)?.standing === undefined
      )
    }

    const swept = rows.filter(needsNobodyOn).map((row) => row.about)

    /* A sentence true of one row is a sentence the screen never draws. */
    expect(swept.length).toBeGreaterThan(1)

    expect(swept.filter((about) => !meetsIt(about))).toEqual([])
    expect(rows.filter((row) => meetsIt(row.about) && !swept.includes(row.about)).map((row) => row.about)).toEqual([])
  })

  /**
   * AND IT IS TRUE OF THE DEMAND A VISITOR ACTUALLY WALKS.
   *
   * The sentence at the top of the table is §7's most valuable line and it was
   * invisible: the demand the demo supplied rested on a single clause, came
   * back with two rows, and no agent in the chain was content with either of
   * them — so the line existed, was correct, and was never drawn. A criterion
   * that is only ever true on a fixture written to make it true is a criterion
   * nobody in the room will see.
   */
  test('the demand the demo supplies is one the sentence is true of', () => {
    const { run, outcome } = work('set-up-a-use-case', DEMAND)

    const rows = wholeRows(
      run.runs.agents.map((agent) => ({ key: agent.capabilityId, takesFrom: agent.takesFrom })),
      outcome,
      () => null,
    )
    const swept = rows.filter(needsNobodyOn)

    expect(swept.length, 'the bulk row is invisible on the path a visitor walks').toBeGreaterThan(1)

    /*
      And the sentence is true of them here as well, not only on the fixture
      written for the criterion. Two claims, and the second is the one a count
      on its own never checks: a sweep of seven rows is worthless if one of them
      is a row some agent objected to.
    */
    for (const row of swept) {
      expect(
        cell(run, outcome, 'control-quality-requirements', row.about, 'Checks today'),
        `${row.about} is swept with nothing standing over it`,
      ).not.toBe('Nothing stands over it')

      const term = cell(run, outcome, 'frim-bldm-proposal', row.about, 'The term it reads')
      expect(term, `${row.about} is swept with no term`).not.toBe('no term names it')
      expect(term.endsWith(', not agreed'), `${row.about} is swept on a term nobody agreed`).toBe(false)
    }
  })
})

/**
 * THE PERIMETER NARROWS THE POPULATION, OR THE SCREEN STOPS CLAIMING IT DOES.
 *
 * *The scope* asks which entities, says in its own words that the agents work
 * inside it and nowhere outside it, and the availability agent then answered
 * over every delivering entity in the record — settling rows on entities the
 * visitor had just excluded and printing a perimeter that was not the one they
 * chose. §5 is the reason the field is asked at all: which entities are added
 * together is a fact no supervisory package contains, and a scope control that
 * does not scope is worse than no control, because it teaches somebody that the
 * answer is about their population when it is about a different one.
 *
 * Two claims, and the second is the one that catches a half-fix: choosing a
 * subset has to change what comes back, *and* nothing that comes back may name
 * an entity outside it.
 */
describe('the entities you choose are the entities it counts over', () => {
  const NAMES = new Map(entities.map((entity) => [entity.id, entity.name]))

  /** The whole of a block, as a reader would have it: the summary line and every row. */
  function said(outcome: ActionOutcome, capabilityId: string): string {
    const answer = outcome[capabilityId]
    return [answer?.found ?? '', answer?.headline ?? '', ...(answer?.rows ?? []).map((row) => row.says)].join(' ')
  }

  test('a narrower scope changes what availability comes back with', () => {
    const wide = work('set-up-a-use-case', { ...DEMAND, entities: entities.map((entity) => entity.id) })
    const narrow = work('set-up-a-use-case', { ...DEMAND, entities: ['mainbank', 'ics'] })

    expect(said(narrow.outcome, 'availability-readiness')).not.toBe(said(wide.outcome, 'availability-readiness'))
  })

  test('and nothing it says names an entity that was left out', () => {
    const chosen = ['mainbank', 'ics']
    const { outcome } = work('set-up-a-use-case', { ...DEMAND, entities: chosen })
    const block = said(outcome, 'availability-readiness')

    for (const entity of entities) {
      if (chosen.includes(entity.id)) continue
      expect(block, `left out of the scope and still named: ${NAMES.get(entity.id)}`).not.toContain(entity.name)
    }
  })

  /**
   * And the same for the two chains that have no report scope to narrow by, and
   * so are counted over the perimeter the bank registered. Both of them say in
   * the agent's own line that they read *over the entities you registered*.
   */
  test('the registered perimeter narrows the chains that ask for no scope of their own', () => {
    for (const [situationId, capabilityId] of [
      ['source-a-data-gap', 'availability-readiness'],
      ['change-a-use-case', 'availability-readiness'],
    ] as const) {
      const run = situationRunFor(situationId)!
      const answers = supplied[situationId]!
      const estate = estateWith(EMPTY_SESSION)

      const everywhere = run.runs.run({
        answers,
        known: { 'legal-entities': { kind: 'choices', options: entities.map((entity) => entity.id) } },
        estate,
        period: AT,
        subject: null,
      })
      const here = run.runs.run({
        answers,
        known: { 'legal-entities': { kind: 'choices', options: ['mainbank', 'ics'] } },
        estate,
        period: AT,
        subject: null,
      })

      expect(said(here, capabilityId), situationId).not.toBe(said(everywhere, capabilityId))

      for (const entity of entities) {
        if (entity.id === 'mainbank' || entity.id === 'ics') continue
        expect(said(here, capabilityId), `${situationId} · ${entity.name}`).not.toContain(entity.name)
      }
    }
  })
})

/**
 * A SENTENCE ABOUT AN EMPTY SET IS NOT PRINTED.
 *
 * *"6 can be cited to a clause; the rest rest on your own words and say so"*
 * over six rows every one of which is cited. *"0 of those have no quality check
 * standing over them today"* — a nought inside a double negative, which a
 * reader has to unpick twice to be told that nothing is wrong. *"0 need a
 * delivery agreement."* None of these is a small thing on a screen whose only
 * job is to be believed: a clause that turns out to be about nothing spends a
 * reader's attention and gives nothing back, and the third time it happens they
 * stop reading the sentences at all.
 *
 * So the rule, and it is one rule with two halves. A clause about a set that is
 * empty is left out rather than printed at nought. And a count that is nought
 * and genuinely has to be said is said in the positive — *every one of them is
 * cited*, not *0 of them are uncited* — because that is the same fact in the
 * words somebody would use out loud.
 *
 * SWEPT RATHER THAN LISTED, over the eight chains at both ends of the record.
 * The two periods matter: most of these clauses only reach nought in a month
 * where nothing had been registered yet, which is exactly the month nobody
 * looks at while writing the sentence.
 */
describe('what a block says when there is nothing to say', () => {
  const ENDS = [AT, '2022-01'] as const

  /**
   * And with nothing supplied at all, which is the state every one of these
   * clauses reaches nought in at once. A visitor cannot press the button from
   * here — the gate holds it shut until the required questions are answered —
   * but every branch below is one keystroke away from being read, and a
   * sentence that only holds while somebody has filled the form in is a
   * sentence that has not been written yet.
   */
  const HANDED = [true, false] as const

  function everyLine(): { where: string; line: string }[] {
    const lines: { where: string; line: string }[] = []

    for (const situation of situations) {
      for (const period of ENDS) {
        for (const given of HANDED) {
        const answers = { ...(given ? (supplied[situation.id] ?? {}) : {}), period, from: period }
        const run = situationRunFor(situation.id)!
        let session: Session = EMPTY_SESSION

        const subject =
          run.runs.commit === undefined
            ? null
            : run.runs.commit(answers, {
                estate: estateWith(session),
                raiseDemand: (demand) => {
                  session = withDemand(session, demand)
                },
                period,
              })

        const outcome = run.runs.run({
          answers,
          known: run.runs.knows?.prefill(estateWith(session).bankProfile()) ?? {},
          estate: estateWith(session),
          period,
          subject,
        })

        for (const agent of run.runs.agents) {
          const answer = outcome[agent.capabilityId]
          if (answer === undefined) continue
          const where = `${situation.id} · ${agent.capabilityId} · ${period}`
          if (answer.found !== undefined) lines.push({ where: `${where} · found`, line: answer.found })
          if (answer.headline !== undefined) lines.push({ where: `${where} · headline`, line: answer.headline })
          if (answer.waiting !== undefined) lines.push({ where: `${where} · waiting`, line: answer.waiting })
        }
        }
      }
    }

    return lines
  }

  /* Every offender at once rather than the first: they are written in one pass and read in one. */
  function offenders(pattern: RegExp): string[] {
    return everyLine()
      .filter(({ line }) => pattern.test(line))
      .map(({ where, line }) => `${where} — “${line}”`)
  }

  test('no summary line counts something at nought', () => {
    expect(offenders(/(^|[^\d])0([^\d.%]|$)/)).toEqual([])
  })

  test('and no summary line repeats a word over the join it was written across', () => {
    expect(offenders(/\b(\w+) \1\b/)).toEqual([])
  })

  /**
   * AND A ROW DOES NOT SAY THAT A THING IS ITSELF.
   *
   * *Collateral value at reporting date reads Collateral value at reporting
   * date.* Where the attribute and the lexicon term carry one name the sentence
   * collapses into noise, and four of the six rows on that block were of that
   * shape — so the two rows actually saying something got read as more of the
   * same.
   */
  test('no row says that something reads itself', () => {
    for (const situation of situations) {
      const { run, outcome } = work(situation.id, supplied[situation.id] ?? {})

      for (const agent of run.runs.agents) {
        for (const row of outcome[agent.capabilityId]?.rows ?? []) {
          expect(row.says, `${situation.id} · ${agent.capabilityId}`).not.toMatch(/^(.+) reads \1[.,]/)
        }
      }
    }
  })
})

/**
 * THE THREE WHERE THE FILE IS THE THING THE WORK EXISTS FOR.
 *
 * §8 divides the eight. At five of them the export is a copy of the screen; at
 * *reconcile*, *validate* and *establish* it **is** the artefact, and a row dump
 * of the screen is not one:
 *
 * > 6 · Reconcile — **the bridge** — named, quantified, with the residual
 * > 7 · Validate — **the evidence pack** — including the issue register and the
 * >   chain as an appendix
 * > 8 · Establish — **the chain** — plus an ordered-list form beside the drawing
 *
 * The shell carries a named table out whole, into a sheet of its own — that is
 * pinned in `ui/Action.test.tsx`, on a made-up declaration, because it is a
 * general rule and not three special cases. What is pinned here is the other
 * half: that these three actually declare the thing the file is supposed to be,
 * with the content §8 names in it.
 */
describe('the three whose export is the artefact', () => {
  /**
   * One run's answer, over what it asks for, for the two sweeps that walk every
   * declaration rather than one.
   *
   * The eight are answered out of `supplied`; a run of a single agent's own is
   * answered out of nothing, which for most of them means an outcome with no
   * rows in it. That is enough for what these two sweeps ask — a name and a set
   * of columns are properties of the declaration and not of the answer — and it
   * is not enough for anything about content, which is why everything below
   * names its own run.
   */
  function ran(run: Runnable): ActionOutcome {
    return run.runs.run({
      answers: supplied[run.id] ?? {},
      known: run.runs.knows?.prefill(estateWith(EMPTY_SESSION).bankProfile()) ?? {},
      estate: estateWith(EMPTY_SESSION),
      period: AT,
      subject: null,
    })
  }

  /** Every table a run names, with the population and the columns it declared. */
  function tables(outcome: ActionOutcome): { of: string; head: readonly string[] }[] {
    return Object.values(outcome).flatMap((answer) =>
      (answer?.rows ?? []).flatMap((row) =>
        row.notes.flatMap((note) => (note.table?.of === undefined ? [] : [{ of: note.table.of, head: note.table.head }])),
      ),
    )
  }

  /** The tables one chain names, by the population each belongs to. */
  function named(outcome: ActionOutcome): Map<string, readonly (readonly string[])[]> {
    const found = new Map<string, (readonly string[])[]>()

    for (const answer of Object.values(outcome)) {
      for (const row of answer?.rows ?? []) {
        for (const note of row.notes) {
          if (note.table?.of === undefined) continue
          found.set(note.table.of, [...(found.get(note.table.of) ?? []), ...note.table.rows])
        }
      }
    }

    return found
  }

  /**
   * AND A NAME A SPREADSHEET WILL ACTUALLY CARRY.
   *
   * The name of a population becomes the name of a tab, and a spreadsheet cuts a
   * tab name at thirty-one characters without saying so. *The chain beneath what
   * could not be shown* arrived in the file as *The chain beneath what could no*
   * — the name of the artefact, chopped mid-word, on the sheet somebody opens
   * first.
   */
  test('every population a table names fits on a tab, unchopped', () => {
    for (const run of [...SITUATION_RUNS, ...SOLO_RUNS]) {
      for (const { of } of tables(ran(run))) {
        /*
          Asked of the writer rather than restated here. What a spreadsheet
          accepts in a tab name is one rule and it lives in `xlsx.ts`; a copy of
          it in a test is a second rule that will one day disagree.
        */
        expect(tabNames([{ name: of, columns: [], rows: [] }]), of).toEqual([of])
      }
    }
  })

  /**
   * AND TWO TABLES THAT NAME ONE POPULATION AGREE ON WHAT ITS COLUMNS ARE.
   *
   * A population is one sheet, and a sheet has one header row: the first table's
   * columns are the sheet's, and a second table with a different head would put
   * its cells under the wrong headings for the rest of the file. Nothing about
   * the file would look wrong — which is exactly why it is caught here rather
   * than by somebody reading a column of values that mean something else.
   */
  test('two tables that name one population agree on its columns', () => {
    for (const run of [...SITUATION_RUNS, ...SOLO_RUNS]) {
      const heads = new Map<string, readonly string[]>()

      for (const { of, head } of tables(ran(run))) {
        const seen = heads.get(of)
        if (seen === undefined) heads.set(of, head)
        else expect(head, `${run.id} · ${of}`).toEqual(seen)
      }
    }
  })

  /**
   * AND THE ONE COLUMN OF A BRIDGE THAT HAS TO BE A NUMBER IS A NUMBER.
   *
   * §8: *typed numbers and real dates are the point*. The amount column read
   * *0 records* down its length — readable on a screen, and in a file a column
   * of text that cannot be summed, sorted or subtracted. A bridge whose amounts
   * cannot be added up is a picture of a bridge.
   */
  test('the bridge carries what each cause is worth as a figure, with the unit in the heading', () => {
    const { outcome } = work('reconcile-two-reports', {
      left: A_REPORT,
      right: ANOTHER_REPORT,
      period: AT,
      causes: ['reference-date'],
    })

    const bridges = outcome['reconciliation-explanation']!.rows.flatMap((row) =>
      row.notes.filter((note) => note.table?.of === 'The bridge, cause by cause').map((note) => note.table!),
    )

    expect(bridges.length).toBeGreaterThan(0)
    for (const table of bridges) {
      expect(table.head[table.head.length - 1]).toContain('in records')
      for (const line of table.rows) {
        const worth = line[line.length - 1]!
        expect(worth, worth).toMatch(/^(—|-?\d{1,3}(,\d{3})*)$/)
      }
    }
  })

  /**
   * A BRIDGE IS ITS CAUSES AND ITS RESIDUAL, AND THE RESIDUAL IS THE NUMBER THE
   * WHOLE SITUATION EXISTS TO PRODUCE.
   *
   * *They do not tie* has told nobody anything. *They differ by 41,000 records,
   * of which 37,000 is the close each is struck on and 4,000 is named by
   * nothing* has told them where to go — and it is the second half that has to
   * survive being written to a file, on every term rather than on the one
   * somebody happened to open.
   */
  test('the bridge leaves as a bridge, and every term of it ends on its residual', () => {
    const { outcome } = work('reconcile-two-reports', {
      left: A_REPORT,
      right: ANOTHER_REPORT,
      period: AT,
      causes: ['reference-date', 'population'],
    })

    const rows = named(outcome).get('The bridge, cause by cause')
    expect(rows).toBeDefined()

    const terms = outcome['reconciliation-explanation']!.rows.length
    expect(terms).toBeGreaterThan(0)
    /* One residual per term, and never more or fewer: a bridge with two ends is not a bridge. */
    expect(rows!.filter((line) => line[0] === 'Residual')).toHaveLength(terms)
  })

  /**
   * AND THE FOURTH THING §8 CALLS AN ARTEFACT OF ITS OWN.
   *
   * *Source a data gap* is a copy of the screen except for one half of it: **a
   * draft agreement change per supplier**. That is a document somebody sends to
   * a supplier, and a supplier cannot open a row.
   */
  test('the draft agreement changes leave as an artefact of their own', () => {
    const rows = named(outcomeOf('source-a-data-gap')).get('The draft agreement changes')

    expect(rows).toBeDefined()
    expect(rows!.length).toBeGreaterThan(0)
  })

  /**
   * AND NOTHING ELSE DOES, BECAUSE §8 SAYS THE OTHER FOUR ARE A COPY OF THE
   * SCREEN.
   *
   * The rule is worth being strict about in both directions. A table that names
   * a population becomes a tab in the file, and a workbook whose first six tabs
   * are the arguments behind six kinds of row is a workbook nobody reads past
   * the cover. §8 names four artefacts; these are the four.
   */
  test('and the situations §8 calls a copy of the screen name no artefact of their own', () => {
    for (const situationId of ['set-up-a-use-case', 'change-a-use-case', 'define-source-impact', 'perform-a-quality-check']) {
      expect([...named(outcomeOf(situationId)).keys()], situationId).toEqual([])
    }
  })

  /**
   * THE PACK'S ISSUE REGISTER, WITH ALL SIX FIELDS.
   *
   * §6.7 is explicit that it is six and not five, and that it covers issues
   * *and limitations*. A pack that carried the elements and left the register in
   * a panel somebody has to open forty times is a pack without the half an
   * auditor reads first.
   */
  test('the evidence pack leaves with its issue register in it', () => {
    const outcome = outcomeOf('validate-controls')
    const rows = named(outcome).get('The issue register')

    expect(rows).toBeDefined()
    expect(rows!.length).toBeGreaterThan(0)
    /* Six fields on every entry, whatever the entry is. */
    for (const line of rows!) expect(line).toHaveLength(ISSUE_REGISTER_FIELDS.length)
  })

  /**
   * AND THE CHAIN BENEATH WHAT THE PACK COULD NOT SHOW, WHICH §8 CALLS AN
   * APPENDIX.
   *
   * A pack without the chain under it says what was checked and not what was
   * checked *about*. It is an appendix rather than the body precisely because it
   * covers only the elements that could not conclude on their own evidence.
   */
  test('and the chain beneath what it could not show, as its own appendix', () => {
    const outcome = outcomeOf('validate-controls')
    const rows = named(outcome).get('Appendix — the chain')

    expect(rows).toBeDefined()
    expect(rows!.length).toBeGreaterThan(0)
  })

  /**
   * THE CHAIN AS AN ORDERED LIST, WHICH IS WHAT §8 ASKS FOR BESIDE THE DRAWING
   * AND WHAT §6.8 ASKS FOR IN THE DOSSIER — *het attribuutpad van vastlegging
   * tot rapportagecel*.
   *
   * What left this situation before was a count of steps. A count of steps is
   * not a path: nobody can read it, follow it, or find the place it stops.
   */
  test('the chain leaves as an ordered list, one line per step in the order it was walked', () => {
    const outcome = outcomeOf('establish-lineage')
    const rows = named(outcome).get('The chain, step by step')

    expect(rows).toBeDefined()

    const walked = outcome['lineage-qa']!.rows.length
    const steps = CRITICAL.reduce(
      (total, attributeId) =>
        total + estateWith(EMPTY_SESSION).walk(lineageNodeId('attribute', attributeId), 'upstream', AT).steps.length,
      0,
    )

    expect(walked).toBe(CRITICAL.length)
    expect(rows!).toHaveLength(steps)
    /* Numbered from one, per element, so the order is in the file rather than in the row order. */
    expect(rows!.filter((line) => line[0] === '1')).toHaveLength(CRITICAL.length)
    /*
      And step one is the element itself, walking back from there. A path
      numbered from the far end reads as a build and not as a trace, and the
      question this situation answers is *where did this figure come from*.
    */
    for (const line of rows!.filter((entry) => entry[0] === '1')) {
      expect(line[3]).toBe('The element itself')
    }
    for (const line of rows!.filter((entry) => entry[0] !== '1')) {
      expect(line[3]).not.toBe('The element itself')
    }
  })

  /**
   * AND WHERE SOMEBODY ASKED FOR THE GAPS NOT TO BE LISTED, THE PATH STAYS AND
   * THE GAPS GO.
   *
   * §6.8 allows the choice and this environment refuses to let it make the
   * dossier quieter about how much it is not showing: the count stays on the
   * row. What the choice removes is the listing — so the column that would name
   * each break says the same thing on every step, broken or not, rather than
   * marking the broken ones for anybody who can count.
   */
  test('turning the gap listing off leaves the path and says nothing about which steps break', () => {
    /* Three elements chosen because the path under one of them genuinely breaks. */
    const declared = ['collateral-value', 'days-past-due', 'lgd-downturn']

    const path = (gaps: string) =>
      named(work('establish-lineage', { ...supplied['establish-lineage'], cdes: declared, gaps }).outcome).get(
        'The chain, step by step',
      )!

    const said = (gaps: string) => new Set(path(gaps).map((line) => line[line.length - 1]))

    /* Listed, the column tells the steps that break from the steps that do not. */
    expect(said('include').size).toBeGreaterThan(1)
    /* Not listed, it says the same thing on every step — or anybody who can count has the listing back. */
    expect(path('leave-out').length).toBe(path('include').length)
    expect(said('leave-out').size).toBe(1)
  })

  /**
   * AND THE MANUAL-STEP DOSSIER, WHICH IS THE PART §6.8 SAYS NO TOOL ANYWHERE
   * PRODUCES.
   *
   * It leaves with the chain rather than staying inside a row: appropriateness,
   * criticality, a remediation plan and an exit condition, per manual step, for
   * every element in the dossier at once.
   */
  test('and the manual-step dossier leaves with it', () => {
    /* The same three, because only one of them carries a step somebody does by hand. */
    const { outcome } = work('establish-lineage', {
      ...supplied['establish-lineage'],
      cdes: ['collateral-value', 'days-past-due', 'lgd-downturn'],
    })
    const rows = named(outcome).get('The manual step dossier')

    expect(rows).toBeDefined()
    expect(rows!.length).toBeGreaterThan(0)
  })
})

/**
 * A CHAIN'S FILE IS THE TABLE IT DRAWS, WHICH IS WHY IT MAY NOT HOLD A BLOCK
 * THAT TABLE CANNOT DRAW.
 *
 * A block with no agent behind it is drawn under the chain rather than inside
 * it — it declares no columns, so there is nowhere in the joined table to put
 * its findings — and `ui/Action.tsx` therefore builds the comma file from the
 * agents alone. That is right for every chain there is, and it would quietly
 * stop being right the day one of them grew a counted half: its rows would be
 * on the screen, in the workbook, and missing from the file.
 *
 * So the constraint is stated where a declaration would break it rather than
 * left as a comment in the shell.
 */
describe('what a chain may declare', () => {
  test('no chain declares a block nobody is behind, because its one table has no columns for one', () => {
    const chains = [...ACTIONS, ...SITUATION_RUNS, ...SOLO_RUNS]
      .flatMap((run) => (run.runs === undefined ? [] : [run.runs]))
      .filter((run) => run.about !== undefined)

    expect(chains.length).toBeGreaterThan(0)
    for (const run of chains) expect(run.counted ?? []).toEqual([])
  })
})

/**
 * WHAT THE FILE IS CALLED, AND WHY TWO OF THEM MAY NEVER BE CALLED THE SAME.
 *
 * `exportAs` is not a label. It is the first half of the filename every export
 * carries — `evidence-pack-as-at-2026-06.xlsx` — and the second half is the
 * month. So two runnables sharing one are two different pieces of work that
 * land in a downloads folder under one name at the same close, and nobody
 * holding the two files can tell which of them answers which question.
 *
 * That is not hypothetical: the situation that assembles the pack and the older
 * action that evidences one control at one close both called themselves
 * `evidence-pack`, and the two answer different questions over different
 * populations.
 */
describe('the name of the file a run produces', () => {
  test('no two runnables in the environment export under the same name', () => {
    const every = [...ACTIONS, ...SITUATION_RUNS, ...SOLO_RUNS]
    const names = every.flatMap((run) => (run.runs === undefined ? [] : [run.runs.exportAs]))

    expect(names).toHaveLength(new Set(names).size)
  })
})
