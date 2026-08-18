import type {
  ContextInput,
  IntakeScreen,
  MappingScreen,
  QualityScreen,
  RowAttention,
  SelectionOption,
  SourceScreen,
  Workflow,
  WorkflowActivity,
  WorkflowContext,
  WorkflowRow,
  WorkflowStep,
} from './types'
import { DELIVERING_ENTITIES, ROW_ATTENTIONS } from './types'
import { useCases } from './useCases'
import { agentScreens } from './agentScreens'
import { changeStep } from './process'
import { platformsForStep } from './platforms'

/**
 * The product as it would run inside the bank, walked end to end against the
 * official **six-step** change-process plate in process.ts. A step holds
 * activities; the anatomy — RACI, what the human supplies first, the named
 * action, the filtered output, review as a workflow, the handover — hangs off
 * the activity, because a step is not one piece of work and two desks can be
 * busy inside the same one.
 *
 * Nothing here is retyped that already exists elsewhere. Step titles and
 * responsibility come from process.ts. Every figure comes from useCases.ts.
 * Nine of the twelve activities reuse their scripted rows out of
 * agentScreens.ts rather than restating them. The reads/writes shown against
 * an activity come from platforms.ts, which already maps them against these
 * same six steps.
 *
 * Nothing names an initiative, an owner, a lever or a build size — those
 * belong to the other views.
 */
const anacredit = useCases.find((u) => u.id === 'anacredit')!
const finrep = useCases.find((u) => u.id === 'finrep-f1800')!

const intakeScreen = agentScreens.find((s): s is IntakeScreen => s.id === 'intake')!
const mappingScreen = agentScreens.find((s): s is MappingScreen => s.id === 'mapping')!
const sourcingScreen = agentScreens.find((s): s is SourceScreen => s.id === 'sourcing')!
const qualityScreen = agentScreens.find((s): s is QualityScreen => s.id === 'quality')!

interface RowOptions {
  attention: RowAttention
  group?: string
}

function intakeRow(sourceId: string, id: string, agentId: string, options: RowOptions): WorkflowRow {
  const r = intakeScreen.rows.find((row) => row.id === sourceId)!
  return {
    id,
    agentId,
    label: r.label,
    proposal: r.proposal,
    reasoning: r.reasoning,
    uncertainty: r.uncertainty,
    ...options,
  }
}

function mappingRow(sourceId: string, id: string, agentId: string, attention: RowAttention): WorkflowRow {
  const r = mappingScreen.rows.find((row) => row.id === sourceId)!
  return {
    id,
    agentId,
    label: r.label,
    proposal: r.proposal,
    reasoning: r.reasoning,
    uncertainty: r.uncertainty,
    attention,
    // The dataset a requirement belongs to is already on the source row; it
    // becomes the tab this row sits under rather than a second field to keep
    // in step with it.
    group: r.dataset,
  }
}

function sourcingRow(sourceId: string, id: string, agentId: string, options: RowOptions): WorkflowRow {
  const r = sourcingScreen.rows.find((row) => row.id === sourceId)!
  return {
    id,
    agentId,
    label: r.label,
    proposal: r.proposal,
    reasoning: r.reasoning,
    uncertainty: r.uncertainty,
    deliveryAgreementChange: r.deliveryAgreementChange,
    contradictingCandidate: r.contradictingCandidate,
    ...options,
  }
}

function qualityRow(sourceId: string, id: string, agentId: string, attention: RowAttention): WorkflowRow {
  const r = qualityScreen.rows.find((row) => row.id === sourceId)!
  return {
    id,
    agentId,
    label: r.label,
    proposal: r.proposal,
    reasoning: r.reasoning,
    uncertainty: r.uncertainty,
    entity: r.entity,
    checks: r.checks,
    attention,
  }
}

const context: WorkflowContext = {
  productName: 'F&R Data Requirements',
  contextLabel: 'Financial Risk Grid',
  request: `Report ${anacredit.name}`,
  scope: `${anacredit.requirementCount} data requirements · ${anacredit.datasets.length} datasets · ${anacredit.entityCoverage.length} entities`,
  raisedBy: 'Use Case Owner',
  deadline: 'Q1 2027',
}

// ---------------------------------------------------------------------------
// Reusable context inputs. Every option list below is read out of the content
// model — the reports from useCases.ts, the entities from types.ts, the
// reference models from platforms.ts — so a picker can never offer something
// the rest of the demo has never heard of.
// ---------------------------------------------------------------------------

/**
 * Reporting scope. The detail line is what makes this the *specific* choice
 * rather than a vague one: you pick a regulation and, within it, the template
 * — F 18.00, not "FINREP".
 */
const reportOptions: SelectionOption[] = useCases.map((useCase) => ({
  id: useCase.id,
  label: useCase.name,
  detail: useCase.datasets.length > 0 ? `${useCase.requirementCount} requirements · ${useCase.datasets.length} datasets` : `${useCase.requirementCount} requirements`,
}))

const entityOptions: SelectionOption[] = DELIVERING_ENTITIES.map((entity) => {
  const coverage = anacredit.entityCoverage.find((c) => c.entity === entity)
  return {
    id: entity,
    label: entity,
    detail: coverage ? `${coverage.covered} of ${anacredit.requirementCount} covered today` : undefined,
  }
})

/** The policies and reference models this step already reads from, per platforms.ts. */
function referenceModelOptions(stepNumber: number): SelectionOption[] {
  return platformsForStep(stepNumber, 'reads').map((platform) => ({
    id: platform.id,
    label: platform.name,
    detail: platform.purpose,
  }))
}

/** Every other report in the estate, with the ones sharing an attribute already ticked. */
const consumingUseCaseOptions: SelectionOption[] = useCases
  .filter((useCase) => useCase.id !== anacredit.id)
  .map((useCase) => ({
    id: useCase.id,
    label: useCase.name,
    detail: useCase.sharedAttributeIds.some((id) => anacredit.sharedAttributeIds.includes(id))
      ? 'Reads an attribute this request also produces'
      : 'No shared attribute today',
  }))

const consumingUseCaseDefaults = consumingUseCaseOptions
  .filter((option) => {
    const useCase = useCases.find((u) => u.id === option.id)!
    return useCase.sharedAttributeIds.some((id) => anacredit.sharedAttributeIds.includes(id))
  })
  .map((option) => option.id)

const entityInput = (id: string, label: string, help: string): ContextInput => ({
  id,
  kind: 'selection',
  label,
  help,
  options: entityOptions,
  defaultSelected: [...DELIVERING_ENTITIES],
  multiple: true,
})

// ===========================================================================
// Step 1 — Facilitate business and data requirements
// ===========================================================================

/**
 * The full scope picker lives here, on the very first activity, because this
 * is the one place where nothing has been decided yet: everything downstream
 * inherits what is chosen on this screen.
 */
const businessNeeds: WorkflowActivity = {
  id: 'business-needs',
  stepNumber: 1,
  sequence: 1,
  title: 'Business needs',
  oneLine: 'An informal ask is written down as a request, and the definition behind it is looked up before anything is promised.',
  raci: {
    responsible: { name: 'Use Case Owner', roleId: 'grid-user' },
    accountable: { name: 'Use Case Owner', roleId: 'grid-user' },
    reviewer: { name: 'Grid Lead' },
  },
  performedBy: 'grid-user',
  contextInputs: [
    {
      id: 'report',
      kind: 'selection',
      label: 'Which report is this for',
      help: 'Pick the regulation and, within it, the template. The scan runs against that template, not against the regulation as a whole.',
      options: reportOptions,
      defaultSelected: [anacredit.id],
      multiple: false,
    },
    entityInput('entities', 'Delivering entities in scope', 'Leave an entity out and nothing downstream will be checked, sourced or tested for it.'),
    {
      id: 'reference-models',
      kind: 'selection',
      label: 'Policies and reference models to read',
      help: 'What the agents are allowed to consult. Anything not ticked here is not consulted, and the answer will say so.',
      options: referenceModelOptions(1),
      defaultSelected: referenceModelOptions(1).map((option) => option.id),
      multiple: true,
    },
    {
      id: 'need',
      kind: 'free-text',
      label: 'Describe your data need in your own words',
      help: 'Written the way you would say it out loud. The agents work from this, so an ambiguity left in here is an ambiguity that comes back.',
      placeholder: 'We are going to report AnaCredit, and we need the counterparty size classification to hold up at group level.',
      defaultValue: '',
    },
    {
      id: 'requirements-list',
      kind: 'file-import',
      label: 'Import an existing requirements list',
      help: 'Optional. If a list already exists in a spreadsheet, start from it rather than typing it again.',
      accepts: ['.csv', '.xlsx'],
    },
  ],
  agents: [
    { id: 'need-structurer', name: 'Need Structurer', status: 'to-build' },
    { id: 'definition-finder', name: 'Definition Finder', status: 'to-build' },
  ],
  actionLabel: 'Derive data requirements',
  runningLabel: 'Reading your request and checking policy and regulation for a definition…',
  rows: [
    {
      id: 'wf-1-1-request',
      agentId: 'need-structurer',
      label: 'What is actually being asked',
      proposal: `Report ${anacredit.name}: ${anacredit.description}`,
      reasoning:
        'Written from what you typed above, cross-checked against the standard intake template so nothing is assumed that you did not actually say.',
      uncertainty:
        'Is this a brand-new report, or an extension to a delivery that already exists under a different name? That changes which policy owner needs to sign off.',
      attention: 'proposed',
    },
    intakeRow('intake-1', 'wf-1-1-definition', 'definition-finder', { attention: 'settled' }),
  ],
  stats: [
    { label: 'Data requirements', value: anacredit.requirementCount },
    { label: 'Datasets', value: anacredit.datasets.length },
    { label: 'Delivering entities', value: anacredit.entityCoverage.length },
  ],
  humanDecision: 'You confirm with the requester that the structured request and the definition are correct.',
}

const businessRequirements: WorkflowActivity = {
  id: 'business-requirements',
  stepNumber: 1,
  sequence: 2,
  title: 'Business requirements',
  oneLine: 'The confirmed need is decomposed into the individual data requirements it implies.',
  raci: {
    responsible: { name: 'Use Case Owner', roleId: 'grid-user' },
    accountable: { name: 'Use Case Owner', roleId: 'grid-user' },
    reviewer: { name: 'Data Product Owner', roleId: 'data-product-owner' },
  },
  performedBy: 'grid-user',
  contextInputs: [
    {
      id: 'datasets',
      kind: 'selection',
      label: 'Datasets in scope',
      help: 'One report is not one delivery. Untick a dataset and no requirement will be decomposed for it.',
      options: anacredit.datasets.map((dataset) => ({ id: dataset, label: dataset })),
      defaultSelected: [...anacredit.datasets],
      multiple: true,
    },
  ],
  agents: [{ id: 'requirement-decomposer', name: 'Requirement Decomposer', status: 'to-build' }],
  actionLabel: 'Decompose into data requirements',
  runningLabel: 'Decomposing the business requirement into the data requirements it implies…',
  rows: [
    intakeRow('intake-2', 'wf-1-2-decompose', 'requirement-decomposer', { attention: 'proposed' }),
    {
      id: 'wf-1-2-scale',
      agentId: 'requirement-decomposer',
      label: 'The same decomposition, at portfolio scale',
      proposal: `Applied across the datasets you ticked, this produces ${anacredit.requirementCount} data requirements spanning ${anacredit.datasets.length} datasets.`,
      reasoning:
        'One decomposition per business requirement, run consistently rather than worked out requirement by requirement as it happens today.',
      attention: 'settled',
    },
  ],
  humanDecision: 'You confirm the decomposition before it leaves the grid.',
}

const dqRequirements: WorkflowActivity = {
  id: 'dq-requirements',
  stepNumber: 1,
  sequence: 3,
  title: 'DQ requirements',
  oneLine: 'The criticality and the quality rules the chain will have to work to are set here, at the moment the requirements are written — not after something has already gone wrong.',
  raci: {
    responsible: { name: 'DCGS', roleId: 'dcgs' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Data Quality Lead' },
  },
  performedBy: 'dcgs',
  contextInputs: [
    {
      id: 'dimensions',
      kind: 'selection',
      label: 'Quality dimensions in scope',
      help: 'Which dimensions a draft rule may be written against. A dimension left out here produces no rule, however obvious it looks later.',
      options: [
        { id: 'completeness', label: 'Completeness' },
        { id: 'accuracy', label: 'Accuracy' },
        { id: 'timeliness', label: 'Timeliness' },
        { id: 'consistency', label: 'Consistency' },
        { id: 'uniqueness', label: 'Uniqueness' },
        { id: 'validity', label: 'Validity' },
      ],
      defaultSelected: ['completeness', 'timeliness', 'consistency'],
      multiple: true,
    },
    {
      id: 'existing-rules',
      kind: 'file-import',
      label: 'Import rules already in force',
      help: 'Optional. A rule list from elsewhere in the estate, so an existing rule is reused rather than written a second time.',
      accepts: ['.csv', '.xlsx'],
    },
  ],
  agents: [
    { id: 'criticality-assessor', name: 'Criticality Assessor', status: 'to-build' },
    { id: 'rule-drafter', name: 'Rule Drafter', status: 'to-build' },
  ],
  actionLabel: 'Set the quality requirements',
  runningLabel: 'Checking criticality against the control framework and drafting quality rules from the definition…',
  rows: [
    intakeRow('intake-3', 'wf-1-3-cde', 'criticality-assessor', { attention: 'proposed' }),
    {
      // Overrides the reused reasoning: the source row names a programme
      // initiative by number ("drafted for initiative 3 to validate"), which
      // is exactly the kind of vocabulary this screen must never show.
      ...intakeRow('intake-4', 'wf-1-3-dq', 'rule-drafter', { attention: 'proposed' }),
      reasoning:
        "Checks proposed straight from the definition's own thresholds and history requirement — drafted here, not yet run against real data. Step 4 runs them.",
    },
    {
      id: 'wf-1-3-scope',
      agentId: 'rule-drafter',
      label: 'How many requirements this touches',
      proposal: `${anacredit.criticalDataElements} of the ${anacredit.requirementCount} requirements are proposed as critical; ${anacredit.dqRuleInPlace} already have a quality rule in place somewhere in the estate.`,
      reasoning: 'Counted from the requirement list built in the activity before this one, matched against the existing rule catalogue.',
      uncertainty: `${anacredit.requirementCount - anacredit.dqRuleInPlace} requirements have no rule yet — should every one of those get a draft rule now, or only the ones marked critical?`,
      attention: 'gap',
    },
  ],
  stats: [
    { label: 'Critical data elements', value: anacredit.criticalDataElements },
    { label: 'Already have a quality rule', value: anacredit.dqRuleInPlace },
    { label: 'No rule yet', value: anacredit.requirementCount - anacredit.dqRuleInPlace },
  ],
  humanDecision: 'You confirm the critical data elements; the draft checks stay in draft until step 4 runs them against real data.',
}

// ===========================================================================
// Step 2 — Translate into FRIM (Lexicon & BLDM)
// ===========================================================================

const frimMapping: WorkflowActivity = {
  id: 'frim-mapping',
  stepNumber: 2,
  sequence: 1,
  title: 'FRIM mapping',
  oneLine: 'Every data requirement is proposed onto a FRIM Lexicon term that already exists, or onto a new term that will have to be approved.',
  raci: {
    responsible: { name: 'Requirements & Modelling', roleId: 'requirements-modelling' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'FRIM Lexicon Expert', roleId: 'lexicon-expert' },
  },
  performedBy: 'requirements-modelling',
  contextInputs: [
    {
      id: 'reference-models',
      kind: 'selection',
      label: 'Reference-model scope',
      help: 'Which models the matcher may search. Narrow this and the matcher will report a term as new that may well exist somewhere you excluded.',
      options: referenceModelOptions(2),
      defaultSelected: referenceModelOptions(2).map((option) => option.id),
      multiple: true,
    },
    {
      id: 'notes',
      kind: 'free-text',
      label: 'Anything the matcher should know',
      help: 'A definition that is contested, a term you already know is a near-duplicate — say it here rather than correcting it row by row afterwards.',
      placeholder: 'Treat the entity-level small business flag as a near miss, not a match.',
      defaultValue: '',
    },
  ],
  agents: [
    { id: 'lexicon-matcher', name: 'Lexicon Matcher', status: 'to-build' },
    { id: 'new-term-drafter', name: 'New Term Drafter', status: 'to-build' },
  ],
  actionLabel: 'Match to FRIM terms',
  runningLabel: `Matching ${anacredit.requirementCount} requirements against the FRIM Lexicon…`,
  rows: [
    mappingRow('mapping-1', 'wf-2-1-legal-entity', 'lexicon-matcher', 'settled'),
    mappingRow('mapping-3', 'wf-2-1-pd', 'lexicon-matcher', 'clash'),
    mappingRow('mapping-7', 'wf-2-1-enterprise-size', 'new-term-drafter', 'new'),
  ],
  groupLabel: 'Datasets',
  stats: [
    { label: 'FRIM term exists', value: anacredit.frimExists },
    { label: 'New term needed', value: anacredit.newTerm },
  ],
  humanDecision: 'You settle the near-misses, then the FRIM Lexicon Expert approves the mapping and any new term.',
}

const bldmMapping: WorkflowActivity = {
  id: 'bldm-mapping',
  stepNumber: 2,
  sequence: 2,
  title: 'BLDM mapping',
  oneLine: 'Each approved term is placed on a BLDM attribute, with the element expression a derived attribute needs written out.',
  raci: {
    responsible: { name: 'Requirements & Modelling', roleId: 'requirements-modelling' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'FRIM Lexicon Expert', roleId: 'lexicon-expert' },
  },
  performedBy: 'requirements-modelling',
  contextInputs: [
    {
      id: 'notes',
      kind: 'free-text',
      label: 'Constraints on the expressions',
      help: 'A grain, a time window or a rounding rule the expressions must respect. Stated once here rather than argued per row.',
      placeholder: 'Expressions must hold at instrument grain; no aggregation to counterparty level.',
      defaultValue: '',
    },
  ],
  agents: [
    { id: 'attribute-mapper', name: 'Attribute Mapper', status: 'to-build' },
    { id: 'expression-builder', name: 'Expression Builder', status: 'to-build' },
  ],
  actionLabel: 'Propose BLDM attributes',
  runningLabel: 'Proposing BLDM attributes and the element expressions a derived one needs…',
  rows: [
    mappingRow('mapping-2', 'wf-2-2-country', 'attribute-mapper', 'settled'),
    mappingRow('mapping-4', 'wf-2-2-outstanding', 'expression-builder', 'proposed'),
    mappingRow('mapping-5', 'wf-2-2-default-status', 'expression-builder', 'clash'),
    mappingRow('mapping-6', 'wf-2-2-protection-value', 'expression-builder', 'proposed'),
    mappingRow('mapping-8', 'wf-2-2-joint-liability', 'attribute-mapper', 'new'),
  ],
  groupLabel: 'Datasets',
  stats: [
    { label: 'Element expression needed', value: anacredit.elementExpressionNeeded },
    { label: 'New term needed', value: anacredit.newTerm },
  ],
  humanDecision: 'The FRIM team accords the attribute mapping and each element expression before anything downstream may rely on a derived attribute.',
}

// ===========================================================================
// Step 3 — Define data provider inputs
// ===========================================================================

const availabilityCheck: WorkflowActivity = {
  id: 'availability-check',
  stepNumber: 3,
  sequence: 1,
  title: 'Availability check',
  oneLine: 'Before anybody goes looking for a source, the catalogue is checked for what is already there — per entity, with history and a data profile.',
  raci: {
    responsible: { name: 'Data Sourcing', roleId: 'data-sourcing' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Data Owner' },
  },
  performedBy: 'data-sourcing',
  contextInputs: [
    entityInput('entities', 'Entities to check', 'An entity left out here will look available later simply because nobody looked.'),
  ],
  agents: [{ id: 'availability-scanner', name: 'Availability Scanner', status: 'to-build' }],
  actionLabel: 'Check what we already have',
  runningLabel: 'Checking the catalogue for every entity you ticked, with history and quality…',
  rows: [
    intakeRow('intake-7', 'wf-3-1-turnover', 'availability-scanner', { attention: 'gap' }),
    {
      id: 'wf-3-1-group-structure',
      agentId: 'availability-scanner',
      label: 'Group structure — modelled and available',
      proposal:
        'Modelled in the BLDM and available from the Group Structure Registry for all eight entities, with the linked and partner relationships needed for group-level thresholds.',
      reasoning: 'Read from the lakehouse catalogue, including technical lineage and per-entity data profiles.',
      attention: 'settled',
    },
  ],
  humanDecision: 'You judge whether a near match is usable, or whether the data has to be sourced after all.',
}

const gapAnalysis: WorkflowActivity = {
  id: 'gap-analysis',
  stepNumber: 3,
  sequence: 2,
  title: 'Gap analysis',
  oneLine: 'What is genuinely missing is separated from what is merely uncatalogued — a distinction that decides whether this becomes a sourcing conversation at all.',
  raci: {
    responsible: { name: 'Data Sourcing', roleId: 'data-sourcing' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Data Owner' },
  },
  performedBy: 'data-sourcing',
  contextInputs: [],
  agents: [{ id: 'gap-consolidator', name: 'Gap Consolidator', status: 'to-build' }],
  actionLabel: 'Confirm the gaps',
  runningLabel: 'Cross-checking availability against the quality deviations to confirm what is genuinely missing…',
  rows: [
    {
      id: 'wf-3-2-turnover',
      agentId: 'gap-consolidator',
      label: sourcingScreen.rows.find((r) => r.id === 'sourcing-1')!.label,
      proposal: 'Confirmed as a genuine gap, not a catalogue delay — no delivery has ever carried turnover for these three entities.',
      reasoning: 'Cross-checked against the quality deviations and the availability scan in the activity before this one; consistent across both.',
      attention: 'gap',
    },
    {
      id: 'wf-3-2-balance-sheet',
      agentId: 'gap-consolidator',
      label: sourcingScreen.rows.find((r) => r.id === 'sourcing-2')!.label,
      proposal: 'Confirmed as a genuine gap across all eight entities — no source has ever delivered it.',
      reasoning: 'Same cross-check as turnover; the deviation on every entity traces back to this one missing source.',
      attention: 'gap',
    },
    {
      id: 'wf-3-2-forbearance',
      agentId: 'gap-consolidator',
      label: sourcingScreen.rows.find((r) => r.id === 'sourcing-4')!.label,
      proposal:
        'Confirmed as a genuine gap for the entities still waiting on the retail-book rollout; not a gap at all for the three corporate lending entities already receiving it.',
      reasoning: 'Matches the deviation pattern exactly: a deviation everywhere the rollout has not reached yet, a pass everywhere it has.',
      uncertainty: sourcingScreen.rows.find((r) => r.id === 'sourcing-4')!.uncertainty,
      attention: 'gap',
    },
  ],
  humanDecision: 'You confirm the gap list is complete before sourcing work starts against it.',
}

/**
 * The three source domains and their attribute counts are stated in the
 * design material for this activity; the sample rows below cover two of them,
 * and the summary line says so rather than implying the sample is the whole
 * list.
 */
const sourceDomainCounts = [
  { id: 'credits', label: 'Credits', attributes: 21 },
  { id: 'consumer', label: 'Consumer', attributes: 7 },
  { id: 'markets', label: 'Markets', attributes: 13 },
]

const sourceDomains: SelectionOption[] = sourceDomainCounts.map((domain) => ({
  id: domain.id,
  label: domain.label,
  detail: `${domain.attributes} attributes to source`,
}))

const dataSourcing: WorkflowActivity = {
  id: 'data-sourcing',
  stepNumber: 3,
  sequence: 3,
  title: 'Data sourcing',
  oneLine: 'For every confirmed gap, an authoritative source is proposed and the change to the delivery agreement is drafted alongside it.',
  // Two source facts disagree here and neither is discarded. The stated RACI
  // for this activity puts Requirements & Modelling as Responsible; the role
  // model in roles.ts puts step 3 on the Data Sourcing desk. Both are kept:
  // the RACI is shown as stated, and the desk the request actually sits on is
  // the sourcing desk. That gap between who is Responsible on paper and whose
  // queue the work is in is worth a question rather than a quiet correction.
  raci: {
    responsible: { name: 'Requirements & Modelling', roleId: 'requirements-modelling' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Domain Contact' },
  },
  performedBy: 'data-sourcing',
  contextInputs: [
    {
      id: 'domains',
      kind: 'selection',
      label: 'Source domains to search',
      help: 'Which domains may be proposed as a source. A domain left out will never be offered, however good a fit it is.',
      options: sourceDomains,
      defaultSelected: sourceDomains.map((domain) => domain.id),
      multiple: true,
    },
    {
      id: 'candidate-sources',
      kind: 'file-import',
      label: 'Import a candidate source list',
      help: 'Optional. A shortlist somebody has already put together, so the proposal starts from it rather than beside it.',
      accepts: ['.csv', '.xlsx'],
    },
  ],
  agents: [
    { id: 'source-proposer', name: 'Source Proposer', status: 'to-build' },
    { id: 'agreement-drafter', name: 'Agreement Drafter', status: 'to-build' },
  ],
  actionLabel: 'Find the golden source',
  runningLabel: 'Proposing an authoritative source for each gap and drafting the delivery agreement change…',
  rows: [
    sourcingRow('sourcing-1', 'wf-3-3-turnover', 'source-proposer', { attention: 'proposed', group: 'Consumer' }),
    sourcingRow('sourcing-2', 'wf-3-3-balance-sheet', 'source-proposer', { attention: 'clash', group: 'Consumer' }),
    sourcingRow('sourcing-3', 'wf-3-3-group-structure', 'source-proposer', { attention: 'clash', group: 'Consumer' }),
    sourcingRow('sourcing-4', 'wf-3-3-forbearance', 'agreement-drafter', { attention: 'new', group: 'Credits' }),
  ],
  groupLabel: 'Source domains',
  stats: sourceDomainCounts.map((domain) => ({ label: domain.label, value: domain.attributes })),
  humanDecision:
    'You designate the authoritative source, then agree scope and timing with the supplier. That conversation stays human work and does not get shorter.',
}

// ===========================================================================
// Step 4 — Apply common transformation logic and integration
// ===========================================================================

/**
 * Two of the twelve activities have no scripted screen behind them in
 * agentScreens.ts. Rather than inventing a rich one, they carry the little
 * that is actually grounded — the transformation logic drafted from the
 * approved attributes, and the exceptions each entity needs kept visible as
 * exceptions — and stop there.
 */
const transformation: WorkflowActivity = {
  id: 'transformation-integration',
  stepNumber: 4,
  sequence: 1,
  title: 'Transformation & integration',
  oneLine: 'The agreed transformation logic is applied and the sourced data integrated, against the attributes approved at step 2.',
  raci: {
    responsible: { name: 'Common Data Integration', roleId: 'common-data-integration' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Requirements & Modelling', roleId: 'requirements-modelling' },
  },
  performedBy: 'common-data-integration',
  contextInputs: [
    entityInput('entities', 'Entities in this run', 'The logic is only drafted for the entities you tick; the rest keep whatever they run today.'),
  ],
  agents: [
    { id: 'logic-drafter', name: 'Logic Drafter', status: 'to-build' },
    { id: 'exception-lister', name: 'Exception Lister', status: 'to-build' },
  ],
  actionLabel: 'Draft the integration logic',
  runningLabel: 'Drafting the transformation logic from the approved attributes and listing the exceptions per entity…',
  rows: [
    {
      id: 'wf-4-1-logic',
      agentId: 'logic-drafter',
      label: 'Transformation logic for the derived attributes',
      proposal:
        'Drafted from the approved BLDM attributes and their element expressions — one transformation per derived attribute, rather than one per consuming report.',
      reasoning: 'Read from the accorded attribute mapping. Nothing is drafted for an attribute that has not been accorded.',
      attention: 'proposed',
    },
    {
      id: 'wf-4-1-exceptions',
      agentId: 'exception-lister',
      label: 'Per-entity exceptions',
      proposal:
        'The merges and exceptions each entity needs are listed separately from the common logic, so an exception stays visible as an exception rather than disappearing into the general rule.',
      reasoning: 'Built from the per-entity coverage picture: the entities with the thinnest coverage need the most exceptions.',
      uncertainty:
        'Two entities need the same exception for different reasons. One shared rule is tidier; two keeps the reason attached to each. Which survives a review in a year?',
      attention: 'clash',
    },
  ],
  humanDecision: 'You review the logic before anything runs against real deliveries. Nothing reaches production unseen.',
}

const dqAssessment: WorkflowActivity = {
  id: 'dq-assessment',
  stepNumber: 4,
  sequence: 2,
  title: 'DQ assessment',
  oneLine: 'The validated checks are run against the integrated data for every delivering entity, and the deviations are presented rather than hidden.',
  raci: {
    responsible: { name: 'Common Data Integration', roleId: 'common-data-integration' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Report Owner' },
  },
  performedBy: 'common-data-integration',
  contextInputs: [
    entityInput('entities', 'Entities in this cycle', 'A check only runs where you say it should. An entity left out reports nothing, not a pass.'),
  ],
  agents: [
    { id: 'check-runner', name: 'Check Runner', status: 'to-build' },
    { id: 'anomaly-spotter', name: 'Anomaly Spotter', status: 'to-build' },
  ],
  actionLabel: 'Run the validated checks',
  runningLabel: 'Running the validated checks for every delivering entity and scanning for anomalies…',
  rows: [
    qualityRow('quality-mainbank', 'wf-4-2-mainbank', 'check-runner', 'settled'),
    qualityRow('quality-ics', 'wf-4-2-ics', 'check-runner', 'deviation'),
    qualityRow('quality-new10', 'wf-4-2-new10', 'anomaly-spotter', 'anomaly'),
    qualityRow('quality-neuflize', 'wf-4-2-neuflize', 'check-runner', 'deviation'),
    qualityRow('quality-abf', 'wf-4-2-abf', 'check-runner', 'settled'),
    qualityRow('quality-bethmann', 'wf-4-2-bethmann', 'check-runner', 'deviation'),
    qualityRow('quality-aahg', 'wf-4-2-aahg', 'check-runner', 'deviation'),
    qualityRow('quality-clearing', 'wf-4-2-clearing', 'check-runner', 'deviation'),
  ],
  humanDecision: 'You decide what happens with each deviation — correct it, request redelivery, or accept it with an explanation on the record.',
}

// ===========================================================================
// Step 5 — Create data products and consumer data sets
// ===========================================================================

const consumerDataSets: WorkflowActivity = {
  id: 'consumer-data-sets',
  stepNumber: 5,
  sequence: 1,
  title: 'Consumer data sets',
  oneLine: 'The integrated data is cut into the data sets each consuming report actually reads — and where two reports read the same attribute differently, that is stated rather than smoothed over.',
  raci: {
    responsible: { name: 'Common Data Integration', roleId: 'common-data-integration' },
    accountable: { name: 'Data Product Owner', roleId: 'data-product-owner' },
    reviewer: { name: 'Report Owner' },
  },
  performedBy: 'common-data-integration',
  contextInputs: [
    {
      id: 'consuming-use-cases',
      kind: 'selection',
      label: 'Consuming use cases',
      help: 'Which reports this product is cut for. A report you leave out will still read the product — it just will not have been checked against its definition.',
      options: consumingUseCaseOptions,
      defaultSelected: consumingUseCaseDefaults,
      multiple: true,
    },
  ],
  agents: [
    { id: 'set-assembler', name: 'Set Assembler', status: 'to-build' },
    { id: 'consumer-mapper', name: 'Consumer Mapper', status: 'to-build' },
  ],
  actionLabel: 'Assemble the consumer data sets',
  runningLabel: 'Assembling a data set per dataset and marking what each consuming report reads…',
  rows: [
    {
      id: 'wf-5-1-cut',
      agentId: 'set-assembler',
      label: 'The cut per dataset',
      proposal: `One consumer data set per dataset — ${anacredit.datasets.length} in total — with the attributes each consuming report reads marked on it.`,
      reasoning: 'Assembled from the approved attributes and the consuming use cases you ticked above.',
      attention: 'proposed',
    },
    {
      id: 'wf-5-1-shared-attribute',
      agentId: 'consumer-mapper',
      label: 'One attribute, two definitions',
      proposal: `The default-status attribute is read both by this request and by ${finrep.name}, under a different definition and a different time window. Both cuts are produced from the same attribute, with the difference stated on each.`,
      reasoning: 'Read from the consuming use cases that declare the same attribute, not from anybody noticing it in a meeting.',
      uncertainty:
        'Publishing one attribute under two definitions keeps both reports right and makes them look wrong beside each other. Is the difference stated on the product, or reconciled before it is published?',
      attention: 'clash',
    },
  ],
  humanDecision: 'You confirm the cut before it is published — other reports already read from this product, and a change here moves their figures too.',
}

// ===========================================================================
// Step 6 — Create use case
// ===========================================================================

const useCaseDelivery: WorkflowActivity = {
  id: 'use-case-delivery',
  stepNumber: 6,
  sequence: 1,
  title: 'Use-case delivery and end-to-end test',
  oneLine: 'The consumer data sets are filtered into the use case itself, tested end to end, and signed off — or sent back to step 1.',
  raci: {
    responsible: { name: 'Use Case Owner', roleId: 'grid-user' },
    accountable: { name: 'Use Case Owner', roleId: 'grid-user' },
    reviewer: { name: 'Data Product Owner', roleId: 'data-product-owner' },
  },
  performedBy: 'grid-user',
  contextInputs: [
    {
      id: 'original-question',
      kind: 'free-text',
      label: 'Restate the original question, before you look at the answer',
      help: 'Written down first, on purpose. The end-to-end test is whether the delivery answers this — not whether it runs.',
      placeholder: 'Can we classify every counterparty by enterprise size at group level, for every entity we report?',
      defaultValue: '',
    },
  ],
  agents: [],
  noAgentReason:
    'No agent works here, and that is deliberate. Two things happen at this step and neither is delegable: a person judges whether the answer actually answers the question that was asked six steps ago, and a person puts their name to the figure. Everything upstream is prepared and checked by an agent; nothing upstream is signed by one.',
  rows: [],
  humanDecision:
    'You confirm the delivered use case answers the original question and sign it off. Where it does not, the chain starts again at step 1 — and that is the honest end of this walkthrough.',
}

// ===========================================================================

const activitiesByStep: Record<number, WorkflowActivity[]> = {
  1: [businessNeeds, businessRequirements, dqRequirements],
  2: [frimMapping, bldmMapping],
  3: [availabilityCheck, gapAnalysis, dataSourcing],
  4: [transformation, dqAssessment],
  5: [consumerDataSets],
  6: [useCaseDelivery],
}

const arrivesAtStep: Record<number, string> = {
  1: 'An informal ask — an email or a meeting note — for something to be reportable that is not reportable today.',
  2: 'The confirmed data requirements, their criticality and their draft quality rules.',
  3: 'The approved FRIM terms and BLDM attributes, and the requirements that have nowhere to come from yet.',
  4: 'Sourced data from the providers, together with the transformation the approved attributes imply.',
  5: 'Integrated data that has been through the quality checks, with its deviations settled or explained.',
  6: 'The consumer data sets, and the question that started all of this six steps ago.',
}

/** Step titles and responsibility are never retyped — they come off the process plate. */
function buildStep(number: number): WorkflowStep {
  const processStep = changeStep(number)
  return {
    number,
    id: processStep.id,
    title: processStep.title,
    responsible: processStep.responsible,
    arrives: arrivesAtStep[number]!,
    activities: activitiesByStep[number]!,
  }
}

export const workflow: Workflow = {
  context,
  steps: [1, 2, 3, 4, 5, 6].map(buildStep),
}

// ---------------------------------------------------------------------------
// Derivations. Everything a screen needs to know about ordering, tabs, filters
// and the handover is worked out from the content above rather than stated a
// second time beside it.
// ---------------------------------------------------------------------------

/** Every activity in the order a request passes through them. */
export const workflowActivities: WorkflowActivity[] = workflow.steps.flatMap((step) => step.activities)

export function activityById(id: string): WorkflowActivity {
  const activity = workflowActivities.find((a) => a.id === id)
  if (!activity) throw new Error(`Unknown workflow activity: ${id}`)
  return activity
}

/** The step an activity sits inside. */
export function stepForActivity(id: string): WorkflowStep {
  const step = workflow.steps.find((s) => s.activities.some((a) => a.id === id))
  if (!step) throw new Error(`Unknown workflow activity: ${id}`)
  return step
}

/** "2.1" — the step it belongs to, then its place inside that step. Never a step number of its own. */
export function activityNumber(activity: WorkflowActivity): string {
  return `${activity.stepNumber}.${activity.sequence}`
}

/** Where the request goes once this activity is approved. Null at the end of the chain. */
export function nextActivity(id: string): WorkflowActivity | null {
  const index = workflowActivities.findIndex((a) => a.id === id)
  if (index === -1) throw new Error(`Unknown workflow activity: ${id}`)
  return workflowActivities[index + 1] ?? null
}

/** The tabs an activity's output has, derived from the rows themselves. Empty where the rows carry no group. */
export function activityTabs(activity: WorkflowActivity): string[] {
  const groups = activity.rows.flatMap((row) => (row.group === undefined ? [] : [row.group]))
  return [...new Set(groups)]
}

/** The attention buckets that actually occur in an activity's rows, in declared order. */
export function activityAttentions(activity: WorkflowActivity): RowAttention[] {
  const present = new Set(activity.rows.map((row) => row.attention))
  return ROW_ATTENTIONS.filter((attention) => present.has(attention))
}
