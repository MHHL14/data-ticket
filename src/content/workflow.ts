import type {
  IntakeScreen,
  MappingScreen,
  QualityScreen,
  SourceScreen,
  Workflow,
  WorkflowContext,
  WorkflowRow,
  WorkflowStep,
} from './types'
import { useCases } from './useCases'
import { agentScreens } from './agentScreens'

/**
 * The product as it would run inside the bank, walked end to end in ten
 * steps — the facilitator's own intake process, not the programme's
 * seven-step view of it. Every figure below is read from useCases.ts and
 * every scripted row that has a natural match in agentScreens.ts is built
 * from that row rather than rewritten, so this file cannot drift from
 * either. Nothing here names an initiative, an owner, a lever or a build
 * size — those belong to the other views.
 */
const anacredit = useCases.find((u) => u.id === 'anacredit')!

const intakeScreen = agentScreens.find((s): s is IntakeScreen => s.id === 'intake')!
const mappingScreen = agentScreens.find((s): s is MappingScreen => s.id === 'mapping')!
const sourcingScreen = agentScreens.find((s): s is SourceScreen => s.id === 'sourcing')!
const qualityScreen = agentScreens.find((s): s is QualityScreen => s.id === 'quality')!

function intakeRow(sourceId: string, id: string, agentId: string): WorkflowRow {
  const r = intakeScreen.rows.find((row) => row.id === sourceId)!
  return { id, agentId, label: r.label, proposal: r.proposal, reasoning: r.reasoning, uncertainty: r.uncertainty }
}

function mappingRow(sourceId: string, id: string, agentId: string): WorkflowRow {
  const r = mappingScreen.rows.find((row) => row.id === sourceId)!
  return { id, agentId, label: r.label, proposal: r.proposal, reasoning: r.reasoning, uncertainty: r.uncertainty }
}

function sourcingRow(sourceId: string, id: string, agentId: string): WorkflowRow {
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
  }
}

function qualityRow(sourceId: string, id: string, agentId: string): WorkflowRow {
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
// Step 1 — Business needs
// ---------------------------------------------------------------------------

const step1: WorkflowStep = {
  number: 1,
  id: 'business-needs',
  title: 'Business needs',
  responsible: 'GRID',
  accountable: 'Use Case Owner',
  reviewer: 'Grid Lead',
  arrives: 'An informal ask — an email or a meeting note — for something to be reportable that is not reportable today.',
  agents: [
    { id: 'need-structurer', name: 'Need Structurer', status: 'to-build' },
    { id: 'definition-finder', name: 'Definition Finder', status: 'to-build' },
  ],
  runningLabel: 'Reading the request and checking policy and regulation for a definition…',
  rows: [
    {
      id: 'wf-1-request',
      agentId: 'need-structurer',
      label: 'What is actually being asked',
      proposal: `Report ${anacredit.name}: ${anacredit.description}`,
      reasoning:
        'Written from the informal ask, cross-checked against the standard intake template so nothing is assumed that was not actually said.',
      uncertainty:
        'Is this a brand-new report, or an extension to a delivery that already exists under a different name? That changes which policy owner needs to sign off.',
    },
    intakeRow('intake-1', 'wf-1-definition', 'definition-finder'),
  ],
  stats: [
    { label: 'Data requirements', value: anacredit.requirementCount },
    { label: 'Datasets', value: anacredit.datasets.length },
    { label: 'Delivering entities', value: anacredit.entityCoverage.length },
  ],
  humanDecision: 'GRID confirms with the requester that the structured request and the definition are correct.',
}

// ---------------------------------------------------------------------------
// Step 2 — Business requirements
// ---------------------------------------------------------------------------

const step2: WorkflowStep = {
  number: 2,
  id: 'business-requirements',
  title: 'Business requirements',
  responsible: 'GRID',
  accountable: 'Use Case Owner',
  reviewer: 'Data Product Owner',
  arrives: 'The confirmed business need and its definition, from step 1.',
  agents: [{ id: 'requirement-decomposer', name: 'Requirement Decomposer', status: 'to-build' }],
  runningLabel: 'Decomposing the business requirement into the data requirements it implies…',
  rows: [
    intakeRow('intake-2', 'wf-2-decompose', 'requirement-decomposer'),
    {
      id: 'wf-2-scale',
      agentId: 'requirement-decomposer',
      label: 'The same decomposition, at portfolio scale',
      proposal: `Applied across the full ask, this produces ${anacredit.requirementCount} data requirements spanning ${anacredit.datasets.length} datasets.`,
      reasoning:
        'One decomposition per business requirement, run consistently rather than worked out requirement by requirement as it happens today.',
    },
  ],
  humanDecision: 'GRID confirms the decomposition before it goes to FRDD.',
}

// ---------------------------------------------------------------------------
// Step 3 — DQ requirements
// ---------------------------------------------------------------------------

const step3: WorkflowStep = {
  number: 3,
  id: 'dq-requirements',
  title: 'DQ requirements',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'Data Quality Lead',
  arrives: 'The confirmed data requirements from step 2.',
  agents: [
    { id: 'criticality-assessor', name: 'Criticality Assessor', status: 'to-build' },
    { id: 'rule-drafter', name: 'Rule Drafter', status: 'to-build' },
  ],
  runningLabel: 'Checking criticality against the control framework and drafting quality rules from the definition…',
  rows: [
    intakeRow('intake-3', 'wf-3-cde', 'criticality-assessor'),
    {
      // Overrides the reused reasoning: the source row names a programme
      // initiative by number ("drafted for initiative 3 to validate"),
      // which is exactly the kind of vocabulary this screen must never show.
      ...intakeRow('intake-4', 'wf-3-dq', 'rule-drafter'),
      reasoning:
        "Checks proposed straight from the definition's own thresholds and history requirement — drafted here, not yet run against real data. Step 7 validates them.",
    },
    {
      id: 'wf-3-scope',
      agentId: 'rule-drafter',
      label: 'How many requirements this touches',
      proposal: `${anacredit.criticalDataElements} of the ${anacredit.requirementCount} requirements are proposed as critical; ${anacredit.dqRuleInPlace} already have a quality rule in place somewhere in the estate.`,
      reasoning: "Counted from the requirement list built in step 2, matched against the existing rule catalogue.",
      uncertainty: `${anacredit.requirementCount - anacredit.dqRuleInPlace} requirements have no rule yet — should every one of those get a draft rule now, or only the ones marked critical?`,
    },
  ],
  stats: [
    { label: 'Critical data elements', value: anacredit.criticalDataElements },
    { label: 'Already have a quality rule', value: anacredit.dqRuleInPlace },
  ],
  humanDecision: 'FRDD confirms the critical data elements; the draft checks stay in draft until step 7 validates them.',
}

// ---------------------------------------------------------------------------
// Step 4 — FRIM mapping
// ---------------------------------------------------------------------------

const step4: WorkflowStep = {
  number: 4,
  id: 'frim-mapping',
  title: 'FRIM mapping',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'FRIM Lexicon Expert',
  arrives: 'The validated data requirements and their draft quality rules from step 3.',
  agents: [
    { id: 'lexicon-matcher', name: 'Lexicon Matcher', status: 'to-build' },
    { id: 'new-term-drafter', name: 'New Term Drafter', status: 'to-build' },
  ],
  runningLabel: `Matching ${anacredit.requirementCount} requirements against the FRIM Lexicon…`,
  rows: [
    mappingRow('mapping-1', 'wf-4-legal-entity', 'lexicon-matcher'),
    mappingRow('mapping-3', 'wf-4-pd', 'lexicon-matcher'),
    mappingRow('mapping-7', 'wf-4-enterprise-size', 'new-term-drafter'),
  ],
  stats: [
    { label: 'FRIM term exists', value: anacredit.frimExists },
    { label: 'New term needed', value: anacredit.newTerm },
  ],
  humanDecision: 'The FRIM Lexicon Expert approves the mapping and any new term.',
}

// ---------------------------------------------------------------------------
// Step 5 — BLDM mapping
// ---------------------------------------------------------------------------

const step5: WorkflowStep = {
  number: 5,
  id: 'bldm-mapping',
  title: 'BLDM mapping',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'FRIM Lexicon Expert',
  arrives: 'The approved FRIM Lexicon terms from step 4, and the requirements that still need a BLDM attribute.',
  agents: [
    { id: 'attribute-mapper', name: 'Attribute Mapper', status: 'to-build' },
    { id: 'expression-builder', name: 'Expression Builder', status: 'to-build' },
  ],
  runningLabel: 'Proposing BLDM attributes and the element expressions a derived one needs…',
  rows: [
    mappingRow('mapping-2', 'wf-5-country', 'attribute-mapper'),
    mappingRow('mapping-4', 'wf-5-outstanding', 'expression-builder'),
    mappingRow('mapping-5', 'wf-5-default-status', 'expression-builder'),
    mappingRow('mapping-8', 'wf-5-joint-liability', 'attribute-mapper'),
  ],
  stats: [
    { label: 'Element expression needed', value: anacredit.elementExpressionNeeded },
    { label: 'New term needed', value: anacredit.newTerm },
  ],
  humanDecision: 'The FRIM team accords the attribute mapping and each element expression.',
}

// ---------------------------------------------------------------------------
// Step 6 — DDS availability
// ---------------------------------------------------------------------------

const step6: WorkflowStep = {
  number: 6,
  id: 'dds-availability',
  title: 'DDS availability',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'Data Owner',
  arrives: 'The approved FRIM terms and BLDM attributes from steps 4 and 5.',
  agents: [{ id: 'availability-scanner', name: 'Availability Scanner', status: 'to-build' }],
  runningLabel: 'Checking the lakehouse catalogue for every entity, with history and quality…',
  rows: [
    intakeRow('intake-7', 'wf-6-turnover', 'availability-scanner'),
    {
      id: 'wf-6-group-structure',
      agentId: 'availability-scanner',
      label: 'Group structure — modelled and available',
      proposal:
        'Modelled in the BLDM and available from the Group Structure Registry for all eight entities, with the linked and partner relationships needed for group-level thresholds.',
      reasoning: 'Read from the lakehouse catalogue, including technical lineage and per-entity data profiles.',
    },
  ],
  humanDecision: 'FRDD judges whether a near match is usable or whether the data must be sourced after all.',
}

// ---------------------------------------------------------------------------
// Step 7 — DQ assessment
// ---------------------------------------------------------------------------

const step7: WorkflowStep = {
  number: 7,
  id: 'dq-assessment',
  title: 'DQ assessment',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'Report Owner',
  arrives: "Transformed and integrated data for this cycle, together with this requirement's validated quality checks.",
  agents: [
    { id: 'check-runner', name: 'Check Runner', status: 'to-build' },
    { id: 'anomaly-spotter', name: 'Anomaly Spotter', status: 'to-build' },
  ],
  runningLabel: 'Running the validated checks for every delivering entity and scanning for anomalies…',
  rows: [
    qualityRow('quality-mainbank', 'wf-7-mainbank', 'check-runner'),
    qualityRow('quality-ics', 'wf-7-ics', 'check-runner'),
    qualityRow('quality-new10', 'wf-7-new10', 'anomaly-spotter'),
    qualityRow('quality-neuflize', 'wf-7-neuflize', 'check-runner'),
    qualityRow('quality-abf', 'wf-7-abf', 'check-runner'),
    qualityRow('quality-bethmann', 'wf-7-bethmann', 'check-runner'),
    qualityRow('quality-aahg', 'wf-7-aahg', 'check-runner'),
    qualityRow('quality-clearing', 'wf-7-clearing', 'check-runner'),
  ],
  humanDecision: 'FRDD decides what happens with a deviation — correct it, request redelivery, or accept it with an explanation.',
}

// ---------------------------------------------------------------------------
// Step 8 — DDS gaps
// ---------------------------------------------------------------------------

const gapTurnover = sourcingScreen.rows.find((r) => r.id === 'sourcing-1')!
const gapBalanceSheet = sourcingScreen.rows.find((r) => r.id === 'sourcing-2')!
const gapForbearance = sourcingScreen.rows.find((r) => r.id === 'sourcing-4')!

const step8: WorkflowStep = {
  number: 8,
  id: 'dds-gaps',
  title: 'DDS gaps',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'Data Owner',
  arrives: "This cycle's DQ deviations from step 7, together with the availability picture from step 6.",
  agents: [{ id: 'gap-consolidator', name: 'Gap Consolidator', status: 'to-build' }],
  runningLabel: "Cross-checking availability against this cycle's deviations to confirm what is genuinely missing…",
  rows: [
    {
      id: 'wf-8-turnover',
      agentId: 'gap-consolidator',
      label: gapTurnover.label,
      proposal: 'Confirmed as a genuine gap, not a catalogue delay — no delivery has ever carried turnover for these three entities.',
      reasoning: "Cross-checked against this cycle's DQ deviations and the step 6 availability scan; consistent across both.",
    },
    {
      id: 'wf-8-balance-sheet',
      agentId: 'gap-consolidator',
      label: gapBalanceSheet.label,
      proposal: 'Confirmed as a genuine gap across all eight entities — no source has ever delivered it.',
      reasoning: 'Same cross-check as turnover; the deviation on every entity in step 7 traces back to this one missing source.',
    },
    {
      id: 'wf-8-forbearance',
      agentId: 'gap-consolidator',
      label: gapForbearance.label,
      proposal:
        'Confirmed as a genuine gap for the entities still waiting on the retail-book rollout; not a gap at all for the three corporate lending entities already receiving it.',
      reasoning: "Matches this cycle's deviation pattern exactly: a deviation everywhere the rollout has not reached yet, a pass everywhere it has.",
      uncertainty: gapForbearance.uncertainty,
    },
  ],
  humanDecision: 'FRDD confirms the gap list is complete before sourcing work starts on it.',
}

// ---------------------------------------------------------------------------
// Step 9 — Data sourcing
// ---------------------------------------------------------------------------

const step9: WorkflowStep = {
  number: 9,
  id: 'data-sourcing',
  title: 'Data sourcing',
  responsible: 'FRDD',
  accountable: 'Data Product Owner',
  reviewer: 'Data Owner',
  arrives:
    'The confirmed gap list from step 8, together with items where more than one source is available and one has to be designated authoritative.',
  agents: [
    { id: 'source-proposer', name: 'Source Proposer', status: 'to-build' },
    { id: 'agreement-drafter', name: 'Agreement Drafter', status: 'to-build' },
  ],
  runningLabel: 'Proposing an authoritative source for each gap and drafting the delivery agreement change…',
  rows: [
    sourcingRow('sourcing-1', 'wf-9-turnover', 'source-proposer'),
    sourcingRow('sourcing-2', 'wf-9-balance-sheet', 'source-proposer'),
    sourcingRow('sourcing-3', 'wf-9-group-structure', 'source-proposer'),
    sourcingRow('sourcing-4', 'wf-9-forbearance', 'agreement-drafter'),
  ],
  humanDecision:
    'FRDD designates the authoritative source and agrees scope and timing with the supplier — that conversation stays human work.',
}

// ---------------------------------------------------------------------------
// Step 10 — Closing
// ---------------------------------------------------------------------------

const step10: WorkflowStep = {
  number: 10,
  id: 'closing',
  title: 'Closing',
  responsible: 'DPO',
  accountable: 'Data Product Owner',
  reviewer: 'Grid Lead',
  arrives: "The completed dossier: definition, requirements, FRIM and BLDM mappings, sourcing agreements and this cycle's quality results.",
  agents: [],
  noAgentReason:
    'This is where a person takes responsibility for the figure, and that responsibility is not delegable. Nothing upstream is signed and submitted by an agent — it is prepared and checked, then handed to a person who puts their name to it.',
  rows: [],
  humanDecision: 'The Data Product Owner signs off on the dossier and submits it for reporting.',
}

export const workflow: Workflow = {
  context,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10],
}
