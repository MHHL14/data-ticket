import type { FlowNode } from './types'

export const flow: FlowNode[] = [
  {
    stepNumber: 1,
    input:
      'A request arrives — not "we want the enterprise size indicator" but "we are going to report AnaCredit" — as a mail, a reference to the regulation, or a note from a meeting.',
    agentOutput:
      'The portfolio picture first: 88 data requirements across ten datasets, of which 44 map onto FRIM terms that already exist, 26 need an element expression and 18 are new terms needing approval; 21 are critical data elements, and 57 already have a quality rule in place. Availability differs sharply by entity — strong for Mainbank, ICS, Neuflize and New10, much thinner for AAHG and Clearing. Only then does the dossier open per requirement — the enterprise size indicator as the worked example — with its definition and source, its criticality, draft quality checks, and what is already available for it, entity by entity. Uncertainties are marked, not hidden.',
    agentIds: ['request-interpreter', 'definition-policy', 'model', 'availability', 'control-quality'],
    humanGate:
      'GRID confirms the requirement with the requester; FRDD confirms the criticality assessment. The dossier does not move on until both have signed off.',
    output:
      'An accepted intake dossier at use-case level — AnaCredit as a whole, with the enterprise size indicator opened as the worked example — and the open questions named.',
  },
  {
    stepNumber: 2,
    input: 'The accepted intake dossier, with its data requirements and its list of open questions.',
    agentOutput:
      'A proposed mapping onto existing FRIM terms and BLDM attributes. Where the concept is derived rather than sourced directly, a proposed formula tested against dummy data; where no term exists yet, a draft new term with its approval dossier, including impact on comparable earlier decisions.',
    agentIds: ['modelling', 'model'],
    humanGate: 'The FRIM team approves the mapping and any new term.',
    output: 'An approved FRIM term and BLDM attribute, ready for the search for an authoritative source.',
  },
  {
    stepNumber: 3,
    input: 'The approved FRIM term and BLDM attribute, together with the gaps flagged in step 1.',
    agentOutput:
      'A proposed authoritative source for every gap, applied consistently as a single change proposal across the Data Sharing Agreement, the authorised source list and the standard feed definition. An impact analysis shows which existing data products, datasets and reports would be affected by the change before it goes ahead.',
    agentIds: ['sourcing', 'impact-analysis'],
    humanGate:
      'FRDD designates the authoritative source and agrees scope and timing with the provider — that conversation stays human work.',
    output: 'An agreed sourcing arrangement — who delivers what, in what scope, and by when.',
  },
  {
    stepNumber: 4,
    input: 'The agreed sourcing arrangement, with data starting to arrive against it.',
    agentOutput:
      'Proposed transformation logic — the operations, merges and exceptions that take the data from source to data product — together with a plain-language explanation of what that logic does, linked to the FRIM term and the attribute. This is the bridge between the technical lineage the platform already records and the business lineage that today lives only in people’s heads.',
    agentIds: ['transformation', 'semantic-bridge'],
    humanGate: null,
    output: 'Transformed and integrated data, carrying both its technical lineage and a business-readable explanation.',
  },
  {
    stepNumber: 5,
    input: 'Transformed and integrated data, together with the draft quality checks from step 1.',
    agentOutput:
      'The quality checks run against the data, with deviations presented rather than hidden; a scan for anomalous values, volumes or distributions that the checks alone would not catch; and an evidence package that records what ran, what came out, and why that is sufficient.',
    agentIds: ['dq-execution', 'anomaly-detection', 'control-evidence'],
    humanGate: 'The data product owner releases the data product.',
    output: 'A released data product, backed by an evidence package instead of a claim.',
  },
  {
    stepNumber: 6,
    input: 'The released data product, filtered into a use-case-specific dataset.',
    agentOutput:
      'A reconciliation check against comparable figures elsewhere in the estate, tracing any divergence back through the chain to its cause; a coverage analysis of which critical elements in the final use case still carry a weak or missing control, as a priority list rather than a hunch.',
    agentIds: ['reconciliation', 'coverage-analysis'],
    humanGate:
      'The requester confirms that the answer actually answers the original question. When it does not, the chain reopens at step 1.',
    output: 'An accepted use case, or a dossier reopened at step 1 with the mismatch already diagnosed.',
  },
  {
    stepNumber: 7,
    input: 'Every artefact and decision the six steps above produce, running underneath them throughout.',
    agentOutput:
      'The demonstrable chain from regulation, through policy, requirement, FRIM term and source, to the reported figure and back; a record for every agent output of what it was based on, where it was uncertain, and what the human did with it; and a running view, held by the orchestrator, of where the request now stands and whose turn it is.',
    agentIds: ['regulatory-lineage', 'provenance', 'orchestrator'],
    humanGate: null,
    output: 'An auditable trail the Data Product Owner can hand to a supervisor on request.',
  },
]
