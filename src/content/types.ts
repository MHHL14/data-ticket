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

/**
 * The eight legal entities that deliver data through the standard feed.
 * Declared once here so every place that lists entities — use case coverage,
 * attribute journeys, tests — draws from the same set rather than repeating
 * free strings that can drift apart.
 */
export const DELIVERING_ENTITIES = [
  'Mainbank',
  'AAHG',
  'ABF',
  'ICS',
  'Neuflize',
  'Bethmann',
  'Clearing',
  'New10',
] as const
export type DeliveringEntity = (typeof DELIVERING_ENTITIES)[number]

/**
 * GRID, at the process-plate level, is a single party. In reality it is four
 * grids, each with its own use cases. The source material does not say which
 * grid owns which RACI entry at step level, so that coarser GRID party stays
 * as-is in ProcessStep — this type only makes the finer-grained distinction
 * available as content, for places that want to show it.
 */
export type GridId = 'financial-risk' | 'reporting' | 'non-financial-risk' | 'modelling'

export interface Grid {
  id: GridId
  /** Full name, shown in the UI. */
  name: string
  /** One sentence, English, plain language. */
  description: string
}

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
  /** Role name accountable for this step's outcome. Concrete role, not an organisational unit. */
  accountable: string
  /** Role name that reviews this step's output. Concrete role, not an organisational unit. */
  reviewer: string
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
  /** Lane colour token (e.g. 'var(--lane-translation)') used as this initiative's card accent. */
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
  /** Position within its initiative, starting at 1. Stated order, not derived from array position. */
  sequence: number
  /**
   * Whether this opportunity runs unconditionally within its initiative, or only on the
   * branch where the prior check comes back "not available". 'always' for everything except
   * initiative 1's conditional chain, where one opportunity only runs when the answer is no.
   */
  branch: 'always' | 'if-not-available'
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
  entityCoverage: { entity: DeliveringEntity; covered: number }[]
  /** Where the counts come from. Shown in the UI so an assumption never passes for a fact. */
  countsFrom: 'measured' | 'derived' | 'assumption'
  /** The datasets or column blocks this use case breaks down into. Empty when not applicable. */
  datasets: string[]
  /** Ids from content.attributes that also feed this use case. */
  sharedAttributeIds: string[]
  /** True for the one use case the end-to-end flow walks through. */
  isWalkthrough: boolean
}

/**
 * The three human actions every agent-screen row offers, per spec §8.3b — the
 * chain stops here until a person decides. Fixed and identical everywhere on
 * purpose: an owner who has seen it once on the intake screen should not have
 * to relearn it on the sourcing screen.
 */
export const AGENT_ROW_ACTIONS = ['accept', 'adjust', 'reject'] as const
export type AgentRowAction = (typeof AGENT_ROW_ACTIONS)[number]

/**
 * Fields every agent-screen row carries, whatever else it adds. `reasoning` is
 * the herleidbaarheid principle from spec §7.4 made concrete on every row, not
 * just some. `uncertainty`, when present, is the open question a row's agent
 * wants a human to answer — omitted on rows where the agent is confident, so
 * its presence elsewhere is not diluted into a routine field nobody reads.
 */
export interface AgentScreenRowBase {
  id: string
  /** What this row is about — a question, a requirement, a gap, an entity. */
  label: string
  /** The agent's finding or proposal, in plain language. */
  proposal: string
  /** What the agent based this on. Shown on every row, per spec §7.4. */
  reasoning: string
  /** The open question, present only where the agent is not confident. */
  uncertainty?: string
}

/** Step 1 — one row per intake question from spec §6, answered against the worked example. */
export interface IntakeAnswerRow extends AgentScreenRowBase {
  kind: 'intake-answer'
  /** Which half of the intake this question belongs to, per spec §6. */
  responsible: 'GRID' | 'FRDD'
}

/** Step 2 — one row per data requirement proposed onto a FRIM term / BLDM attribute. */
export interface MappingRow extends AgentScreenRowBase {
  kind: 'mapping'
  /** Which of the ten AnaCredit datasets this requirement belongs to. */
  dataset: string
  bucket: 'matched' | 'element-expression' | 'new-term'
}

/** Step 3 — one row per gap needing an authoritative source. */
export interface SourceRow extends AgentScreenRowBase {
  kind: 'sourcing'
  /** A source that disagrees with the proposal, where one exists. */
  contradictingCandidate?: string
  /** The draft edit to the Data Sharing Agreement / standard feed definition. */
  deliveryAgreementChange: string
}

export interface QualityCheckResult {
  name: string
  result: 'pass' | 'deviation' | 'anomaly' | 'not-applicable'
  detail: string
}

/** Step 5 — one row per delivering entity, each carrying the checks run against it. */
export interface QualityRow extends AgentScreenRowBase {
  kind: 'quality'
  entity: DeliveringEntity
  checks: QualityCheckResult[]
}

export type AgentScreenRow = IntakeAnswerRow | MappingRow | SourceRow | QualityRow

interface AgentScreenCommon {
  stepNumber: number
  /** Uppercase, tracked label above the title — e.g. "Step 1 · Scripted simulation". */
  kicker: string
  title: string
  /** What triggers the agent(s) here — the request, or the dossier handed on from the step before. */
  intro: string
  /** Which agents from content.agents act on this screen. */
  agentIds: string[]
}

export interface IntakeScreen extends AgentScreenCommon {
  id: 'intake'
  stepNumber: 1
  /** The portfolio picture, derived from useCases.ts so it can never drift from it. */
  portfolio: {
    requirementCount: number
    datasetCount: number
    frimExists: number
    elementExpressionNeeded: number
    newTerm: number
    criticalDataElements: number
    dqRuleInPlace: number
  }
  rows: IntakeAnswerRow[]
}

export interface MappingScreen extends AgentScreenCommon {
  id: 'mapping'
  stepNumber: 2
  /** Matches useCases.ts's AnaCredit split exactly — this screen states the same 88, not a rounded echo of it. */
  bucketTotals: { matched: number; elementExpression: number; newTerm: number }
  rows: MappingRow[]
}

export interface SourceScreen extends AgentScreenCommon {
  id: 'sourcing'
  stepNumber: 3
  rows: SourceRow[]
}

export interface QualityScreen extends AgentScreenCommon {
  id: 'quality'
  stepNumber: 5
  rows: QualityRow[]
}

export type AgentScreen = IntakeScreen | MappingScreen | SourceScreen | QualityScreen

/* ============================================================================
   THE WORKFLOW — the product as it would run inside the bank, walked end to
   end. It holds to the official **six-step** change-process plate from
   process.ts: step 1 to step 6, GRID at both ends and FRDD in the middle. The
   finer things people actually talk about — the intake scan, FRIM matching,
   BLDM attributes, gap analysis, DQ execution, consumer data sets, the
   end-to-end test — are **activities inside** those six steps, not steps of
   their own, and the anatomy below hangs off the activity rather than off the
   step.

   Distinct from ProcessStep/AgentScreen above: those carry the programme's
   own view of the change process, aimed at an initiative owner. This is the
   product, aimed at a management team, and it must never let the programme
   show through — no initiative numbers, no owner names, no lever, no build
   size, no business case. What it keeps is the honest state of every agent
   named in it: every one of them carries the same build status, because none
   of them exists today.
   ============================================================================ */

/** Every workflow agent carries this today. 'live' is left in only so the type does not silently stop being true once one ships. */
export type WorkflowAgentStatus = 'to-build' | 'live'

export interface WorkflowAgent {
  id: string
  /** Short, functional, product-style name — e.g. "Lexicon Matcher". */
  name: string
  status: WorkflowAgentStatus
}

/**
 * What a row is, for the person reading it. Closed set, because the output
 * filters and the summary line are both derived from whichever of these
 * actually occur in an activity's rows — never listed a second time by hand.
 */
export const ROW_ATTENTIONS = ['settled', 'proposed', 'new', 'gap', 'clash', 'deviation', 'anomaly'] as const
export type RowAttention = (typeof ROW_ATTENTIONS)[number]

export const ROW_ATTENTION_LABEL: Record<RowAttention, string> = {
  settled: 'Settled',
  proposed: 'Proposed',
  new: 'New',
  gap: 'Gap',
  clash: 'Clash',
  deviation: 'Deviation',
  anomaly: 'Anomaly',
}

/**
 * Where a row came from. The demo is fully editable, and a screen that
 * counted a hand-written row as agent output would be claiming something an
 * agent never produced — so the origin travels with the row and the summary
 * line counts the three separately.
 */
export type RowOrigin = 'agent' | 'adjusted' | 'by-hand'

/**
 * One scripted output row on a workflow activity. Deliberately a single flat
 * shape rather than a per-activity discriminated union like AgentScreenRow：
 * the activities borrow content from several of the four agentScreens.ts
 * shapes (an intake answer, a mapping, a sourcing proposal, a quality check)
 * and a single row renderer that shows whichever optional fields are present
 * is simpler than a dozen bespoke row components.
 */
export interface WorkflowRow {
  id: string
  /** Which of this activity's agents produced this row — shown as a byline. Empty on a row a person added by hand. */
  agentId: string
  label: string
  proposal: string
  reasoning: string
  /** What this row is, for the person reading it. Drives the filters and the summary line. */
  attention: RowAttention
  /** The tab this row sits under — a dataset, a source domain. Absent on an activity without tabs. */
  group?: string
  /** The open question, present only where the agent is not confident. */
  uncertainty?: string
  /** Present on a row about one delivering entity. */
  entity?: DeliveringEntity
  /** Present on the DQ assessment activity's rows. */
  checks?: QualityCheckResult[]
  /** Present on a sourcing row — the draft edit to the delivery agreement. */
  deliveryAgreementChange?: string
  /** Present on a sourcing row where a source disagrees with the proposal. */
  contradictingCandidate?: string
}

/** A portfolio-style figure shown on a step, always sourced from useCases.ts rather than typed in by hand. */
export interface WorkflowStat {
  label: string
  value: number
}

/* ---------------------------------------------------------------------------
   What the human supplies, BEFORE any agent runs. The whole claim that this is
   controllable rather than magical rests on this being real: the agent works
   inside what a person hands it, so these are typed inputs rendered as
   controls somebody can actually change, not a paragraph describing them.
   --------------------------------------------------------------------------- */

export interface SelectionOption {
  id: string
  label: string
  /** A second line where the choice needs one — e.g. the specific template within a regulation. */
  detail?: string
}

interface ContextInputCommon {
  id: string
  label: string
  /** One line telling the person what this input is for. */
  help: string
}

/** Entities, regulations and the template within one, policies, reference-model scope, consuming use cases. */
export interface SelectionInput extends ContextInputCommon {
  kind: 'selection'
  options: SelectionOption[]
  /** Ids ticked when the activity opens. Every one must exist in `options`. */
  defaultSelected: string[]
  /** False for a one-of-these choice, such as which report this request is for. */
  multiple: boolean
}

/** "Describe your data need in your own words." */
export interface FreeTextInput extends ContextInputCommon {
  kind: 'free-text'
  placeholder: string
  defaultValue: string
}

/** An existing requirements list dropped in from a spreadsheet. Simulated — nothing is parsed. */
export interface FileImportInput extends ContextInputCommon {
  kind: 'file-import'
  /** e.g. ['.csv', '.xlsx'] — shown on the drop zone and used as the accept list. */
  accepts: string[]
}

export type ContextInput = SelectionInput | FreeTextInput | FileImportInput

/**
 * One slot of the RACI, always visible on the activity. `roleId` is present
 * when this role is one of the seven people the demo can actually become, so
 * the screen can show whose desk it is; the rest are named roles that exist
 * in the process but not as a persona here.
 */
export interface RaciSlot {
  name: string
  roleId?: RoleId
}

export interface ActivityRaci {
  responsible: RaciSlot
  accountable: RaciSlot
  reviewer: RaciSlot
}

/** Where a request stands with its reviewer. A workflow, not a button — this is what explains the lead time. */
export const REVIEW_STATES = ['not-submitted', 'pending', 'approved'] as const
export type ReviewState = (typeof REVIEW_STATES)[number]

/**
 * The unit of work inside a change step, carrying the full anatomy: what
 * happens, who is responsible for it, what the human supplies before anything
 * runs, what the agents then do, what comes out, and who it goes to next.
 */
export interface WorkflowActivity {
  id: string
  /** The change step this activity sits inside, 1..6. */
  stepNumber: number
  /** Position within its step, from 1. Shown as "2.1" — never as a step number of its own. */
  sequence: number
  title: string
  /** One line saying what happens here. */
  oneLine: string
  raci: ActivityRaci
  /** Whose desk this activity sits on — the persona shown while you are in it. */
  performedBy: RoleId
  /** What the human supplies before any agent runs. May be empty where the activity inherits its context whole. */
  contextInputs: ContextInput[]
  /** Empty on an activity where no agent works. */
  agents: WorkflowAgent[]
  /** Present only when `agents` is empty — the plain statement of why no agent works here. */
  noAgentReason?: string
  /** Named for the work — "Derive data requirements", never "Run". Present only when `agents` is non-empty. */
  actionLabel?: string
  /** Shown while the agents are working, naming what they are doing. Present only when `agents` is non-empty. */
  runningLabel?: string
  /** The scripted output, revealed once the action has been pressed. Empty on the no-agent activity. */
  rows: WorkflowRow[]
  /** What the row groups are called, where the rows carry one — "Datasets", "Source domains". Names the tab strip and the summary line. */
  groupLabel?: string
  /** Figures for this activity, when it has any worth showing. Always read from the content model. */
  stats?: WorkflowStat[]
  /** The human decision that ends this activity. */
  humanDecision: string
}

export interface WorkflowStep {
  /** 1..6 — the official change-process plate. Titles and responsibility come from process.ts. */
  number: number
  id: string
  title: string
  responsible: string
  /** What arrives at this step — the dossier handed on from the step before, or the informal ask at step 1. */
  arrives: string
  /** At least one. The anatomy lives here, not on the step. */
  activities: WorkflowActivity[]
}

export interface WorkflowContext {
  productName: string
  /** e.g. "Financial Risk Grid" — the team, not a named individual. */
  contextLabel: string
  /** e.g. "Report AnaCredit". */
  request: string
  /** e.g. "88 data requirements · 10 datasets · 8 entities". */
  scope: string
  raisedBy: string
  deadline: string
}

export interface Workflow {
  context: WorkflowContext
  steps: WorkflowStep[]
}

/* ============================================================================
   THE DEMO'S PEOPLE, PLATFORMS AND WORK — the layer that turns the ten-step
   workflow above into something you can walk into as a person. A request is
   not handled by one faster analyst; it passes through seven people, each
   with their own screen, their own queue and their own idea of what "done"
   means. Same rule as the workflow itself: no programme vocabulary — no
   initiative numbers, no owner names, no levers, no build sizes.
   ============================================================================ */

export type RoleId =
  | 'grid-user'
  | 'requirements-modelling'
  | 'lexicon-expert'
  | 'common-data-integration'
  | 'data-sourcing'
  | 'dcgs'
  | 'data-product-owner'

/**
 * Three screen archetypes, not seven bespoke screens. `follow` is the
 * requester watching their own requests travel; `queue` is the specialist
 * working a pile that landed on them; `oversight` is the person who sets
 * the standard or owns the chain and therefore has a portfolio rather than
 * a task list.
 */
export type RoleScreen = 'follow' | 'queue' | 'oversight'

/**
 * A stand-in colleague. Deliberately not a real person: a plausible Dutch
 * first name with a last initial, so the demo can say "this lands with
 * Joost" without putting a colleague's full name on a screen shown outside
 * the team.
 */
export interface Persona {
  /** First name plus last initial, e.g. "Joost B.". */
  name: string
  /** Two letters for the avatar disc. */
  initials: string
  /** The job, not the organisational unit. */
  jobTitle: string
  /** The team this person sits in. */
  department: string
  /** A colour token from src/styles/tokens.css — the persona's accent throughout the demo. */
  accentColor: string
}

export interface Role {
  id: RoleId
  /** How this role is named on screen — the function, not the person. */
  name: string
  persona: Persona
  /** Which workflow steps this role owns. Step numbers only; the titles are read from the workflow. */
  stepNumbers: number[]
  /** One line: what this person is accountable for. */
  accountableFor: string
  screen: RoleScreen
  /**
   * What this person watches across the chain rather than works in. Present
   * on the two oversight roles only — and the reason they are two roles and
   * not one: one watches whether the standard is met, the other whether the
   * chain is moving.
   */
  watches?: string
}

export type PlatformStatus = 'existing' | 'to-build'

/**
 * Something this tool sits on top of. The tool is the interface layer: it
 * reads from these and writes back to them. Some are there today; some would
 * have to be built before the step above them can work at all, and that
 * distinction is the whole point of carrying status here.
 */
export interface Platform {
  id: string
  name: string
  /** One line: what this platform holds, functionally described. */
  purpose: string
  status: PlatformStatus
}

export type PlatformRelation = 'reads' | 'writes'

/** One directed edge between a change-process step and a platform. */
export interface PlatformLink {
  /** A change-process step number, 1..6. */
  stepNumber: number
  platformId: string
  relation: PlatformRelation
}

export type RequestTriggerId = 'new-use-case' | 'report-change' | 'source-or-entity-change'

/**
 * The three ways a request can start. A change in regulation is deliberately
 * not one of them: horizon scanning and the translation into policy happen
 * before this process, and what reaches this tool is then a change to a
 * report. That is the scope boundary, so it is stated as context rather than
 * offered as a fourth button.
 */
export interface RequestTrigger {
  id: RequestTriggerId
  label: string
  /** One line on what this kind of request is like to run. */
  description: string
}

/** One piece of work sitting in a specialist's queue. */
export interface QueueItem {
  id: string
  roleId: RoleId
  /** Which use case from useCases.ts this request is for — the label is derived from it. */
  useCaseId: string
  trigger: RequestTriggerId
  /** Which change-process step it is at. Always one of its role's own steps. */
  stepNumber: number
  /**
   * The sub-activity inside that step — FRIM matching, gap analysis, DQ
   * execution and so on. The process has six steps; the work inside one of
   * them is not one thing, and two desks can be busy on the same step.
   */
  activity: string
  /** How long it has been sitting here. Days, so it can be sorted and totalled rather than only shown. */
  waitingDays: number
  /** What an agent has already prepared, or null when nothing has run on this one yet. */
  agentPrepared: string | null
  /** What is actually being asked of this person. */
  needsYou: string
}

/** One of the requester's own requests, and where it currently hangs. */
export interface FollowedRequest {
  id: string
  useCaseId: string
  trigger: RequestTriggerId
  stepNumber: number
  waitingDays: number
  /** Which role is holding it right now. */
  withRoleId: RoleId
  /** Why it is not moving, in the requester's own terms. */
  stuckOn: string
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
  grids: Grid[]
  agentScreens: AgentScreen[]
  workflow: Workflow
  roles: Role[]
  platforms: Platform[]
  platformLinks: PlatformLink[]
  queueItems: QueueItem[]
  followedRequests: FollowedRequest[]
}
