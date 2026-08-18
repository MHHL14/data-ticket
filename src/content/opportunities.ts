import type { Opportunity } from './types'

export const opportunities: Opportunity[] = [
  // Initiative 1 — translation from regulation to data requirements (steps 1-2)
  {
    id: 'regai-out-of-its-silo',
    initiativeId: 'translation',
    stepNumber: 1,
    title: 'Bring the regulation-reading tool out of its silo',
    takesOver:
      'Today the tool that turns regulation into a definition is a standalone tool: its output has to be retyped into the intake by hand. Folding it into the same workflow means that output lands directly in the intake instead of being copied across.',
    staysWithYou:
      'GRID and FRDD still jointly confirm which definition applies — the tool removes the retyping, not the judgement.',
    precondition: 'The tool has to be wired into the same workflow as the rest of the intake, not left as a separate application.',
    agentIds: ['definition-policy'],
  },
  {
    id: 'intake-scan',
    initiativeId: 'translation',
    stepNumber: 1,
    title: 'Answer the seven intake questions in one pass',
    takesOver:
      'Turns the incoming request into a structured intake and answers all seven questions at once: definition, data requirements, criticality, quality requirements, whether the term and attribute already exist, and what is already available in the data store.',
    staysWithYou:
      'You confirm the definition with the requester and judge every answer the agent marked as uncertain. Nothing is established without you.',
    precondition:
      'The two halves of the intake — the GRID side and the FRDD side — must be allowed to run in parallel rather than in sequence.',
    agentIds: ['request-interpreter', 'definition-policy', 'model', 'availability', 'control-quality'],
  },
  {
    id: 'cross-domain-mapping',
    initiativeId: 'translation',
    stepNumber: 2,
    title: 'Extend the mapping into the customer and credit domain models',
    takesOver:
      'Today the mapping stops at our own BLDM. The agent carries it through into the customer and credit domain models and shows where the concept already lives there, including how their definition differs from ours.',
    staysWithYou:
      'You decide whether two concepts are genuinely the same. A wrong mapping is worse than no mapping, because nobody sees it.',
    precondition:
      'Access to models owned by other domains, and an agreed place for the mapping layer to live.',
    agentIds: ['model'],
  },
  {
    id: 'duplicate-and-conflict-detection',
    initiativeId: 'translation',
    stepNumber: 2,
    title: 'Flag duplicate and conflicting definitions',
    takesOver:
      'Signals when a proposed new term closely resembles an existing one but diverges from it, or when the definition being proposed clashes with what another report already uses.',
    staysWithYou:
      'The FRIM team decides whether a resemblance is a genuine duplicate or a legitimately distinct term, and which definition prevails when two reports disagree.',
    precondition:
      'Depends on the mapping already reaching across the FRIM Lexicon and BLDM — and ideally the domain models — so there is something to compare a new term against.',
    agentIds: ['model', 'definition-policy'],
  },
  {
    id: 'approval-dossier-new-terms',
    initiativeId: 'translation',
    stepNumber: 2,
    title: 'Prepare the approval dossier for a new term',
    takesOver:
      'Assembles the proposal, its impact, and comparable earlier decisions for every new FRIM term, so the dossier reaches the user groups already built instead of starting from a blank page.',
    staysWithYou: 'The user groups approve the new term; the FRIM team accords the formula behind it.',
    precondition: 'Needs a record of earlier comparable decisions to draw precedents from.',
    agentIds: ['modelling'],
  },

  // Initiative 2 — data availability & sourcing (step 3 only)
  {
    id: 'golden-source-assignment',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Assign the golden source when there is a gap',
    takesOver:
      'Recommends the authoritative source for a data gap, with its reasoning attached, and explicitly flags when candidate sources contradict each other.',
    staysWithYou:
      'FRDD designates the authoritative source and agrees scope and timing with the supplier — that conversation stays human work.',
    precondition:
      'Needs source registrations and the catalogue to be reliable enough that candidate sources can actually be compared.',
    agentIds: ['sourcing'],
  },
  {
    id: 'origin-determination',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Establish where the data actually originates',
    takesOver:
      'Traces a data element back to where it originates, not merely to where it also happens to appear, so the golden source is the true origin rather than a downstream copy.',
    staysWithYou: 'FRDD confirms the originating source before it is recorded as the golden source.',
    precondition:
      'Needs lineage that reaches far enough back to tell an origin apart from a copy — a dependency on the lineage work under initiative 4.',
    agentIds: ['sourcing', 'lineage-qa'],
  },
  {
    id: 'sourcing-artefacts-update',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Update the sourcing artefacts in one pass',
    takesOver:
      'Produces a single proposed change and applies it consistently across every affected artefact — the data sharing agreement, the authorised source list, the standard feed definition — instead of updating each one by hand.',
    staysWithYou:
      'FRDD reviews the proposed change before it is applied, since it touches contractual artefacts.',
    precondition: 'The artefacts need to be structured enough that a single change can propagate across all of them.',
    agentIds: ['sourcing'],
  },
  {
    id: 'sourcing-consistency-monitoring',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Watch where the sourcing artefacts already diverge',
    takesOver:
      'Continuously compares the sourcing artefacts against each other and surfaces where they have already drifted apart.',
    staysWithYou:
      'FRDD decides which divergence gets corrected and which reflects a deliberate, undocumented exception.',
    precondition: 'The artefacts have to be readable by the agent in a comparable form, not free text scattered across documents.',
    agentIds: ['sourcing'],
  },
  {
    id: 'sourcing-change-impact',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Show the impact of a sourcing change before it goes ahead',
    takesOver:
      'Lists which data products, datasets and reports still lean on a source, drawing on the lineage graph that initiative 4 maintains, before the sourcing change is made rather than after.',
    staysWithYou: 'The change owner decides whether to proceed, given what would be affected.',
    precondition:
      "Depends on initiative 4's lineage graph being complete enough to trust — this opportunity cannot stand on its own.",
    agentIds: ['impact-analysis'],
  },
  {
    id: 'machine-readable-data-sharing-agreement',
    initiativeId: 'sourcing',
    stepNumber: 3,
    title: 'Make the Data Sharing Agreement machine-readable',
    takesOver:
      'Turns schema, freshness, quality requirements and availability into structured fields instead of prose, with monitoring as the enforcement layer. This changes the opportunity from "update documents faster" to "the contract becomes executable."',
    staysWithYou:
      'FRDD still negotiates and agrees the terms with the provider; the agent only makes the resulting agreement machine-readable and monitorable.',
    precondition:
      'Requires the Data Sharing Agreement template itself to be redesigned into structured fields — a decision that sits above this initiative.',
    agentIds: ['sourcing'],
  },

  // Initiative 3 — control framework & data quality monitoring (steps 4-6)
  {
    id: 'dq-checks-maturation',
    initiativeId: 'control',
    stepNumber: 4,
    title: 'Mature draft DQ checks into validated requirements',
    takesOver:
      'Takes the draft DQ checks produced at intake and matures them into validated data quality requirements, ready to be enforced. This maturing pattern applies to DQ only — the other intake answers are facts you establish, not concepts that mature.',
    staysWithYou: 'FRDD decides when a draft check is mature enough to become an enforced requirement.',
    precondition: "Depends on initiative 1's intake scan having produced the draft checks in the first place.",
    agentIds: ['control-quality'],
  },
  {
    id: 'coverage-analysis',
    initiativeId: 'control',
    stepNumber: 4,
    title: 'Show which critical data elements are unprotected',
    takesOver:
      'Shows which critical data elements have no control or a weak one, and where controls pile up on top of each other, as a priority list instead of a hunch.',
    staysWithYou: 'The owner decides what gets tackled first.',
    precondition: 'Needs the CDE registration and the control framework to be complete enough to compare against.',
    agentIds: ['coverage-analysis'],
  },
  {
    id: 'dq-check-execution',
    initiativeId: 'control',
    stepNumber: 5,
    title: 'Execute DQ checks against validated requirements',
    takesOver:
      'Runs the validated data quality requirements against the data in the lakehouse and presents the results together with the deviations.',
    staysWithYou:
      'FRDD decides what happens with a deviation — correct it, request redelivery, or accept it with an explanation.',
    precondition: 'Requires the DQ requirements to already be validated; it cannot run against a draft.',
    agentIds: ['dq-execution'],
  },
  {
    id: 'ml-anomaly-detection',
    initiativeId: 'control',
    stepNumber: 5,
    title: 'Catch anomalies the rules did not anticipate',
    takesOver:
      'Looks at patterns in deliveries — a value, a volume or a distribution that deviates from what is normal — and flags it before it reaches a report. Stands alongside the rule-based checks: the rules catch what you anticipated, this catches what you did not.',
    staysWithYou: 'An analyst assesses every signal; nothing is blocked automatically.',
    precondition: 'Needs enough history to establish what "normal" looks like, and active attention to false positives or the signal gets ignored.',
    agentIds: ['anomaly-detection'],
  },
  {
    id: 'control-evidence-assembly',
    initiativeId: 'control',
    stepNumber: 6,
    title: 'Assemble the control evidence package automatically',
    takesOver:
      'Records that a control ran, what came out of it, and why that is sufficient — exactly what a supervisor asks for, and what is now put together by hand.',
    staysWithYou: 'The owner signs off on the package before it goes external.',
    precondition: 'Depends on the outcomes of controls and checks already being captured somewhere the agent can read.',
    agentIds: ['control-evidence'],
  },

  // Initiative 4 — data lineage & impact analysis (steps 3-7)
  {
    id: 'lineage-in-plain-language',
    initiativeId: 'lineage',
    stepNumber: 3,
    title: 'Answer "where does this come from" in plain language',
    takesOver:
      'Answers business and technical lineage in a single response — this is the MVP that is already planned, and the starting point for everything else in this initiative: deriving lineage instead of maintaining it.',
    staysWithYou: 'The user interprets the answer; the agent establishes nothing on its own.',
    precondition: 'The lineage graph and catalogue need to be queryable together, not held in separate systems.',
    agentIds: ['lineage-qa'],
  },
  {
    id: 'semantic-bridge-code-to-meaning',
    initiativeId: 'lineage',
    stepNumber: 4,
    title: 'Bridge code to meaning',
    takesOver:
      'Reads the transformation logic and explains in plain language what it does, linked to the FRIM term and the attribute it produces — filling the gap between technical lineage, which the platform largely delivers on its own, and business lineage, which no one currently maintains.',
    staysWithYou: 'A specialist confirms the explanation before it counts as established meaning.',
    precondition: 'Needs the transformation logic itself to be accessible to the agent, not locked inside a black-box job.',
    agentIds: ['semantic-bridge'],
  },
  {
    id: 'chain-gap-detection',
    initiativeId: 'lineage',
    stepNumber: 4,
    title: 'Find where the chain breaks',
    takesOver:
      'Walks the provenance chain and points out where it stops: a step recorded nowhere, a manual hand-off, or an operation that bypasses the platform — a list of weak spots instead of a completeness percentage.',
    staysWithYou: 'The owner decides which gap gets closed and which is acceptable.',
    precondition: 'The pipeline definitions need to be inspectable by the agent, including the parts that currently run outside the platform.',
    agentIds: ['chain-gap'],
  },
  {
    id: 'impact-analysis-before-change',
    initiativeId: 'lineage',
    stepNumber: 5,
    title: 'Show what a change would break, before it goes ahead',
    takesOver:
      'If a source or an attribute changes, lists which data products, datasets and reports are affected — before the change goes ahead, instead of after.',
    staysWithYou: 'The change owner decides whether to proceed.',
    precondition: 'Requires the lineage graph to be complete enough to trust; today it is not.',
    agentIds: ['impact-analysis'],
  },
  {
    id: 'reconciliation-explanation',
    initiativeId: 'lineage',
    stepNumber: 6,
    title: 'Explain why two reports disagree',
    takesOver:
      'Traces a reconciliation difference back through the chain and points to where it diverges — a different reference date, a different filter, a different definition — for the same concept reported two different ways.',
    staysWithYou: 'The report owner decides which figure is correct and what gets corrected.',
    precondition: 'Needs both sides of the discrepancy, and the definitions behind them, to be reachable from the lineage graph.',
    agentIds: ['reconciliation'],
  },
  {
    id: 'regulatory-lineage-axis',
    initiativeId: 'lineage',
    stepNumber: 7,
    title: 'Hold the line from regulation to reported figure',
    takesOver:
      'Connects rule to policy to requirement to FRIM term to attribute to source to reported line, and back — in effect what BCBS 239 asks for.',
    staysWithYou: 'The owner establishes the chain as demonstrable; the agent only assembles the links.',
    precondition:
      'Can only exist once the other links in this initiative already exist — not the one to build first, but the one to hold as the north star.',
    agentIds: ['regulatory-lineage'],
  },
]
