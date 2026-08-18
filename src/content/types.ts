export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL'] as const
export type TshirtSize = (typeof TSHIRT_SIZES)[number]

export function isTshirtSize(value: string): value is TshirtSize {
  return (TSHIRT_SIZES as readonly string[]).includes(value)
}

export const LEVERS = ['ai', 'automation', 'both'] as const
/** Which lever this opportunity pulls. Not everything that saves effort is AI. */
export type Lever = (typeof LEVERS)[number]

export function isLever(value: string): value is Lever {
  return (LEVERS as readonly string[]).includes(value)
}

export type LandscapeBandId = 'sources' | 'domains' | 'platform' | 'delivery'
export type BandRelation = 'produces' | 'consults'
export type Party = 'GRID' | 'FRDD' | 'DPO' | 'other'

export interface LandscapeBand {
  id: LandscapeBandId
  /** Short label shown as a column header. English. */
  label: string
  /** One sentence, English, plain language. */
  description: string
}

export interface ProcessStep {
  /** 1..7. Step 7 is the underlying governance flow. */
  number: number
  id: string
  title: string
  /** What happens at this step today, described the way the owner would describe it. */
  currentWork: string
  responsible: Party
  consulted: Party[]
  /** Which landscape bands this step touches, and how. */
  bands: { band: LandscapeBandId; relation: BandRelation }[]
  /** Where the time goes today. Must sum to 100. */
  timeSplit: TimeSplit
}

/** The three kinds of time. Only `reexplaining` and `checking` are reducible by AI. */
export interface TimeSplit {
  waiting: number
  reexplaining: number
  checking: number
}

export interface Owner {
  /** Full name of the initiative owner. Shown in the app and in the generated decks. */
  fullName: string
  /** Initials — available as an alternative to the full name. */
  initials: string
}

export type InitiativeId = 'translation' | 'sourcing' | 'control' | 'lineage'

export interface Initiative {
  id: InitiativeId
  number: number
  title: string
  objective: string
  owners: Owner[]
  stepNumbers: number[]
  /** Known FTE baseline, or null when deliberately left empty (spec §4.3). */
  fteBaseline: number | null
  /** Lane colour token (e.g. 'var(--lane-data)') used as this initiative's card accent. */
  laneColor: string
}

export interface Agent {
  id: string
  name: string
  /** Plain-language description. English. Two to three sentences. */
  description: string
  /** What this agent reads. */
  reads: string[]
  /** Where the human decides. Never empty except for the provenance agent. */
  humanDecision: string
  buildSize: TshirtSize
  materialitySize: TshirtSize
  /** Why these sizes — shown on hover, keeps the estimate arguable. */
  sizeRationale: string
}

export interface Opportunity {
  id: string
  initiativeId: InitiativeId
  stepNumber: number
  title: string
  /** What the agent takes over. */
  takesOver: string
  /** What stays with the human. Required — see spec §3. */
  staysWithYou: string
  /** What must be true for this opportunity to be viable at all. */
  precondition: string
  agentIds: string[]
  /** Which lever this opportunity pulls. Not everything that saves effort is AI. */
  lever: Lever
  /**
   * Stated, not derived. An opportunity that needs several agents working together
   * is not sized by picking one of them — it is at least as big as the largest,
   * often bigger once the coordination between them is counted too.
   */
  buildSize: TshirtSize
  /** Stated, not derived. My estimate of the value if this opportunity works. */
  materialitySize: TshirtSize
}

export interface FlowNode {
  stepNumber: number
  /** What arrives at this step. */
  input: string
  /** What the agent produces here. */
  agentOutput: string
  agentIds: string[]
  /** The human gate. Null when the step has no gate. */
  humanGate: string | null
  /** What is handed to the next step. */
  output: string
}

export interface AttributeJourney {
  stepNumber: number
  /** What happens to this attribute at this step, with dummy values. */
  narrative: string
}

export interface DemoAttribute {
  id: 'sme-indicator' | 'default-status'
  name: string
  domain: 'customer' | 'credit'
  /** Why it is derived rather than sourced directly. */
  derivation: string
  journey: AttributeJourney[]
}

export interface UseCase {
  id: string
  name: string
  /** One sentence on what this use case reports and to whom. */
  description: string
  requirementCount: number
  frimExists: number
  elementExpressionNeeded: number
  newTerm: number
  criticalDataElements: number
  dqRuleInPlace: number
  /** How many of the requirements are available per delivering entity. */
  entityCoverage: { entity: string; covered: number }[]
  /** Where the counts come from. Shown in the UI so an assumption never passes for a fact. */
  countsFrom: 'measured' | 'derived' | 'assumption'
  /** The datasets or column blocks this use case breaks down into. Empty when not applicable. */
  datasets: string[]
  /** Ids from content.attributes that also feed this use case. */
  sharedAttributeIds: string[]
  /** True for the one use case the end-to-end flow walks through. */
  isWalkthrough: boolean
}

export interface Content {
  bands: LandscapeBand[]
  steps: ProcessStep[]
  initiatives: Initiative[]
  agents: Agent[]
  opportunities: Opportunity[]
  flow: FlowNode[]
  attributes: DemoAttribute[]
  useCases: UseCase[]
}
