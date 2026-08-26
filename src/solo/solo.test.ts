import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withDemand, type Session } from '../model/session'
import { CURRENT_PERIOD } from '../model/periods'
import { agents, onlyInAChain } from '../model/agents'
import { whatOnlyYouKnowRunning } from '../model/bankProfile'
import { attributes } from '../model/attributes'
import { terms } from '../model/terms'
import { entities } from '../model/entities'
import { library } from '../model/policyLibrary'
import { capabilityById } from '../model/capabilities'
import { ACTIONS, bulkFaults, soloActionsFor, type ActionOutcome, type Runnable } from '../model/actions'
import { SOLO_RUNS, soloRunFor, opensARunOfItsOwn } from './index'

/**
 * A RUN OF ITS OWN, FOR EACH OF THE TWELVE THAT CAN HAVE ONE.
 *
 * The other entrance offers eight chains; this file is about the door beside
 * it, where a person who already knows which single piece of work they want
 * gets that piece of work and no neighbour's. Everything here runs the
 * declarations directly, over a session built the way the shell builds one —
 * the shell itself is pinned in `ui/Action.test.tsx`.
 *
 * The claims are about the twelve **as a set**, because that is where this can
 * go wrong: an agent with two doors, an agent with none and no reason given,
 * or a run that quietly sets a second agent going.
 */

const AT = CURRENT_PERIOD

/** Enough of the estate to be a real question, whatever the run turns out to ask about. */
const SOME_DATA = attributes.slice(0, 4).map((attribute) => attribute.id)

/** Two consumers of this estate that genuinely share terms, so the bridge has something to bridge. */
const TWO_REPORTS = ['corep-credit', 'anacredit']

/** And four terms out of the lexicon, for the runs that are asked about meaning rather than about data. */
const SOME_TERMS = terms.slice(0, 4).map((term) => term.id)

/** And one article out of the library, so the intake has a clause to cite rather than only a description. */
const SOME_ARTICLES = library.flatMap((document) => document.articles).map((article) => article.id)

/**
 * WHAT EACH RUN IS ASKED, AND WHY IT IS WRITTEN OUT RATHER THAN GENERATED.
 *
 * A sweep that filled every required field with the first option would pass
 * against a run that asked for the wrong thing entirely. These are the answers
 * a person would actually give — real data out of the record, real reports —
 * so that what comes back below is the run answering its own question.
 *
 * A run that appears here with nothing is one whose question is answered
 * entirely out of what the bank registered, and that is a claim in itself: the
 * sweep runs it with an empty form and still expects rows.
 */
const SUPPLIED: Record<string, Record<string, string | string[]>> = {
  'availability-readiness': { attributes: SOME_DATA },
  'intake-agent': {
    name: 'Concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    wording: 'A monthly view of default status and days past due across the book.',
    basis: [SOME_ARTICLES[0] ?? ''],
    entities: entities.slice(0, 2).map((entity) => entity.id),
  },
  'golden-source': { attributes: SOME_DATA },
  'control-quality-requirements': { attributes: SOME_DATA },
  'pdm-functional-mapping': { attributes: SOME_DATA },
  'frim-bldm-proposal': { terms: SOME_TERMS },
  'reconciliation-explanation': { left: TWO_REPORTS[0]!, right: TWO_REPORTS[1]!, causes: ['scope-of-consolidation'] },
}

/** What the shell does when the button is pressed, without the shell. */
function work(
  agentId: string,
  answers: Record<string, string | string[]> = {},
): { run: Runnable; subject: string | null; outcome: ActionOutcome } {
  const run = soloRunFor(agentId)!
  let session: Session = EMPTY_SESSION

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

  return { run, subject, outcome: run.runs.run({ answers, known, estate: estateWith(session), period: AT, subject }) }
}

describe('every one of the twelve is accounted for', () => {
  /**
   * THE CLAIM THE ENTRANCE MAKES, PINNED AS A CLAIM ABOUT THE MODEL.
   *
   * *All agents — one at a time, rather than a chain of them.* A row that
   * opened nothing and said nothing would be the nav promising something the
   * screen refuses, which is the one contradiction this environment cannot
   * survive.
   */
  test('each of the twelve either opens a run of its own or says why it cannot', () => {
    for (const agent of agents()) {
      const opens = opensARunOfItsOwn(agent.id)
      const why = onlyInAChain(agent.id)

      expect(`${agent.id}: ${opens} / ${why !== null}`).toBe(`${agent.id}: ${!(why !== null)} / ${why !== null}`)
    }
  })

  /** And neither answer is ever given twice, which is the half that keeps the count honest. */
  test('no agent both opens a run and says it cannot', () => {
    for (const agent of agents()) {
      if (onlyInAChain(agent.id) === null) continue
      expect(soloRunFor(agent.id)).toBeNull()
      expect(soloActionsFor(agent.id)).toEqual([])
    }
  })

  /**
   * THE REASON IS THE AGENT'S OWN, AND THAT IS ASKED FOR RATHER THAN HOPED FOR.
   *
   * *Only alongside other agents* was the line this replaces, and it is a
   * shrug: it says nothing a reader can act on and would be equally true of
   * every agent on the list. So the reason has to name something particular to
   * this agent — a word out of what it says it cannot do — or it is the shrug
   * again under a longer sentence.
   */
  test('a reason names something particular to the agent rather than a general shrug', () => {
    for (const agent of agents()) {
      const why = onlyInAChain(agent.id)
      if (why === null) continue

      expect(why.trim()).not.toBe('')
      expect(why).not.toMatch(/only alongside other agents|no action runs it/i)

      /* Something it says about itself, rather than something true of any of the twelve. */
      const itsOwnWords = (capabilityById(agent.id).cannotDo ?? []).join(' ').toLowerCase()
      const carried = why
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((word) => word.length > 5)
      expect(carried.some((word) => itsOwnWords.includes(word))).toBe(true)
    }
  })
})

describe('a run of its own is a chain of one', () => {
  test('every declaration is for an agent, and each agent has at most one', () => {
    const ids = SOLO_RUNS.map((run) => run.id)
    expect([...new Set(ids)]).toEqual(ids)
    for (const id of ids) expect(agents().map((agent) => agent.id)).toContain(id)
  })

  test('a run names exactly one agent, and it is the agent it belongs to', () => {
    for (const run of SOLO_RUNS) {
      expect(run.runs.agents.map((agent) => agent.capabilityId)).toEqual([run.id])
    }
  })

  /** It is not one of the eight, so it carries no star and nothing publishes one. */
  test('a run of its own is not a situation', () => {
    for (const run of SOLO_RUNS) expect(run.situationId).toBeUndefined()
  })

  /**
   * THE OUTCOME IS THE SAME TABLE EVERY OTHER OUTCOME USES.
   *
   * `about` is the only thing that makes an answer a table rather than a stack
   * of blocks — see `ui/Action.tsx`, which asks the declaration and never asks
   * which action it is drawing. A solo run without one would be the one screen
   * in the environment whose answer was drawn differently.
   */
  test('every run declares what one row of its answer is about', () => {
    for (const run of SOLO_RUNS) expect(run.runs.about).toBeDefined()
  })

  test('the one agent declares the columns its rows fill', () => {
    for (const run of SOLO_RUNS) {
      const [agent] = run.runs.agents
      expect(agent?.columns?.length ?? 0).toBeGreaterThan(0)
    }
  })

  /**
   * THE BLOCK OF REGISTERED FACTS IS ASKED FOR EXACTLY WHERE THE AGENT READS
   * ONE, AND NOWHERE ELSE.
   *
   * Both halves bite. A run that omitted the block would ask its agent to
   * answer without the perimeter or the basis this bank registered — the eight
   * facts no supervisory package contains — and a run that declared one for an
   * agent that reads none would draw an empty fieldset under a heading
   * promising *what only you know*. The rule is the field model's own and is
   * read off it rather than restated: a question asks for a fact when one of
   * the agents it runs reads it.
   */
  test('a run carries the registered facts its agent reads, and none carries an empty block', () => {
    for (const run of SOLO_RUNS) {
      const reads = whatOnlyYouKnowRunning([run.id])
      expect(`${run.id}: ${run.runs.knows === undefined ? 'no block' : run.runs.knows.fields.length}`).toBe(
        `${run.id}: ${reads.length === 0 ? 'no block' : reads.length}`,
      )
    }
  })

  /** The name of the work, never *Run* — the rule every one of the twenty-three runnable things follows. */
  test('the button says the name of the work', () => {
    for (const run of SOLO_RUNS) {
      expect(run.button.trim()).not.toBe('')
      expect(run.button.toLowerCase()).not.toBe('run')
      expect(run.question.trim()).not.toBe('')
      expect(run.returns.trim()).not.toBe('')
    }
  })

  /**
   * AND NOTHING IS HANDED ON, BECAUSE THERE IS NOBODY TO HAND IT TO.
   *
   * A parcel nobody picks up is a chain claiming a handover it does not make —
   * the same refusal `situations.test.ts` makes of the eight.
   */
  test('nothing is handed on and nothing waits on a predecessor', () => {
    for (const run of SOLO_RUNS) {
      const [agent] = run.runs.agents
      expect(agent?.takesFrom).toBeUndefined()
    }
  })
})

describe('each run answers over the estate', () => {
  test.each(SOLO_RUNS.map((run) => [run.id, run] as const))('%s comes back with rows', (id, run) => {
    const { outcome } = work(id, SUPPLIED[id] ?? {})
    const answer = outcome[id]

    expect(answer).toBeDefined()
    expect(answer!.found).toBeDefined()
    expect(answer!.found!.trim()).not.toBe('')
    expect(answer!.rows.length).toBeGreaterThan(0)
    expect(answer!.hands).toBeUndefined()
    expect(answer!.waiting).toBeUndefined()

    /* Every row lines up with the table's own key, or the join has nothing to join on. */
    for (const row of answer!.rows) expect(row.about ?? '').not.toBe('')
    /* And each fills the columns its agent declared. */
    const columns = run.runs.agents[0]?.columns?.length ?? 0
    for (const row of answer!.rows) expect(row.cells?.length ?? 0).toBe(columns)
  })

  /** What the run says about the rows that need nobody, held to the same guard the eight are. */
  test.each(SOLO_RUNS.map((run) => [run.id, run] as const))('%s claims nothing it cannot', (id, run) => {
    const { outcome } = work(id, SUPPLIED[id] ?? {})
    expect(bulkFaults(run.runs, outcome)).toEqual([])
  })

  /** The name over the first column resolves out of the estate's own registers. */
  test.each(SOLO_RUNS.map((run) => [run.id, run] as const))('%s names each row out of the record', (id, run) => {
    const { outcome } = work(id, SUPPLIED[id] ?? {})
    for (const row of outcome[id]!.rows) {
      expect(run.runs.about!.name(row.about!).trim()).not.toBe('')
    }
  })
})

describe('the fifteen actions are left where they were', () => {
  /**
   * A SOLO RUN IS A SECOND DOOR ONTO ONE AGENT ONLY WHERE THE FIRST ONE IS NOT
   * ALREADY OPEN.
   *
   * Four of the twelve are already the whole of the work in one of the fifteen
   * — the checks, the pack, the deliveries, and the lineage agent twice over.
   * Declaring a run of its own beside those would be two ways of asking one
   * agent one question, which is the duplication this environment argues
   * against everywhere else.
   */
  test('no agent that is already the whole of a declared action gets a second door', () => {
    for (const run of SOLO_RUNS) expect(soloActionsFor(run.id)).toEqual([])
  })

  test('the fifteen are still fifteen', () => {
    expect(ACTIONS).toHaveLength(15)
  })
})

