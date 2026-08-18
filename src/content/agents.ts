import type { Agent } from './types'

export const agents: Agent[] = [
  {
    id: 'orchestrator',
    name: 'Orchestrator',
    description:
      "The Data Product Owner's tool. Keeps track of where a request stands in the chain, which agent has done what, what is still open, and whose turn it is. Gives the DPO the overview she now assembles by hand.",
    reads: ['the outputs of all other agents', 'the status of the dossier'],
    humanDecision: 'The DPO decides whether the dossier may move on to the next phase.',
    buildSize: 'L',
    materialitySize: 'M',
    sizeRationale:
      'Saves little time by itself, but without orchestration the rest does not work together.',
  },
  {
    id: 'request-interpreter',
    name: 'Request Interpreter',
    description:
      'Someone asks by email or in a meeting to be able to report on something. This agent reads that and turns it into a clean request: what do you want to know, for which report, at what level of detail, and by when does it need to be ready.',
    reads: ['the incoming question, in whatever form it arrives'],
    humanDecision: 'GRID confirms with the requester that it is correct.',
    buildSize: 'S',
    materialitySize: 'S',
    sizeRationale: 'It is the on-ramp, not the road. But it is the precondition for everything after it.',
  },
  {
    id: 'definition-policy',
    name: 'Definition & Policy Agent',
    description:
      'What does the SME indicator actually *mean*, under which rule, with which thresholds, and does our own policy and lexicon already say something about it. Delivers the definition together with its source, so that no one has to take it on faith and everyone can check it. Also flags when the definition it finds clashes with what another report uses today.',
    reads: ['regulation', 'policy', 'FRIM Lexicon', 'earlier data requirements documents'],
    humanDecision: 'GRID and FRDD jointly confirm which definition applies.',
    buildSize: 'M',
    materialitySize: 'L',
    sizeRationale:
      'Definition debates are where weeks disappear, and everything downstream hangs off them.',
  },
  {
    id: 'model',
    name: 'Model Agent',
    description:
      'Checks whether the FRIM term and the BLDM attribute already exist and, if not, where they would land. Flags a proposed new term that closely resembles an existing one but differs, so no duplicate enters the lexicon. Extends further: does this concept already live in the customer or credit domain model, and does their definition differ from ours?',
    reads: ['FRIM Lexicon', 'BLDM', 'customer and credit domain models', 'earlier data requirements documents'],
    humanDecision:
      'The FRIM team approves the mapping. Where a cross-domain difference appears, a person decides whether it is the same concept.',
    buildSize: 'L',
    materialitySize: 'XL',
    sizeRationale:
      'Within F&R the gain is already proven by RegAI. Extending into the domain models also removes the search from step 3. The most sensitive of all: a wrong mapping is worse than no mapping, because it is invisible.',
  },
  {
    id: 'availability',
    name: 'Availability Agent',
    description:
      'Works out what we already have. Is this in the data store, and if so: for which entities, with how much history, at what quality, and where does it come from? Includes near matches — we have this, but at a different level of granularity, or for a different reporting purpose.',
    reads: ['the lakehouse catalogue, including technical lineage and data profiles'],
    humanDecision: 'FRDD judges whether a near match is usable or whether the data must be sourced after all.',
    buildSize: 'M',
    materialitySize: 'L',
    sizeRationale: 'Prevents a full trajectory from starting for data that already exists.',
  },
  {
    id: 'control-quality',
    name: 'Control & Quality Agent',
    description:
      'Determines how critical this is and what it must comply with. Is this a critical data element, which control regime applies, and which quality requirements follow from the definition. Delivers the DQ checks in draft, so they do not have to be thought up from scratch.',
    reads: ['the definition from the previous agent', 'the control framework', 'CDE registration'],
    humanDecision:
      'FRDD confirms the CDE status; the checks remain a draft until initiative 3 validates them.',
    buildSize: 'M',
    materialitySize: 'M',
    sizeRationale: 'A real gain, but it is groundwork that still has to mature.',
  },
  {
    id: 'modelling',
    name: 'Modelling Agent',
    description:
      'For a derived attribute: how do you calculate it from what we already have. Proposes the formula, tests it against dummy data, and for a new term prepares the approval dossier — including impact and earlier comparable decisions.',
    reads: ['BLDM', 'FRIM Lexicon', 'earlier data requirements documents', 'the data itself, to test against'],
    humanDecision:
      'The user groups approve the new term; the FRIM team accords the formula.',
    buildSize: 'L',
    materialitySize: 'L',
    sizeRationale: 'Roughly 30% of cases require a derivation, and new terms are the most expensive part of the process.',
  },
  {
    id: 'sourcing',
    name: 'Sourcing Agent',
    description:
      'For a gap: which source is authoritative, where does the data actually originate, and what needs to change in the delivery agreements. Produces a single change proposal that is applied consistently across all affected artefacts, and flags where those already diverge or where two sources contradict each other.',
    reads: ['source registrations', 'the Data Sharing Agreement and related artefacts', 'lineage', 'the catalogue'],
    humanDecision:
      "FRDD designates the authoritative source and agrees scope and timing with the supplier — that conversation stays human work.",
    buildSize: 'M',
    materialitySize: 'L',
    sizeRationale:
      'This is where roughly 22 FTE sits, and artefact administration is the pain point. Precondition: the agreements have to become machine-readable, otherwise this stays word processing.',
  },
  {
    id: 'transformation',
    name: 'Transformation Agent',
    description:
      'How does the data get from the source to the data product: which operations, which merges, which exceptions.',
    reads: ['the requirements', 'the BLDM', 'existing transformation logic'],
    humanDecision: 'The engineer reviews and approves; nothing goes to production unseen.',
    buildSize: 'XL',
    materialitySize: 'M',
    sizeRationale:
      'Technically the hardest, and mistakes are costly. This is also the area where human expertise is already strongest today, so the relative gain is smaller. I would not start here.',
  },
  {
    id: 'dq-execution',
    name: 'DQ Execution Agent',
    description:
      'Once the quality requirements are validated, this agent runs them against the data and presents the results together with the deviations.',
    reads: ['the validated DQ requirements', 'the data in the lakehouse'],
    humanDecision:
      'FRDD decides what happens with a deviation — correct it, request redelivery, or accept it with an explanation.',
    buildSize: 'M',
    materialitySize: 'M',
    sizeRationale: 'Runs close to the platform, so it is relatively straightforward to build.',
  },
  {
    id: 'anomaly-detection',
    name: 'Anomaly Detection Agent',
    description:
      'The rule-based checks catch what you anticipated. This agent looks at patterns — a value, a volume or a distribution that deviates from what is normal — and flags it before it lands in a report.',
    reads: ['historical data and current deliveries'],
    humanDecision: 'An analyst assesses every signal; nothing is blocked automatically.',
    buildSize: 'L',
    materialitySize: 'M',
    sizeRationale:
      "The value lies in what you did not see coming, and that is hard to quantify in advance. Needs attention to false positives, or it gets ignored.",
  },
  {
    id: 'control-evidence',
    name: 'Control Evidence Agent',
    description:
      'Assembles the evidence package. Records that a control ran, what came out of it, and why that is sufficient. That is exactly what a supervisor asks for, and what is now put together by hand.',
    reads: ['outcomes of controls and checks', 'the control framework'],
    humanDecision: 'The owner signs off on the package.',
    buildSize: 'M',
    materialitySize: 'L',
    sizeRationale: "Pure manual work today, and it is the part that goes external.",
  },
  {
    id: 'coverage-analysis',
    name: 'Coverage Analysis Agent',
    description:
      'Shows what is unprotected. Which critical data elements have no control or a weak one, and where do controls pile up on top of each other. Delivers a priority list instead of a hunch.',
    reads: ['CDE registration', 'control framework', 'outcomes of controls'],
    humanDecision: 'The owner decides what gets tackled first.',
    buildSize: 'S',
    materialitySize: 'M',
    sizeRationale: 'Relatively simple, and it immediately delivers something someone can act on.',
  },
  {
    id: 'lineage-qa',
    name: 'Lineage Q&A Agent',
    description:
      '"Where does this come from and what happens to it along the way?" — answered in one go, across both business and technical lineage. This is the MVP that is already planned.',
    reads: ['the lineage graph', 'the catalogue', 'the BLDM'],
    humanDecision: 'The user interprets the answer; the agent establishes nothing.',
    buildSize: 'M',
    materialitySize: 'M',
    sizeRationale: 'A large time saving per question, but it replaces no structural work.',
  },
  {
    id: 'impact-analysis',
    name: 'Impact Analysis Agent',
    description:
      'If this source or this attribute changes: which data products, datasets and reports are affected. Before the change goes ahead, instead of after.',
    reads: ['the full lineage graph', 'usage data'],
    humanDecision: 'The change owner decides whether to proceed.',
    buildSize: 'L',
    materialitySize: 'L',
    sizeRationale:
      'Prevents expensive surprises. But it requires the lineage to be complete enough, and it is not, today.',
  },
  {
    id: 'chain-gap',
    name: 'Chain Gap Agent',
    description:
      'Walks the provenance chain and points out where it stops: a step that is recorded nowhere, a manual hand-off, or an operation that bypasses the platform. Delivers a list of weak spots instead of a completeness percentage.',
    reads: ['the lineage graph', 'pipeline definitions', 'the catalogue'],
    humanDecision: 'The owner decides which gap gets closed and which is acceptable.',
    buildSize: 'M',
    materialitySize: 'M',
    sizeRationale:
      'Turns "our lineage is incomplete" into a concrete list that someone can work through.',
  },
  {
    id: 'reconciliation',
    name: 'Reconciliation Agent',
    description:
      'Same concept, two reports, a different number. This agent traces the difference back through the chain and points to where it diverges — a different reference date, a different filter, a different definition.',
    reads: ['the lineage graph', 'the datasets on both sides', 'the definitions'],
    humanDecision: 'The report owner decides which figure is correct and what gets corrected.',
    buildSize: 'L',
    materialitySize: 'M',
    sizeRationale:
      "Per incident it is days of work for a specialist, but incidents are episodic. The gain is mostly in time-to-answer, not in structural capacity.",
  },
  {
    id: 'semantic-bridge',
    name: 'Semantic Bridge Agent',
    description:
      'Reads the transformation logic and explains in plain language what it does, linked to the FRIM term and the attribute. Fills the gap between technical lineage — which the platform largely delivers on its own — and business lineage, which no one maintains.',
    reads: ['transformation logic and pipeline definitions', 'BLDM', 'FRIM Lexicon'],
    humanDecision: 'A specialist confirms the explanation before it counts as established meaning.',
    buildSize: 'L',
    materialitySize: 'L',
    sizeRationale:
      "This is the piece you cannot buy anywhere, and it is where language models are strong and humans are slow.",
  },
  {
    id: 'regulatory-lineage',
    name: 'Regulatory Lineage Agent',
    description:
      'From a rule, via policy, requirement, FRIM term, attribute and source, to the line in the report — and back. That is, in effect, what BCBS 239 asks for.',
    reads: ['every link the other agents establish'],
    humanDecision: 'The owner establishes the chain as demonstrable.',
    buildSize: 'XL',
    materialitySize: 'XL',
    sizeRationale:
      'The highest value and the longest road, because it can only exist once the other links exist. Not the one to build first, but the one to hold as the north star.',
  },
  {
    id: 'pdm-mapping',
    name: 'PDM Mapping Agent',
    description:
      'Maps the BLDM to the physical data model — semantic to physical. The mapping work today stops once an attribute has a home in the BLDM; this agent closes the remaining gap between knowing which attribute you need and knowing where it physically lives.',
    reads: ['BLDM', 'the physical data model', 'the lakehouse catalogue'],
    humanDecision: 'The FRIM team confirms a proposed mapping before anything downstream relies on it.',
    buildSize: 'L',
    materialitySize: 'L',
    sizeRationale:
      'A new capability against a model that changes over time, so it needs real integration work to build. But it closes a gap every downstream step otherwise trips over, so the payoff runs across more than one step.',
  },
  {
    id: 'fit-mapping',
    name: 'FIT Mapping Agent',
    description:
      'Suggests a functional mapping straight from a requirement to the physical data model. Related to the PDM Mapping Agent, but runs the other way: it starts from the demand rather than from the model, so it fits a requirement to where the data would need to come from.',
    reads: ['the requirement', 'BLDM', 'the physical data model'],
    humanDecision: 'FRDD confirms the suggested mapping matches the requirement before it is used to source or build against.',
    buildSize: 'L',
    materialitySize: 'M',
    sizeRationale:
      'Runs the same kind of matching as the PDM Mapping Agent but from the requirement side, which is a less structured starting point, so it is no cheaper to build. The saving lands within this one step rather than carrying across several.',
  },
  {
    id: 'provenance',
    name: 'Provenance Agent',
    description:
      'Records for every agent output what it was based on, where it was uncertain, and what the human did with it: accepted unchanged, adjusted, or rejected, and why.',
    reads: ['everything the other agents produce'],
    humanDecision: '',
    buildSize: 'S',
    materialitySize: 'M',
    sizeRationale:
      'Saves no time by itself, but is the precondition for trusting and defending everything else. Cheap when designed in from the start, expensive to retrofit.',
  },
]
