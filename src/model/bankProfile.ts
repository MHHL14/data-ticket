import { situationById, situations } from './situations'
import { entities } from './entities'
import { matches, readFieldValue, type Answers, type Field, type FieldValue } from './fields'

/**
 * WHAT ONLY YOU KNOW — THE EIGHT FACTS NO SUPERVISORY PACKAGE CONTAINS.
 *
 * A technical reporting package fills about sixty per cent of a requirement
 * dossier. It names the templates, the data points, the dimensions, the
 * allowed values, the published validation rules and the legal reference
 * chain. What it cannot contain, ever, in any version, is a fact about *this*
 * bank: which entities are consolidated into which perimeter, which framework
 * the amounts are measured on, which of the hundred-odd national options this
 * bank's supervisor actually applies to it, where its own thresholds sit, and
 * which of its data elements it has decided are critical.
 *
 * **These eight are the other forty per cent, and this block is the best
 * argument in the whole demonstration.** Not *the machine does the work* —
 * that claim collapses the first time somebody in the room asks what happens
 * to the part that needs judgement. The claim here is narrower and survives
 * the question: the machine does the sixty per cent nobody enjoys, and puts
 * the forty per cent that needs judgement squarely on the table, with the
 * question attached and the reason it is being asked printed beside it.
 *
 * They are registered once and pre-filled everywhere they recur. An
 * environment that asked for the consolidation basis again in the second
 * situation would have made the first registration worthless, which is exactly
 * what every intake form this is meant to replace does today.
 *
 * WHERE A VISITOR'S CORRECTION IS KEPT, AND WHY IT IS NOT A NEW MECHANISM.
 *
 * There are two different things here and only one of them is state. What the
 * bank registered is *data*: it sits below as `registeredProfile`, in the same
 * way the entity register and the lexicon sit in their own files, and it is
 * the same for every visitor. What a visitor *changes* is a fact about that
 * visitor, and this environment already has exactly one place for those — the
 * session, which holds their decisions, the demands they raised, and the
 * coverage assumptions they set to what they believe.
 *
 * A corrected consolidation basis is the same kind of thing as an adjusted
 * coverage assumption, to the letter: it cannot be derived, because it did not
 * come from the estate; it has to survive a reload, because nobody wants to
 * retype their perimeter; it has to leave with the exported session, because
 * that is what makes a decision something to show a colleague; and it has to
 * disappear on reset, because a shared link two weeks in is otherwise full of
 * somebody else's bank. Giving it a store of its own would mean two mechanisms
 * with two lifetimes and one *reset* that only cleared one of them — and the
 * first screen to hold a correction in component state would have invented a
 * third. So the overlay lives on `Session.bankProfile`, it is resolved by
 * `profileWith` here, and the only door from a view into the resolved profile
 * is `estateWith(session).bankProfile()`, which is the door every other figure
 * in this environment already comes through.
 *
 * **The registered answers are never overwritten.** An overlay entry is
 * somebody who considered the bank's answer and disagreed with it; a missing
 * entry is the register speaking for itself. Only the second may quietly
 * follow the register if the register ever changes, which is the same
 * distinction `withAssumedCoverage` keeps and for the same reason.
 *
 * WHERE THE BLOCK IS SHOWN, AND WHY THAT IS COMPUTED.
 *
 * A situation is a chain of agents. A field names the agents that read it. So
 * the block a situation shows is the intersection of the two, and `recursIn`
 * computes it rather than reading it off a table kept by hand. Setting up a
 * new use case asks all eight — the design says so, and the chain that runs
 * there does read all eight. Establishing lineage asks two. A hand-kept table
 * would be a second place the answer lived, and it would fall out of step in
 * silence the first time an agent was added to a chain.
 */

/**
 * The eight, in the order the design lists them and the order the block draws
 * them in: the perimeter first, then the basis it is measured on, then the
 * lines the bank itself has drawn.
 */
export const BANK_PROFILE_FIELD_IDS = [
  'consolidation-basis',
  'legal-entities',
  'accounting-framework',
  'derogations',
  'thresholds',
  'criticality',
  'declared-precision',
  'materiality',
] as const

export type BankProfileFieldId = (typeof BANK_PROFILE_FIELD_IDS)[number]

export function isBankProfileField(id: string): id is BankProfileFieldId {
  return (BANK_PROFILE_FIELD_IDS as readonly string[]).includes(id)
}

export const bankProfileFields: readonly Field[] = [
  {
    id: 'consolidation-basis',
    label: 'Consolidation basis',
    kind: 'dropdown',
    required: true,
    /*
      The intake needs it to know what it is writing a requirement about; the
      availability agent needs it because coverage is answered over a
      perimeter; the reconciliation agent needs it because consolidation scope
      is the first of the axes on which two reports differ. The number that
      belongs in that sentence is read off `model/bridge.ts` and never written
      down: the design says fourteen and then enumerates twenty.
    */
    readBy: ['intake-agent', 'availability-readiness', 'reconciliation-explanation'],
    why: 'Which entities are added together decides what every figure below is a figure of',
    options: {
      from: 'list',
      options: [
        { id: 'accounting', label: 'Accounting' },
        { id: 'prudential', label: 'Prudential' },
        { id: 'liquidity', label: 'Liquidity' },
        { id: 'resolution-group', label: 'Resolution group' },
      ],
    },
  },
  {
    id: 'legal-entities',
    label: 'Legal entities in scope',
    kind: 'multi',
    required: true,
    /*
      And the reconciliation agent, added last and for a reason that took a
      broken figure to find. A bridge between two reports is a difference
      between two populations, and a population counted over the entities this
      record happens to hold rather than over the ones this bank consolidates is
      a population of a different bank. The reporting unit is one of the axes
      §6.6 says two reports part company on; it cannot be one without this.
    */
    readBy: [
      'availability-readiness',
      'dq-monitoring',
      'sourcing-agreement-consistency',
      'reconciliation-explanation',
    ],
    why: 'Availability, quality and delivery are each answered per entity, and a bridge between two reports is counted over the same population',
    /* The bank's own entity register, which this estate holds. */
    options: { from: 'register', register: 'entities' },
  },
  {
    id: 'accounting-framework',
    label: 'Accounting framework',
    kind: 'dropdown',
    required: true,
    readBy: ['frim-bldm-proposal', 'reconciliation-explanation'],
    why: 'Two entities measuring one term on different frameworks report two figures, and the attribute is proposed against one of them',
    options: {
      from: 'list',
      options: [
        { id: 'ifrs-endorsed', label: 'IFRS, as endorsed for use here' },
        { id: 'ifrs-issued', label: 'IFRS, as issued' },
        { id: 'ngaap-banking', label: 'National GAAP, banking regime' },
        { id: 'ngaap-general', label: 'National GAAP, general regime' },
      ],
    },
  },
  {
    id: 'derogations',
    label: 'Derogations and national options',
    kind: 'multi',
    required: false,
    readBy: ['intake-agent', 'availability-readiness', 'reconciliation-explanation'],
    why: 'A derogation takes exposures out of the population, so a rule written without it fails on rows that were never in scope',
    /**
     * THE ONE FIELD IN THIS BLOCK WITH NOTHING TO OFFER, AND IT SAYS SO.
     *
     * The capital regulation carries well over a hundred national options and
     * derogations; which of them apply is a fact about this bank and its own
     * supervisor. Choosing from them means choosing out of a structured index
     * of policy and regulation, clause by clause — the sixth precondition, the
     * one added late, and the one nobody has built. A plausible list typed out
     * here would be indistinguishable on screen from a real one, and a visitor
     * would have no way to tell that the environment had made it up.
     */
    options: {
      from: 'unbuilt',
      dependency: {
        name: 'Structured policy & regulation index',
        costs:
          'There is nothing to select from, so the derogations that apply are typed out as sentences and carry no clause behind them. Every requirement derived under one of them inherits that: the agent can repeat what you wrote and cannot cite where it comes from, which is the difference between a requirement a supervisor can follow back and a note in a field.',
      },
    },
  },
  {
    id: 'thresholds',
    label: 'Thresholds and triggers',
    /**
     * A FIGURE AND THE LEVEL IT IS READ AT, BECAUSE BOTH HALVES ARE THE BANK'S
     * TO DECIDE.
     *
     * §5's example is not €25,000. It is €25,000 **at debtor level, not per
     * instrument** — and the level is the half it names as the reason no
     * supervisory package can contain this. The same figure read per debtor
     * and per instrument counts two different populations, and which one this
     * bank means is a judgement somebody made.
     *
     * This field held the level in its unit, as the string *EUR per debtor*,
     * where nobody could change it: an answer reading the boundary per
     * instrument failed the unit check, was dropped without a word, and the
     * bank's own reading came back instead. That is a field asking its
     * question and pre-answering half of it — the one thing this block, of all
     * blocks, may not do. So the level is chosen, from two options, and *per
     * debtor* is registered because that is what this bank registered.
     */
    kind: 'measure',
    /*
      Not required, and neither is the field below it. Plenty of populations
      carry no threshold at all, and requiring one would teach a visitor to
      type a figure they do not have — which is the same failure the precision
      field two rows down exists to warn about.
    */
    required: false,
    readBy: ['control-quality-requirements', 'impact-of-sourcing-change', 'reconciliation-explanation'],
    why: 'The boundary decides which rows enter the population, and reading it per debtor rather than per instrument counts a different one',
    options: {
      from: 'list',
      options: [
        { id: 'per-debtor', label: 'Per debtor' },
        { id: 'per-instrument', label: 'Per instrument' },
      ],
    },
    unit: 'EUR',
  },
  {
    id: 'criticality',
    label: 'Criticality (CDE)',
    kind: 'dropdown',
    required: true,
    /*
      Not the lineage agent, which §6.5 says asks for nothing: it comes into
      motion when a check falls and picks up the attribute that fell. Naming it
      here changed nothing about the chains it runs in — the DQ Generator reads
      the rating in the same one — and was the only reason the rating appeared
      in the block of *Reconcile*, which asks about perimeters, thresholds and
      precision and never about what is critical.
    */
    readBy: ['control-quality-requirements', 'smart-control-framework'],
    why: 'What gets a check, a control and a traced path all the way back is decided by this rating',
    options: {
      from: 'list',
      options: [
        { id: 'critical', label: 'Critical' },
        { id: 'important', label: 'Important' },
        { id: 'significant', label: 'Significant' },
        { id: 'unimportant', label: 'Unimportant' },
      ],
    },
    warning:
      'No formula produces this rating — every organisation that has tried to build one abandoned it — so it is a judgement somebody records and has to be able to defend, and nothing in this environment derives it from anything else.',
  },
  {
    id: 'declared-precision',
    label: 'Declared precision',
    kind: 'dropdown',
    required: true,
    readBy: ['control-quality-requirements', 'reconciliation-explanation'],
    why: 'It is this bank’s materiality threshold, and it sets the band a difference has to fall inside to count as immaterial',
    options: {
      from: 'list',
      options: [
        { id: 'units', label: 'To the unit' },
        { id: 'thousands', label: 'To the thousand' },
        { id: 'millions', label: 'To the million' },
      ],
    },
    /**
     * THE TRAP, SHOWN AS ONE.
     *
     * This field looks like a presentation choice and is a materiality
     * threshold. Answered as a presentation choice it is answered upwards —
     * to the unit looks more diligent than to the thousand — and the band you
     * are judged inside narrows with it, until differences that were always
     * going to be there start arriving as breaks. That is a failure the bank
     * manufactured for itself, and the second clause is the one that is
     * literal in the source: no figure may be adjusted so that a total appears
     * to add up.
     */
    warning:
      'This is a threshold, not a presentation choice. Declaring more precision than you hold manufactures failures: it narrows your own tolerance band until differences that were always there report as breaks — and no figure may ever be adjusted so that a total appears to add up.',
  },
  {
    id: 'materiality',
    label: 'Materiality',
    kind: 'number',
    required: true,
    readBy: ['control-quality-requirements', 'smart-control-framework', 'impact-of-sourcing-change'],
    why: 'A deviation either earns a decision or does not, and this is the line this bank has drawn between the two',
    options: { from: 'typed' },
    unit: 'EUR',
  },
]

export function bankProfileField(id: BankProfileFieldId): Field {
  const field = bankProfileFields.find((candidate) => candidate.id === id)
  if (!field) throw new Error(`Unknown bank profile field: ${id}`)
  return field
}

/** The eight, answered. */
export type BankProfile = Readonly<Record<BankProfileFieldId, FieldValue>>

/** What a visitor has changed, and nothing else. Absent means the register stands. */
export type BankProfileOverlay = Readonly<Partial<Record<BankProfileFieldId, FieldValue>>>

/**
 * WHAT THIS BANK REGISTERED, WHICH IS DUMMY DATA AND HAS TO LOOK LIKE A CHOICE.
 *
 * Two of these are worth reading as arguments rather than as defaults. The
 * perimeter is five of the six entities in the register, not all six: a
 * perimeter that always equalled the whole register would look derivable, and
 * this block exists precisely because it is not — somebody decided that the
 * clearing entity sits outside the prudential perimeter, and no machine could
 * have found that out. And the derogations are written as sentences rather
 * than as ids, because there is no index to look an id up in; the answer is
 * its own label, which is exactly what the missing precondition costs.
 */
export const registeredProfile: BankProfile = {
  'consolidation-basis': { kind: 'choice', option: 'prudential' },
  'legal-entities': {
    kind: 'choices',
    options: entities.filter((entity) => entity.id !== 'clearing').map((entity) => entity.id),
  },
  'accounting-framework': { kind: 'choice', option: 'ifrs-endorsed' },
  derogations: {
    kind: 'choices',
    options: [
      'Waiver applied to intragroup exposures inside the perimeter',
      'National option taken on the retail exposure boundary',
    ],
  },
  thresholds: { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-debtor' },
  criticality: { kind: 'choice', option: 'important' },
  'declared-precision': { kind: 'choice', option: 'thousands' },
  materiality: { kind: 'amount', amount: 1_000_000, unit: 'EUR' },
}

/**
 * The eight as they stand for this visitor: what the bank registered, with
 * what they corrected on top.
 *
 * A correction that does not fit its field is dropped rather than taken. It
 * reaches here from one place — a session file written by an older version of
 * this environment, or edited by hand — and taking it would run the agents on
 * a consolidation basis that is not one of the four, with every figure
 * underneath counted on a perimeter nobody chose.
 */
export function profileWith(overlay: BankProfileOverlay): BankProfile {
  const resolved: Record<string, FieldValue> = {}

  for (const field of bankProfileFields) {
    const corrected = overlay[field.id as BankProfileFieldId]
    resolved[field.id] =
      corrected !== undefined && matches(field, corrected)
        ? corrected
        : registeredProfile[field.id as BankProfileFieldId]
  }

  return resolved as BankProfile
}

/**
 * THE ONE RULE, WRITTEN ONCE: A QUESTION ASKS FOR A FACT WHEN ONE OF THE
 * AGENTS IT RUNS READS IT.
 *
 * Both of the questions below are this question asked from opposite ends —
 * *what does this situation ask* and *where does this field recur* — and they
 * are two views of one predicate rather than two rules. Written out twice they
 * would eventually disagree, and the disagreement would show up as a field
 * pre-filled on a screen that never asked for it.
 *
 * **It takes a chain rather than a situation, and that is what let the twelve
 * agents each get a run of their own without a second rule.** A run of one
 * agent is a chain of one: the same predicate, over a list with a single id in
 * it, answers which registered facts *it* reads. Had this asked a situation for
 * its own opinion, the solo runs would have needed a rule of their own beside
 * it — and two rules about which facts a screen asks for is exactly the pair
 * that comes to disagree.
 */
function asks(chain: readonly string[], field: Field): boolean {
  return field.readBy.some((capabilityId) => chain.includes(capabilityId))
}

/** The situations that ask for this fact. */
export function recursIn(id: BankProfileFieldId): string[] {
  const field = bankProfileField(id)
  return situations.filter((situation) => asks(situation.chain, field)).map((situation) => situation.id)
}

/**
 * The *What only you know* block for this situation, in the order the eight
 * are registered in.
 *
 * The order is the block's, not the chain's. A visitor who learns this block
 * once — perimeter, then basis, then the lines the bank drew — should find it
 * in the same order in the next situation, and ordering it by which agent
 * happens to run first would reshuffle it on every screen.
 */
export function whatOnlyYouKnow(situationId: string): Field[] {
  return whatOnlyYouKnowRunning(situationById(situationId).chain)
}

/**
 * The same block for whatever set of agents is about to run — one of them, or
 * eight of them. `whatOnlyYouKnow` above is this asked about a situation's own
 * chain, and it stays because half the environment names a situation rather
 * than a list of agents.
 */
export function whatOnlyYouKnowRunning(chain: readonly string[]): Field[] {
  return bankProfileFields.filter((field) => asks(chain, field))
}

/**
 * The block, already answered. This is the pre-filling: what a situation hands
 * its form before anybody has typed anything.
 */
export function prefill(situationId: string, profile: BankProfile): Answers {
  return prefillRunning(situationById(situationId).chain, profile)
}

/** And the same for whatever set of agents is about to run. */
export function prefillRunning(chain: readonly string[], profile: BankProfile): Answers {
  const answers: Record<string, FieldValue> = {}
  for (const field of whatOnlyYouKnowRunning(chain)) answers[field.id] = profile[field.id as BankProfileFieldId]
  return answers
}

/**
 * A STORED OVERLAY, WITH EVERYTHING UNREADABLE DROPPED.
 *
 * The rule the session already holds itself to, applied one entry at a time: a
 * correction to a field that no longer exists, or one whose value does not fit
 * the field it names, is dropped on its own — the visitor's other seven
 * corrections are what they did, and throwing those away to punish the eighth
 * would lose the only thing in a session that cannot be recomputed.
 */
export function readBankProfileOverlay(raw: unknown): BankProfileOverlay {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}

  const read: Record<string, FieldValue> = {}
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isBankProfileField(id)) continue
    const answer = readFieldValue(bankProfileField(id), value)
    if (answer !== null) read[id] = answer
  }

  return read as BankProfileOverlay
}
