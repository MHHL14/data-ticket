import type { Period, RecordDate } from './periods'

/** The four blocks of the ecosystem. */
export type BlockId = 'requirements' | 'sourcing' | 'integration' | 'quality'

/** The four triggers. */
export type TriggerId = 'explore' | 'change' | 'run' | 'prove'

/** How sure the model is that a figure is real. */
export type Provenance = 'established' | 'derived' | 'assumed'

/** Where a term stands in the lexicon. */
export type TermStatus = 'in-lexicon' | 'needs-derivation' | 'new-term'

/** The seven-degree availability answer. */
export type AvailabilityDegree =
  | 'have-it'
  | 'have-it-partially'
  | 'have-it-differently'
  | 'have-it-elsewhere'
  | 'concept-without-data'
  | 'data-without-concept'
  | 'have-nothing'

export type DomainId = 'credits' | 'consumer' | 'markets' | 'accounting'

export interface DeliveringEntity {
  id: string
  name: string
  /** The period from which this entity delivers at all. Before it, nothing. */
  onboardedAt: Period
  /** How complete a delivery is, once the entity is live. 0–1. */
  targetCoverage: number
}

export interface TermVersion {
  /**
   * The period from which this wording holds, or IN_FORCE_AT_OPEN when it
   * already held before the record began.
   */
  from: RecordDate
  definition: string
  /** Why it changed. Empty for the first version. */
  reason: string
}

export interface Term {
  id: string
  name: string
  status: TermStatus
  /** The regulation, policy or contract the definition rests on. */
  basis: string
  versions: TermVersion[]
  /**
   * When the term entered the lexicon; null while it is still awaiting
   * approval, and IN_FORCE_AT_OPEN for the vocabulary the bank already had
   * when this record opened.
   */
  approvedAt: RecordDate | null
  /** When approval was requested, or IN_FORCE_AT_OPEN if before the record. */
  requestedAt: RecordDate
}

export interface Attribute {
  id: string
  name: string
  domain: DomainId
  termId: string
  /** Derived attributes are computed from others rather than delivered. */
  derived: boolean
  /** Critical data element — drives the control regime. */
  cde: boolean
  /** Present in the store but carrying no lexicon term: the orphan case. */
  orphan: boolean
  /**
   * WHERE `sourced` WENT.
   *
   * An attribute used to carry a boolean saying a source had been registered
   * for it. It is now counted from the registrations in `sources.ts` —
   * `isSourced(id)` — because a boolean can say that something arrives and
   * nothing else: not from where, not since when, not on whose authority, and
   * not that two registers both claim it. The estate's own story needs all
   * four, and the count of attributes with no source behind them comes out
   * identical either way, which is the condition the replacement had to meet.
   */
}

export type UseCaseKind =
  | 'statistical'
  | 'supervisory'
  | 'capital'
  | 'investor'
  | 'accounting'
  | 'model'
  | 'model-governance'
  | 'internal'
  | 'scenario'

export interface UseCase {
  id: string
  name: string
  kind: UseCaseKind
  cadence: string
  granularity: string
  requirementCount: number
  provenance: Provenance
  /** True for the consumer the visitor created in this session. */
  userCreated?: boolean
}

export interface Requirement {
  id: string
  useCaseId: string
  attributeId: string
  /** The period the request entered. */
  raisedAt: Period
}

/**
 * WHAT A READING DEPARTS IN, TYPED RATHER THAN WRITTEN OUT.
 *
 * `deviation` has always said what differs in a sentence, and a sentence is
 * the right thing to put in front of a reader. It is the wrong thing to
 * reconcile two reports with: locating a divergence means saying whether the
 * two figures part company at what the term means, at the window it is counted
 * over, at the population it covers, or at the close it is struck on — and
 * deciding that by reading prose would be the environment guessing at its own
 * data.
 *
 * So the four are a type. The sentence stays exactly as it was; this says
 * which of the four it is an instance of.
 */
export type DefinitionDifference = 'definition' | 'window' | 'population' | 'period-end'

/** A consumer asking for a term on its own terms. Two differing variants on one term is a conflict. */
export interface DefinitionVariant {
  termId: string
  useCaseId: string
  definition: string
  /** What differs from the lexicon definition. Empty when it matches. */
  deviation: string
  /** Which of the four the deviation is, for anything that has to locate it. */
  differsIn: DefinitionDifference
  /**
   * The period from which this reading has been applied. A deviation without
   * a date can only ever be reported as always having been true, which makes
   * "since when have these two disagreed" — the question a management team
   * actually asks — unanswerable.
   */
  since: Period
}

export interface Delivery {
  entityId: string
  period: Period
  /** Fraction of the expected attributes that arrived. 0–1. */
  completeness: number
  /** Days late; zero when on time. */
  daysLate: number
}

/** What kind of thing has to be built. Conflating these is how a management team stops believing. */
export type CapabilityKind = 'agent' | 'register' | 'coupling'

/** Where the value comes from. An agent is usually `ai`, a register or coupling usually `automation` — but not always, and where they differ that is information. */
export type Lever = 'ai' | 'automation' | 'both'

/** T-shirt sizes. Marco's estimate, shown as such: an owner who disagrees is giving you exactly what you came for. */
export type Size = 'S' | 'M' | 'L' | 'XL'

/**
 * How deep into the process a capability reaches — retrieve · compare ·
 * propose · draft · orchestrate · write back. Not a scale of ambition: it is
 * the axis a management team reasons about risk along, and the top of it is
 * empty on purpose. See `agentLadder.ts` for what each one means and what its
 * risk is.
 */
export type Rung = 1 | 2 | 3 | 4 | 5 | 6

/**
 * SOMETHING THIS CAPABILITY NEEDS THAT NOBODY IS BUILDING.
 *
 * `dependsOn` names capabilities in the catalogue, and every id in it has to
 * resolve — a screen that reached for a dependency and found nothing would be
 * pointing at something that does not exist, which is the failure the
 * catalogue's own scan exists to prevent. That leaves nowhere to record the
 * more interesting case: a dependency the owners took off the list, which is
 * therefore not a capability any more and cannot be an id.
 *
 * Two of the thirteen have one. They are not risks and they are not warnings:
 * they are what the selection cost, stated where the capability that has to
 * live with it is read. An absence with no price on it reads as an oversight,
 * so each one carries what its absence costs in the words of the person who
 * would have to work around it.
 */
export interface UnbuiltDependency {
  /** What is missing, under the name it carried while it was still on the list. */
  name: string
  /** What its absence costs this capability. Never "risk" — what the work becomes instead. */
  costs: string
}

/**
 * A REGISTER A CAPABILITY READS THAT DOES NOT EXIST, AND WHAT READING IT
 * ANYWAY ACTUALLY COSTS.
 *
 * `registers.ts` already says which registers are still to be built, and the
 * info panel already marks them. Marking is not the design's requirement: §3
 * asks that what is missing be stated underneath **with the consequence
 * attached**, and a consequence is not a property of the register. The
 * structured lexicon index is missing in the same way for four agents and
 * costs each of them something different — the mapping agent loses the
 * comparison that finds a near-duplicate, the reconciliation agent loses half
 * of the fourteen causes it works down, the lineage agent loses the tie from
 * an attribute back to the definition it realises. One sentence on the
 * register would have to be vague enough to be true of all four, and a vague
 * sentence in the one place this environment is admitting something is the
 * worst place to be vague.
 *
 * So it is stated per capability, in the same shape `UnbuiltDependency` uses
 * for the same reason, and `capabilities.test.ts` counts it both ways round: a
 * missing register with nothing said about it is a defect, and something said
 * about a register that exists or that this capability never reads is a line
 * nobody will ever be shown.
 */
export interface MissingRegister {
  /** The register, by id. It must be one this capability reads, and one that is still to be built. */
  registerId: string
  /** What its absence costs *this* capability. Never "risk" — what the work becomes instead. */
  costs: string
}

export interface Capability {
  id: string
  name: string
  /** One sentence, in plain words, about what it does. */
  purpose: string
  /**
   * WHAT A PERSON DOES WITH IT, IN ONE IMPERATIVE LINE — AND WHY THAT IS NOT
   * `purpose` SAID SHORTER.
   *
   * `purpose` answers *what is this capability*: at length, in the third
   * person, for a room deciding whether to fund it. It is the right sentence
   * on an investment list and the wrong one on a list somebody is choosing
   * from, because a reader scanning twelve rows is not asking what each thing
   * is — they are asking which of them does the thing they came to do. So this
   * is in the second person and starts with a verb: *Find the authoritative
   * source of a datum*, not *proposes the authoritative register with its
   * reasoning*. The two are different sentences about the same capability and
   * neither can be derived from the other, which is why this is a field rather
   * than a truncation.
   *
   * The wording is the owners' own, off §1.1 of the agent-processes design.
   * Nothing here is a paraphrase, because a paraphrase of an owner's line is
   * how a catalogue comes to describe a use case in words its owner does not
   * recognise — which this catalogue has already paid for once.
   *
   * **Absent on seven of the nineteen, and the absence is the statement.** The
   * five registers and agent orchestration are the shared preconditions: they
   * are built, they are read, and nobody *does* anything with one — a person
   * does something with the agent that reads it. And *one integrated workflow*
   * is deliberately not a thing you click; it is the environment. Making this
   * required on the type would have forced a line to be invented for all
   * seven, and an invented line beside twelve genuine ones is worse than a
   * blank, because a reader cannot tell which is which.
   */
  whatYouDoWithIt?: string
  kind: CapabilityKind
  lever: Lever
  status: 'exists' | 'to-build'
  build: Size
  materiality: Size
  /**
   * The deepest rung this capability reaches, never the shallowest thing it
   * happens to do. The FRIM & BLDM agent compares as well as proposes, and it
   * is filed at proposing — a capability filed at its safest behaviour would
   * understate exactly the risk the ladder exists to surface.
   */
  rung: Rung
  /** Register ids it reads. */
  reads: string[]
  /** Register ids it writes back to. */
  writes: string[]
  /** Where the person decides. Empty only for a capability that decides nothing. */
  humanDecision: string
  /** Initiative ids. Zero, one or more — zero means nobody has been made responsible. */
  initiativeIds: string[]
  /** Capability ids that must exist first. */
  dependsOn: string[]
  /**
   * What it needs that the selection left off the list. Empty for seventeen of
   * the nineteen; see `UnbuiltDependency` for why this cannot live in
   * `dependsOn`.
   */
  unbuiltDependencies: readonly UnbuiltDependency[]
  /**
   * WHO PUT IT INTO THE BANK'S REGISTER OF USE CASES, AND EMPTY WHERE NOBODY
   * HAS.
   *
   * A field on the capability rather than a lookup keyed by id, because the
   * submitter is a property of the use case in the same way its owner and its
   * size are: it came off the same row of the same sheet, at the same moment,
   * from the same conversation. A second table keyed by capability id would be
   * a second place for the thirteen to be listed, and the day one of them was
   * renamed the two lists would disagree in silence — which is the failure this
   * whole environment argues against.
   *
   * Seven of the thirteen have been filed and six have not. **The empty string
   * is the finding, and what makes it one is where the six fall rather than
   * who they are sitting with.** They are every use case the sourcing owner
   * carries, the whole of what the lineage owner carries, and both of the
   * control owners' monitoring rows — while every one of the translation
   * owner's five has been filed. Three parts of the estate have nobody filing
   * for them and one part has filed for everything, which is a shape a screen
   * can state and a name in a cell cannot.
   *
   * IT CARRIED A SECOND FIELD FOR A WHILE, AND THE CORRECTED FIGURES TOOK IT
   * AWAY.
   *
   * `proposedWith` sat beside this one, on the argument that an unfiled use
   * case should never be drawn as a blank: it named whose desk the thing was
   * sitting on, so the screen asked somebody a question instead of leaving a
   * hole. That held while nine were unfiled and three of the nine named a
   * person the owner column did not. On the corrected split all six name the
   * initiative's own owner — printed one line above in the same panel, and in
   * the owner column of the same table — and a column that repeats its
   * neighbour on every row is one a reader stops reading, and worse, one that
   * makes the repetition look like information. The single pairing that did
   * carry a second name, *Willem Klomp, with Frits*, turned out to be on a
   * filed row, so it lives in this field verbatim where it belongs.
   *
   * Empty for the six preconditions. They have no owner either, for the same
   * reason: nobody has been made responsible for the floor.
   */
  submittedBy: string
  /** Capability ids this one orchestrates. A composition's touchpoints count against its parts. */
  composedOf: string[]
  /**
   * WHAT IT WORKS FROM BESIDES THE QUESTIONS A FORM PUTS TO YOU.
   *
   * The info panel's third heading is *what it needs from you, and why*, and
   * most of that heading is answered by the field model: a field names the
   * capabilities that read it and carries one sentence saying why the agent
   * cannot work without it. What the field model cannot answer is everything
   * an agent works from that is not one of the eight facts only this bank
   * knows — the text you wrote in your own words, the framework version you
   * selected, the parcel the agent before it handed over. §6 answers that per
   * situation, in prose, and the prose is not reachable from code.
   *
   * So it is one sentence per agent, written for this heading, and it is what
   * keeps the heading from reading as though an agent needed three dropdowns
   * and nothing else. Absent on the seven that are not agents: nobody opens a
   * panel on a register.
   */
  worksFrom?: string
  /** For each register it reads that does not exist, what the absence costs it. See `MissingRegister`. */
  withoutRegister?: readonly MissingRegister[]
  /**
   * THE BOUNDARY OF WHAT THIS AGENT MAY CLAIM — THE MOST IMPORTANT FIELD ON
   * THE ROW, AND THE ONE NOTHING ELSE IN THE MODEL COULD HAVE PRODUCED.
   *
   * §3 makes it the last of the six headings and says it may never be
   * omitted; §9 supplies most of its content, as rules that bind the build.
   * No agent appeals to a requirement that does not exist — not *the
   * supervisor requires a golden source*, which is written nowhere, and not
   * *BCBS 239 requires lineage*, a word that does not occur in it. Criticality
   * is never computed. Passing validation is not proof of correctness. And
   * where the rules are silent the environment says so: no threshold for a
   * source change, no notice period for warning consumers, no validation rule
   * between the two reports everybody wants to tie together.
   *
   * Several sentences rather than one, because the design's own worked example
   * is two paragraphs and each carries its own reason. A limit with no reason
   * under it reads as a shortcoming of the demo rather than as a property of
   * the work.
   *
   * The one limit that is *not* here is the one that can be counted: nothing
   * in this catalogue reaches rung six, so nothing writes back to a register
   * on its own authority. The panel closes with that, derived off the ladder,
   * so it cannot go on being said after it has stopped being true.
   */
  cannotDo?: readonly string[]
}

/**
 * One concrete place in the environment where a question cannot be answered
 * without a capability.
 *
 * `blockId` and `triggerId` are properties of the *question*, not of the
 * screen it happens to be drawn on. The drawer's sourcing section sits inside
 * a Requirements screen and asks a Sourcing question, and recording it as
 * `requirements` because of where the pixels are would erase the crossing the
 * environment exists to show.
 */
export interface Touchpoint {
  capabilityId: string
  blockId: BlockId
  triggerId: TriggerId
  /** Stable identifier for the spot, e.g. 'attribute-drawer:meaning'. Unique across the environment. */
  place: string
  /** What cannot be answered here without it. One sentence. */
  need: string
}
