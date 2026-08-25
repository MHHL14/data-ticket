import type { ActionOutcome, ActionRun, ResultRow } from '../model/actions'
import type { Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { entityById } from '../model/entities'
import { ruleById } from '../model/dqRules'
import { sourceById } from '../model/sources'
import { useCaseById } from '../model/useCases'
import { periodLabel } from '../model/periods'
import { one } from './shared'

/**
 * THE THREE YOU ACT IN.
 *
 * Run is the only trigger in this environment that changes anything, and what
 * it changes is smaller and more honest than it looks from the outside.
 *
 * **Nothing here repairs a book.** The records deviated, they deviated on that
 * volume, and the quality block will go on saying so whatever anybody decides.
 * What a decision moves is that the break is no longer sitting on a desk with
 * nobody's view on it — so *waiting on somebody* falls by one and *deviating*
 * stays exactly where it was. An environment that moved the second would be
 * claiming a button had put a book right.
 *
 * **And two of the three verbs make the queue longer, not shorter.** Correcting
 * a break hands it to the data owner who holds the records; re-requesting hands
 * it to the supplier's delivery manager, on the supplier's timetable rather than
 * on the reporting one. That is the lead time of this estate in miniature, and
 * it appears as an *increase* in what is waiting — which is the opposite of what
 * a dashboard would show and the reason this is worth demonstrating at all.
 *
 * **Three and not four.** Integration & Products has no Run action: no
 * capability in the catalogue answers *was it built properly this month*, and
 * drawing one would fill the grid at the cost of hiding the one finding that
 * block exists to make.
 *
 * **The month is the question, in every one of them.** Each names the close it
 * read, in words, in the sentence that carries the figure.
 */

/** The month the question is asked at: the person's answer, or the shell's. */
function asAt(answers: Readonly<Record<string, string | string[]>>, fallback: Period): Period {
  const asked = one(answers, 'period')
  return asked === '' ? fallback : asked
}

/**
 * The month, asked in each action's own words.
 *
 * The label is the screen's own question ending where the month begins, never
 * "reporting period": read aloud, the control and its value are the sentence —
 * *reading the close of ▾ June 2024*. A label naming the parameter rather than
 * the question is how this control became the frame of the whole environment
 * last time.
 */
function monthAsked(asks: string, label: string, why: string) {
  return {
    id: 'as-at',
    asks,
    why,
    fields: [{ id: 'period', label, kind: 'period' as const, required: true }],
  }
}

/* ================================================ 1 · check the approval queue */

/**
 * WHAT IS WAITING FOR APPROVAL, AND ON WHOSE DESK?
 *
 * Every term in this queue is an element the store may already be full of that
 * nobody is bound by the meaning of. Settling one is the difference between an
 * afternoon and a project, and it can be settled here.
 *
 * The second half is the part nobody has a screen for today: **everything on a
 * desk, whichever door it came through.** A search that came back short and was
 * raised, an approval the intake put on the lexicon owner, a break somebody sent
 * back to be corrected out of Run — all three are the same thing, a piece of
 * work handed to a person, sitting until that person gets to it. That is where
 * the lead time of this estate lives, and it is invisible precisely because the
 * three arrive through three different doors.
 */
export const checkTheApprovalQueue: ActionRun = {
  asks: [
    monthAsked(
      'Which month the queue is read at',
      'Waiting as at',
      'A queue is a fact about a moment. What was waiting in March 2023 is not what is waiting now, and an approval that has sat for four months is a different thing from one raised last week.',
    ),
  ],

  agents: [
    {
      capabilityId: 'frim-bldm-proposal',
      reads: 'the lexicon, the requests against it and the approvals recorded',
      doing: 'reading what was requested and never settled',
      title: 'The terms nobody has settled',
      lead: 'Each one with the dossier a decision needs rather than the fact that a decision is due: what it rests on, how long it has waited, how much of the estate already leans on it, and where it is unsure. That is the difference between approving being a decision and approving being an investigation.',
      emptyBecause:
        'Every term requested by that close had been approved by it — including anything settled in this session. Nothing is waiting, which is a state rather than an empty screen.',
    },
    {
      capabilityId: 'one-integrated-workflow',
      reads: 'everything raised in this session, whichever action raised it',
      doing: 'gathering what is on a desk, from every door at once',
      title: 'Everything on a desk, whichever door it came through',
      lead: 'One queue and not three. A request raised out of a search, an approval the intake put on the lexicon owner, and a break sent back to be corrected are the same thing — work handed to a person — and the handover between them is where the whole lead time of this estate sits.',
      emptyBecause:
        'Nothing has been handed to anybody yet in this session. The queue fills as decisions are taken, which is the point of it: it is an agenda rather than a list.',
    },
  ],

  /* The month is the subject, so the answer forwards and a reload lands on it. */
  commit: (answers) => one(answers, 'period'),

  run: ({ answers, estate, period }): ActionOutcome => {
    const at = asAt(answers, period)
    const queue = estate.termApprovalProposals(at)
    const waiting = estate.waitingOn(at)

    const terms: ResultRow[] = queue.map((proposal) => ({
      id: `term:${proposal.id}`,
      says: proposal.proposes,
      proposal,
      notes: [],
    }))

    /*
      Counted over exactly the entries drawn below, not over the estate at
      large. A median from a different population than the list under it would
      be the one figure on this screen the screen itself could not account for.
    */
    const ageing = estate.queueAgeing(waiting, at)

    const desks: ResultRow[] = waiting.map((entry) => ({
      id: `waiting:${entry.id}`,
      says: `${entry.what} — waiting on ${entry.waitingOn}.`,
      proposal: null,
      notes: [
        {
          /*
            Loud where it has waited longer than the middle of its own queue.
            That comparison is the whole difference between a list and an
            agenda: eight months against a median of seven is an ordinary
            approval, and eight against a median of one has been dropped.
          */
          tone: (ageing.waited[entry.id] ?? 0) > ageing.median ? 'warn' : 'plain',
          says: estate.againstTheMedian(ageing.waited[entry.id] ?? 0, ageing.median, ageing.sole),
          detail: `On this desk since ${periodLabel(entry.raisedAt)}. Waiting on it: ${entry.blocking} ${entry.says}`,
        },
      ],
    }))

    return {
      'frim-bldm-proposal': {
        found:
          queue.length === 0
            ? `nothing waiting as at ${periodLabel(at)}`
            : `${queue.length} ${queue.length === 1 ? 'term' : 'terms'} on a desk`,
        headline: `${queue.length} ${queue.length === 1 ? 'term was' : 'terms were'} requested by ${periodLabel(at)} and not approved by it. Every one of them is an element the store may already be full of that nobody is bound by the meaning of.`,
        rows: terms,
      },
      'one-integrated-workflow': {
        found:
          waiting.length === 0
            ? 'nothing handed to anybody yet'
            : `${waiting.length} ${waiting.length === 1 ? 'thing' : 'things'} on somebody’s desk`,
        headline:
          waiting.length === 0
            ? `Nothing has been handed to anybody in this session as at ${periodLabel(at)}. Take a decision anywhere in the environment and it appears here.`
            : `${waiting.length} ${waiting.length === 1 ? 'piece of work is' : 'pieces of work are'} waiting on a named person as at ${periodLabel(at)} — everything decided anywhere in this session, whichever action decided it, in one queue. ${ageing.says}`,
        rows: desks,
      },
    }
  },

  exportAs: 'approval-queue',
}

/* ============================================ 2 · check this month's deliveries */

/**
 * WHAT ARRIVED THIS MONTH?
 *
 * Per entity: on time, complete, and where it departs from what was signed. The
 * last of those is the half nobody has today — the delivery agreement, the
 * authorised source list and the feed definition describe one arrangement and
 * are maintained by hand in separate documents by different people, so they
 * drift, and the drift is only discovered when something breaks downstream.
 *
 * **And only that last half has anybody behind it.** See the note over the
 * agent below: the arrivals are drawn here and credited to nobody.
 */
export const checkTheDeliveries: ActionRun = {
  asks: [
    monthAsked(
      'Which month arrived',
      'Delivering in',
      'A delivery is an event in a month. Which month decides which entities were delivering at all, what the agreement asked of them then, and what actually arrived.',
    ),
  ],

  /*
    TWO HALVES OF ONE SCREEN, AND ONLY ONE OF THEM WAS BOUGHT.

    This declared a single agent block that did both halves, credited to the
    agent that holds the delivery paperwork consistent with itself, on an
    argument that reads well: what arrived, read against what was signed, is
    the delivery agreement compared with reality one step later in time, which
    is what that agent does with the three documents compared with each other.
    *Delivery monitoring* had been its own entry in the catalogue, was not
    selected, and its first half came here rather than going.

    The argument was never the owners'. They modelled watching deliveries as a
    capability, put it in front of the room, and did not buy it — and crediting
    half of it to whichever survivor sat nearest made the count of declared
    places, the one figure in this environment that is a fact rather than a
    judgement, say that dropping the capability had cost nothing. That count is
    the whole mechanism by which this environment shows what the selection
    cost. Drop has to mean drop, and the count has to feel it. The clause about
    arrivals has already gone out of that agent's purpose in the catalogue for
    exactly this reason, which left this panel crediting it with work its own
    row no longer claimed.

    So the paperwork half is the agent's and the arrivals half is nobody's. The
    arrivals rows keep the ids they had and stay on the screen — somebody
    reading a close still has to see what landed and on which day — in a block
    that says it is counted here and watched by nothing on the selected list.
    That is the same move `SourcingView`, `RunView`, `EntityDrawer` and
    `IntegrationView` already make about the other four figures delivery
    monitoring left behind.
  */
  agents: [
    {
      capabilityId: 'sourcing-agreement-consistency',
      reads: 'the delivery agreement, the authorised source list and the feed definition',
      doing: 'reading the three artefacts against each other',
      title: 'Where the paperwork disagrees with itself',
      lead: 'Three documents describe one delivery arrangement — the agreement, the authorised source list and the feed definition — and they are maintained by hand, by different people, in different places. Writing a change through all three consistently is automation; noticing that two of them already contradict each other today is not, and it is the half nobody has.',
      emptyBecause:
        'No book was delivering as at that close, so there is no arrangement in force for three documents to disagree about. A book that had not onboarded yet has no paperwork to contradict itself.',
    },
  ],

  /*
    The other half, drawn and credited to nobody. `ActionCounted` carries the
    reasoning; what belongs here is the one thing a reader of this file needs,
    which is that these rows were deliberately not given to the agent above.
  */
  counted: [
    {
      id: 'arrivals',
      title: 'What arrived, and on which day',
      reads: 'what landed, when it landed, and the deadline the agreement set',
      lead: 'Timeliness and completeness per book, against the agreement in force at that close rather than against a target somebody remembers. Every day and every percentage in it is read out of records this environment already holds.',
      unanswered:
        'Counted here, and watched by nobody. Reading every arrival against what its book signed for was scoped as a capability of its own, put in front of the owners, and left out of the thirteen they selected — so a book that turns up late, or short of its scope, stays something a person discovers in the week the close is struck rather than something anybody is told. Nothing on the selected list changes that.',
      emptyBecause:
        'No entity was delivering as at that close, so nothing arrived. A book that was not there did not arrive late, and reporting it as missing would put invented failure in front of a reader.',
    },
  ],

  commit: (answers) => one(answers, 'period'),

  run: ({ answers, estate, period }): ActionOutcome => {
    const at = asAt(answers, period)
    const month = estate.periodRun(at)

    const arrivals: ResultRow[] = month.arrivals.map((arrival) => ({
      id: `arrival:${arrival.entityId}`,
      says: `${arrival.entityName} — landed on working day ${arrival.landedOnDay} against a deadline of day ${arrival.deadlineDay}, carrying ${(arrival.completeness * 100).toFixed(0)}% of what was in scope for ${periodLabel(at)}.`,
      proposal: null,
      notes: arrival.onTime
        ? []
        : [
            {
              tone: 'warn',
              says: `${arrival.daysLate} working ${arrival.daysLate === 1 ? 'day' : 'days'} past the deadline it signed.`,
              detail:
                'A late book is not a late book on its own: everything downstream of it waits, and the close is struck without whatever did not make it — which is the reason a rebuild misses a month rather than a fault of the rebuild.',
            },
          ],
    }))

    /* Every drift at every book delivering into this close, read from the estate's own comparison. */
    const drifts = month.arrivals.flatMap((arrival) => estate.agreementDrift(arrival.entityId, at))

    const disagreements: ResultRow[] = drifts.map((drift, index) => ({
      id: `drift:${drift.entityId}:${drift.kind}:${index}`,
      says: `${entityById(drift.entityId).name} — ${drift.what}`,
      proposal: null,
      notes: [
        {
          tone: 'warn',
          says: `${SIDE[drift.between[0]]} against ${SIDE[drift.between[1]]}.`,
          detail:
            drift.attributeId !== null
              ? `At issue: ${attributeById(drift.attributeId).name}.`
              : drift.sourceId !== null
                ? `At issue: ${sourceById(drift.sourceId).name}.`
                : undefined,
        },
      ],
    }))

    return {
      'sourcing-agreement-consistency': {
        found:
          drifts.length === 0
            ? `the paperwork agreeing with itself at ${periodLabel(at)}`
            : `${drifts.length} ${drifts.length === 1 ? 'disagreement' : 'disagreements'} between the artefacts`,
        headline:
          drifts.length === 0
            ? `The delivery agreement, the authorised source list and the feed definition say the same thing at every book delivering into ${periodLabel(at)}.`
            : `${drifts.length} ${drifts.length === 1 ? 'place' : 'places'} at ${periodLabel(at)} where the artefacts describing one delivery arrangement disagree — each of them maintained by hand, by a different person.`,
        rows:
          disagreements.length > 0
            ? disagreements
            : [
                {
                  id: 'agreeing',
                  says: `Nothing in the paperwork disagrees at ${periodLabel(at)}.`,
                  proposal: null,
                  notes: [],
                },
              ],
      },
      /*
        NO `found`, BECAUSE NOTHING OF THIS RAN.

        The line an agent reports as it finishes belongs to an agent finishing.
        This block is not in the run above and nobody read anything for it, so
        there is no such line — and inventing one would be the half-second of
        the screen where a reader is told an agent came back with this.
      */
      arrivals: {
        headline: `${month.arrivals.length} ${month.arrivals.length === 1 ? 'book' : 'books'} delivered into ${periodLabel(at)}${
          month.late.length === 0
            ? ', all of them inside the window they signed'
            : `, ${month.late.length} of them past the deadline they signed`
        }. Counted from what landed, against the agreement in force at that close.`,
        rows:
          arrivals.length > 0
            ? arrivals
            : [
                {
                  id: 'nobody',
                  says: `No entity was delivering as at ${periodLabel(at)}.`,
                  proposal: null,
                  notes: [
                    {
                      tone: 'plain' as const,
                      says: 'That is the edge of the record rather than a failure.',
                      detail:
                        'Books onboard at different moments across this record, and a book that had not onboarded yet did not arrive late.',
                    },
                  ],
                },
              ],
      },
    }
  },

  seeAlso: [
    {
      label: 'One supplier’s whole history',
      detail:
        'Not a verdict on the month but the shape of the relationship — every delivery, how late, how complete, and which of the late ones recur. It is what makes a late January worth a conversation rather than an apology.',
      go: { path: 'entity', demand: undefined, selected: null },
    },
  ],

  exportAs: 'deliveries',
}

/** Which artefact disagrees with which, in words rather than as its own identifier. */
const SIDE: Record<string, string> = {
  'data-sharing-agreement': 'the delivery agreement',
  'standard-feed-definition': 'the feed definition',
  'source-registrations': 'the authorised source list',
  'what-arrived': 'what actually arrived',
}

/* ==================================================== 3 · run the checks */

/**
 * RUN THE CHECKS ON A MONTH AND SHOW ME WHAT BROKE.
 *
 * The one action in the whole environment where a person changes something —
 * and what they change is who the break is waiting on, never whether it broke.
 * Correct it, re-request the delivery, or accept it with a reason: the same
 * three acts every card in this environment offers, under the verbs a break
 * actually has, because printing "Reject" over a button that means *we are going
 * to live with this* would have somebody misreading their own trail.
 */
export const runTheChecks: ActionRun = {
  asks: [
    monthAsked(
      'Which close the checks are run against',
      'Reading the close of',
      'A check is run against a month’s records. Which month decides which rules were in force, which books were delivering, and what the checks found.',
    ),
  ],

  /*
    ONE AGENT WATCHING THE MONTH, WHICH IS THE MERGE THE OWNERS MADE.

    *DQ execution* and *anomaly detection* were two entries in this catalogue
    and ran as two blocks here. Their owners put them on one row, and the row
    is right: both are the same act of watching a month go by, differing only
    in what they compare against — an agreed threshold, or how the figure has
    behaved before. Two blocks let a reader treat the second as optional
    commentary on the first, which is precisely backwards: the half that finds
    what nobody wrote a rule for is the half a catalogue of checks cannot
    reach.
  */
  agents: [
    {
      capabilityId: 'dq-monitoring',
      reads: 'the rules in force at that close, the records each of them read, and the run history behind them',
      doing: 'running the checks, gathering what deviated, and looking for what the rules were not written to catch',
      title: 'What the checks found, worst first — and what has stopped being an incident',
      lead: 'Every break the month’s checks found, with the volume behind it, how long it has been going on, and who is downstream — including the consumers taking an extract that nothing here models, who are the ones nobody thinks to tell. Each one carries the decision, because a break with no view taken on it is the state this queue exists to end. And beneath them, the breaks that have failed every month for a year: not incidents anybody is fixing but states the bank has been living with, where proposing the correction again proposes what has already not happened a dozen times.',
      emptyBecause:
        'Nothing deviated at that close, and nothing has been deviating long enough to have stopped being news. Either no rule was in force yet or every one of them passed, and both of those are answers rather than empty screens.',
    },
  ],

  commit: (answers) => one(answers, 'period'),

  run: ({ answers, estate, period }): ActionOutcome => {
    const at = asAt(answers, period)
    /* The estate's own proposals, worst first — not a second ordering of the same breaks. */
    const proposals = estate.deviationProposals(at)
    const deviations = estate.openDeviations(at)
    const standing = estate.standingDeviations(at)
    const quality = estate.qualityAsAt(at)

    const breaks: ResultRow[] = proposals.map((proposal) => {
      const parsed = estate.parseDeviationId(proposal.id)
      const deviation =
        parsed === null
          ? null
          : deviations.find(
              (candidate) => candidate.ruleId === parsed.ruleId && candidate.entityId === parsed.entityId,
            ) ?? null

      return {
        id: `deviation:${proposal.id}`,
        says:
          deviation === null
            ? proposal.proposes
            : `${attributeById(deviation.attributeId).name} at ${entityById(deviation.entityId).name} — ${deviation.recordsDeviating.toLocaleString('en-GB')} of ${deviation.recordsChecked.toLocaleString('en-GB')} records failed the ${deviation.category} check in ${periodLabel(deviation.period)}.`,
        proposal,
        notes:
          deviation === null
            ? []
            : [
                {
                  tone: 'plain',
                  says: `${ruleById(deviation.ruleId).checks}`,
                  detail:
                    deviation.consumers.length === 0 && deviation.takingAnExtract.length === 0
                      ? `Nothing built carries this element to anybody, and no consumer asks for it as at ${periodLabel(at)}.`
                      : `Downstream: ${[...deviation.consumers, ...deviation.takingAnExtract].map((useCaseId) => useCaseById(useCaseId).name).join(' · ')}${
                          deviation.takingAnExtract.length === 0
                            ? '.'
                            : ` — of which ${deviation.takingAnExtract.length} ${deviation.takingAnExtract.length === 1 ? 'takes an extract' : 'take extracts'} nothing here models, which are the ones nobody thinks to tell.`
                        }`,
                },
              ],
      }
    })

    const lived: ResultRow[] = standing.map((deviation) => ({
      id: `standing:${deviation.ruleId}:${deviation.entityId}`,
      /*
        THE CHECK IS QUOTED BECAUSE TWO ROWS OTHERWISE READ AS ONE.

        This said only the element and the book, and the month's list printed
        *Days past due at AAHG has failed every month since Oct 2025* twice —
        because two rules can stand over the same element at the same book and
        both can have been failing for years. Read cold that is not a list with
        a repeat in it; it is a screen a reader stops trusting to count. The
        category alone was not enough either: two of the pairs are both
        consistency rules, and what separates them is what each one actually
        checks — so that is what the row says.
      */
      says: `${attributeById(deviation.attributeId).name} at ${entityById(deviation.entityId).name} — “${ruleById(deviation.ruleId).checks}” has failed every month since ${periodLabel(deviation.deviatingSince)}.`,
      proposal: null,
      notes: [
        {
          tone: 'warn',
          says: 'This is not an incident anybody is fixing.',
          detail:
            'A break that has recurred unbroken for this long is a state somebody has been living with, and nothing in this estate records who decided that or on what grounds. The open question is whether the records are wrong or the check is — nothing here holds what the delivering book meant by these values.',
        },
      ],
    }))

    return {
      'dq-monitoring': {
        found:
          proposals.length === 0
            ? `nothing deviating at ${periodLabel(at)}`
            : `${proposals.length} ${proposals.length === 1 ? 'break' : 'breaks'}, on ${deviations.reduce((total, deviation) => total + deviation.recordsDeviating, 0).toLocaleString('en-GB')} records${standing.length === 0 ? '' : `, ${standing.length} of them no longer incidents`}`,
        /* Grouped, under the rule in `derive/run.ts`: one convention, printed once. */
        headline: `${quality.checked.toLocaleString('en-GB')} ${quality.checked === 1 ? 'check ran' : 'checks ran'} in ${periodLabel(at)} and ${quality.deviated.toLocaleString('en-GB')} of them deviated${quality.notRun === 0 ? '' : `, with ${quality.notRun} that could not run at all`}. ${
          standing.length === 0
            ? 'Nothing has been deviating long enough to have stopped being news.'
            : `${standing.length} of the ${deviations.length} ${deviations.length === 1 ? 'break' : 'breaks'} have recurred unbroken for long enough that correcting them proposes what has already not happened.`
        }`,
        rows: [
          ...(breaks.length > 0
            ? breaks
            : [
                {
                  id: 'clean',
                  says: `Every check in force passed at ${periodLabel(at)}.`,
                  proposal: null,
                  notes: [
                    {
                      tone: 'plain' as const,
                      says: 'Which is an answer rather than an empty screen.',
                      detail: `${quality.checked.toLocaleString('en-GB')} ${quality.checked === 1 ? 'run' : 'runs'} in force at that close, and nothing to decide about any of them${quality.notRun === 0 ? '' : `. ${quality.notRun} could not run at all, which is a different thing from passing`}.`,
                    },
                  ],
                },
              ]),
          ...(lived.length > 0
            ? lived
            : [
                {
                  id: 'all-new',
                  says: `Every break at ${periodLabel(at)} is recent enough that somebody could still be said to be dealing with it.`,
                  proposal: null,
                  notes: [],
                },
              ]),
        ],
      },
    }
  },

  seeAlso: [
    {
      label: 'Is my report all right this month',
      detail:
        'The same close read from one consumer rather than from the estate: what it rests on, which runs stood behind it, whether they published before the books closed, and which of these breaks reach it.',
      go: { path: 'report', demand: undefined, selected: null },
    },
  ],

  exportAs: 'checks-run',
}
