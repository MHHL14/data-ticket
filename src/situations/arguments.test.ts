import { estateWith } from '../derive/withSession'
import { EMPTY_SESSION, withBankProfileValue, withDecision, withDemand, type Session } from '../model/session'
import type { BankProfileFieldId } from '../model/bankProfile'
import type { FieldValue } from '../model/fields'
import { decide } from '../model/proposals'
import { CURRENT_PERIOD, inForceAsAt, periodLabel, periods, type Period } from '../model/periods'
import { library } from '../model/policyLibrary'
import { lineageNodeId } from '../model/nodeIds'
import { sources } from '../model/sources'
import { useCaseById, useCases } from '../model/useCases'
import { deliversIn, entityById } from '../model/entities'
import { dqRules, ruleById, rulesAsAt } from '../model/dqRules'
import { costOfLeavingOpen } from '../model/conservatism'
import { ISSUE_REGISTER_FIELDS, remediationAndEscalation } from '../model/issueRegister'
import { MANUAL_STEP_DOSSIER_FIELDS } from '../model/manualStepDossier'
import { chosen, chosenMany } from './shared'
import { ENDING_SAYS, toleranceFrom } from '../model/bridge'
import { bridgeFor, closeOf } from '../derive/reconciliationBridge'
import { attributes } from '../model/attributes'
import { unsourcedAttributes } from '../model/sources'
import { lookBackWindow, retrospection } from '../model/retrospection'
import { classify } from '../model/sourceChangeClass'
import type { ActionOutcome, ResultRow, Runnable } from '../model/actions'
import { situationRunFor } from './index'

/**
 * THE THREE ARGUMENTS THE CHANGE GROUP EXISTS TO MAKE.
 *
 * Everything else about these four situations is pinned by the sweeps in
 * `situations.test.ts` — that they run, that their agents are their chain, that
 * a count in a summary line counts the rows underneath it. What is here is
 * narrower and more important: the three claims somebody will make out loud in
 * a room, checked as behaviour rather than as copy.
 *
 * Each of them is a property of the *outcome* rather than of a sentence in it.
 * A test that read the wording would pass over a screen that said the right
 * thing and did the wrong one, which is the single failure this file exists to
 * make impossible.
 */

const AT = CURRENT_PERIOD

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

/**
 * THE SAME RUN, STOOD IN A DIFFERENT MONTH.
 *
 * The month a situation is asked about is the month every agent in it runs at —
 * the shell reads it off the one period field a declaration may carry — so a
 * claim about an old close has to be checked with the whole run standing there,
 * not with an old month in an answer and the agents still reading today.
 */
function workAt(situationId: string, answers: Record<string, string | string[]>, period: Period) {
  const run = situationRunFor(situationId)!
  const known = run.runs.knows?.prefill(estateWith(EMPTY_SESSION).bankProfile()) ?? {}

  return {
    run,
    outcome: run.runs.run({ answers, known, estate: estateWith(EMPTY_SESSION), period, subject: null }),
  }
}

function rowsOf(outcome: ActionOutcome, capabilityId: string): readonly ResultRow[] {
  return outcome[capabilityId]?.rows ?? []
}

/* ========================================================================= */
/*  ONE · A DEMAND THAT READS AN EXISTING TERM DIFFERENTLY SAYS SO, THERE     */
/* ========================================================================= */

/**
 * The payload of the whole first situation. Raise an internal steering report
 * under the internal steering clause — the reasonable thing for an internal
 * report to do — and a further reading of a term the bank already holds comes
 * into being. That fact arrives here, at intake, instead of arriving two years
 * later as two returns that will not tie.
 *
 * Four things have to be true of it and each is a separate failure. It has to
 * be **on the row that caused it**, because a finding at the bottom of a panel
 * is a finding nobody reads. It has to be **dated**, because *since March 2023*
 * is a far stronger statement than *these two disagree*. It has to **name the
 * reports that stop reconciling**, because that is what turns a definitional
 * argument into a number somebody has to explain. And it has to offer the
 * resolving action beside keeping your own, because a conflict a person can
 * only read is a conflict they will read and pass over.
 */
describe('a demand that reads an existing term another way', () => {
  const DEMAND: Record<string, string | string[]> = {
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
    /* Every clause the library holds, which is what a new reporting demand actually rests on. */
    basis: library.flatMap((document) => document.articles.map((article) => article.id)),
    inherits: '',
    outside: '',
    entities: ['mainbank', 'ics'],
    portfolios: [],
    from: AT,
    list: [],
  }

  /** The mapping agent's rows that came back carrying a conflict. */
  function conflicted(outcome: ActionOutcome): readonly ResultRow[] {
    return rowsOf(outcome, 'frim-bldm-proposal').filter((row) =>
      row.notes.some((note) => note.tone === 'conflict'),
    )
  }

  test('the demo demand raises at least one, or there is no argument to make', () => {
    const { outcome } = work('set-up-a-use-case', DEMAND)
    expect(conflicted(outcome).length).toBeGreaterThan(0)
  })

  test('it is raised on the row that caused it, by the agent that found it', () => {
    const { outcome } = work('set-up-a-use-case', DEMAND)

    for (const row of conflicted(outcome)) {
      expect(row.about).not.toBeUndefined()
      /* And the intake, which ran before anything was compared, does not claim the finding. */
      const intake = rowsOf(outcome, 'intake-agent').find((candidate) => candidate.about === row.about)
      expect(intake?.notes.some((note) => note.tone === 'conflict')).toBe(false)
    }
  })

  test('it is dated, with a month this record holds', () => {
    const { outcome } = work('set-up-a-use-case', DEMAND)

    for (const row of conflicted(outcome)) {
      const note = row.notes.find((entry) => entry.tone === 'conflict')!
      const dated = periods.filter((period) => `${note.says} ${note.detail ?? ''}`.includes(periodLabel(period)))
      expect(dated.length, 'the conflict carries no month at all').toBeGreaterThan(0)
    }
  })

  /**
   * The clause that makes it a finding rather than an opinion. A reader has to
   * be able to see *which* returns stop tying, by name, without opening
   * anything — and each of those names has to be a report this estate actually
   * holds rather than a plausible string.
   */
  test('it names the reports that stop reconciling', () => {
    const { outcome } = work('set-up-a-use-case', DEMAND)

    for (const row of conflicted(outcome)) {
      const note = row.notes.find((entry) => entry.tone === 'conflict')!
      expect(note.list ?? [], 'the conflict names no report at all').not.toEqual([])

      for (const named of note.list ?? []) {
        expect(
          useCases.map((useCase) => useCase.name),
          `${named.what} is not a report this estate holds`,
        ).toContain(named.what)
      }
    }
  })

  /**
   * §7'S OWN SENTENCE ABOUT EXCEPTIONS: *Follow COREP C 08* BESIDE *Keep mine*.
   *
   * Two actions, and the first of them is the one that resolves the conflict
   * rather than records it. A row that offered only *keep mine* would be
   * offering the visitor the conflict again under a different name.
   */
  test('it offers following the existing reading beside keeping your own', () => {
    const { outcome } = work('set-up-a-use-case', DEMAND)

    for (const row of conflicted(outcome)) {
      /* The shell draws an exception's buttons only where there is something to decide. */
      expect(row.proposal, 'a conflict with nothing to decide draws no buttons at all').not.toBeNull()
      expect(row.resolves ?? []).toHaveLength(2)

      const [follow, mine] = row.resolves!
      expect(follow!.label.toLowerCase()).toContain('follow')
      expect(follow!.takes).toBe('accept')
      expect(mine!.label.toLowerCase()).toContain('keep')
      expect(mine!.takes).toBe('reject')
      expect(mine!.records?.trim() ?? '').not.toBe('')
    }
  })

  /**
   * AND THE RESOLVING ACTION CHANGES WHAT THE AGENTS AFTER IT ARE HANDED.
   *
   * The difference between a decision and a note. Following the existing
   * reading is the resolution of the conflict, so what the mapping agent passes
   * on about that requirement has to stop saying the report applies a reading
   * of its own.
   */
  /**
   * AND IT LANDS ON A DESK, WHICH IS THE FIGURE A DECISION IN THIS ENVIRONMENT
   * MOVES.
   *
   * Nothing here writes to the lexicon — rung six of the ladder is empty — so
   * what accepting the proposal does is put the reading on the lexicon owner's
   * desk. A decision that moved the parcel text and nothing else would be the
   * environment asking for consent rather than for a judgement.
   */
  test('following the existing reading puts it on a desk', () => {
    const before = work('set-up-a-use-case', DEMAND)
    const row = conflicted(before.outcome)[0]!

    const settled = withDecision(before.session, decide(row.proposal!, 'accept', {}, AT))

    const onADesk = (session: Session) =>
      estateWith(session)
        .waitingOn(AT)
        .filter((waiting) => waiting.id === `handover:${row.proposal!.id}`)

    expect(onADesk(before.session)).toHaveLength(0)
    const landed = onADesk(settled)
    expect(landed).toHaveLength(1)
    expect(landed[0]!.waitingOn.toLowerCase()).toContain('lexicon owner')
  })

  /** And keeping your own reading hands nobody anything, which is what a rejection means everywhere here. */
  test('keeping your own reading hands nobody anything', () => {
    const before = work('set-up-a-use-case', DEMAND)
    const row = conflicted(before.outcome)[0]!

    const kept = withDecision(before.session, decide(row.proposal!, 'reject', { reason: 'It is our own measure.' }, AT))

    expect(
      estateWith(kept)
        .waitingOn(AT)
        .filter((waiting) => waiting.id === `handover:${row.proposal!.id}`),
    ).toHaveLength(0)
  })

  test('following the existing reading changes what is handed on', () => {
    const before = work('set-up-a-use-case', DEMAND)
    const row = conflicted(before.outcome)[0]!

    /*
      The same demand, not a second one. Raising it again would give it an id of
      its own and the decision would name a proposal on a report nobody was
      looking at — which is a fault in the test rather than in the chain, and one
      that would have read as the handover working.
    */
    const settled = withDecision(before.session, decide(row.proposal!, 'accept', {}, AT))
    const after = before.run.runs.run({
      answers: DEMAND,
      known: before.run.runs.knows!.prefill(estateWith(settled).bankProfile()),
      estate: estateWith(settled),
      period: AT,
      subject: before.subject,
    })

    const said = (outcome: ActionOutcome) =>
      outcome['frim-bldm-proposal']?.hands?.items.find((item) => item.id === row.about)?.says ?? {}

    expect(said(after)).not.toEqual(said(before.outcome))
  })
})

/* ========================================================================= */
/*  TWO · WHICH WAY A CHANGE APPLIES, AND HOW FAR BACK                       */
/* ========================================================================= */

/**
 * The rule itself is pinned in `model/retrospection.test.ts`. What is pinned
 * here is that the situation **applies** it: that the answer on screen is the
 * rule's answer, and that the window is never something the visitor supplied.
 */
describe('the change situation applies the prospective-or-retrospective test', () => {
  const A_REPORT = 'anacredit'
  const CRITICAL = attributes.filter((attribute) => attribute.cde && !attribute.orphan).slice(0, 2).map((a) => a.id)

  function changing(over: Record<string, string | string[]> = {}) {
    return work('change-a-use-case', {
      useCase: A_REPORT,
      trigger: 'internal',
      from: AT,
      added: CRITICAL,
      dropped: [],
      arises: 'changed-input',
      interpretations: [],
      ...over,
    })
  }

  test('the answer on screen is the rule’s answer, on every branch of the test', () => {
    for (const arising of ['changed-input', 'error', 'q-and-a-earlier-wrong', 'unsure'] as const) {
      const { outcome } = changing({ arises: arising })
      const said = `${outcome['intake-agent']?.found ?? ''} ${outcome['intake-agent']?.headline ?? ''}`
      const rule = retrospection({ arising, cadence: useCaseById(A_REPORT).cadence, from: AT, period: AT })

      expect(said.toLowerCase(), `the ${arising} branch`).toContain(
        rule.direction === 'retrospective' ? 'back' : 'forward',
      )
    }
  })

  /**
   * THE WINDOW COMES OFF THE FREQUENCY, WHICH IS THE WHOLE ARGUMENT.
   *
   * AnaCredit is filed monthly, so an error reaches back at least six months
   * and to the previous year-end — and the figure on screen is that one and not
   * a rounder one somebody preferred.
   */
  test('the look-back window is the one the reporting frequency gives', () => {
    const { outcome } = changing({ arises: 'error' })
    const window = lookBackWindow(useCaseById(A_REPORT).cadence, AT, AT)

    expect(outcome['intake-agent']?.headline ?? '').toContain(periodLabel(window.earliest!))
    expect(outcome['intake-agent']?.headline ?? '').toContain(String(window.reportingPeriods))
  })

  /**
   * A report filed quarterly reaches back four quarters, and the same answers
   * give it a different window from the monthly one beside it.
   *
   * Asserted on the phrase rather than on the digit: *contains a 4* is
   * satisfied by any month in 2024, which is the shape of assertion that passes
   * for a year and then passes through the defect it was written for.
   */
  test('a differently filed report gets a different window from the same answers', () => {
    const monthly = changing({ arises: 'error' }).outcome['intake-agent']?.headline ?? ''
    const quarterly = changing({ arises: 'error', useCase: 'corep-credit' }).outcome['intake-agent']?.headline ?? ''

    expect(useCaseById('corep-credit').cadence).toBe('Quarterly')
    expect(quarterly).not.toBe(monthly)
    expect(quarterly).toContain('4 reporting periods')
    expect(monthly).not.toContain('4 reporting periods')
  })

  /**
   * AND NOTHING THE VISITOR SUPPLIES IS A WINDOW.
   *
   * The failure this replaces is a box somebody types *12* into. Nowhere in
   * this situation's questions is there a field a person could answer with a
   * number of periods.
   */
  test('nothing on the form asks how far back to go', () => {
    const run = situationRunFor('change-a-use-case')!

    for (const question of run.runs.asks) {
      for (const field of question.fields) {
        expect(field.kind, `${field.id} takes a figure`).not.toBe('number')
      }
    }
  })

  /**
   * AND THE DELTA'S OWN COUNTS COUNT THE ROWS UNDER THEM.
   *
   * The three halves of a delta are three lists concatenated into one table,
   * and a requirement that is both newly asked for and — through its term —
   * something to look at again belongs to exactly one of them: newly asked for
   * wins, because that is what the person just did. The line above the table
   * was counting the derivation's list instead of the table's, so it said *10
   * to re-examine* over eight rows.
   */
  test('the delta’s summary counts the rows it draws', () => {
    const { outcome } = changing()
    const said = outcome['intake-agent']?.found ?? ''
    const rows = rowsOf(outcome, 'intake-agent')

    const drawn = (cell: string) => rows.filter((row) => row.cells?.[0] === cell).length

    for (const [phrase, cell] of [
      ['to re-examine', 'To be looked at again'],
      ['newly asked for', 'Newly asked for'],
    ] as const) {
      const claimed = new RegExp(`(\\d+) ${phrase}`).exec(said)
      if (claimed === null) {
        expect(drawn(cell), `the line says nothing about ${phrase} and ${drawn(cell)} rows are`).toBe(0)
        continue
      }
      expect(Number(claimed[1]), `“${claimed[0]}” against the rows drawn`).toBe(drawn(cell))
    }
  })

  /**
   * THE TRIGGER HAS TO DECIDE SOMETHING, OR IT IS A DROPDOWN THAT RECORDS A
   * MOOD.
   *
   * §6.2 says it decides which agents run, and in this chain that turned out to
   * be settled by something stronger — what the delta actually asks for. What
   * only the trigger can know is whether the two framework versions are about
   * anything: under any of the other three they are two boxes about nothing.
   */
  test('the two framework versions are only asked about where a new version set the change off', () => {
    const versions = { versionFrom: '3.2', versionTo: '3.3' }

    const onAVersion = changing({ trigger: 'framework-version', ...versions })
    const onSomethingElse = changing({ trigger: 'internal', ...versions })

    expect(onAVersion.outcome['intake-agent']?.headline ?? '').toContain('3.3')
    expect(onSomethingElse.outcome['intake-agent']?.headline ?? '').not.toContain('3.3')
  })

  /** And where it is a version change, the environment says the diff is not something it can compute. */
  test('it says the difference between two framework versions is published nowhere', () => {
    const said = changing({ trigger: 'framework-version', versionFrom: '3.2', versionTo: '3.3' }).outcome[
      'intake-agent'
    ]?.headline ?? ''

    expect(said.toLowerCase()).toContain('published nowhere')
    expect(said.toLowerCase()).toContain('this estate holds neither')
  })

  test('a forward-looking change restates nothing, and says so without a window', () => {
    const { outcome } = changing({ arises: 'changed-input' })
    const headline = outcome['intake-agent']?.headline ?? ''

    expect(headline.toLowerCase()).toContain('forward')
    expect(headline.toLowerCase()).not.toContain('restat')
  })
})

/* ========================================================================= */
/*  THREE · THE CLASS DRIVES THE TIER                                        */
/* ========================================================================= */

/**
 * The rule is pinned in `model/sourceChangeClass.test.ts`. What is pinned here
 * is that the situation reads it — that changing the class changes the answer,
 * that a change cut into slices is refused on the screen and not merely in a
 * function, and that doubt resolves upward where a person can see it.
 */
describe('the source-change situation reads the classification', () => {
  const A_SOURCE = lineageNodeId('source', sources[0]!.id)

  function impacting(over: Record<string, string | string[]> = {}) {
    return work('define-source-impact', {
      origin: A_SOURCE,
      class: 'another-source',
      from: AT,
      doubt: 'certain',
      part: 'whole',
      ...over,
    })
  }

  /** The block the classification lands in: the agent that walks the graph from the register. */
  const IMPACT = 'impact-of-sourcing-change'

  test('the class changes the answer rather than only the wording of the question', () => {
    const material = impacting({ class: 'another-source' }).outcome[IMPACT]?.headline ?? ''
    const lighter = impacting({ class: 'more-or-fresher' }).outcome[IMPACT]?.headline ?? ''
    const timing = impacting({ class: 'timing' }).outcome[IMPACT]?.headline ?? ''
    const retiring = impacting({ class: 'retire' }).outcome[IMPACT]?.headline ?? ''

    expect(new Set([material, lighter, timing, retiring]).size).toBe(4)

    /*
      Written out rather than taken from `classify`, which is the thing this is
      checking. A test whose expected value comes from the code under test
      passes whatever that code says, which is the one property an assertion may
      not have.
    */
    expect(material).toContain('Material')
    expect(lighter).toContain('A notification')
    expect(timing).toContain('A property of the service agreement')
    expect(retiring).toContain('An exit')
  })

  /** No impact assessment at all — it is a property of the service agreement. */
  test('a timing change says it owes no impact assessment', () => {
    const timing = impacting({ class: 'timing' }).outcome[IMPACT]?.headline ?? ''
    expect(timing.toLowerCase()).toContain('no impact assessment')
  })

  test('splitting a change to duck the threshold is refused on the screen', () => {
    const { outcome } = impacting({ class: 'more-or-fresher', part: 'part' })
    const said = `${outcome[IMPACT]?.found ?? ''} ${outcome[IMPACT]?.headline ?? ''}`.toLowerCase()

    expect(said).toContain('smaller pieces')
    /* And it is refused rather than classified: the lighter tier is not offered as the answer. */
    expect(said).not.toContain('a notification')
  })

  test('doubt resolves upward, and says that it did', () => {
    const { outcome } = impacting({ class: 'more-or-fresher', doubt: 'unsure' })
    const said = `${outcome[IMPACT]?.headline ?? ''}`.toLowerCase()

    expect(said).toContain('doubt')
    expect(said).toContain('material')
  })

  /** Four eyes, including on the class that owes nothing else. */
  test('every classification is signed by two people, including the one that owes no assessment', () => {
    for (const which of ['another-source', 'more-or-fresher', 'schema', 'timing', 'retire']) {
      const { outcome } = impacting({ class: which })
      const said = `${outcome[IMPACT]?.headline ?? ''}`.toLowerCase()
      expect(said, `${which} is signed by nobody`).toContain('four-eyes')
    }
  })

  /**
   * A SHORTER WALK IS A SHORTER ANSWER AND HAS TO SAY SO.
   *
   * Direct consumers is the answer somebody wants in five minutes and
   * everything downstream is the one a material change needs. The failure this
   * pins is the quiet one: the shorter walk coming back with fewer steps, fewer
   * consumers and fewer breaks, with nothing on the row or above it to say that
   * every one of those counts is a count of what it reached.
   */
  test('a walk stopped at the direct consumers says so, on the row and above the table', () => {
    const shallow = impacting({ depth: 'direct' })
    const deep = impacting({ depth: 'all' })

    const steps = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'lineage-qa').reduce((total, row) => total + Number.parseInt(row.cells?.[0] ?? '0', 10), 0)

    expect(steps(shallow.outcome)).toBeLessThan(steps(deep.outcome))
    expect(shallow.outcome['lineage-qa']?.headline ?? '').toContain('stopped at the direct consumers')
    expect(deep.outcome['lineage-qa']?.headline).toBeUndefined()

    /*
      Not every row: a path with one step in it ended rather than stopped, and
      the walk is careful about that difference. What must hold is that a row
      whose count was cut says so, and that no row says so where nothing was.
    */
    const marked = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'lineage-qa').filter((row) => (row.cells?.[0] ?? '').includes('stopped')).length

    expect(marked(shallow.outcome)).toBeGreaterThan(0)
    expect(marked(deep.outcome)).toBe(0)
  })

  /**
   * AND THE ENVIRONMENT SAYS WHERE THE RULES ARE SILENT.
   *
   * There is no quantitative threshold anywhere in data regulation and no
   * notice period for warning a consumer. Both silences are §9's, and showing
   * them is more honest than filling them in.
   */
  test('it says that no quantitative threshold exists rather than supplying one', () => {
    const { outcome } = impacting()
    const said = `${outcome[IMPACT]?.headline ?? ''}`.toLowerCase()
    expect(said).toContain('no quantitative threshold')
  })
})

/* ========================================================================= */
/*  THE TWO LIMITS §6.1 PUTS ON THE AGENTS THEMSELVES                        */
/* ========================================================================= */

/**
 * Both are questions about what the agents may do rather than about the demand,
 * and both are pre-filled — which is exactly the shape of field that gets added
 * to a form, never read, and quietly believed in. So each is checked the only
 * way that means anything: change it and a figure moves.
 */
describe('how far the agents may look, and how long a series they need', () => {
  const DEMAND: Record<string, string | string[]> = {
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
    basis: library.flatMap((document) => document.articles.map((article) => article.id)),
    inherits: '',
    outside: '',
    entities: ['mainbank', 'ics'],
    portfolios: [],
    from: AT,
    list: [],
  }

  test('a domain left out is a domain the mapping agent says it did not search', () => {
    const everywhere = work('set-up-a-use-case', { ...DEMAND, domains: ['credits', 'consumer', 'markets', 'accounting'] })
    const narrowed = work('set-up-a-use-case', { ...DEMAND, domains: ['credits'] })

    const notLookedFor = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'frim-bldm-proposal').filter((row) => row.cells?.[0] === 'not looked for').length

    expect(notLookedFor(everywhere.outcome)).toBe(0)
    expect(notLookedFor(narrowed.outcome)).toBeGreaterThan(0)
  })

  /**
   * *Set it to sixty months and two entities fall away.* Here it is stronger
   * than that: this record opens fifty-four months ago, so five years cannot be
   * answered for by anybody — and the environment says the shortfall is the
   * record's rather than the entity's.
   */
  test('a longer history requirement leaves rows that need somebody where a shorter one does not', () => {
    const ordinary = work('set-up-a-use-case', { ...DEMAND, history: '24' })
    const long = work('set-up-a-use-case', { ...DEMAND, history: '60' })

    /*
      The standing rather than the presence of a note. A row that cannot be
      answered for the length of series this report needs is a row that needs a
      person, and counting notes would go on passing if the note stopped
      changing what the row is waiting for.
    */
    const needingSomebody = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'availability-readiness').filter((row) => row.standing === 'decide').length

    expect(needingSomebody(long.outcome)).toBeGreaterThan(needingSomebody(ordinary.outcome))
    expect(long.outcome['availability-readiness']?.headline ?? '').toContain('60 months of history')
    expect(ordinary.outcome['availability-readiness']?.headline ?? '').not.toContain('months of history')
  })
})

/* ========================================================================= */
/*  WHAT WOULD COUNT AS SOURCED                                              */
/* ========================================================================= */

/**
 * §6.3 gives the gap chain three questions of its own, and every one of them is
 * the kind that gets added to a form and never read. What each has to do is
 * change what comes back: the two floors decide what may be *called* sourced,
 * and the proxy answer decides what there is to look for where nothing holds
 * the datum at all.
 */
describe('the floors decide what counts as sourced', () => {
  /*
    Six the estate holds, and among them one nothing is registered as the record
    for — because the proxy question is only about those, and a fixture of six
    fully-registered data would have made it look like a field that changes
    nothing.
  */
  const HELD = [
    ...unsourcedAttributes().slice(0, 2).map((attribute) => attribute.id),
    ...attributes.filter((attribute) => !attribute.orphan).slice(0, 4).map((attribute) => attribute.id),
  ]

  function sourcing(over: Record<string, string | string[]> = {}) {
    return work('source-a-data-gap', {
      attributes: HELD,
      from: AT,
      entities: [],
      history: '24',
      quality: 'any',
      proxy: 'no',
      ...over,
    })
  }

  /** What availability handed on, which is the whole of what the next agent works on. */
  function passedOn(outcome: ActionOutcome): number {
    return outcome['availability-readiness']?.hands?.items.length ?? 0
  }

  test('a minimum quality nobody meets turns answers into gaps', () => {
    expect(passedOn(sourcing({ quality: '95' }).outcome)).toBeGreaterThan(passedOn(sourcing().outcome))
  })

  test('a history requirement longer than the record does the same', () => {
    expect(passedOn(sourcing({ history: '60' }).outcome)).toBeGreaterThan(passedOn(sourcing().outcome))
  })

  test('and the datum that falls short says it arrives, rather than that it does not', () => {
    const short = rowsOf(sourcing({ history: '60' }).outcome, 'availability-readiness').find(
      (row) => row.notes.length > 0,
    )!

    expect(short.notes[0]!.says.toLowerCase()).toContain('arrives')
    expect(short.notes[0]!.detail ?? '').toContain('60')
  })

  test('the proxy answer changes what the golden source agent says about a datum nothing holds', () => {
    const without = sourcing({ quality: '95' }).outcome['golden-source']?.headline ?? ''
    const with_ = sourcing({ quality: '95', proxy: 'yes' }).outcome['golden-source']?.headline ?? ''

    expect(with_).not.toBe(without)
  })

  /** §6.3 · the grounds on screen are owners, definitions and lineage — never a golden source the supervisor demands. */
  test('nothing in it claims the supervisor requires a golden source', () => {
    const block = sourcing({ quality: '95' }).outcome['golden-source']
    const said = `${block?.found ?? ''} ${block?.headline ?? ''} ${(block?.rows ?? []).map((row) => row.says).join(' ')}`

    expect(said.toLowerCase()).not.toMatch(/(supervisor|regulator)[^.]{0,40}(requires|demands)/)
    expect(said.toLowerCase()).toContain('owners, uniform definitions')
  })

  test('naming a supplier narrows the population the store is asked about', () => {
    const everywhere = sourcing().outcome['availability-readiness']
    const one = sourcing({ entities: ['mainbank'] }).outcome['availability-readiness']

    expect(one?.headline).not.toBe(everywhere?.headline)
  })
})

/* ========================================================================= */
/*  AND THE SIX REGISTERED FACTS MOVE FIGURES                                */
/* ========================================================================= */

/**
 * Four of the eight are this task's: the accounting framework, the derogations,
 * the thresholds and the criticality rating. Each of them arrives with a
 * sentence naming the agent that cannot work without it, and until now no chain
 * read any of them — which made the block the design calls its best argument a
 * block that changed nothing.
 *
 * What is checked is the only thing worth checking: **change the registered
 * answer and a figure moves**. Not that the answer is printed back.
 */
describe('what only this bank knows moves a figure', () => {
  const DEMAND: Record<string, string | string[]> = {
    name: 'Internal credit risk MI — concentration and early warning',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Loan by loan',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
    basis: library.flatMap((document) => document.articles.map((article) => article.id)),
    inherits: '',
    outside: '',
    entities: ['mainbank', 'ics'],
    portfolios: [],
    from: AT,
    list: [],
  }

  /**
   * The same run with one of the eight answered differently, set the way a
   * visitor sets it — through the session's own writer, which checks the value
   * against its field. A correction assembled by hand would be dropped in
   * silence by `profileWith` if it did not fit, and the test would then be
   * comparing two identical runs and passing.
   */
  function withProfile(field: BankProfileFieldId, value: FieldValue) {
    const session = withBankProfileValue(EMPTY_SESSION, field, value)
    expect(estateWith(session).bankProfile()[field], `${field} was not taken`).toEqual(value)
    return work('set-up-a-use-case', DEMAND, session)
  }

  /**
   * AND THE LINE READS AS ENGLISH AT ONE AS IT DOES AT THREE.
   *
   * The sweep in `situations.test.ts` only ever sees the counts the demo
   * fixture happens to produce, and this clause reaches one only on a demand
   * narrow enough that nobody would write a fixture for it. One article that
   * settles exactly one accounting measure is that demand.
   */
  test('the framework clause reads correctly where exactly one term is measured on one', () => {
    const narrow = work('set-up-a-use-case', {
      ...DEMAND,
      wording: 'The carrying amount before any loss allowance.',
      basis: ['statistical-credit-reporting:art-11'],
    })

    const headline = narrow.outcome['frim-bldm-proposal']?.headline ?? ''
    expect(headline).toMatch(/\b1 of \d+ terms is measured\b/)
    expect(headline).not.toMatch(/\b1 of \d+ terms are\b/)
  })

  test('the accounting framework changes what the mapping agent says about the terms it proposes', () => {
    const ifrs = withProfile('accounting-framework', { kind: 'choice', option: 'ifrs-endorsed' })
    const gaap = withProfile('accounting-framework', { kind: 'choice', option: 'ngaap-banking' })

    expect(gaap.outcome['frim-bldm-proposal']?.headline).not.toBe(ifrs.outcome['frim-bldm-proposal']?.headline)
  })

  /**
   * THE ONE OF THE FOUR THAT MOVES NO COVERAGE FIGURE, AND SAYS SO.
   *
   * A derogation takes exposures out of the population, and choosing one means
   * choosing out of a structured policy index nobody has built — so what
   * arrives is a sentence with no clause behind it, and there is nothing to
   * resolve to a set of exposures. What is pinned here is therefore both
   * halves: the count is the count registered, and the environment states
   * plainly that nothing below narrows by it. A test asserting only that two
   * headlines differ would pass for ever if the derogations were dropped from
   * every count and left in the sentence.
   */
  test('the derogations are counted, and the environment says they narrow nothing below', () => {
    const one = withProfile('derogations', {
      kind: 'choices',
      options: ['Waiver applied to intragroup exposures inside the perimeter'],
    })
    const none = withProfile('derogations', { kind: 'choices', options: [] })

    const said = (outcome: ActionOutcome) => outcome['availability-readiness']?.headline ?? ''

    expect(said(one.outcome)).toContain('1 derogation that carries no clause')
    expect(said(one.outcome)).toContain('nothing below takes it out of the population')
    expect(said(none.outcome)).toContain('no derogation narrowing it')
    expect(said(none.outcome)).not.toContain('no clause')
  })

  /** And every degree is counted over the whole population, whatever is registered — which is the honest half. */
  test('and every seven-degree answer is the same with them and without them', () => {
    const two = withProfile('derogations', {
      kind: 'choices',
      options: ['Waiver applied to intragroup exposures inside the perimeter', 'A second one'],
    })
    const none = withProfile('derogations', { kind: 'choices', options: [] })

    const degrees = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'availability-readiness').map((row) => `${row.about}:${row.cells?.[0]}`)

    expect(degrees(two.outcome)).toEqual(degrees(none.outcome))
  })

  test('the level the threshold is read at changes what the quality generator asks for', () => {
    const debtor = withProfile('thresholds', { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-debtor' })
    const instrument = withProfile('thresholds', {
      kind: 'measure',
      amount: 25_000,
      unit: 'EUR',
      basis: 'per-instrument',
    })

    expect(debtor.outcome['control-quality-requirements']?.headline).not.toBe(
      instrument.outcome['control-quality-requirements']?.headline,
    )
  })

  test('the criticality rating changes how many rows the control regime stands over', () => {
    const important = withProfile('criticality', { kind: 'choice', option: 'important' })
    const critical = withProfile('criticality', { kind: 'choice', option: 'critical' })

    const rated = (outcome: ActionOutcome) =>
      rowsOf(outcome, 'control-quality-requirements').filter((row) => row.cells?.[0] === 'Critical').length

    expect(rated(critical.outcome)).toBeGreaterThan(rated(important.outcome))
  })

  /** And none of it is computed: every one of the four is read, never derived. */
  test('nothing computes the criticality rating', () => {
    const run = situationRunFor('set-up-a-use-case')!
    const criticality = run.runs.knows!.fields.find((field) => field.id === 'criticality')!

    expect(criticality.warning ?? '').toContain('No formula')
  })
})

/* ========================================================================= */
/*  FIVE · THE CHECKS A CLOSE IS READ ON ARE THE CHECKS THAT STOOD AT IT     */
/* ========================================================================= */

/**
 * §6.5's first hard claim, and the one that is invisible until somebody asks
 * about an old month. Applying today's rule set to January 2023 does not give a
 * stale picture, it gives an **untrue** one: rules were written over time, and
 * a month judged against checks nobody had written yet fails against a standard
 * that did not exist. Everything here is about an old close, because at the
 * latest close the claim is true and unfalsifiable.
 */
describe('an old close is read on the rules that stood at it', () => {
  /** Far enough back that a third of the book's checks had not been written. */
  const OLD = '2023-01' as Period

  const ALL = { period: OLD, floor: 'all' }

  test('the rule set of an old close is genuinely smaller than the book', () => {
    expect(rulesAsAt(OLD).length).toBeLessThan(dqRules.length)
  })

  test('the block says which rule set it read, and how many it left out', () => {
    const { outcome } = workAt('perform-a-quality-check', ALL, OLD)
    const headline = outcome['dq-monitoring']?.headline ?? ''

    expect(headline).toContain(`${rulesAsAt(OLD).length} checks in force`)
    expect(headline).toContain(`${dqRules.length - rulesAsAt(OLD).length} written since`)
  })

  /**
   * And the property the sentence is standing in for. Not one row anywhere in
   * the answer may rest on a check that had not been written at that close —
   * including the rows about entities that were not there, which is where a
   * careless author reaches for the whole book because there is no run to read.
   */
  test('no row at an old close rests on a check written after it', () => {
    const { outcome } = workAt('perform-a-quality-check', ALL, OLD)
    const named = rowsOf(outcome, 'dq-monitoring')
      .map((row) => (row.about ?? '').split('|')[1] ?? '')
      .filter((ruleId) => ruleId !== '')

    expect(named.length).toBeGreaterThan(0)
    for (const ruleId of named) {
      expect(inForceAsAt(ruleById(ruleId).inForceFrom, OLD), ruleId).toBe(true)
    }
  })
})

/* ========================================================================= */
/*  SIX · A BOOK THAT WAS NOT THERE DID NOT FAIL                             */
/* ========================================================================= */

/**
 * The second of §6.5's hard claims, and the one that puts invented failure in
 * front of a reader when it is got wrong. An entity that was not delivering at
 * a close did not fail its checks — it did not run them — and reporting it as
 * missing is the difference between a finding and a slander.
 */
describe('an entity that was not delivering reports not run, never failed', () => {
  const OLD = '2023-01' as Period

  /** The entities inside the registered perimeter that had not onboarded by then. */
  function absentAt(period: Period): string[] {
    const perimeter = chosenMany(
      situationRunFor('perform-a-quality-check')!.runs.knows!.prefill(estateWith(EMPTY_SESSION).bankProfile()),
      'legal-entities',
    )
    return perimeter.filter((entityId) => !deliversIn(entityById(entityId), period))
  }

  test('the record has an entity inside the perimeter that was not delivering then', () => {
    expect(absentAt(OLD).length).toBeGreaterThan(0)
    expect(absentAt(AT)).toHaveLength(0)
  })

  test('it gets rows of its own, and not one of them says anything deviated', () => {
    const { outcome } = workAt('perform-a-quality-check', { period: OLD, floor: 'all' }, OLD)
    const rows = rowsOf(outcome, 'dq-monitoring')

    for (const entityId of absentAt(OLD)) {
      const mine = rows.filter((row) => (row.about ?? '').endsWith(`|${entityId}`))

      expect(mine.length, entityId).toBeGreaterThan(0)
      for (const row of mine) {
        expect(row.cells?.[0], `${entityId} · ${row.id}`).toBe('it did not run')
        expect(row.proposal, `${entityId} · ${row.id}`).toBeNull()
      }
    }
  })

  /**
   * AND THE COUNT AT THE TOP CARRIES IT WHATEVER THE FLOOR IS SET TO.
   *
   * The floor decides what is drawn, never what is true. A reader looking only
   * at deviations still has to be told that a book they registered was not
   * there, or the pass rate above the table is a pass rate of a smaller bank
   * than the one they asked about.
   */
  test('the sentence above the table counts them as not run at either floor', () => {
    const shown = workAt('perform-a-quality-check', { period: OLD, floor: 'all' }, OLD)
    const hidden = workAt('perform-a-quality-check', { period: OLD, floor: 'errors' }, OLD)

    /*
      Both clauses, added. A check can fail to run because the book was not
      there or because no register delivers what it reads, and those are two
      different findings with two different fixes — so the sentence carries two
      counts and this reads them both rather than a total neither of them is.
    */
    const notRun = (outcome: ActionOutcome) =>
      Number(/(\d+) could not run at all/.exec(outcome['dq-monitoring']?.headline ?? '')?.[1] ?? '-1')

    /*
      The whole rule set of that close, per book that was not there, on top of
      what the estate's own runs report for the books that were. Asserted as
      that sum rather than as "more than none", because the failure this test
      exists to catch is the absent books being left out of the count while
      still being drawn as rows underneath it.
    */
    const estate = estateWith(EMPTY_SESSION)
    const perimeter = chosenMany(
      situationRunFor('perform-a-quality-check')!.runs.knows!.prefill(estate.bankProfile()),
      'legal-entities',
    )
    const fromTheRuns = perimeter
      .filter((entityId) => deliversIn(entityById(entityId), OLD))
      .reduce((total, entityId) => total + estate.qualityForEntity(entityId, OLD).notRun, 0)

    const absent = absentAt(OLD).length * rulesAsAt(OLD).length

    expect(notRun(shown.outcome)).toBe(fromTheRuns + absent)
    /*
      And the total is split by the two things it is a total of. A check at a
      book that was not there and a check at a book that was, on a datum no
      register delivers, are two findings with two different fixes — and the
      second is the whole of the figure at the latest close, under a sentence
      that used to name only the first.
    */
    expect(shown.outcome['dq-monitoring']?.headline).toContain(`${absent} because a book was not there`)
    expect(shown.outcome['dq-monitoring']?.headline).toContain(
      `${fromTheRuns} because no register delivers`,
    )
    expect(notRun(hidden.outcome)).toBe(notRun(shown.outcome))
    expect(rowsOf(hidden.outcome, 'dq-monitoring').length).toBeLessThan(
      rowsOf(shown.outcome, 'dq-monitoring').length,
    )
  })

  /**
   * AND WHERE THE PERIMETER IS EMPTY THE SCREEN SAYS WHOSE FIGURES THESE ARE.
   *
   * The quality situation widens back to the whole estate where nothing is
   * registered and the reconciliation deliberately does not, which is one
   * registered fact read two ways. Both readings are defensible for what they
   * are counting — a month's checks either ran or they did not; a coverage
   * figure is an answer about a population — and what is not defensible is a
   * visitor being told about a bank they did not describe without being told.
   */
  test('with no perimeter registered, the sentence says the figures are the whole estate’s', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'legal-entities', { kind: 'choices', options: [] })
    const run = situationRunFor('perform-a-quality-check')!

    const said = (start: typeof EMPTY_SESSION) =>
      run.runs.run({
        answers: { period: AT, floor: 'errors' },
        known: run.runs.knows!.prefill(estateWith(start).bankProfile()),
        estate: estateWith(start),
        period: AT,
        subject: null,
      })['dq-monitoring']?.headline ?? ''

    expect(said(session)).toContain('You have registered no perimeter')
    expect(said(EMPTY_SESSION)).not.toContain('You have registered no perimeter')
  })

  /**
   * AND THE TWO AGENTS BEHIND IT COUNT OVER THE SAME POPULATION.
   *
   * The generator and the lineage agent each stand down saying what the close
   * did, and each said it out of the whole estate while the block above them
   * counted over the registered perimeter. Over a perimeter of one book that
   * had not onboarded, the monitoring block said nothing ran and the two under
   * it said two hundred and fourteen checks ran and every one of them passed —
   * a figure about a bank nobody asked about, and a clean month that did not
   * happen anywhere.
   */
  test('an agent standing down counts over the perimeter the run is about', () => {
    const OLD = '2023-01' as Period
    const session = withBankProfileValue(EMPTY_SESSION, 'legal-entities', {
      kind: 'choices',
      options: ['aahg'],
    })
    const run = situationRunFor('perform-a-quality-check')!

    const outcome = run.runs.run({
      answers: { period: OLD, floor: 'all' },
      known: run.runs.knows!.prefill(estateWith(session).bankProfile()),
      estate: estateWith(session),
      period: OLD,
      subject: null,
    })

    expect(outcome['dq-monitoring']?.headline).toContain('Nothing ran at Jan 2023')

    for (const key of ['control-quality-requirements', 'lineage-qa']) {
      expect(outcome[key]?.waiting, key).toContain('nothing ran at Jan 2023 over the perimeter you registered')
      expect(outcome[key]?.waiting, key).not.toContain('passed')
    }
  })
})

/* ========================================================================= */
/*  SEVEN · A DEVIATION GETS A DECISION, AND LEAVING IT OPEN COSTS CAPITAL   */
/* ========================================================================= */

describe('what a deviation asks of somebody, and what leaving it costs', () => {
  function deviationRows() {
    const { outcome } = work('perform-a-quality-check', { period: AT, floor: 'errors' })
    return rowsOf(outcome, 'dq-monitoring').filter((row) => (row.about ?? '').startsWith('fell|'))
  }

  test('every deviation carries the three decisions §6.5 names, in its own words', () => {
    const rows = deviationRows()
    expect(rows.length).toBeGreaterThan(0)

    for (const row of rows) {
      expect(row.proposal, row.id).not.toBeNull()
      expect(row.proposal!.wording?.accept).toBe('Correct it')
      expect(row.proposal!.wording?.adjust).toBe('Re-request the delivery')
      expect(row.proposal!.wording?.reject).toBe('Accept it, with a reason')
    }
  })

  /**
   * THE SENTENCE NO QUALITY DASHBOARD IN THIS TRADE CARRIES.
   *
   * An open item is to be addressed in the risk quantification by an additional
   * margin of conservatism. It costs capital, not an afternoon — and the claim
   * is only a claim if the environment can say which quantification it lands
   * in, which is a fact about what is downstream of that particular datum.
   */
  test('an unresolved deviation says what it costs, and names where the margin lands', () => {
    const rows = deviationRows()
    const deviations = estateWith(EMPTY_SESSION).openDeviations(AT)

    let named = 0

    for (const row of rows) {
      const [, ruleId = '', entityId = ''] = (row.about ?? '').split('|')
      const deviation = deviations.find((one) => one.ruleId === ruleId && one.entityId === entityId)!
      const cost = costOfLeavingOpen(deviation.consumers, deviation.takingAnExtract)

      const note = row.notes.find((one) => one.says.includes('margin of conservatism'))
      expect(note, row.id).toBeDefined()
      /* One line in the row; the argument behind the click. */
      expect(note!.says.length, row.id).toBeLessThan(120)

      for (const useCaseId of cost.quantifications) {
        expect(note!.detail ?? '', row.id).toContain(useCaseById(useCaseId).name)
      }
      if (cost.quantifications.length > 0) named += 1
    }

    /* And it is not one fixed sentence: at least one of them lands somewhere. */
    expect(named).toBeGreaterThan(0)
  })

  /** And it never claims to know how large that margin should be. */
  test('nothing anywhere sizes the margin', () => {
    for (const row of deviationRows()) {
      const note = row.notes.find((one) => one.says.includes('margin of conservatism'))!
      expect(note.detail ?? '', row.id).toContain('no capital model')
    }
  })
})

/* ========================================================================= */
/*  EIGHT · A RECONCILIATION COMES BACK AS A BRIDGE, NOT AS A YES OR A NO    */
/* ========================================================================= */

/**
 * §6.6's whole argument. The standard defines reconciling as *comparing items
 * or outcomes and explaining the differences*, so an intake asking *do they
 * tie* has asked a question whose answer helps nobody. The one with an answer
 * is *can you name and quantify every cause* — and what comes back is a named,
 * quantified bridge with a residual.
 *
 * A monthly return against an annual one, because two returns filed on the same
 * cadence are struck on the same close and there is nothing for a bridge to be
 * about.
 */
describe('a reconciliation comes back as a bridge with a residual', () => {
  const MONTHLY = 'anacredit'
  const ANNUAL = 'stress-test'

  /** The three axes the registers can put a figure against. */
  const COUNTED = ['reference-date', 'reporting-unit', 'population']

  function reconcile(over: Record<string, string | string[]> = {}) {
    return work('reconcile-two-reports', { left: MONTHLY, right: ANNUAL, period: AT, ...over })
  }

  function bridgeRows(over: Record<string, string | string[]> = {}) {
    return rowsOf(reconcile(over).outcome, 'reconciliation-explanation')
  }

  /** A number as the bridge prints one, back out of the cell it was printed in. */
  function figure(cell: string): number {
    const found = /-?[\d,]+/.exec(cell)
    return found === null ? 0 : Number(found[0].replace(/,/g, ''))
  }

  /** The same run with this bank's declared precision set the way a visitor sets it. */
  function atPrecision(precision: string, causes: readonly string[]) {
    const session = withBankProfileValue(EMPTY_SESSION, 'declared-precision', {
      kind: 'choice',
      option: precision,
    })
    const run = situationRunFor('reconcile-two-reports')!

    return run.runs.run({
      answers: { left: MONTHLY, right: ANNUAL, period: AT, causes: [...causes] },
      known: run.runs.knows!.prefill(estateWith(session).bankProfile()),
      estate: estateWith(session),
      period: AT,
      subject: null,
    })['reconciliation-explanation']!
  }

  test('there is something to reconcile, and the two are struck on different closes', () => {
    const rows = bridgeRows()

    expect(rows.length).toBeGreaterThan(1)
    expect(closeOf(MONTHLY, AT)).not.toBe(closeOf(ANNUAL, AT))
  })

  /**
   * THE ARITHMETIC ON THE SCREEN IS THE ARITHMETIC IN THE MODEL.
   *
   * The invariant itself is pinned in `model/bridge.test.ts`; what is pinned
   * here is that the cells a person reads are that same subtraction, term by
   * term, and not a second one computed beside it. Two expressions of one
   * figure is the failure this environment cannot survive, and a bridge is the
   * place it would cost the most.
   */
  test('the difference and the residual on every row are the model’s own', () => {
    const estate = estateWith(EMPTY_SESSION)
    const known = situationRunFor('reconcile-two-reports')!.runs.knows!.prefill(estate.bankProfile())
    const perimeter = chosenMany(known, 'legal-entities')

    for (const row of bridgeRows({ causes: COUNTED })) {
      const built = bridgeFor(estate, {
        left: MONTHLY,
        right: ANNUAL,
        termId: row.about!,
        period: AT,
        perimeter,
        expected: COUNTED,
        own: null,
        tolerance: toleranceFrom('declared-precision', chosen(known, 'declared-precision')),
      })

      expect(row.cells, row.id).toHaveLength(3)
      expect(figure(row.cells![0]!), `${row.id} · difference`).toBe(built.bridge.difference)
      expect(figure(row.cells![2]!), `${row.id} · residual`).toBe(built.bridge.residual)
    }
  })

  /**
   * AND THE BRIDGE ON THE ROW ADDS UP TO THE GAP IT IS EXPLAINING.
   *
   * Read off the table the row opens to, which is the artefact somebody takes
   * away from this situation. A bridge whose parts do not add to the gap is a
   * different number presented as this one.
   */
  test.each([
    ['a bridge that closes', COUNTED],
    ['one that does not', ['reference-date']],
    ['one nobody put a cause against', []],
  ])('the drivers listed on the row plus the residual are the difference — %s', (_which, causes) => {
    for (const row of bridgeRows({ causes })) {
      const table = row.notes.find((note) => note.table !== undefined)?.table
      expect(table, row.id).toBeDefined()

      /* The bridge's last column is what each line is worth; an em dash is a cause nothing sizes. */
      const named = table!.rows
        .filter((line) => /[\d]/.test(line[2] ?? ''))
        .reduce((total, line) => total + figure(line[2] ?? ''), 0)

      expect(named, row.id).toBe(figure(row.cells![0]!))
    }
  })

  /**
   * THE TWO ENDINGS THAT LOOK THE SAME AS A NUMBER AND ARE NOT.
   *
   * A difference wholly named is a **valid ending** — the design says so, and a
   * screen that read it as a failure would send somebody to reconcile
   * arithmetic that is already right. A difference part of which nothing names
   * is the other thing entirely, and the two have to be distinguishable without
   * reading a paragraph.
   */
  test('a residual of nothing and an unexplained remainder read differently', () => {
    const closed = bridgeRows({ causes: COUNTED })
    const open = bridgeRows({ causes: [] })

    const moving = closed.filter((row) => figure(row.cells![0]!) !== 0)
    expect(moving.length).toBeGreaterThan(0)

    for (const row of moving) {
      const same = open.find((other) => other.about === row.about)!

      expect(figure(row.cells![2]!), `${row.id} · closed`).toBe(0)
      expect(figure(same.cells![2]!), `${row.id} · open`).not.toBe(0)
      expect(row.cells![2], row.id).not.toBe(same.cells![2])
      expect(row.standing, row.id).not.toBe(same.standing)

      /*
        AND THE ONE UNTRUTH THIS CELL COULD TELL, REFUSED BY NAME.

        A residual of nothing printed in the words a remainder uses — *nil,
        named by nothing* — is the environment describing a wholly explained
        difference as an unexplained one. It is a number that reads correctly
        and a sentence that does not, which is exactly the failure a test on the
        figure alone passes straight over.
      */
      expect(row.cells![2], `${row.id} · closed`).not.toContain('named by nothing')
      expect(same.cells![2], `${row.id} · open`).toContain('named by nothing')

      /* And each of them states its own ending in the model's own words. */
      expect(row.says, `${row.id} · closed`).toContain(ENDING_SAYS.explained)
      expect(same.says, `${row.id} · open`).toContain(ENDING_SAYS.unexplained)
    }
  })

  /**
   * NAMING A CAUSE OF YOUR OWN IS AN ORDINARY PATH, NOT AN ESCAPE HATCH.
   *
   * The supervisor's own template says its row headings are illustrative and
   * should be adapted by the bank, so a cause nobody wrote down is expected
   * behaviour — and it is the one thing a person supplies that moves the
   * residual, which is right: the spine is what the registers reach, and
   * closing what they cannot reach is the bank's own work.
   */
  test('a cause you name yourself moves the residual by exactly what you say it is worth', () => {
    const before = bridgeRows({ causes: ['reference-date'] })
    const after = bridgeRows({
      causes: ['reference-date'],
      otherCause: 'Manual top-up booked into the annual pack',
      otherAmount: '5000',
    })

    for (const row of before) {
      const mine = after.find((other) => other.about === row.about)!
      expect(figure(mine.cells![2]!), row.id).toBe(figure(row.cells![2]!) - 5_000)
    }

    const table = after[0]!.notes.find((note) => note.table !== undefined)!.table!
    expect(table.rows.some((line) => line[0] === 'Manual top-up booked into the annual pack')).toBe(true)
  })

  /**
   * THE FOUR ENDINGS A WHOLE RECONCILIATION CAN COME OUT AT.
   *
   * The sentence at the top is the only thing most readers will take away, and
   * three of these four are ways of being nearly right: two reports that tie on
   * every term have not had their differences explained, and a set of
   * remainders that fell inside a band nobody looked at has not either. Each
   * one is reached over the estate rather than asserted, and each says
   * something the others do not.
   */
  test('the sentence at the top says which of the four endings it came out at', () => {
    const said = (over: Record<string, string | string[]>) =>
      reconcile(over).outcome['reconciliation-explanation']?.headline ?? ''

    /* Two returns on one cadence are struck on one close, so they tie by population. */
    const ties = work('reconcile-two-reports', { left: MONTHLY, right: 'ifrs9-ecl', period: AT }).outcome[
      'reconciliation-explanation'
    ]!

    expect(ties.headline).toContain('count the same population')
    /*
      And per row, the same distinction. A term the two already agree on has
      nothing for a cause to account for, so crediting the causes somebody
      ticked would put an explanation against a gap that does not exist.
    */
    for (const row of ties.rows) expect(row.cells![1], row.id).toBe('nothing to name')
    expect(said({ causes: COUNTED })).toContain('named and quantified')

    /*
      And the ending that only exists because of the declared precision: every
      remainder still there, none of them named, and all of them inside a band
      wide enough to swallow them. It is not the same claim as *named*, and a
      sentence that said it was would have the band doing quietly what the
      causes were supposed to do out loud.
    */
    expect(atPrecision('millions', ['reporting-unit', 'population']).headline).toContain(
      'inside the band your declared precision gives',
    )
    expect(said({ causes: [] })).toMatch(/\d+ of them carry a difference nothing you expected names/)
    expect(said({ causes: ['reporting-unit', 'population'] })).toMatch(
      /\d+ of them carry a difference nothing you expected names/,
    )
  })

  /**
   * AND IT COUNTS IN ENGLISH AT ONE AS IT DOES AT FORTY-FIVE.
   *
   * The demo pair shares forty-five terms and no fixture would ever have caught
   * this. Two reports that share exactly one are an ordinary pair to ask about
   * and the sentence has to read.
   */
  test('a pair that shares one term says so in the singular', () => {
    const OPENING = '2022-01' as Period
    const pair = workAt(
      'reconcile-two-reports',
      { left: MONTHLY, right: 'stress-test', period: OPENING },
      OPENING,
    ).outcome['reconciliation-explanation']!

    expect(pair.rows).toHaveLength(1)
    expect(pair.headline).toContain('1 term is asked for by both')
    expect(pair.headline).not.toContain('1 terms')
  })

  /** And two reports with nothing in common say that, rather than counting nothing as clean. */
  test('two reports that share nothing do not report a clean reconciliation', () => {
    const OPENING = '2022-01' as Period
    const nothing = workAt(
      'reconcile-two-reports',
      { left: 'model-validation', right: 'stress-test', period: OPENING },
      OPENING,
    ).outcome['reconciliation-explanation']!

    expect(nothing.rows).toHaveLength(0)
    expect(nothing.headline).toBeUndefined()
    expect(nothing.found).toContain('nothing to reconcile')
  })

  /**
   * AND A TERM NEITHER OF THEM FILES AT ITS OWN CLOSE IS NOT A TERM THEY AGREE
   * ON.
   *
   * Two reports share a term when both ask for it at the reference date; each
   * is then struck on its own close, which for a quarterly return is an earlier
   * month. A requirement raised in between is shared and, at the months the two
   * are actually compared at, asked for by neither — so both figures come back
   * nought and the row reads as two reports in perfect agreement. There is
   * nothing to compare, which is the same distinction the quality situation
   * draws between a check that passed and a check that did not run.
   */
  test('a term neither report files at its own close says so, rather than tying', () => {
    const WHEN = '2022-08' as Period
    const pair = workAt(
      'reconcile-two-reports',
      { left: 'corep-credit', right: 'finrep-f18', period: WHEN, causes: COUNTED },
      WHEN,
    ).outcome['reconciliation-explanation']!

    const orphaned = pair.rows.find((row) => row.about === 'days-past-due')!

    expect(orphaned.cells![0]).toBe('neither asked for it')
    expect(orphaned.cells![2]).toBe('nothing to compare')
    expect(orphaned.says).toContain('nothing to compare')
    expect(orphaned.says).not.toContain('already agree')
    expect(orphaned.standing).toBe('decide')
  })

  /**
   * AND TWO FIGURES OF NOTHING ARE NOT TWO REPORTS THAT AGREE.
   *
   * Clear the registered perimeter and both sides count nought for every term,
   * which every ending in the model reads as *they already agree*. They do not
   * agree; nothing was counted. The gate stops a visitor reaching this — the
   * perimeter is required before the agents may start — and the answer still
   * has to be true when it is asked for, because the day it is reachable is not
   * the day to find out what it says.
   */
  test('a perimeter of no entities does not report a clean reconciliation', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'legal-entities', { kind: 'choices', options: [] })
    const run = situationRunFor('reconcile-two-reports')!

    const answer = run.runs.run({
      answers: { left: MONTHLY, right: ANNUAL, period: AT, causes: COUNTED },
      known: run.runs.knows!.prefill(estateWith(session).bankProfile()),
      estate: estateWith(session),
      period: AT,
      subject: null,
    })['reconciliation-explanation']!

    expect(answer.headline).toContain('No entity is registered in your perimeter')
    expect(answer.headline).not.toContain('count the same population')
    expect(answer.found).toContain('no entity registered')

    for (const row of answer.rows) {
      expect(row.cells![0], row.id).toBe('nothing counted')
      expect(row.cells![2], row.id).toBe('nothing to compare')
      expect(row.standing, row.id).not.toBe('ready')
      expect(row.says, row.id).not.toContain('already agree')
    }
  })

  /**
   * AND THE THING THE USER MOST NEEDS TO KNOW, SAID ONCE.
   *
   * Between the two returns everybody wants to tie there is not one validation
   * rule — they were deleted deliberately in 2014, because one uses audited
   * figures and the other the most recent ones. This reconciliation has no
   * external specification at all. Said once, because a screen that says it
   * twice is a screen arguing with the reader.
   */
  test('the screen says once that no validation rule links these two', () => {
    const answer = reconcile().outcome['reconciliation-explanation']!
    const everything = [answer.headline ?? '', answer.found ?? '', ...answer.rows.map((row) => row.says)].join(' ')

    expect(everything.match(/no validation rule/g) ?? []).toHaveLength(1)
  })

  /**
   * THE DECLARED PRECISION IS A THRESHOLD, AND IT MOVES A FIGURE HERE.
   *
   * The trap §9 names, as behaviour: declaring more precision than you hold
   * narrows your own band until differences that were always there arrive as
   * breaks. Same estate, same causes, same remainder — and a different verdict,
   * because of a dropdown that looks like a formatting choice.
   */
  test('declaring a finer precision turns remainders that were inside the band into breaks', () => {
    const breaks = (precision: string) =>
      atPrecision(precision, ['reporting-unit', 'population']).rows.filter((row) => row.standing === 'uncited')
        .length

    expect(breaks('units')).toBeGreaterThan(breaks('millions'))
  })
})

/* ========================================================================= */
/*  NINE · WHO IS ASKING DECIDES WHAT IS IN THE PACK                         */
/* ========================================================================= */

/**
 * §6.7's first claim, and the one an evidence screen fakes most easily. *For
 * whom* is not a heading over an unchanging table: it decides how far into the
 * estate the pack reaches, and the supervisor's reaches the elements nothing
 * stands over — because an inspection team reads the systems rather than the
 * framework, and that is exactly what it finds there.
 */
describe('the pack a report gets differs by who is asking', () => {
  const PACK: Record<string, string | string[]> = {
    report: 'anacredit',
    period: AT,
    closes: '3',
    audience: 'supervisor',
    testing: 'operating',
  }

  const packFor = (answers: Record<string, string | string[]>) => work('validate-controls', { ...PACK, ...answers })

  test('each audience is handed strictly more of the estate than the one below it', () => {
    const rows = (audience: string) => rowsOf(packFor({ audience }).outcome, 'smart-control-framework')

    expect(rows('model-validation').length).toBeGreaterThan(0)
    expect(rows('internal-audit').length).toBeGreaterThan(rows('model-validation').length)
    expect(rows('supervisor').length).toBeGreaterThan(rows('internal-audit').length)
  })

  /**
   * AND THE ROWS IT ADDS ARE THE ONES NOBODY INSIDE THE BANK WAS GOING TO BE
   * SHOWN. A supervisor's extra rows are elements no framework stands over —
   * so they are the pack's finding rather than its padding.
   */
  test('what a supervisor’s pack adds is the elements nothing stands over', () => {
    const only = (audience: string) =>
      new Set(rowsOf(packFor({ audience }).outcome, 'smart-control-framework').map((row) => row.about))

    const audit = only('internal-audit')
    const added = [...only('supervisor')].filter((element) => !audit.has(element))

    expect(added.length).toBeGreaterThan(0)

    const supervisor = rowsOf(packFor({}).outcome, 'smart-control-framework')
    for (const element of added) {
      expect(supervisor.find((row) => row.about === element)!.cells![0]).toBe('nothing stands over it')
    }
  })

  /**
   * AN ITEM YOU CANNOT TEST COUNTS AS A DEVIATION AND NOT AS A GAP.
   *
   * The distinction is a hair apart on screen and a mile apart in meaning:
   * *needs sourcing* says the datum is not there, and the datum is there. What
   * is not there is anybody watching it — which is somebody's decision rather
   * than somebody's delivery agreement.
   */
  test('an element nobody can test needs a decision rather than needing sourcing', () => {
    const untestable = rowsOf(packFor({}).outcome, 'smart-control-framework').filter(
      (row) => row.cells![0] === 'nothing stands over it',
    )

    expect(untestable.length).toBeGreaterThan(0)
    for (const row of untestable) {
      expect(row.standing, row.id).toBe('decide')
      expect(row.standing, row.id).not.toBe('sourcing')
    }
  })

  /**
   * AND IT IS COUNTED AS AN ITEM RATHER THAN AS AN EMPTY SAMPLE. The pack set
   * out to test the element; *there was nothing to test* is a deviation rather
   * than a smaller population, and a cell reading *nothing to test* would
   * describe a sample that was never drawn.
   */
  test('an element nobody can test is one item the sample drew and could not test', () => {
    const rows = rowsOf(packFor({}).outcome, 'dq-monitoring')
    const noFramework = new Set(
      rowsOf(packFor({}).outcome, 'smart-control-framework')
        .filter((row) => row.cells![0] === 'nothing stands over it')
        .map((row) => row.about),
    )

    const untestable = rows.filter((row) => noFramework.has(row.about))
    expect(untestable.length).toBeGreaterThan(0)
    for (const row of untestable) expect(row.cells![0], row.id).toBe('1 item, none testable')
  })

  /**
   * AND A SAMPLE IN WHICH NOTHING WAS TESTABLE HAS NOTHING TO REPERFORM.
   *
   * The rung is about the items that were drawn. A row where every item came
   * back untestable is a row whose strongest evidence is somebody's account —
   * and enquiry alone is never sufficient, whatever the count beside it says.
   */
  test('a row where nothing was testable reaches no rung above enquiry', () => {
    const rows = rowsOf(packFor({}).outcome, 'dq-monitoring').filter((row) =>
      /none testable$/.test(row.cells![0]!),
    )

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(row.cells![1], row.id).toBe('enquiry only')
  })

  test('the supervisor is told plainly that an assembled pack is the wrong model', () => {
    const said = (audience: string) => packFor({ audience }).outcome['smart-control-framework']!.headline ?? ''

    expect(said('supervisor')).toMatch(/read-only access/i)
    expect(said('supervisor')).toMatch(/derives the figure again/i)
    expect(said('internal-audit')).not.toMatch(/read-only access/i)
  })

  test('and that its pack holds layers this environment cannot produce at all', () => {
    expect(packFor({}).outcome['smart-control-framework']!.headline).toMatch(/cannot be produced here/i)
    expect(packFor({ audience: 'internal-audit' }).outcome['smart-control-framework']!.headline).not.toMatch(
      /cannot be produced here/i,
    )
  })
})

/* ========================================================================= */
/*  TEN · DESIGN AND OPERATION ARE TWO QUESTIONS, AND NEITHER ANSWERS THE     */
/*        OTHER                                                              */
/* ========================================================================= */

/**
 * The core of control testing, as behaviour on this estate rather than as a
 * sentence. A design may be settled by one walk-through and an operation never
 * may; and on real rows the two columns disagree, which is the only proof that
 * neither was read off the other.
 */
describe('design against operating effectiveness', () => {
  const PACK: Record<string, string | string[]> = {
    report: 'anacredit',
    period: AT,
    closes: '3',
    audience: 'internal-audit',
    testing: 'operating',
  }

  const packFor = (answers: Record<string, string | string[]> = {}) =>
    work('validate-controls', { ...PACK, ...answers })

  /** A close early enough that not every required check was in force at it yet. */
  const EARLY = periods[periods.length - 1 - 40]!

  /** The same run, stood at a close and over a perimeter, which is what the three below vary. */
  function runAt(period: Period, answers: Record<string, string | string[]>, session: Session = EMPTY_SESSION) {
    const run = situationRunFor('validate-controls')!
    return run.runs.run({
      answers: { ...PACK, ...answers, period },
      known: run.runs.knows!.prefill(estateWith(session).bankProfile()),
      estate: estateWith(session),
      period,
      subject: null,
    })
  }

  test('the two columns disagree on real rows, so neither can have been read off the other', () => {
    const { outcome } = packFor()
    const design = new Map(rowsOf(outcome, 'smart-control-framework').map((row) => [row.about, row.cells![1]!]))
    const operation = new Map(rowsOf(outcome, 'dq-monitoring').map((row) => [row.about, row.cells![1]!]))

    const disagreeing = [...design.entries()].filter(
      ([element, verdict]) =>
        verdict.startsWith('not effective') && (operation.get(element) ?? '').startsWith('effective'),
    )

    expect(disagreeing.length).toBeGreaterThan(0)
  })

  /**
   * AND THE RANGE IS THE THING THAT DECIDES WHETHER AN OPERATION CONCLUDES AT
   * ALL. One close is a walk-through wearing a date: enough for a design,
   * never enough for an operation.
   */
  test('a sample of one close concludes nothing about operation, and three does', () => {
    const verdicts = (closes: string) =>
      rowsOf(packFor({ closes }).outcome, 'dq-monitoring').map((row) => row.cells![1]!)

    /*
      The property rather than the printout. A single close refuses in two
      different words depending on what evidence was reachable at all — *not
      from one close* where the runs are there to reperform, *enquiry only*
      where they are not — and both are refusals. What may never happen is a
      verdict.
    */
    const concludes = (verdict: string) => /^(?:not )?effective/.test(verdict)

    expect(verdicts('1').length).toBeGreaterThan(0)
    expect(verdicts('1').some(concludes)).toBe(false)
    expect(verdicts('3').some(concludes)).toBe(true)
  })

  test('a design verdict does not move when the range under it does', () => {
    const design = (closes: string) =>
      rowsOf(packFor({ closes }).outcome, 'smart-control-framework').map((row) => `${row.about}:${row.cells![1]}`)

    expect(design('1')).toEqual(design('6'))
  })

  /**
   * AND WHICH QUESTION WAS ASKED IS THE ONE THE PACK CONCLUDES ON, COUNTED.
   * Both columns are drawn either way so that neither can be mistaken for the
   * other; only one of them is the answer.
   */
  test('the pack concludes on the question that was asked', () => {
    const said = (testing: string) => packFor({ testing }).outcome['dq-monitoring']!.headline ?? ''

    expect(said('design')).toMatch(/on design/i)
    expect(said('design')).toMatch(/settles nothing about that question/i)
    expect(said('operating')).toMatch(/on operation/i)
  })

  /* ----------------------------------------------------------------------- */
  /*  AND THE POPULATION THE CONCLUSION IS DRAWN OVER                          */
  /* ----------------------------------------------------------------------- */

  /**
   * AN ITEM THE SAMPLE REACHED FOR AND FOUND NO RECORD OF IS UNTESTABLE, NOT
   * ABSENT.
   *
   * The rule this whole situation turns on, and the easiest one to break
   * silently: count the items off the run records that happen to exist and the
   * sample shrinks to what turned out to be testable, so the conclusion is
   * drawn over the survivors. Early closes in this record hold exactly that
   * case — a control standing whose required checks were not all in force yet
   * — and every one of those items has to come back as a limitation.
   */
  test('a check the sample reached for and found no record of is a limitation, not a smaller sample', () => {
    const limitations = rowsOf(runAt(EARLY, { audience: 'internal-audit' }), 'dq-monitoring')
      .flatMap((row) => row.notes.flatMap((note) => note.table?.rows ?? []))
      .filter((entry) => /never/i.test(entry[5]!))

    expect(limitations.length).toBeGreaterThan(0)
    for (const entry of limitations) expect(entry[2]).toMatch(/could not be tested/i)
  })

  /**
   * AND A BOOK THAT HAD NOT ONBOARDED IS NOT AN ITEM SOMEBODY FAILED TO TEST.
   * There was nothing there to read, and counting it would manufacture
   * deviations out of an entity's start date.
   */
  test('a book that was not delivering at a close contributes no item at that close', () => {
    const registered = chosenMany(estateWith(EMPTY_SESSION).bankProfile(), 'legal-entities')
    const absent = registered.filter((entityId) => !deliversIn(entityById(entityId), EARLY))
    expect(absent.length).toBeGreaterThan(0)

    const items = (perimeter: string[]) =>
      rowsOf(
        runAt(
          EARLY,
          { audience: 'internal-audit' },
          withBankProfileValue(EMPTY_SESSION, 'legal-entities', { kind: 'choices', options: perimeter }),
        ),
        'dq-monitoring',
      ).map((row) => `${row.about}:${row.cells![0]}`)

    expect(items(registered)).toEqual(items(registered.filter((entityId) => !absent.includes(entityId))))
  })

  /**
   * AND A PERIMETER OF NO BOOKS HAS NOT EVEN SOMEBODY'S ACCOUNT TO GO ON.
   * *Enquiry only* would credit the pack with a conversation nobody had.
   */
  test('a perimeter of nothing concludes on no evidence rather than on enquiry', () => {
    const verdicts = rowsOf(
      runAt(
        AT,
        /* Internal audit's pack, whose every row has a framework over it — so the only thing missing is the books. */
        { audience: 'internal-audit' },
        withBankProfileValue(EMPTY_SESSION, 'legal-entities', { kind: 'choices', options: [] }),
      ),
      'dq-monitoring',
    ).map((row) => row.cells![1])

    expect(verdicts.length).toBeGreaterThan(0)
    expect(verdicts.every((verdict) => verdict === 'no evidence at all')).toBe(true)
  })

  /**
   * AND WHOSE FRAMEWORK IS BEING CONCLUDED ON IS THE AUDIENCE'S. A validator
   * handed the supervisory return's deficiency has been given a finding on a
   * framework they are not reviewing.
   */
  test('a validator’s design verdict is the model framework’s, not everybody’s', () => {
    const design = (audience: string) =>
      new Map(
        rowsOf(packFor({ audience }).outcome, 'smart-control-framework').map((row) => [row.about, row.cells![1]!]),
      )

    const validator = design('model-validation')
    const audit = design('internal-audit')
    const differing = [...validator.entries()].filter(([element, verdict]) => audit.get(element) !== verdict)

    expect(differing.length).toBeGreaterThan(0)
  })
})

/* ========================================================================= */
/*  ELEVEN · THE REGISTER HAS SIX FIELDS, AND ONE OF THEM CANNOT BE ROUTED   */
/* ========================================================================= */

/**
 * The sixth field — the date it was effectively remediated, with the evidence —
 * is the difference between a promise and a fact, and it is the one no register
 * in this trade keeps. And the fourth is where §6.7 keys the escalation to
 * materiality and this estate cannot: the impact it can count is records, the
 * line the bank registered is euro, and nothing converts one to the other. It
 * says so rather than inventing a rate.
 */
describe('the issue register', () => {
  const PACK: Record<string, string | string[]> = {
    report: 'anacredit',
    period: AT,
    closes: '3',
    audience: 'supervisor',
    testing: 'operating',
  }

  const registers = () =>
    rowsOf(work('validate-controls', PACK).outcome, 'dq-monitoring').flatMap((row) =>
      row.notes.filter((note) => note.table !== undefined && note.table.head.length > 0).map((note) => note.table!),
    )

  test('every register drawn carries all six fields, in §6.7’s order', () => {
    const drawn = registers()
    expect(drawn.length).toBeGreaterThan(0)

    for (const table of drawn) {
      expect(table.head).toEqual([...ISSUE_REGISTER_FIELDS])
      expect(table.head).toHaveLength(6)
      for (const row of table.rows) expect(row).toHaveLength(6)
    }
  })

  test('the sixth field is only ever filled from the record, never from a promise', () => {
    const sixth = registers().flatMap((table) => table.rows.map((row) => row[5]!))

    expect(sixth.some((cell) => /not evidenced/i.test(cell))).toBe(true)
    expect(sixth.some((cell) => /the same check passed/i.test(cell))).toBe(true)
  })

  /**
   * IT COVERS ISSUES *AND* LIMITATIONS, AND A LIMITATION IS PERMANENT. An item
   * nobody could test at a close that has already passed cannot be tested now,
   * so it carries no deadline and is never resolved — and a register that gave
   * it one would show it in red for ever.
   */
  test('a limitation carries no deadline and is never closed', () => {
    const permanent = registers()
      .flatMap((table) => table.rows)
      .filter((row) => /never/i.test(row[5]!))

    expect(permanent.length).toBeGreaterThan(0)
    for (const row of permanent) expect(row[4]).toMatch(/not remediated/i)
  })

  /**
   * AND THE LINE THIS BANK REGISTERED IS NAMED AND REFUSED RATHER THAN
   * APPLIED. That is the whole of what materiality does here: §5's figure is
   * read, printed, and declined — because a rate invented to make records
   * comparable with euro would put a figure on screen that had counted
   * nothing.
   */
  test('the escalation names the materiality line and says it cannot be keyed to it', () => {
    const routed = remediationAndEscalation({
      signatory: 'the head of regulatory reporting',
      rating: 'important',
      materiality: estateWith(EMPTY_SESSION).bankProfile().materiality.kind === 'amount' ? 1_000_000 : null,
      unit: 'EUR',
      attestation: 'quarterly',
    })

    expect(routed.detail).toMatch(/cannot be keyed to it here/i)
    expect(routed.detail).toMatch(/records/i)
    expect(routed.detail).toMatch(/convert/i)
  })

  test('what it routes on instead is the criticality this bank registered, and that moves it', () => {
    const escalated = (rating: 'critical' | 'unimportant') =>
      rowsOf(
        work('validate-controls', PACK, withBankProfileValue(EMPTY_SESSION, 'criticality', { kind: 'choice', option: rating })).outcome,
        'dq-monitoring',
      )
        .flatMap((row) => row.notes.flatMap((note) => note.table?.rows ?? []))
        .filter((row) => /above them/i.test(row[3]!)).length

    expect(escalated('critical')).toBeGreaterThan(0)
    expect(escalated('unimportant')).toBe(0)
  })
})

/* ========================================================================= */
/*  TWELVE · A LINEAGE DOSSIER MARKS ITS OWN GAPS AND CARRIES ITS MANUAL     */
/*           STEPS                                                          */
/* ========================================================================= */

/**
 * §6.8's two claims that cost something to keep. A chain that quietly stops is
 * worse than one that says where it stops, so the gaps are in by default and
 * counted even where somebody asked for them not to be listed. And the
 * manual-step dossier is the part no tool anywhere produces: appropriateness,
 * criticality, a remediation plan and an **exit condition**, because manual
 * work is treated as temporary rather than monitored for ever.
 */
describe('establishing lineage', () => {
  /* Chosen because one of them carries a manual step nobody wrote down, and one reads end to end. */
  const DECLARED = ['collateral-value', 'days-past-due', 'lgd-downturn']

  const DOSSIER: Record<string, string | string[]> = {
    cdes: DECLARED,
    rationale: 'These three carry the loan-by-loan submission and the capital figures resting on it.',
    report: 'anacredit',
    period: AT,
    gaps: 'include',
  }

  const dossier = (answers: Record<string, string | string[]> = {}) =>
    work('establish-lineage', { ...DOSSIER, ...answers })

  const lineage = (answers: Record<string, string | string[]> = {}) =>
    rowsOf(dossier(answers).outcome, 'lineage-qa')

  test('every step nobody wrote down is marked on the row it is on', () => {
    const broken = lineage().filter((row) => row.standing === 'uncited')

    expect(broken.length).toBeGreaterThan(0)
    for (const row of broken) {
      expect(row.notes.some((note) => /cannot be read through/i.test(note.says)), row.id).toBe(true)
    }
  })

  /**
   * AND A DOSSIER ASKED TO LEAVE THEM OUT STILL SAYS HOW MANY IT LEFT OUT.
   * The listing is a choice; the count is not, because a dossier that went
   * quiet about its own gaps is the one thing this environment cannot ship.
   */
  test('turning the gaps off drops the listing and keeps the count', () => {
    const shown = lineage().filter((row) => row.standing === 'uncited')
    const hidden = lineage({ gaps: 'leave-out' }).filter((row) => row.standing === 'uncited')

    expect(hidden.map((row) => row.about)).toEqual(shown.map((row) => row.about))

    for (const row of hidden) {
      expect(row.notes.some((note) => /cannot be read through/i.test(note.says)), row.id).toBe(true)
      expect(row.notes.some((note) => /asked not to list them/i.test(note.says)), row.id).toBe(true)
    }
  })

  test('the cell still counts the breaks whether or not they are listed', () => {
    const cells = (gaps: string) => lineage({ gaps }).map((row) => row.cells![2])
    expect(cells('leave-out')).toEqual(cells('include'))
  })

  /**
   * THE SELECTION IS THE COST BUTTON, AND WHAT IT LEAVES OUTSIDE IS THE SCOPE
   * DECISION RATHER THAN A SHORTFALL — counted, never expressed as a ratio,
   * because no supervisor publishes a coverage figure.
   */
  test('the dossier says what the selection leaves outside, and shows the grounds back', () => {
    const headline = dossier().outcome['lineage-qa']!.headline!

    expect(headline).toMatch(/outside the selection/i)
    expect(headline).toContain('the capital figures resting on it')
    expect(headline).toMatch(/not a percentage/i)
    expect(headline).not.toMatch(/\d+ ?%/)
  })

  test('declaring more moves what is left outside', () => {
    const outside = (cdes: string[]) => dossier({ cdes }).outcome['lineage-qa']!.headline!

    expect(outside(DECLARED)).not.toEqual(outside([...DECLARED, 'exposure-at-default']))
  })

  /**
   * THE PERIOD GOVERNS WHICH DEFINITIONS APPLIED THEN. A path shown under a
   * later wording is a path nobody walked, so the dossier names the wording
   * that was in force at the close being asked about.
   */
  test('an element realises the definition in force then, not the one in force now', () => {
    /*
      Read off the definition clause alone. The whole line also carries the step
      count, and the step count moves with the period too — so a test comparing
      whole lines passes against a dossier printing today's wording over a 2022
      close, which is the exact defect it is supposed to catch.
    */
    const worded = (period: Period) =>
      rowsOf(workAt('establish-lineage', { ...DOSSIER, cdes: ['default-status'] }, period).outcome, 'lineage-qa')
        .map((row) => row.says.slice(row.says.indexOf('It realises')))

    expect(worded(AT)[0]).toMatch(/^It realises/)
    expect(worded(periods[0]!)).not.toEqual(worded(AT))
  })

  /**
   * AND WHAT IS WATCHING EACH STEP IS WHAT WAS WATCHING IT THEN.
   *
   * A row naming two frameworks in a dossier drawn as at an old close, beside
   * a sentence saying why nothing stood over it, is one row contradicting
   * itself — and the whole point of asking the question at a period is that the
   * answer moves.
   */
  test('a control that had not been stood up yet is not named as watching an old close', () => {
    /* An element whose framework was stood up inside the record rather than before it opened. */
    const later = { ...DOSSIER, cdes: ['commitment-amount'] }

    const watching = (period: Period) =>
      rowsOf(workAt('establish-lineage', later, period).outcome, 'smart-control-framework').map(
        (row) => `${row.about}:${row.cells![0]}`,
      )

    expect(watching(periods[0]!)).not.toEqual(watching(AT))

    /* And the row and its own line agree about it, whichever close is asked about. */
    for (const period of [periods[0]!, AT]) {
      for (const row of rowsOf(workAt('establish-lineage', later, period).outcome, 'smart-control-framework')) {
        if (row.cells![0] === 'nothing stands over it') expect(row.says, row.id).toMatch(/nothing stands over it/)
        else expect(row.says, row.id).not.toMatch(/nothing stands over it/)
      }
    }
  })

  /**
   * AND THE MANUAL-STEP DOSSIER, WHICH FALLS OUT OF NOTHING. Its exit
   * condition is the field that changes the conversation: manual work with a
   * stated end is a piece of work, and manual work with a monitoring frequency
   * is a permanent arrangement wearing a control's clothes.
   */
  test('every manual touchpoint on a path gets the full dossier', () => {
    const dossiers = lineage().flatMap((row) =>
      row.notes.filter((note) => /manual touchpoint/i.test(note.says)).map((note) => note.table!),
    )

    expect(dossiers.length).toBeGreaterThan(0)

    for (const table of dossiers) {
      expect(table.head).toEqual([...MANUAL_STEP_DOSSIER_FIELDS])
      expect(table.rows.length).toBeGreaterThan(0)

      for (const row of table.rows) {
        expect(row).toHaveLength(MANUAL_STEP_DOSSIER_FIELDS.length)
        /* Appropriateness · criticality · remediation · exit condition, each answered rather than left blank. */
        expect(row[1]!.trim()).not.toBe('')
        expect(row[2]!.trim()).not.toBe('')
        expect(row[3]!.trim()).not.toBe('')
        expect(row[5]).toMatch(/it stops when/i)
      }
    }
  })

  test('a step nobody wrote down has to be written down before it can be replaced', () => {
    const rows = lineage().flatMap((row) =>
      row.notes.filter((note) => /written down nowhere|nobody wrote it down/i.test(note.says)).flatMap((note) => note.table!.rows),
    )

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row[1]).toMatch(/^No\b/)
      expect(row[3]).toMatch(/write down what it does first/i)
    }
  })

  /** §9: criticality is never computed. What is printed is what this bank rated. */
  test('the criticality in the dossier is the bank’s rating and moves with it', () => {
    const rating = (registered: string) =>
      rowsOf(
        work(
          'establish-lineage',
          DOSSIER,
          withBankProfileValue(EMPTY_SESSION, 'criticality', { kind: 'choice', option: registered }),
        ).outcome,
        'lineage-qa',
      )
        /*
          The dossier's own table, by name, rather than every table on the row.
          The row carries the path as well now, and a sweep over all of them was
          reading the *kind of thing a step is* out of the criticality column's
          position in a different table.
        */
        .flatMap((row) =>
          row.notes.flatMap((note) =>
            note.table?.of === 'The manual step dossier' ? note.table.rows : [],
          ),
        )
        .map((row) => row[2]!)

    expect(rating('critical').length).toBeGreaterThan(0)
    expect(rating('critical')).not.toEqual(rating('unimportant'))
    for (const cell of rating('critical')) expect(cell).toMatch(/as this bank rated|nobody has rated/i)
  })
})

/* ========================================================================= */
/*  AND THE THREE WAYS THE DEMAND ITSELF CAN BE STATED                       */
/* ========================================================================= */

/**
 * §4's three modes are not equal, and the first situation is where a visitor
 * either learns that or does not. Two of its claims are properties of the
 * outcome rather than of a sentence in it: a row with no clause behind it has
 * to be findable *as such* among a thousand, and a line of somebody's list that
 * names nothing here has to come back rather than quietly not being there.
 */
describe('the three ways to state a demand', () => {
  const BASE = {
    name: 'Internal credit risk MI',
    kind: 'internal',
    cadence: 'Monthly',
    granularity: 'Portfolio',
    purpose: 'Steering the book against the concentration limits, monthly.',
    wording: 'A monthly view of default status and collateral value across the book, with days past due behind it.',
    inherits: '',
    outside: '',
    entities: ['mainbank', 'ics'],
    portfolios: [],
    from: AT,
    basis: [] as string[],
    list: [] as string[],
  }

  /** The list, as the shell hands one over: what it was called, then what it held. */
  const A_LIST = ['cre-mi-requirements.csv', 'Forbearance status\nCounterparty vibe score\n']

  test('stated in your own words alone, every row it derives stands at no citation', () => {
    const { outcome } = work('set-up-a-use-case', BASE)
    const rows = rowsOf(outcome, 'intake-agent')

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.standing).toBe('uncited')
      expect(row.cells?.[0]).toContain('No clause')
    }
  })

  test('and stated under the library as well, the rows that carry a clause do not', () => {
    const { outcome } = work('set-up-a-use-case', {
      ...BASE,
      basis: library.flatMap((document) => document.articles.map((article) => article.id)),
    })
    const rows = rowsOf(outcome, 'intake-agent')

    const cited = rows.filter((row) => row.standing !== 'uncited')
    expect(cited.length).toBeGreaterThan(0)
    for (const row of cited) expect(row.cells?.[0]).not.toContain('No clause')
  })

  /**
   * THE HALF OF MODE B THAT IS THE POINT. A line naming nothing here is a row
   * about itself — there is no attribute for it to be about, which is the
   * finding — and it says what it was, in the words the person wrote.
   */
  test('a line of your list that names nothing here comes back rather than being dropped', () => {
    const { run, outcome } = work('set-up-a-use-case', { ...BASE, list: A_LIST })
    const rows = rowsOf(outcome, 'intake-agent')

    const unrecognised = rows.filter((row) => row.says.includes('Counterparty vibe score'))
    expect(unrecognised).toHaveLength(1)
    expect(unrecognised[0]!.standing).toBe('uncited')
    /*
      And nothing is offered to accept. The environment has proposed nothing
      about this line — somebody has to go and find out what it meant — and
      three buttons under it would be asking for a decision it cannot record.
    */
    expect(unrecognised[0]!.proposal).toBeNull()
    /* The table names it as what it is rather than as an attribute id. */
    expect(run.runs.about!.name(unrecognised[0]!.about!)).toBe('Counterparty vibe score')
  })

  /**
   * *No citation* is offered whether or not a row reached it. The question "can
   * any of this be cited?" is a real one about a derived requirement, and a tab
   * reading nought is the answer *none* — which on this block is worth saying
   * out loud, because it is usually not none.
   */
  test('the block always offers the no-citation question, however this demand happened to land', () => {
    const { outcome } = work('set-up-a-use-case', {
      ...BASE,
      /* Nothing this estate holds is named in it, so every row below comes off the library. */
      wording: 'Nothing in particular.',
      basis: library.flatMap((document) => document.articles.map((article) => article.id)),
    })

    expect(rowsOf(outcome, 'intake-agent').every((row) => row.standing !== 'uncited')).toBe(true)
    expect(outcome['intake-agent']?.tabs).toContain('uncited')
  })

  test('and the line that does name something here is a requirement like any other', () => {
    const { outcome } = work('set-up-a-use-case', { ...BASE, list: A_LIST })
    const rows = rowsOf(outcome, 'intake-agent')

    const matched = rows.filter((row) => row.says.startsWith('Forbearance status'))
    expect(matched).toHaveLength(1)
    expect(matched[0]!.cells?.[0]).toContain('cre-mi-requirements.csv')
    /* It is not also reported as unrecognised: a line lands in one place or the other. */
    expect(outcome['intake-agent']?.headline).not.toContain('2 lines')
  })

  test('the count of what it could not place is said, and matches the rows under it', () => {
    const { outcome } = work('set-up-a-use-case', { ...BASE, list: A_LIST })
    expect(outcome['intake-agent']?.headline).toContain('1 line of the list you brought names nothing here.')
  })

  /**
   * The sentence counts requirements; the table counts rows, and the rows are
   * the requirements **plus** the lines nothing here named. Calling the first
   * figure *rows* would put a four over a tab reading five, which is the kind
   * of disagreement this environment is least able to afford.
   */
  test('what the sentence counts and what the table counts are not called the same thing', () => {
    const { outcome } = work('set-up-a-use-case', { ...BASE, list: A_LIST })
    const rows = rowsOf(outcome, 'intake-agent')
    const derived = rows.filter((row) => row.proposal !== null || !row.says.includes('names nothing this estate holds'))

    expect(outcome['intake-agent']?.headline).toContain(`${derived.length} requirements out of what you supplied.`)
    expect(rows.length).toBeGreaterThan(derived.length)
  })

  test('a list it recognises entirely says nothing about lines it could not place', () => {
    const { outcome } = work('set-up-a-use-case', {
      ...BASE,
      list: ['clean.csv', 'Forbearance status\n'],
    })
    expect(outcome['intake-agent']?.headline).not.toContain('names nothing here')
  })
})
