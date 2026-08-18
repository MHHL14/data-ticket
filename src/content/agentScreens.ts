import type { AgentScreen, IntakeAnswerRow, MappingRow, QualityRow, SourceRow } from './types'
import { useCases } from './useCases'

/**
 * Scripted agent-screen output, per spec §8.3b. Nothing here is computed by a
 * model — every proposal, every reasoning line and every open question is
 * written in advance, on the AnaCredit example, so the facilitator controls
 * exactly what appears. The portfolio figures below are read from
 * useCases.ts rather than repeated, so this file cannot drift from it.
 */
const anacredit = useCases.find((u) => u.id === 'anacredit')!

// ---------------------------------------------------------------------------
// Step 1 — Intake
// ---------------------------------------------------------------------------

const intakeRows: IntakeAnswerRow[] = [
  {
    id: 'intake-1',
    kind: 'intake-answer',
    responsible: 'GRID',
    label: 'What is the business requirement, including its definition?',
    proposal:
      'Report the enterprise size indicator for the counterparty reference dataset, defined per the EU enterprise-size classification: turnover, balance sheet total and headcount measured against thresholds that apply across the whole group — linked and partner enterprises included.',
    reasoning:
      'Definition taken from the AnaCredit reporting manual and cross-checked against the FRIM Lexicon and existing policy; no clash found with how another report defines enterprise size.',
  },
  {
    id: 'intake-2',
    kind: 'intake-answer',
    responsible: 'GRID',
    label: 'Which data requirements follow from it?',
    proposal:
      'Three data requirements: turnover, balance sheet total, and a group structure linking each counterparty to its linked and partner enterprises.',
    reasoning:
      'Derived directly from the three inputs the definition requires; group structure is needed to apply the thresholds at group rather than entity level.',
    uncertainty:
      'Group structure is available from more than one register today, and they do not always agree. Which one should count as authoritative for this requirement is not settled yet.',
  },
  {
    id: 'intake-3',
    kind: 'intake-answer',
    responsible: 'FRDD',
    label: 'Which requirements are critical data elements?',
    proposal:
      'All three — turnover, balance sheet total and group structure — proposed as critical data elements, since the indicator feeds through into capital treatment.',
    reasoning: "CDE status follows from downstream use in capital treatment, per the control framework's criticality rule.",
  },
  {
    id: 'intake-4',
    kind: 'intake-answer',
    responsible: 'FRDD',
    label: 'Which DQ requirements apply?',
    proposal:
      'Draft checks: turnover and balance sheet total must each carry at least two years of history; group structure must resolve to exactly one immediate parent per counterparty.',
    reasoning:
      "Checks proposed straight from the definition's own thresholds and history requirement — drafted for initiative 3 to validate, not yet run against real data.",
  },
  {
    id: 'intake-5',
    kind: 'intake-answer',
    responsible: 'FRDD',
    label: 'Does the FRIM term already exist, and what would be new?',
    proposal:
      'No group-level term exists. The closest match is an entity-level "small business flag" that stops short of a group-level threshold. Proposing a new term: Enterprise size indicator.',
    reasoning:
      'FRIM Lexicon search returns the entity-level flag as the nearest neighbour, not an exact match; no group-level aggregation term found in the BLDM or in the customer or credit domain models.',
    uncertainty:
      'Is the entity-level flag still used downstream anywhere, or can it be retired once the group-level term lands? Worth confirming before the lexicon carries two versions of the same idea.',
  },
  {
    id: 'intake-6',
    kind: 'intake-answer',
    responsible: 'FRDD',
    label: 'How does it land in the BLDM?',
    proposal: 'As a derived attribute in the customer domain, computed from the three sourced inputs rather than sourced directly.',
    reasoning: "Follows the model agent's placement rule: a derived concept attaches to the domain of its primary subject — here, the counterparty.",
  },
  {
    id: 'intake-7',
    kind: 'intake-answer',
    responsible: 'FRDD',
    label: 'Is it already available in the data store, and for which entities?',
    proposal:
      'Turnover with two years of history is available for Mainbank, ICS, Neuflize, New10 and ABF; missing for AAHG, Clearing and Bethmann. Balance sheet total is missing for all eight entities.',
    reasoning: 'Read from the lakehouse catalogue, including technical lineage and per-entity data profiles.',
    uncertainty:
      "Balance sheet total is missing everywhere — is that because no source has ever carried it, or because it isn't catalogued yet? That changes whether this is a sourcing gap or a cataloguing gap.",
  },
]

const intakeScreen: AgentScreen = {
  id: 'intake',
  stepNumber: 1,
  kicker: 'Step 1 · Scripted simulation',
  title: 'Intake scan',
  intro:
    'The request that opens the chain is not "we want the enterprise size indicator" — it is "we are going to report AnaCredit". The scan answers the portfolio question first, then opens one requirement as a worked example: the enterprise size indicator, with all seven intake questions from §6 answered at once rather than GRID first, FRDD five weeks later.',
  agentIds: ['request-interpreter', 'definition-policy', 'model', 'availability', 'control-quality'],
  portfolio: {
    requirementCount: anacredit.requirementCount,
    datasetCount: anacredit.datasets.length,
    frimExists: anacredit.frimExists,
    elementExpressionNeeded: anacredit.elementExpressionNeeded,
    newTerm: anacredit.newTerm,
    criticalDataElements: anacredit.criticalDataElements,
    dqRuleInPlace: anacredit.dqRuleInPlace,
  },
  rows: intakeRows,
}

// ---------------------------------------------------------------------------
// Step 2 — FRIM & BLDM mapping
// ---------------------------------------------------------------------------

const mappingRows: MappingRow[] = [
  {
    id: 'mapping-1',
    kind: 'mapping',
    bucket: 'matched',
    dataset: 'counterparty reference',
    label: 'Legal entity identifier',
    proposal: 'Matches the existing FRIM term "Legal Entity Identifier" exactly — no change proposed.',
    reasoning: 'Identical definition and grain already used by FINREP F 18.00 and the credit risk report; direct reuse.',
  },
  {
    id: 'mapping-2',
    kind: 'mapping',
    bucket: 'matched',
    dataset: 'counterparty reference',
    label: 'Country of residence',
    proposal: 'Matches the existing BLDM attribute "Counterparty country of residence" — no change proposed.',
    reasoning: 'Already sourced from the Group Structure Registry for two other reports; same definition applies here.',
  },
  {
    id: 'mapping-3',
    kind: 'mapping',
    bucket: 'matched',
    dataset: 'counterparty risk',
    label: 'Probability of default',
    proposal: 'Matches the existing FRIM term "Probability of default (12-month)" — no change proposed.',
    reasoning: 'Term and formula already approved for Risk MI; same definition applies here.',
    uncertainty:
      "AnaCredit's definition may need a lifetime PD rather than a 12-month PD for non-performing exposures — worth confirming with the FRIM team before this counts as a straight match.",
  },
  {
    id: 'mapping-4',
    kind: 'mapping',
    bucket: 'element-expression',
    dataset: 'financial',
    label: 'Outstanding nominal amount',
    proposal:
      'The existing BLDM attribute "Outstanding amount" needs an element expression netting off accrued but unpaid interest before it satisfies AnaCredit\'s definition.',
    reasoning:
      "Definition compared against the BLDM attribute: the raw attribute captures principal only, while AnaCredit's definition includes accrued interest.",
  },
  {
    id: 'mapping-5',
    kind: 'mapping',
    bucket: 'element-expression',
    dataset: 'counterparty default',
    label: 'Default status of the instrument',
    proposal:
      'The existing FRIM term for default status covers the days-past-due trigger. Proposing an extension — an element expression adding the forbearance flag and a counterparty-to-instrument propagation rule — rather than a new term.',
    reasoning: 'The days-past-due mechanics already match; forbearance and propagation are additions, not a different concept.',
    uncertainty:
      'Should propagation from counterparty to instrument use the same three-month cure period as the days-past-due trigger, or does the forbearance-driven case need its own?',
  },
  {
    id: 'mapping-6',
    kind: 'mapping',
    bucket: 'element-expression',
    dataset: 'protection received',
    label: 'Protection value',
    proposal:
      'The existing BLDM "Protection value" attribute needs an element expression selecting the most recent valuation date, rather than the acquisition value it returns today.',
    reasoning: 'BLDM attribute exists for collateral reporting, but AnaCredit requires the latest valuation instance, not the value recorded at acquisition.',
  },
  {
    id: 'mapping-7',
    kind: 'mapping',
    bucket: 'new-term',
    dataset: 'counterparty reference',
    label: 'Enterprise size indicator',
    proposal:
      'No FRIM term covers a group-level size threshold today. Proposing a new term, with a formula that aggregates turnover, balance sheet total and headcount across linked and partner enterprises before comparing them to the thresholds.',
    reasoning: 'FRIM Lexicon and BLDM search found only an entity-level "small business flag" — a near miss, not a match.',
    uncertainty:
      'Is the entity-level flag still used downstream anywhere, or can it be retired once this term is approved? Same open question as step 1, still unresolved here.',
  },
  {
    id: 'mapping-8',
    kind: 'mapping',
    bucket: 'new-term',
    dataset: 'joint liabilities',
    label: 'Joint liability amount',
    proposal:
      'No BLDM attribute captures a liability shared across joint borrowers. Proposing a new term, since the nearest match — single-borrower outstanding amount — is a different concept.',
    reasoning: 'Model agent search across BLDM and the credit domain model found no existing attribute expressing a shared, joint obligation.',
    uncertainty:
      'Joint liabilities are new territory for FRIM — should the new term attach to the instrument, to each counterparty in the joint liability, or to both?',
  },
  {
    id: 'mapping-9',
    kind: 'mapping',
    bucket: 'new-term',
    dataset: 'instrument-protection received',
    label: 'Protection allocated value',
    proposal:
      'Proposing a new term for the share of one protection item allocated across multiple instruments — the existing "Protection value" attribute assumes one protection item per one instrument.',
    reasoning:
      'Existing attribute cannot express an n:m allocation. Approval dossier includes impact on the two reports that already consume protection value unallocated.',
  },
]

const mappingScreen: AgentScreen = {
  id: 'mapping',
  stepNumber: 2,
  kicker: 'Step 2 · Scripted simulation',
  title: 'FRIM & BLDM mapping',
  intro:
    'The accepted intake dossier, with its data requirements, comes in. Each of the 88 AnaCredit requirements is proposed onto an existing FRIM term, an existing term needing an element expression, or a new term — shown here as a representative sample per bucket, not all 88 at once.',
  agentIds: ['modelling', 'model'],
  bucketTotals: {
    matched: anacredit.frimExists,
    elementExpression: anacredit.elementExpressionNeeded,
    newTerm: anacredit.newTerm,
  },
  rows: mappingRows,
}

// ---------------------------------------------------------------------------
// Step 3 — Source designation and delivery agreement
// ---------------------------------------------------------------------------

const sourcingRows: SourceRow[] = [
  {
    id: 'sourcing-1',
    kind: 'sourcing',
    label: 'Turnover — missing for AAHG, Clearing and Bethmann',
    proposal: 'Financial Statements Register, extended to cover the three entities where it is not yet delivered.',
    reasoning: 'Register already authoritative for the five entities with full history; this is a scope extension, not a new-source question.',
    deliveryAgreementChange:
      'Add AAHG, Clearing and Bethmann to the Financial Statements Register\'s existing delivery scope in the Data Sharing Agreement; same annual refresh cycle as the other five entities.',
  },
  {
    id: 'sourcing-2',
    kind: 'sourcing',
    label: 'Balance sheet total — missing for all eight entities',
    proposal: 'Financial Statements Register, the same source proposed for turnover.',
    reasoning: 'Balance sheet total sits in the same filing as turnover, so extending the existing feed is proposed over onboarding a second source.',
    contradictingCandidate:
      "Clearing's finance team maintains an internal working estimate of balance sheet total for treasury purposes. It is not sourced from the same filing, is not proposed as authoritative, and disagrees with what the register's next delivery is expected to show.",
    deliveryAgreementChange:
      "Extend the Financial Statements Register's Data Sharing Agreement entry to include balance sheet total, with an annual refresh and a quarterly window for restatements — matching turnover's existing terms.",
    uncertainty:
      'Is a once-a-year balance sheet refresh often enough for the quarterly capital treatment cycle it feeds, or does that mismatch need resolving before this goes ahead?',
  },
  {
    id: 'sourcing-3',
    kind: 'sourcing',
    label: 'Group structure — which enterprises count as linked or partner',
    proposal: 'Group Structure Registry, designated as the authoritative source for group membership.',
    reasoning:
      'The same registry proposed for the default-status attribute\'s counterparty-to-instrument propagation — one source serving both attributes rather than two.',
    contradictingCandidate:
      'The CRM system\'s parent-company field, still referenced by three legacy reports, does not always agree with the registry — a known divergence that has never been reconciled.',
    deliveryAgreementChange:
      'Designate the Group Structure Registry as authoritative for group membership in the standard feed definition; add a note flagging the CRM field as a known, unreconciled alternative rather than silently overriding it.',
    uncertainty:
      'Which source wins when they disagree — the registry, or the CRM field the legacy reports already trust? Reconciling that is bigger than this one requirement.',
  },
  {
    id: 'sourcing-4',
    kind: 'sourcing',
    label: 'Forbearance flag for default status — not available anywhere yet',
    proposal: 'A new Forbearance Register, designated as authoritative for the forbearance flag.',
    reasoning:
      'No existing source carries a forbearance flag at instrument level; the register is already the system of record for a comparable flag in loan servicing.',
    deliveryAgreementChange:
      'Add the Forbearance Register as a new authorised source in the Data Sharing Agreement and the standard feed definition; monthly delivery, starting with Mainbank, New10 and ABF, the corporate lending entities, with ICS, AAHG and Bethmann to follow for the retail book.',
    uncertainty:
      'Three existing reports already consume default status and would see their figures shift once forbearance lands — has each of their owners agreed to the change, or only been told about it?',
  },
]

const sourcingScreen: AgentScreen = {
  id: 'sourcing',
  stepNumber: 3,
  kicker: 'Step 3 · Scripted simulation',
  title: 'Source designation and delivery agreement',
  intro:
    'The approved FRIM term and BLDM attribute come in, together with the gaps flagged at intake. For every gap, a proposed authoritative source with its reasoning, a contradicting candidate where one exists, and the draft change to the delivery agreement.',
  agentIds: ['sourcing', 'impact-analysis'],
  rows: sourcingRows,
}

// ---------------------------------------------------------------------------
// Step 5 — Data quality execution
// ---------------------------------------------------------------------------

const qualityRows: QualityRow[] = [
  {
    id: 'quality-mainbank',
    kind: 'quality',
    entity: 'Mainbank',
    label: 'Mainbank',
    proposal: 'Both checks pass cleanly this cycle.',
    reasoning: 'Both checks read directly against this cycle\'s delivery; no manual intervention needed.',
    checks: [
      {
        name: 'Enterprise size indicator — history completeness',
        result: 'pass',
        detail: 'Two years of turnover and this cycle\'s balance sheet total are both present; thresholds compute cleanly.',
      },
      {
        name: 'Default status — forbearance availability',
        result: 'pass',
        detail: 'Forbearance flag delivered on schedule for this corporate lending entity; combined logic runs without deviation.',
      },
    ],
  },
  {
    id: 'quality-ics',
    kind: 'quality',
    entity: 'ICS',
    label: 'ICS',
    proposal: 'Size indicator passes; default status carries a deviation.',
    reasoning: 'ICS sits in the retail-book rollout group for forbearance, which has not started delivering yet.',
    checks: [
      { name: 'Enterprise size indicator — history completeness', result: 'pass', detail: 'Turnover and balance sheet total both present.' },
      {
        name: 'Default status — forbearance availability',
        result: 'deviation',
        detail: 'Retail-book forbearance delivery has not started yet for ICS; flagged as "forbearance data not yet available" rather than a hard failure.',
      },
    ],
    uncertainty:
      'Retail delivery for ICS is scheduled to follow the corporate lending entities — is that timeline still firm, or should this check be suppressed until forbearance data actually lands?',
  },
  {
    id: 'quality-new10',
    kind: 'quality',
    entity: 'New10',
    label: 'New10',
    proposal: 'Both checks complete, but each carries a flag for review rather than a clean pass.',
    reasoning: 'Anomaly detection, not the rule-based checks, raised both flags this cycle.',
    checks: [
      {
        name: 'Enterprise size indicator — history completeness',
        result: 'anomaly',
        detail: 'History is complete, but anomaly detection flags an unusually large single-year turnover jump for review.',
      },
      {
        name: 'Default status — forbearance availability',
        result: 'anomaly',
        detail: 'A spike in defaults was traced to a late delivery from the Forbearance Register rather than a genuine change in risk.',
      },
    ],
    uncertainty:
      'Both flags on New10 this cycle look explainable — a growth year, and a late delivery — but is that confirmed, or still an assumption pending the analyst\'s review?',
  },
  {
    id: 'quality-neuflize',
    kind: 'quality',
    entity: 'Neuflize',
    label: 'Neuflize',
    proposal: 'Size indicator passes; default status scope is unclear.',
    reasoning: 'Neuflize is not listed among either the corporate-lending or the retail-book rollout groups for forbearance.',
    checks: [
      { name: 'Enterprise size indicator — history completeness', result: 'pass', detail: 'Turnover and balance sheet total both present.' },
      {
        name: 'Default status — forbearance availability',
        result: 'not-applicable',
        detail: 'Neuflize was never assigned to a forbearance rollout group; the check has nothing to run against.',
      },
    ],
    uncertainty:
      'Is Neuflize\'s book in scope for the forbearance rollout at all, or was it left off deliberately given its private banking focus?',
  },
  {
    id: 'quality-abf',
    kind: 'quality',
    entity: 'ABF',
    label: 'ABF',
    proposal: 'Both checks pass cleanly this cycle.',
    reasoning: 'ABF is one of the five entities with full turnover history and one of the three corporate lending entities receiving forbearance data first.',
    checks: [
      { name: 'Enterprise size indicator — history completeness', result: 'pass', detail: 'Two years of turnover and this cycle\'s balance sheet total both present.' },
      { name: 'Default status — forbearance availability', result: 'pass', detail: 'Forbearance flag delivered on schedule for this corporate lending entity.' },
    ],
  },
  {
    id: 'quality-bethmann',
    kind: 'quality',
    entity: 'Bethmann',
    label: 'Bethmann',
    proposal: 'Both checks carry a deviation this cycle.',
    reasoning: 'Bethmann is still outstanding on the Financial Statements Register extension and sits in the retail-book rollout group for forbearance.',
    checks: [
      {
        name: 'Enterprise size indicator — history completeness',
        result: 'deviation',
        detail: 'Balance sheet total still outstanding; check returns "insufficient history" rather than a hard failure.',
      },
      {
        name: 'Default status — forbearance availability',
        result: 'deviation',
        detail: 'Retail-book forbearance delivery has not started yet for Bethmann.',
      },
    ],
    uncertainty: 'Bethmann carries a deviation on both checks this cycle — two separate delays, or one shared cause worth investigating together?',
  },
  {
    id: 'quality-aahg',
    kind: 'quality',
    entity: 'AAHG',
    label: 'AAHG',
    proposal: 'Both checks carry a deviation this cycle.',
    reasoning: 'AAHG has the thinnest coverage in the AnaCredit portfolio picture, and both gaps trace back to the same two outstanding sourcing items from step 3.',
    checks: [
      {
        name: 'Enterprise size indicator — history completeness',
        result: 'deviation',
        detail: 'Balance sheet total still outstanding; check returns "insufficient history" rather than a hard failure.',
      },
      {
        name: 'Default status — forbearance availability',
        result: 'deviation',
        detail: 'Retail-book forbearance delivery has not started yet for AAHG.',
      },
    ],
    uncertainty:
      'AAHG already has the thinnest coverage in the portfolio picture — is a further delay here a sourcing problem, or a sign this entity needs a different rollout order altogether?',
  },
  {
    id: 'quality-clearing',
    kind: 'quality',
    entity: 'Clearing',
    label: 'Clearing',
    proposal: 'Size indicator carries a deviation; default status does not apply.',
    reasoning: 'Clearing has the thinnest AnaCredit coverage of any entity and records no lending exposure, so the default-status check has nothing to run against.',
    checks: [
      {
        name: 'Enterprise size indicator — history completeness',
        result: 'deviation',
        detail: 'Balance sheet total still outstanding; check returns "insufficient history" rather than a hard failure.',
      },
      {
        name: 'Default status — forbearance availability',
        result: 'not-applicable',
        detail: 'No lending exposure recorded for this entity; default status is not expected to apply.',
      },
    ],
    uncertainty:
      'Clearing\'s turnover and balance sheet coverage are both the weakest in the portfolio — is that because the entity is genuinely smaller, or because sourcing here has simply not been prioritised yet?',
  },
]

const qualityScreen: AgentScreen = {
  id: 'quality',
  stepNumber: 5,
  kicker: 'Step 5 · Scripted simulation',
  title: 'Data quality execution',
  intro:
    'Transformed and integrated data arrives, together with the draft quality checks from step 1. The validated checks run against the data for every delivering entity, with deviations presented rather than hidden.',
  agentIds: ['dq-execution', 'anomaly-detection', 'control-evidence'],
  rows: qualityRows,
}

export const agentScreens: AgentScreen[] = [intakeScreen, mappingScreen, sourcingScreen, qualityScreen]
