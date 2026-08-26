import { estateWith } from '../derive/withSession'
import { DEFAULT_VIEW, type ViewState } from '../routes'
import { EMPTY_SESSION, withDemand, type Session } from '../model/session'
import { CURRENT_PERIOD } from '../model/periods'
import { agents, onlyInAChain } from '../model/agents'
import { whatOnlyYouKnowRunning } from '../model/bankProfile'
import type { Answers } from '../model/fields'
import { attributes } from '../model/attributes'
import { measuredOnAnAccountingFramework, terms } from '../model/terms'
import { entities } from '../model/entities'
import { library } from '../model/policyLibrary'
import { capabilityById } from '../model/capabilities'
import {
  ACTIONS,
  bulkFaults,
  needsNobodyOn,
  soloActionsFor,
  wholeRows,
  type ActionOutcome,
  type Runnable,
} from '../model/actions'
import { SOLO_RUNS, soloRunFor, opensARunOfItsOwn } from './index'
import { situationRunFor } from '../situations'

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

/**
 * ENOUGH OF THE ESTATE TO BE A REAL QUESTION, AND NOT ALL OF ONE KIND.
 *
 * Three the bank has registered as critical and one it has not. Taken off the
 * front of the register they were all critical, and a fixture of four critical
 * elements makes the registered rating look like a field that changes nothing —
 * because on those four it genuinely does not.
 */
const SOME_DATA = [
  ...attributes.filter((attribute) => attribute.cde).slice(0, 3),
  ...attributes.filter((attribute) => !attribute.cde).slice(0, 1),
].map((attribute) => attribute.id)

/**
 * Two consumers of this estate that genuinely share terms, so the bridge has
 * something to bridge. Named rather than derived — *which two reports disagree
 * interestingly* is not something a filter answers — and held honest by the
 * sweep below, which asks every run for rows and gets none out of a pair that
 * does not resolve.
 */
const TWO_REPORTS = ['corep-credit', 'anacredit']

/**
 * And four terms out of the lexicon, for the runs asked about meaning rather
 * than about data — one of them measured on an accounting basis, for the same
 * reason the data above are not all critical: a fixture that happens to avoid
 * the field makes the field look inert.
 */
const SOME_TERMS = [
  ...terms.filter(measuredOnAnAccountingFramework).slice(0, 1),
  ...terms.filter((term) => !measuredOnAnAccountingFramework(term)).slice(0, 3),
].map((term) => term.id)

/** Every article the library holds, so that the intake has clauses to cite rather than only a description. */
const EVERY_ARTICLE = library.flatMap((document) => document.articles).map((article) => article.id)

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
    basis: [EVERY_ARTICLE[0] ?? ''],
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
  /** What the visitor changed in the block of registered facts, over what the bank registered. */
  corrected: Answers = {},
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

  const known = { ...(run.runs.knows?.prefill(estateWith(session).bankProfile()) ?? {}), ...corrected }

  return { run, subject, outcome: run.runs.run({ answers, known, estate: estateWith(session), period: AT, subject }) }
}

/** The rows one run came back with, as the table would read them. */
function rowsOf(outcome: ActionOutcome, agentId: string) {
  return outcome[agentId]?.rows ?? []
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

/**
 * WHERE AN ANSWER GOES ON TO, AND THE FACT THAT IT GOES SOMEWHERE.
 *
 * Two of these runs end by naming the situation that picks the question up —
 * the availability answer that came back *no* becomes a gap to source, and a
 * request that is written becomes a chain to take it through. A way onward is
 * worth exactly as much as the address behind it, and an address naming a
 * situation nothing declares is a button that lands on a list.
 */
describe('the way onward from a run', () => {
  test('every way onward names something this environment draws', () => {
    for (const run of SOLO_RUNS) {
      for (const onward of run.runs.seeAlso ?? []) {
        expect(onward.label.trim()).not.toBe('')
        expect(onward.detail.trim()).not.toBe('')

        /* The two that name a situation are the two that have to resolve to one. */
        const go = typeof onward.go === 'function' ? onward.go(null) : onward.go
        if (go.destination !== 'situations') continue

        expect(go.selected).toBeTruthy()
        expect(situationRunFor(go.selected!)).not.toBeNull()
      }
    }
  })

  /**
   * AND THE MONTH SOMEBODY ASKED SURVIVES THE DOOR.
   *
   * A run that asks a month and then hands on to a question that also asks one
   * is the only place in this environment where an answer is forwarded, and
   * the answer was being dropped: the question on the other side declared the
   * latest close as a literal, so a person who had read the availability run
   * at an older close arrived at the sourcing question silently reset to June
   * 2026. The default is unchanged — `periodAsked` answers the latest close
   * where nothing was asked — so what this pins is that the field asks the
   * view rather than announcing an answer of its own.
   *
   * Counted off the declarations rather than written down: any run that gains
   * a door into a question with a month in it is checked the day it gains one.
   */
  test('a month asked inside a run survives being forwarded', () => {
    let checked = 0

    for (const run of SOLO_RUNS) {
      for (const onward of run.runs.seeAlso ?? []) {
        const go = typeof onward.go === 'function' ? onward.go(null) : onward.go
        if (go.destination !== 'situations') continue

        const asksAMonthHere = run.runs.asks.flatMap((ask) => ask.fields).some((field) => field.kind === 'period')
        if (!asksAMonthHere) continue

        for (const field of situationRunFor(go.selected!)!.runs.asks.flatMap((ask) => ask.fields)) {
          if (field.kind !== 'period') continue
          checked += 1

          expect(typeof field.initial, `${run.id} → ${go.selected} · ${field.id}`).toBe('function')
          const asked = (field.initial as (view: ViewState) => string)({ ...DEFAULT_VIEW, askedPeriod: '2024-06' })
          expect(asked, `${run.id} → ${go.selected} · ${field.id}`).toBe('2024-06')
        }
      }
    }

    expect(checked).toBeGreaterThan(0)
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

/**
 * A CRITERION IS ASKED WHETHER IT IS TRUE OF ANYTHING AT ALL.
 *
 * `bulkFaults` deliberately does not check the count on a chain: a chain's
 * criterion is evaluated against whatever somebody supplied, so refusing it
 * because *this* run swept nothing would be refusing it for the answer rather
 * than for the claim. What that leaves unguarded is the criterion that is true
 * of nothing whatever anybody supplies — a sentence promising a click that
 * settles rows, over a table where no row can ever qualify. Two of these runs
 * carried one, and each was removed rather than reworded.
 *
 * So the question is asked at the other end: run over as much of the estate as
 * the question will take, does the criterion reach two rows. It is the same
 * sweep `situations/situations.test.ts` runs over the eight, and it bites in
 * both directions — a declaration that stops being reachable fails, and so does
 * a run that starts sweeping rows without saying what makes them need nobody.
 */
describe('what a run says about the rows that need nobody', () => {
  /** As much of the estate as each question will take, so a criterion has every chance to be true of something. */
  const GENEROUS: Record<string, Record<string, string | string[]>> = {
    'availability-readiness': { attributes: attributes.map((attribute) => attribute.id) },
    'golden-source': { attributes: attributes.map((attribute) => attribute.id) },
    'control-quality-requirements': { attributes: attributes.map((attribute) => attribute.id) },
    'pdm-functional-mapping': { attributes: attributes.map((attribute) => attribute.id) },
    'frim-bldm-proposal': { terms: terms.map((term) => term.id) },
    'reconciliation-explanation': SUPPLIED['reconciliation-explanation']!,
    'intake-agent': {
      ...SUPPLIED['intake-agent'],
      basis: EVERY_ARTICLE,
      entities: entities.map((entity) => entity.id),
    },
  }

  function sweptBy(run: Runnable) {
    const { outcome } = work(run.id, GENEROUS[run.id] ?? {})
    return { outcome, swept: wholeRows([{ key: run.id }], outcome, () => null).filter(needsNobodyOn) }
  }

  test.each(SOLO_RUNS.map((run) => [run.id, run] as const))('%s claims nothing it cannot, at any size', (_id, run) => {
    expect(bulkFaults(run.runs, sweptBy(run).outcome)).toEqual([])
  })

  test.each(SOLO_RUNS.map((run) => [run.id, run] as const))(
    '%s says what makes a row need nobody exactly where rows do',
    (_id, run) => {
      const { swept } = sweptBy(run)
      /* Two, not one: the shell draws nothing at one, so a criterion true of one row is a sentence nobody reads. */
      expect(`${run.id}: ${run.runs.bulk !== undefined}`).toBe(`${run.id}: ${swept.length > 1}`)
    },
  )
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

/* ========================================================================= */
/*  THE BLOCK OF REGISTERED FACTS IS READ, WHICH IS THE WHOLE OF WHY IT IS    */
/*  THERE                                                                    */
/* ========================================================================= */

/**
 * *A block a visitor can edit whose edits no agent reads is a form.*
 *
 * Every one of these fields is pre-filled, which is exactly the shape of field
 * that gets added to a screen, never read, and quietly believed in — so each is
 * checked the only way that means anything: change it and a figure moves. The
 * test above pins that a run asks for the facts its agent reads; these pin that
 * the agent then reads them.
 */
describe('the registered facts reach the answer', () => {
  /**
   * THE PERIMETER, WHICH IS THE FACT NO SUPERVISORY PACKAGE CONTAINS.
   *
   * Which legal entities this bank consolidates decides the population every
   * degree is settled over — *have it for four of the six, one of which only
   * since last year* is a different answer from *have it*, and the difference
   * is entirely this field.
   */
  test('narrowing the perimeter changes what the store can answer for', () => {
    const wide = work('availability-readiness', { attributes: SOME_DATA, history: '24' })
    const narrow = work('availability-readiness', { attributes: SOME_DATA, history: '24' }, {
      'legal-entities': { kind: 'choices', options: [entities[0]!.id] },
    })

    expect(rowsOf(wide.outcome, 'availability-readiness').map((row) => row.cells)).not.toEqual(
      rowsOf(narrow.outcome, 'availability-readiness').map((row) => row.cells),
    )
  })

  /**
   * THE RATING, WHICH IS READ AND NEVER COMPUTED.
   *
   * There is no formula for criticality and §9 forbids inventing one, so what
   * decides whether an unrated element carries a control regime is the rating
   * this bank registered — and the boundary is the narrow one, where only
   * *Critical* pulls the unrated rows in. Somebody who disagrees changes one
   * dropdown and watches the count move; if it does not move, the dropdown is a
   * form.
   */
  test('the rating this bank registered decides which drafts are critical', () => {
    const asked = { attributes: SOME_DATA }
    const low = work('control-quality-requirements', asked, { criticality: { kind: 'choice', option: 'unimportant' } })
    const high = work('control-quality-requirements', asked, { criticality: { kind: 'choice', option: 'critical' } })

    const criticalCells = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'control-quality-requirements').filter((row) => row.cells?.[0] !== 'Not critical').length

    expect(criticalCells(high.outcome)).toBeGreaterThan(criticalCells(low.outcome))
  })

  /**
   * AND THE FRAMEWORK, WHERE THE MEANING GENUINELY TURNS ON IT.
   *
   * Half the lexicon is measured on an accounting basis and what those terms
   * mean depends on which one this bank reports under. Registered rather than
   * assumed, and read: clear it and the rows stop claiming a basis they were
   * never told.
   */
  test('the accounting framework this bank registered is named where a term is measured on one', () => {
    const asked = { terms: SOME_TERMS }
    const registered = work('frim-bldm-proposal', asked)
    const cleared = work('frim-bldm-proposal', asked, { 'accounting-framework': { kind: 'choice', option: '' } })

    const framework = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'frim-bldm-proposal').filter((row) =>
        row.notes.some((note) => note.says.includes('accounting framework')),
      ).length

    expect(framework(registered.outcome)).toBeGreaterThan(0)
    expect(framework(cleared.outcome)).toBe(0)
  })

  /**
   * AND WHO READS A TERM IS COUNTED OFF THE ELEMENTS THAT CARRY IT, NOT OFF THE
   * DISAGREEMENT ABOUT IT.
   *
   * A conflict knows its readers because it had to find them; a term nobody
   * departs from has readers just the same. Read off the conflict, every
   * undisputed term came back saying *nobody asks for it* — over terms nine
   * consumers ask for.
   */
  test('a term nobody departs from still names the consumers reading it', () => {
    const { outcome } = work('frim-bldm-proposal', { terms: SOME_TERMS })
    const undisputed = rowsOf(outcome, 'frim-bldm-proposal').filter((row) => row.standing !== 'conflict')

    expect(undisputed.length).toBeGreaterThan(0)
    for (const row of undisputed) expect(row.cells?.[2]).not.toBe('nobody asks for it')
  })
})

/* ========================================================================= */
/*  WHAT EACH RUN REFUSES TO SAY, AND THE FINDINGS IT WILL NOT DROP          */
/* ========================================================================= */

/**
 * The claims each of these runs is worth having, one apiece. None of them is
 * about wording: each is a row, a standing or a figure that would still come
 * back if the sentence around it were rewritten, and each is the thing the
 * agent's own info panel says it is for.
 */
describe('what each run will not leave out', () => {
  /**
   * A BOOK INSIDE ITS FIRST YEAR IS COUNTED, WHICH IS WHERE THIS RUN PARTS
   * COMPANY WITH THE CHAIN ASKING THE SAME AGENT THE SAME THING.
   *
   * *We have it for four of the six, one of which only since last year* is the
   * finding, and reading the depth off the books the degree was settled on
   * hides it: those exclude the ones still onboarding, which are exactly the
   * shallow ones. So the shallowest book named on a row is the shallowest in
   * the perimeter and not the shallowest of the steady-state ones.
   */
  test('the history behind a datum is the shallowest book in the perimeter', () => {
    const { outcome } = work('availability-readiness', { attributes: SOME_DATA, history: '24' })
    const estate = estateWith(EMPTY_SESSION)
    const registered = estate.bankProfile()['legal-entities']
    const perimeter = registered.kind === 'choices' ? registered.options : []

    const shallowest = Math.min(
      ...estate
        .coverageForAttribute(SOME_DATA[0]!, AT)
        .filter((row) => perimeter.includes(row.entityId))
        .map((row) => row.historyMonths),
    )

    expect(rowsOf(outcome, 'availability-readiness')[0]?.cells?.[1]).toContain(`${shallowest} months`)
  })

  /**
   * AND A DATUM THAT ARRIVES ON WORSE TERMS THAN YOU ASKED FOR IS NOT A
   * SOURCING PROBLEM.
   *
   * You cannot negotiate history retroactively, so what is on the table is
   * whether the shorter series will do — and that is the bank's own call rather
   * than a supplier's. Collapsing it into *needs sourcing* would put a
   * supplier's name on it; leaving it at *ready* would hide it altogether.
   */
  test('a datum that arrives without the history asked for takes a decision, and says which book is short', () => {
    const estate = estateWith(EMPTY_SESSION)

    /*
      One book, and the deepest one there is, so that the only thing deciding
      the answer below is the length of series being asked for. Over the whole
      perimeter it would not be: one book in it is nine months old and falls
      short of anything worth asking for, so every floor above nine would come
      back the same and the test would be about that book rather than about the
      field.
    */
    const deepest = [...estate.coverageForAttribute(SOME_DATA[0]!, AT)].sort(
      (one, other) => other.historyMonths - one.historyMonths,
    )[0]!
    const oneBook: Answers = { 'legal-entities': { kind: 'choices', options: [deepest.entityId] } }

    /* And a datum that genuinely arrives, because the floors are only asked about where it does. */
    const arrives = attributes.filter(
      (attribute) => estate.whatItWouldTake(estate.availabilityBasis(attribute.id, AT, [deepest.entityId]).degree) === 'usable',
    )
    expect(arrives.length).toBeGreaterThan(0)

    const asked = { attributes: arrives.slice(0, 3).map((attribute) => attribute.id) }
    const long = work('availability-readiness', { ...asked, history: '60' }, oneBook)
    const short = work('availability-readiness', { ...asked, history: '24' }, oneBook)

    const deciding = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'availability-readiness').filter((row) => row.standing === 'decide')

    expect(deciding(long.outcome).length).toBeGreaterThan(deciding(short.outcome).length)

    for (const row of deciding(long.outcome)) {
      const warned = row.notes.filter((note) => note.tone === 'warn')
      expect(warned.length).toBeGreaterThan(0)
      /* Named, and against the figure asked for, or the row is a badge with no argument under it. */
      expect(`${warned[0]?.detail ?? ''}`).toContain(`${deepest.entityName} has been delivering`)
      expect(`${warned[0]?.detail ?? ''}`).toContain('against the 60 you asked for')
    }
  })

  /**
   * *ALREADY COVERED BY A CHECK THAT RUNS TODAY* IS A BETTER ANSWER THAN A
   * PROPOSAL, SO IT HAS TO BE AN ANSWER AT ALL.
   *
   * A new rule beside an existing one is two controls over one thing and
   * somebody's month spent maintaining both. A datum with nothing left to draft
   * is therefore a row of its own rather than a datum left out of the table.
   */
  test('a datum with nothing left to draft is a row rather than an omission', () => {
    const { outcome } = work('control-quality-requirements', { attributes: SOME_DATA })
    const rows = rowsOf(outcome, 'control-quality-requirements')

    const about = new Set(rows.map((row) => row.about?.split(':')[1]))
    for (const attributeId of SOME_DATA) expect(about).toContain(attributeId)
  })

  /**
   * A CONTEST IS A CONFLICT AND AN EMPTY REGISTER IS A GAP, AND THEY ARE NOT
   * THE SAME ROW.
   *
   * Two registers both claiming one datum is two chains leading back to two
   * origins for one figure, and it needs somebody today; no register at all is
   * a sourcing question with a different owner and a different remedy. Read as
   * one standing they would sort together and be worked as one queue.
   */
  test('a contested datum and an unregistered one stand at different things', () => {
    const contested = attributes.find(
      (attribute) => estateWith(EMPTY_SESSION).goldenSourceAsAt(attribute.id, AT).status === 'contested',
    )
    const unregistered = attributes.find(
      (attribute) => estateWith(EMPTY_SESSION).goldenSourceAsAt(attribute.id, AT).status === 'none',
    )
    expect(contested).toBeDefined()
    expect(unregistered).toBeDefined()

    const { outcome } = work('golden-source', { attributes: [contested!.id, unregistered!.id] })
    const rows = rowsOf(outcome, 'golden-source')

    expect(rows.find((row) => row.about === contested!.id)?.standing).toBe('conflict')
    expect(rows.find((row) => row.about === unregistered!.id)?.standing).toBe('sourcing')
  })

  /**
   * THE MAPPING RUN DOES NOT PROMISE A DRAFT IT HAS NOT MADE.
   *
   * *Everything below is a draft* stood over two rows that both already land
   * somewhere and propose nothing, which is the environment describing a screen
   * it is not showing.
   */
  test('the mapping run says nothing about drafts where it proposes none', () => {
    const landed = attributes.filter(
      (attribute) => estateWith(EMPTY_SESSION).mappingProposal(attribute.id, AT) === null,
    )
    expect(landed.length).toBeGreaterThan(1)

    const { outcome } = work('pdm-functional-mapping', { attributes: landed.slice(0, 2).map((row) => row.id) })
    expect(outcome['pdm-functional-mapping']?.headline ?? '').not.toContain('draft')
  })

  /**
   * A LINE OF SOMEBODY'S LIST THAT NAMES NOTHING IS REPORTED, NOT DROPPED.
   *
   * §4's mode B keeping its own promise. A count in a sentence is not a report:
   * the line is a row about itself, because *nobody can tell whether that datum
   * is missing* is the finding rather than a tally.
   */
  test('a line of the list that names nothing here is a row of its own', () => {
    const { outcome } = work('intake-agent', {
      ...SUPPLIED['intake-agent'],
      list: ['what-the-desk-keeps.csv', 'days past due\nsomething this estate has never held'],
    })

    const rows = rowsOf(outcome, 'intake-agent')
    const unrecognised = rows.filter((row) => row.about?.startsWith('unrecognised-line:'))

    expect(unrecognised).toHaveLength(1)
    expect(unrecognised[0]?.says).toContain('something this estate has never held')
    expect(unrecognised[0]?.standing).toBe('uncited')
  })

  /**
   * A WORDING IN FORCE IS NOT SOMETHING TO APPROVE.
   *
   * The only thing the mapping agent proposes here is approval of a wording
   * that has been sitting on somebody's desk. A proposal beside a definition
   * the bank is already bound by would be asking for a decision that has been
   * taken.
   */
  test('a term in force carries nothing to approve and one still on a desk does', () => {
    const estate = estateWith(EMPTY_SESSION)
    const inForce = terms.find((term) => estate.approvedAsAt(term, AT))
    const waiting = terms.find((term) => !estate.approvedAsAt(term, AT))
    expect(inForce).toBeDefined()
    expect(waiting).toBeDefined()

    const { outcome } = work('frim-bldm-proposal', { terms: [inForce!.id, waiting!.id] })
    const rows = rowsOf(outcome, 'frim-bldm-proposal')

    expect(rows.find((row) => row.about === inForce!.id)?.proposal).toBeNull()
    expect(rows.find((row) => row.about === waiting!.id)?.proposal).not.toBeNull()
  })
})

/* ========================================================================= */
/*  THE BRIDGE IS WRITTEN ONCE                                               */
/* ========================================================================= */

/**
 * §8 calls a bridge one of the three places where the export **is** the thing
 * the process exists for, so two expressions of one bridge — two tables, two
 * residuals, two readings of what a cause is worth — would be this
 * environment's own failure on the artefact that leaves the room. The run of
 * its own and the situation therefore ask one question and return one answer;
 * what differs between the two doors is only what happens afterwards.
 */
describe('the bridge run and the situation beside it', () => {
  const ASKED = SUPPLIED['reconciliation-explanation']!

  test('asks the situation’s own questions rather than a copy of them', () => {
    expect(soloRunFor('reconciliation-explanation')!.runs.asks).toBe(situationRunFor('reconcile-two-reports')!.runs.asks)
  })

  test('returns the same bridge the situation returns', () => {
    const alone = work('reconciliation-explanation', ASKED)

    const chain = situationRunFor('reconcile-two-reports')!
    const estate = estateWith(EMPTY_SESSION)
    const together = chain.runs.run({
      answers: ASKED,
      known: chain.runs.knows?.prefill(estate.bankProfile()) ?? {},
      estate,
      period: AT,
      subject: null,
    })

    expect(rowsOf(alone.outcome, 'reconciliation-explanation')).toEqual(
      rowsOf(together, 'reconciliation-explanation'),
    )
  })

  /** And it stops there. The two agents that would have picked its parcel up are not in this run. */
  test('and nothing follows it', () => {
    const alone = work('reconciliation-explanation', ASKED)

    expect(Object.keys(alone.outcome)).toEqual(['reconciliation-explanation'])
    expect(alone.outcome['reconciliation-explanation']?.hands).toBeUndefined()
  })
})
