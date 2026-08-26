import type { ActionOutcome, ActionRun, ResultRow } from '../model/actions'
import type { Period } from '../model/periods'
import { attributeById, findAttribute } from '../model/attributes'
import { findControl, regimeLabel } from '../model/controls'
import { terms } from '../model/terms'
import { sourceById } from '../model/sources'
import { ruleById } from '../model/dqRules'
import { entityById } from '../model/entities'
import { useCaseById } from '../model/useCases'
import { lineageNodeId } from '../model/nodeIds'
import { CURRENT_PERIOD, periodIndex, periodLabel, recordDateLabel } from '../model/periods'
import { attributeOptions, controlOptions, one, termOptions } from './shared'

/**
 * THE FOUR THAT HAVE TO HOLD UP IN FRONT OF SOMEBODY ELSE.
 *
 * Prove is asked *as at* a moment — which definition held, what the control
 * found, what the chain was, whether a close from two years ago still stands —
 * so every one of these carries its month as part of the question rather than
 * inheriting it from a control in the corner of the screen.
 *
 * **What Prove produces is an artefact.** A chain and an evidence pack are
 * things somebody files, forwards and reads two years later, which is why each
 * of these ends in a file rather than in a view. Three of the four cannot be
 * answered in this bank at all today: the chain is walkable only by somebody
 * who can read a graph, the pack is assembled by hand or not at all, and the
 * wording that held is reconstructed by asking whoever was there.
 *
 * **AND THE ONE THING NONE OF THEM MAY DO.** There is no point-in-time snapshot
 * store anywhere in this estate, so nothing holds the figures as they stood at a
 * close. What these can honestly show is the *wording* that held, the chain that
 * ran, what the checks found, and every reason a figure would come out
 * differently if it were recomputed today — each evidenced from the record.
 * What none of them shows is the figure itself. Two numbers side by side would
 * mean inventing the one on the left, which is precisely the behaviour this
 * environment exists to argue against, and the moment one of these prints one to
 * be helpful the whole argument goes with it.
 */

/**
 * A record date as it reads inside a sentence.
 *
 * `recordDateLabel` answers "before this record opens" for the vocabulary the
 * bank already had when the record starts, which is right on its own and reads
 * as "approved in before this record opens" the moment it follows a preposition.
 * One helper rather than four declarations each working round it.
 */
function dated(date: string): string {
  return date === 'in-force-at-open' ? 'before this record opens' : `in ${recordDateLabel(date)}`
}

/** The month the question is asked at: the person's answer, or the shell's. */
function asAt(answers: Readonly<Record<string, string | string[]>>, fallback: Period): Period {
  const asked = one(answers, 'period')
  return asked === '' ? fallback : asked
}

/**
 * The sub-question every one of these asks second, written once.
 *
 * Prove without a month is not a shorter question, it is a different one — and
 * four declarations each wording "as at" their own way would teach the control
 * four times.
 */
const AS_AT = {
  id: 'as-at',
  asks: 'As at which month',
  why: 'Prove is always asked as at a moment. The month is the question rather than a setting on the page, and the answer is about that close and no other.',
  fields: [
    /*
      No initial value: a month box falls back to the latest close through the
      shell, which reads it out of the address the same way every other period
      control in this environment does. See `FieldKind`.
    */
    { id: 'period', label: 'As at', kind: 'period' as const, required: true },
  ],
} as const

/* ======================================== 1 · show the definition as it stood */

/**
 * WHICH DEFINITION HELD IN JUNE 2024?
 *
 * The lexicon keeps its versions, so this is one of the few things about a past
 * close that can be answered exactly: the wording of the time, the change that
 * replaced it, and the reason recorded for the change.
 *
 * **And it stops precisely there.** Knowing what the words meant is not knowing
 * what the number was, and this action says so beside the wording rather than
 * letting a reader assume the second follows from the first.
 */
export const showTheDefinitionAsItStood: ActionRun = {
  asks: [
    {
      id: 'which-term',
      asks: 'Which term',
      why: 'One term of the lexicon. Its wording is versioned, so what held at a past close is a fact the record can produce rather than a recollection.',
      fields: [
        {
          id: 'term',
          label: 'The term',
          kind: 'choice',
          required: true,
          options: termOptions,
          placeholder: 'Choose the term…',
        },
      ],
    },
    AS_AT,
  ],

  agents: [
    {
      capabilityId: 'frim-bldm-proposal',
      reads: 'the lexicon, its versions and the reasons recorded against them',
      doing: 'reading the wording that was in force at that close',
      title: 'The wording that held, and the one that replaced it',
      lead: 'What the bank was bound by at that month, what it is bound by now, and — where they differ — the change that came between them with the reason recorded for it. A definition without its history is a definition somebody can be told anything about.',
      emptyBecause:
        'No term in the lexicon carries that id, so there is no wording to produce. An address can outlive the thing it pointed at.',
    },
    {
      capabilityId: 'reconciliation-explanation',
      reads: 'the consumers reading this term and the chains behind their figures',
      doing: 'working out what a recomputation would move',
      title: 'What reading it again today would move',
      lead: 'The same concept, two reports, a different number. Where the wording has moved since, or two consumers apply their own readings of it, a figure recomputed today counts a different population than the return filed at the time did — and this names each of those rather than reporting a variance.',
      emptyBecause:
        'Nothing reads this term as at that close, so there is no second figure for it to differ from. Where nobody applies a definition, nothing turns on it having changed.',
    },
  ],

  commit: (answers) => one(answers, 'term'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const termId = subject ?? one(answers, 'term')
    const term = terms.find((candidate) => candidate.id === termId)
    if (term === undefined) return {}

    const at = asAt(answers, period)
    const then = estate.definitionAt(term, at)
    /* What it means now, so that "it has not moved since" is a counted answer rather than a hope. */
    const now = estate.definitionAt(term, CURRENT_PERIOD)

    /* The first version that took effect after the close being asked about. */
    const replaced = [...term.versions]
      .filter((version) => version.from !== 'in-force-at-open' && periodIndex(version.from) > periodIndex(at))
      .sort((left, right) => periodIndex(left.from) - periodIndex(right.from))[0]

    const wording: ResultRow[] =
      then === null
        ? [
            {
              id: `term:${term.id}:none`,
              says: `Nothing was in force for ${term.name.toLowerCase()} as at ${periodLabel(at)}.`,
              proposal: null,
              notes: [
                {
                  tone: 'warn',
                  says:
                    term.approvedAt === null
                      ? 'It has never been approved, and it had not been approved by then either.'
                      : `It was approved in ${recordDateLabel(term.approvedAt)}, which is after the close being asked about.`,
                  detail: `Requested ${dated(term.requestedAt)}. Anything reported under this name at ${periodLabel(at)} was reported under a meaning nobody was bound by — which is a finding rather than an absence of one.`,
                },
              ],
            },
          ]
        : [
            {
              id: `term:${term.id}:then`,
              says: `As at ${periodLabel(at)}, ${term.name.toLowerCase()} meant: ${then}`,
              proposal: null,
              notes: [
                {
                  tone: 'plain',
                  says: `Resting on ${term.basis}.`,
                  detail: `Requested ${dated(term.requestedAt)}, approved ${term.approvedAt === null ? 'never' : dated(term.approvedAt)}, and carried in ${term.versions.length} ${term.versions.length === 1 ? 'version' : 'versions'} across this record.`,
                },
              ],
            },
            {
              id: `term:${term.id}:now`,
              says:
                now === then
                  ? `The wording has not moved since. What ${term.name.toLowerCase()} means today is what it meant at ${periodLabel(at)}.`
                  : `Today it means: ${now}`,
              proposal: null,
              notes:
                replaced === undefined
                  ? []
                  : [
                      {
                        tone: 'warn',
                        says: `Replaced in ${recordDateLabel(replaced.from)}.`,
                        detail:
                          replaced.reason === ''
                            ? 'Nothing records why. A wording that changed for a reason nobody wrote down is a wording nobody can defend at the close it changed on.'
                            : replaced.reason,
                      },
                    ],
            },
          ]

    /* ------------------------------------ what recomputing it would move */

    const reconciliations = estate.reconciliationsFor(term.id, at)
    const parting = reconciliations.filter((reconciliation) => !reconciliation.ties)

    const moves: ResultRow[] = parting.map((reconciliation) => ({
      id: `reconcile:${reconciliation.left.useCaseId}:${reconciliation.right.useCaseId}`,
      says: `${reconciliation.left.useCaseName} and ${reconciliation.right.useCaseName} do not read ${term.name.toLowerCase()} the same way as at ${periodLabel(at)}.`,
      proposal: null,
      notes: [
        {
          tone: 'conflict',
          says:
            reconciliation.since === null
              ? 'Nothing dates the divergence.'
              : `Diverging since ${periodLabel(reconciliation.since)}.`,
          detail: reconciliation.divergences.map((divergence) => `${divergence.atLabel}: ${divergence.says}`).join(' '),
        },
      ],
    }))

    const honesty: ResultRow = {
      id: 'no-snapshot',
      says: `What cannot be shown beside any of this is the figure as it stood at ${periodLabel(at)}.`,
      proposal: null,
      notes: [
        {
          tone: 'warn',
          says: 'No snapshot of a close is held anywhere in this bank.',
          detail:
            'So nothing — here, or in any system this reads — can put the number as it was beside the number as it would be. Printing two figures would mean inventing the one on the left. What is produced instead is every reason it would come out differently, each one evidenced from the record, which is what a model validator can actually act on.',
        },
      ],
    }

    return {
      'frim-bldm-proposal': {
        found:
          then === null
            ? `nothing in force at ${periodLabel(at)}`
            : now === then
              ? `one wording, unchanged since ${periodLabel(at)}`
              : `the wording of ${periodLabel(at)}, since replaced`,
        headline:
          then === null
            ? undefined
            : `${term.name} as at ${periodLabel(at)}${now === then ? ', and it is still the wording in force' : `, and the wording in force now is not the same one`}.`,
        rows: wording,
      },
      'reconciliation-explanation': {
        found:
          parting.length === 0
            ? `nothing reading it apart at ${periodLabel(at)}`
            : `${parting.length} ${parting.length === 1 ? 'pair' : 'pairs'} of consumers reading it apart`,
        headline: `${reconciliations.length} ${reconciliations.length === 1 ? 'pair of consumers reads' : 'pairs of consumers read'} ${term.name.toLowerCase()} as at ${periodLabel(at)}, of which ${parting.length} do not reconcile.`,
        rows: [...moves, honesty],
      },
    }
  },

  seeAlso: [
    {
      label: 'Reproduce a close and explain the difference',
      detail:
        'The whole of it rather than one term: every reason a report from that month would come out differently if it were recomputed today — a definition reworded since, a run the close was struck without, a check whose records were repaired afterwards. It is the requirement model validation actually has.',
      go: { path: 'reproduce', demand: undefined, selected: null },
    },
  ],

  exportAs: 'definition-as-it-stood',
}

/* ==================================================== 2 · trace to source */

/**
 * WHERE DID THIS FIGURE COME FROM?
 *
 * The chain back to the register it originated in, across all four blocks, with
 * the breaks left in rather than smoothed over. The breaks are the answer: a
 * chain that reads end to end is the exception here, and where it stops — an
 * undocumented step, a register nobody registered, an extract nothing models —
 * is exactly what an examiner asks about.
 */
export const traceToSource: ActionRun = {
  asks: [
    {
      id: 'which-figure',
      asks: 'Which figure',
      why: 'One element as it was reported. The chain behind it is specific to it, and so are the places it stops.',
      fields: [
        {
          id: 'attribute',
          label: 'The figure',
          kind: 'choice',
          required: true,
          options: attributeOptions,
          placeholder: 'Choose the figure…',
        },
      ],
    },
    AS_AT,
  ],

  agents: [
    {
      capabilityId: 'lineage-qa',
      reads: 'the lineage graph, business and technical, and where it stops',
      doing: 'walking the chain back to the register it came from',
      title: 'The path back, with the breaks in it',
      lead: 'Every step from the reported figure to the register it originated in, in the order the walk found them — and every place the chain cannot be read through, named rather than reported as a percentage. Finding a break is not a separate question: you find one by walking a chain.',
      emptyBecause:
        'Nothing in the estate as at that close carries this figure, so there is no chain behind it to walk. A thing that did not exist yet has no origin.',
    },
    {
      capabilityId: 'golden-source',
      reads: 'the source registrations, the feed definitions and what actually arrives',
      doing: 'checking the far end of the chain against what is registered',
      title: 'Whether the far end is the register of record',
      lead: 'Where a chain ends and where a datum is registered as originating are two different statements, and they are allowed to disagree. Where they do, the disagreement goes on the table rather than being resolved quietly in favour of whichever one the walk happened to find.',
      emptyBecause:
        'No register is registered for this figure as at that close, so there is nothing for the end of the chain to agree or disagree with — which is itself what the chain is running out of.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    const at = asAt(answers, period)
    const origin = estate.originOf(lineageNodeId('attribute', attributeId), at)
    const golden = estate.goldenSourceAsAt(attributeId, at)

    const steps: ResultRow[] = origin.walk.steps.map((step) => ({
      id: `step:${step.node.id}`,
      says: `${'· '.repeat(Math.min(step.depth, 6))}${step.node.label}${step.via === null ? ' — the figure itself' : ` — reached by ${step.via.kind}`}`,
      proposal: null,
      notes: [],
    }))

    const breaks: ResultRow[] = origin.walk.breaks.map((gap) => ({
      id: `break:${gap.nodeId}`,
      says: `${gap.label} — the chain cannot be read through this.`,
      proposal: null,
      notes: [{ tone: 'warn', says: gap.says }],
    }))

    /*
      Authoritative candidates first, then the stores that also hold it and are
      the record of nothing. The distinction is the whole of this agent: where a
      datum genuinely originates, and where it also happens to sit, are two
      different statements, and collapsing them is how a copy comes to be
      treated as a source.
    */
    const claims: ResultRow[] = [
      ...golden.candidates.map((claim) => ({
        id: `claim:${claim.source.id}`,
        says: `${claim.source.name} — registered as a source of record since ${recordDateLabel(claim.from)}. It claims ${claim.claim}`,
        proposal: null,
        notes:
          golden.status === 'contested'
            ? [
                {
                  tone: 'conflict' as const,
                  says: 'It is not the only register claiming to be the record for this.',
                  detail:
                    'Two authoritative registrations over one datum is not resolved here and is not resolved anywhere else either — it is put on the table inside a minute instead of inside a fortnight of asking around.',
                },
              ]
            : [],
      })),
      ...golden.alsoHeldIn.map((claim) => ({
        id: `also:${claim.source.id}`,
        says: `${claim.source.name} also holds it, since ${recordDateLabel(claim.from)}, and is registered as the record for nothing.`,
        proposal: null,
        notes: [
          {
            tone: 'warn' as const,
            says: 'A copy rather than an origin.',
            detail:
              'A chain traced by whoever happens to look here would arrive at this register and stop, which is how a copy comes to be quoted as a source in a paper nobody re-checks.',
          },
        ],
      })),
    ]

    return {
      'lineage-qa': {
        found:
          origin.walk.steps.length === 0
            ? 'no chain behind it'
            : origin.walk.breaks.length === 0
              ? `${origin.walk.steps.length} steps, readable end to end`
              : `${origin.walk.steps.length} steps and ${origin.walk.breaks.length} ${origin.walk.breaks.length === 1 ? 'break' : 'breaks'}`,
        headline: origin.says,
        rows: [...steps, ...breaks],
      },
      'golden-source': {
        found:
          golden.status === 'registered'
            ? 'one registered source of record'
            : golden.status === 'contested'
              ? `${golden.candidates.length} authoritative claimants, and they contradict each other`
              : 'no register claims it',
        headline:
          golden.status === 'registered'
            ? `${golden.source!.name} is the registered source of ${attribute.name.toLowerCase()} as at ${periodLabel(at)}${golden.alsoHeldIn.length === 0 ? '.' : `, and ${golden.alsoHeldIn.length} other ${golden.alsoHeldIn.length === 1 ? 'store holds' : 'stores hold'} it as well.`}`
            : golden.status === 'contested'
              ? `${golden.candidates.length} registers are each registered as the record for ${attribute.name.toLowerCase()} as at ${periodLabel(at)}. The chain above ran through one of them.`
              : `No register is registered as the source of ${attribute.name.toLowerCase()} as at ${periodLabel(at)}.`,
        rows:
          claims.length > 0
            ? claims
            : [
                {
                  id: 'unregistered',
                  says: `No register is registered as the source of ${attribute.name.toLowerCase()} as at ${periodLabel(at)}.`,
                  proposal: null,
                  notes: [
                    {
                      tone: 'warn',
                      says: 'The chain runs out rather than arriving somewhere.',
                      detail:
                        'A figure whose origin is not registered can be traced to whichever system somebody happened to look in, and two people tracing it will arrive at two answers and both be able to defend them.',
                    },
                  ],
                },
              ],
      },
    }
  },

  seeAlso: [
    {
      label: 'See it drawn',
      detail:
        'The same chain as a picture rather than a list, walkable in either direction and to any depth — which is the reading a person does when they want to know what else is downstream of the same break.',
      go: (subject) => ({
        destination: 'quality',
        do: undefined,
        tab: 'lineage',
        node: subject === null ? undefined : lineageNodeId('attribute', subject),
        direction: 'upstream',
        demand: undefined,
        selected: null,
      }),
    },
  ],

  exportAs: 'where-it-came-from',
}

/* ==================================================== 3 · show the build chain */

/**
 * SHOW ME THE CHAIN FROM SOURCE TO REPORTED LINE.
 *
 * The whole thing forwards: the registers that feed it, every step that builds
 * it, the product it lands in, the consumer data sets drawn from that product
 * and the reports at the far end — with the steps nobody ever wrote down marked
 * as exactly that.
 *
 * The integration block owns no capability, and both agents here belong to
 * somebody else. The environment shows that by naming them rather than by
 * saying it.
 */
export const showTheBuildChain: ActionRun = {
  asks: [
    {
      id: 'which-figure',
      asks: 'Which reported figure',
      why: 'One element, walked forwards from the registers it arrives in to the reports that publish it.',
      fields: [
        {
          id: 'attribute',
          label: 'The figure',
          kind: 'choice',
          required: true,
          options: attributeOptions,
          placeholder: 'Choose the figure…',
        },
      ],
    },
    AS_AT,
  ],

  /*
    ONE AGENT, AND WHAT IS MISSING FROM IT IS THE POINT.

    This action used to run two: a regulatory lineage agent that walked the
    whole path from the article of regulation to the reported line, and the
    Q&A agent marking where that path cannot be read. The first was not
    selected — the longest walk in the catalogue and the one that could only be
    built once everything else was there. What survives is the walk over the
    part of the chain this estate actually holds, register to report, with
    every stretch that exists only as code marked. The half that reached back
    to the clause is a question this screen still asks and nothing here can
    answer; `proveTouchpoints` declares it against the policy index rather than
    letting it disappear with the capability.
  */
  agents: [
    {
      capabilityId: 'lineage-qa',
      reads: 'the graph either side of it, every step that builds it, and the places the chain cannot be read through',
      doing: 'walking the chain end to end and marking every stretch that exists only as code',
      title: 'The chain, and where it cannot be read',
      lead: 'From the registers it arrives in, through every step that builds it, to the product it lands in and the reports that publish it — and, against that, the undocumented steps, the extracts nothing models, and the consumers on the far end of them. Every one of those runs perfectly well every month; what none of them has is anybody’s description of what it does, which is what an examiner is told today.',
      emptyBecause:
        'Nothing publishes this element as at that close, so there is no chain from a source to a reported line and nothing to be readable or unreadable. That is an answer: it arrives, or it does not, and either way nothing rebuilds it into anything.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    const at = asAt(answers, period)
    const build = estate.buildFor(attributeId, at)
    const served = build.product === null ? [] : estate.consumersServed(build.product.id, at)
    const asking = estate.useCasesForAttribute(attributeId, at)
    const extract = asking.filter((useCaseId) => !served.includes(useCaseId))

    const chain: ResultRow[] = [
      ...build.sourceIds.map((sourceId) => ({
        id: `source:${sourceId}`,
        says: `Arrives from ${sourceById(sourceId).name}, a register of record.`,
        proposal: null,
        notes: [],
      })),
      ...build.chain.steps.map((step) => ({
        id: `step:${step.id}`,
        says:
          step.documented && step.what !== ''
            ? `${step.name} — ${step.what}`
            : `${step.name} — nobody ever wrote down what this does.`,
        proposal: null,
        notes: [],
      })),
      ...(build.product === null
        ? []
        : [
            {
              id: `product:${build.product.id}`,
              says: `Lands in ${build.product.name}, rebuilt every month, carrying ${build.product.attributeIds.length} elements.`,
              proposal: null,
              notes: [],
            } as ResultRow,
          ]),
      ...build.dataSets.map((set) => ({
        id: `set:${set.id}`,
        says: `Drawn into ${set.name}, a consumer data set somebody built.`,
        proposal: null,
        notes: [],
      })),
      ...served.map((useCaseId) => ({
        id: `report:${useCaseId}`,
        says: `Published in ${useCaseById(useCaseId).name}.`,
        proposal: null,
        notes: [],
      })),
    ]

    const unreadable: ResultRow[] = [
      ...build.chain.undocumented.map((step) => ({
        id: `undocumented:${step.id}`,
        says: `${step.name} exists only as code.`,
        proposal: null,
        notes: [
          {
            tone: 'warn' as const,
            says: 'It has run every month since it was stood up and nothing anywhere describes it.',
            detail: `Running since ${recordDateLabel(step.since)}. What it does to ${attribute.name.toLowerCase()} can be established by reading code and in no other way, which is why a definition change that passes through here has to be reasoned through blind.`,
          },
        ],
      })),
      ...extract.map((useCaseId) => ({
        id: `extract:${useCaseId}`,
        says: `${useCaseById(useCaseId).name} asks for this and nothing built carries it there.`,
        proposal: null,
        notes: [
          {
            tone: 'warn' as const,
            says: 'It reads an extract that nothing here models.',
            /*
              This read "downstream of every break above". There are no breaks
              above: this is the chain, and the breaks are in the month's
              checks two actions away. The sentence was written for the screen
              that lists them and carried over unread, which left a reader
              looking up the page for something that was never on it.
            */
            detail:
              'Which means it sits downstream of anything that goes wrong with this element without appearing anywhere as downstream of it — and it is the consumer nobody thinks to tell when one of them is repaired.',
          },
        ],
      })),
    ]

    /*
      ONE BLOCK OUT OF WHAT USED TO BE TWO, AND THE ROWS ARE APPENDED RATHER
      THAN INTERLEAVED. The chain reads forward and the unreadable stretches
      are a commentary on it, so the commentary sits under the thing it is
      about — which is also what keeps every row id exactly what it was.
    */
    return {
      'lineage-qa': {
        found:
          build.product === null
            ? 'no chain, because nothing publishes it'
            : `${build.sourceIds.length} in, ${build.chain.steps.length} steps, ${served.length} ${served.length === 1 ? 'report' : 'reports'} out${
                unreadable.length === 0
                  ? ', all of it readable'
                  : `, ${[
                      build.chain.undocumented.length === 0
                        ? null
                        : `${build.chain.undocumented.length} undocumented ${build.chain.undocumented.length === 1 ? 'step' : 'steps'}`,
                      extract.length === 0
                        ? null
                        : `${extract.length} ${extract.length === 1 ? 'consumer' : 'consumers'} on an extract`,
                    ]
                      .filter((part): part is string => part !== null)
                      .join(' and ')}`
              }`,
        /*
          THREE CASES, BECAUSE TWO OF THEM ARE NOT THE SAME FAILURE.

          This had two: everything readable, or "N of M steps exist only as code
          — the chain runs; it cannot be explained". But the block also reports
          the consumers on an unmodelled extract, and those fire the second
          branch on their own — so a chain whose every step is documented was
          headed "0 of 3 steps exist only as code. The chain runs; it cannot be
          explained", which is a nought and a contradiction in one sentence
          over an element whose chain reads perfectly well. Days past due, the
          first element anybody picks, is exactly that case.
        */
        headline:
          build.product === null
            ? build.absence
            : `${attribute.name} runs from ${build.sourceIds.length} ${build.sourceIds.length === 1 ? 'register' : 'registers'} through ${build.chain.steps.length} ${build.chain.steps.length === 1 ? 'step' : 'steps'} into ${build.product.name} as at ${periodLabel(at)}. ${
                unreadable.length === 0
                  ? 'It can be read end to end, which is the exception here rather than the rule.'
                  : build.chain.undocumented.length === 0
                    ? `Every step behind it was written down. What cannot be read is the far end: ${extract.length} ${extract.length === 1 ? 'consumer takes' : 'consumers take'} it through an extract nothing here models.`
                    : `${build.chain.undocumented.length} of ${build.chain.steps.length} steps behind it exist only as code. The chain runs; it cannot be explained.`
              }`,
        rows: [
          ...(chain.length > 0
            ? chain
            : [
                {
                  id: 'nothing',
                  says: `Nothing publishes ${attribute.name.toLowerCase()} as at ${periodLabel(at)}.`,
                  proposal: null,
                  notes: [{ tone: 'warn' as const, says: 'There is no chain to show.', detail: build.absence }],
                },
              ]),
          ...(unreadable.length > 0
            ? unreadable
            : [
                {
                  id: 'readable',
                  says: `Every step behind ${attribute.name.toLowerCase()} was written down, and every consumer asking for it is served through something somebody built, as at ${periodLabel(at)}.`,
                  proposal: null,
                  notes: [],
                },
              ]),
        ],
      },
    }
  },

  exportAs: 'the-build-chain',
}

/* ================================================ 4 · assemble the evidence pack */

/**
 * SOMEBODY IS ASKING WHAT STANDS BEHIND THIS CONTROL.
 *
 * Everything a pack contains is already in the estate — the runs, what they
 * read, what they found, the role that has to sign. What does not exist is
 * anybody putting it together, which is why most closes have nothing behind them
 * and the ones that do took the better part of a month.
 *
 * The cost comes from the evidence model's own arithmetic rather than from a
 * figure written here, so it moves when the estate does: onboard two more
 * entities and the same pack takes longer, for exactly the reason a reader would
 * expect.
 */
export const assembleTheEvidencePack: ActionRun = {
  asks: [
    {
      id: 'which-control',
      asks: 'Which control',
      why: 'One framework standing over one element. A pack is evidence that this control was discharged at this close, and both halves of that are specific.',
      fields: [
        {
          id: 'control',
          label: 'The control',
          kind: 'choice',
          required: true,
          options: controlOptions,
          placeholder: 'Choose the control…',
        },
      ],
    },
    AS_AT,
  ],

  /*
    ONE AGENT DOING BOTH HALVES, WHICH IS THE WHOLE OF WHY THE OWNERS PUT THEM
    ON ONE ROW.

    A pack proves one control at one close. Read on its own it is assurance,
    and the thing it is silent about — the elements nothing is watching at all
    — is exactly what a reader takes away from it unless the same answer says
    so. This action used to run two agents so that the second could say it;
    they are one capability now, and the block below says both in one voice
    because a reader who can find the seam can also fund one side of it.
  */
  agents: [
    {
      capabilityId: 'smart-control-framework',
      reads: 'the runs behind the control, what each read and what it found, and the framework read against the critical-element register',
      doing: 'putting the pack together, and counting what it is silent about',
      title: 'The pack, and what it does not evidence',
      lead: 'What ran, what it read, what came out, and who signs — assembled in one handling where today it is weeks of finding, printing and explaining, with the sign-off left where it belongs, because a pack nobody signed is the whole reason a pack is worth anything. And beside it the population this pack says nothing about: the critical elements nothing is watching at all, which is set arithmetic over registers the bank already has.',
      emptyBecause:
        'No control in this estate carries that id, so there is nothing to assemble and nothing to be covered or uncovered. A pack of nothing would read as evidence, which is worse than no pack at all.',
    },
  ],

  commit: (answers) => one(answers, 'control'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const controlId = subject ?? one(answers, 'control')
    const control = findControl(controlId)
    if (control === null) return {}

    const at = asAt(answers, period)
    const assembly = estate.packAssembly(controlId, at)
    const coverage = estate.coverageOfControlsAsAt(at)
    const uncovered = estate.uncoveredAsAt(at)

    const runs: ResultRow[] =
      assembly === null
        ? []
        : assembly.runs.map((run) => ({
            id: `run:${run.ruleId}:${run.entityId}`,
            says: `${ruleById(run.ruleId).checks} — at ${entityById(run.entityId).name}: ${run.outcome}, ${run.recordsDeviating.toLocaleString('en-GB')} of ${run.recordsChecked.toLocaleString('en-GB')} records.`,
            proposal: null,
            notes:
              run.outcome === 'passed' || run.note === ''
                ? []
                : [{ tone: 'warn' as const, says: run.note }],
          }))

    const signOff: ResultRow = {
      id: 'sign-off',
      says: `${assembly?.signedOffBy ?? control.signedBy} signs this pack, and nothing here can do that on their behalf.`,
      proposal: null,
      notes: [
        {
          tone: 'plain',
          says: `${regimeLabel(control.regime)}, attested ${control.attestation}.`,
          detail:
            assembly === null || assembly.cost === null
              ? control.proof
              : assembly.assembled === null
                ? `Assembling it by hand is ${assembly.cost.runs} runs to find, print and explain — ${assembly.cost.gatherDays} working ${assembly.cost.gatherDays === 1 ? 'day' : 'days'} once the month had published, and ${assembly.cost.signOffDays} more waiting for the signature. The pack is assembled here; it is not signed, which is the whole reason it is worth anything.`
                : `A pack was assembled at the time and signed on day ${assembly.assembled.signedOffOnDay}. The same contents, produced in one handling instead of over ${assembly.cost.gatherDays} working days.`,
        },
      ],
    }

    const gaps: ResultRow[] = [
      {
        id: 'coverage',
        says: `${coverage.uncovered} of ${coverage.criticalElements} critical elements had nothing standing over them as at ${periodLabel(at)}.`,
        proposal: null,
        notes:
          uncovered.length === 0
            ? []
            : [
                {
                  tone: 'warn',
                  says: 'None of them is evidenced by this pack or by any other.',
                  detail: uncovered
                    .slice(0, 6)
                    .map((element) => element.name)
                    .join(' · '),
                },
              ],
      },
      {
        id: 'months-without',
        says: `${estate.monthsWithNoEvidence().length} closes in this record have no assembled pack behind any control at all.`,
        proposal: null,
        notes: [
          {
            tone: 'plain',
            says: 'Which is what makes assembling one an event rather than a routine.',
            detail:
              'A control that is discharged and cannot be shown to have been discharged is, to anybody outside the bank, a control that was not discharged.',
          },
        ],
      },
    ]

    return {
      'smart-control-framework': {
        found:
          assembly === null
            ? `nothing to assemble, and ${coverage.uncovered} critical ${coverage.uncovered === 1 ? 'element' : 'elements'} with nothing over them`
            : `${assembly.runs.length} runs — ${assembly.passed} passed, ${assembly.deviated} deviated, ${assembly.notRun} could not run — and ${coverage.uncovered} critical ${coverage.uncovered === 1 ? 'element' : 'elements'} with nothing over them`,
        headline: `${assembly?.says === undefined ? `Nothing ran under this control at ${periodLabel(at)}, so there is no pack to assemble.` : assembly.says} It evidences one control at ${periodLabel(at)}, and says nothing about the ${coverage.uncovered} critical elements nothing is watching.`,
        rows: assembly === null ? gaps : [...runs, signOff, ...gaps],
      },
    }
  },

  seeAlso: [
    {
      label: 'What nothing is watching at all',
      detail:
        'The whole population rather than the one control: every critical element with no control over it, and every element two frameworks are stacked on. A priority list instead of a feeling, and the cheapest real thing in the catalogue.',
      go: { path: 'coverage', demand: undefined, selected: null },
    },
  ],

  /*
    NAMED FOR THE ONE CONTROL IT EVIDENCES, BECAUSE THE SITUATION TOOK THE
    PLAIN NAME AND HAS THE BETTER CLAIM TO IT.

    `exportAs` is the first half of a filename and the month is the second, so
    two runs sharing one both come out as `evidence-pack-as-at-2026-06.xlsx` and
    nobody holding the two files can tell which is which. This one is a pack for
    one framework standing over one element at one close; §6.7's is every
    element a report rests on, with its issue register and the chain beneath
    what could not be shown. Both are honestly called an evidence pack, and only
    one of them can be called it in a filename.
  */
  exportAs: 'evidence-for-one-control',
}
