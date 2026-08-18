import type { Opportunity } from './types'

export const opportunities: Opportunity[] = [
  // Initiative 1 — translation from regulation to data requirements (steps 1-2).
  // A conditional chain of seven, not a ranking of ten. Revised 18 Aug 2026 after Willem's
  // review of initiative 1: most of the work only happens on the "not available" branch,
  // which is why step 3 of the change process holds the largest FTE pot — that is the branch
  // that fires. See spec §5, "Initiatief 1 — zeven use cases in volgorde".
  {
    id: 'integrated-workflow',
    initiativeId: 'translation',
    stepNumber: 1,
    sequence: 1,
    branch: 'always',
    title: 'One integrated workflow',
    takesOver:
      'One place where business users and policy owners work together, instead of separate interfaces and standalone DUR templates. This is the container everything else in this initiative runs inside. No model gets smarter here — the saving is purely the retyping and handovers that disappear when there is one workflow instead of several stitched-together tools.',
    staysWithYou:
      'Business users and policy owners still agree the requirement is complete before it moves on — the workflow removes the copying between tools, not that agreement.',
    precondition:
      'RegAI (or its successor) and the DUR template have to be rebuilt as one workflow, rather than separate tools stitched together afterwards.',
    agentIds: ['orchestrator'],
    lever: 'automation',
    // Orchestrator's own build size, but materiality overridden up from the agent's M:
    // replacing separate interfaces and standalone templates is substantial payoff, not
    // merely the coordination gain the orchestrator agent is sized for on its own.
    buildSize: 'L',
    materialitySize: 'L',
  },
  {
    id: 'intake-agent',
    initiativeId: 'translation',
    stepNumber: 1,
    sequence: 2,
    branch: 'always',
    title: 'Intake agent',
    takesOver:
      'Helps the requester write the request itself, not answer questions about one that already exists: the business requirement and its definition, the data requirements, which are CDEs, the DQ requirements, the entity scope, and the translation from policy and regulation into requirement definitions. That last capability is what RegNexus used to be pitched as — RegNexus is a tool name, not a use case, and this is where its substance lives.',
    staysWithYou:
      'GRID confirms the requirement with the requester, and GRID and FRDD jointly confirm which definition applies, before any of it is used downstream.',
    precondition:
      "The two halves of the intake — GRID's and FRDD's — must run in parallel rather than in sequence, so FRDD's answers are already there while GRID is still talking to the business.",
    agentIds: ['request-interpreter', 'definition-policy'],
    lever: 'ai',
    // The opportunity that moves the two halves of the intake from sequential to parallel —
    // one of the two use cases the whole initiative rests on.
    buildSize: 'L',
    materialitySize: 'XL',
  },
  {
    id: 'frim-bldm-agent',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 3,
    branch: 'always',
    title: 'FRIM & BLDM agent',
    takesOver:
      'Proposes the FRIM term and BLDM attribute, and flags when a proposed new term closely resembles an existing one but diverges from it — so no duplicate enters the lexicon, and so a definition that clashes with what another report already uses does not pass unnoticed. For a genuinely new term, it prepares the approval dossier: proposal, impact, and comparable earlier decisions, so the dossier reaches the user groups already built instead of starting from a blank page. Duplicate detection and the approval dossier are two features of this one capability, not two separate builds.',
    staysWithYou:
      'The FRIM team approves the mapping and decides whether a resemblance is a genuine duplicate or a legitimately distinct term. The user groups approve the new term; the FRIM team accords the formula behind it.',
    precondition:
      'Needs the FRIM Lexicon and BLDM to be reachable together, and a record of earlier comparable decisions to draw precedents from.',
    agentIds: ['model', 'modelling'],
    lever: 'ai',
    // The other of the two use cases the whole initiative rests on.
    buildSize: 'L',
    materialitySize: 'XL',
  },
  {
    id: 'pdm-check',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 4,
    branch: 'always',
    title: 'PDM check',
    takesOver:
      'A question, not a piece of work: is the attribute already physically modelled? If yes, the chain stops here — nothing to model, nothing to source. That question is worth asking first because it is the cheapest saving in the whole initiative, and today it only gets asked after weeks of work, not before.',
    staysWithYou: 'The FRIM team confirms the match before anything downstream treats the attribute as already modelled.',
    precondition: 'Needs the physical data model to be accessible and current enough to check against.',
    agentIds: ['pdm-mapping'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'dds-availability',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 5,
    branch: 'always',
    title: 'DDS availability',
    takesOver:
      'Another question, not a piece of work: does the data actually sit in the DDS — for which entities, with how much history, at what quality? Includes near matches — present, but at a different level of granularity, or for a different reporting purpose. When the answer is "it is already there", the chain stops: nothing modelled, nothing sourced.',
    staysWithYou: 'FRDD judges whether a near match is usable or whether the data must be sourced after all.',
    precondition: 'Needs the lakehouse catalogue, including technical lineage and data profiles, to be queryable.',
    agentIds: ['availability'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'domain-availability-scan',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 6,
    branch: 'if-not-available',
    title: 'Availability scan — customer and credit domains',
    takesOver:
      'Runs only when the attribute is not yet physically modelled: has another domain already done it, and how does their definition diverge from ours? Today the mapping stops at our own BLDM; this carries it through into the customer and credit domain models and shows where the concept already lives there. Pulls the search work out of step 3 — you are no longer looking for a source, you know the concept exists and the question becomes whether you can get it.',
    staysWithYou:
      'You decide whether two concepts are genuinely the same. A wrong mapping is worse than no mapping, because nobody sees it.',
    precondition: 'Access to models owned by other domains, and an agreed place for the mapping layer to live.',
    agentIds: ['model'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'XL',
  },
  {
    id: 'pdm-functional-mapping',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 7,
    branch: 'if-not-available',
    title: 'PDM functional mapping',
    takesOver:
      'Suggests the mapping from requirement to the physical data model, closing the gap between knowing which attribute you need and knowing where it physically lives. Merges what used to be pitched as two separate builds — a semantic-to-physical BLDM mapping and a requirement-to-physical functional mapping — because they are two descriptions of the same mapping suggestion, just entered from different ends.',
    staysWithYou: 'FRDD confirms the suggested mapping actually matches the requirement before it is used to source or build against.',
    precondition: 'Needs the physical data model to be accessible and current enough to map against.',
    agentIds: ['pdm-mapping', 'fit-mapping'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'L',
  },

  // Initiative 2 — data availability & sourcing (step 3 only)
  {
    id: 'golden-source-assignment',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 1,
    branch: 'always',
    title: 'Assign the golden source when there is a gap',
    takesOver:
      'Recommends the authoritative source for a data gap, with its reasoning attached, and explicitly flags when candidate sources contradict each other.',
    staysWithYou:
      'FRDD designates the authoritative source and agrees scope and timing with the supplier — that conversation stays human work.',
    precondition:
      'Needs source registrations and the catalogue to be reliable enough that candidate sources can actually be compared.',
    agentIds: ['sourcing'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'origin-determination',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 2,
    branch: 'always',
    title: 'Establish where the data actually originates',
    takesOver:
      'Traces a data element back to where it originates, not merely to where it also happens to appear, so the golden source is the true origin rather than a downstream copy.',
    staysWithYou: 'FRDD confirms the originating source before it is recorded as the golden source.',
    precondition:
      'Needs lineage that reaches far enough back to tell an origin apart from a copy — a dependency on the lineage work under initiative 4.',
    agentIds: ['sourcing', 'lineage-qa'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'sourcing-artefacts-update',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 3,
    branch: 'always',
    title: 'Update the sourcing artefacts in one pass',
    takesOver:
      'Produces a single proposed change and applies it consistently across every affected artefact — the data sharing agreement, the authorised source list, the standard feed definition — instead of updating each one by hand.',
    staysWithYou:
      'FRDD reviews the proposed change before it is applied, since it touches contractual artefacts.',
    precondition: 'The artefacts need to be structured enough that a single change can propagate across all of them.',
    agentIds: ['sourcing'],
    lever: 'automation',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'sourcing-consistency-monitoring',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 4,
    branch: 'always',
    title: 'Watch where the sourcing artefacts already diverge',
    takesOver:
      'Continuously compares the sourcing artefacts against each other and surfaces where they have already drifted apart.',
    staysWithYou:
      'FRDD decides which divergence gets corrected and which reflects a deliberate, undocumented exception.',
    precondition: 'The artefacts have to be readable by the agent in a comparable form, not free text scattered across documents.',
    agentIds: ['sourcing'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'sourcing-change-impact',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 5,
    branch: 'always',
    title: 'Show the impact of a sourcing change before it goes ahead',
    takesOver:
      'Lists which data products, datasets and reports still lean on a source, drawing on the lineage graph that initiative 4 maintains, before the sourcing change is made rather than after.',
    staysWithYou: 'The change owner decides whether to proceed, given what would be affected.',
    precondition:
      "Depends on initiative 4's lineage graph being complete enough to trust — this opportunity cannot stand on its own.",
    agentIds: ['impact-analysis'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'L',
  },
  {
    id: 'machine-readable-data-sharing-agreement',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 6,
    branch: 'always',
    title: 'Make the Data Sharing Agreement machine-readable',
    takesOver:
      'Turns schema, freshness, quality requirements and availability into structured fields instead of prose, with monitoring as the enforcement layer. This changes the opportunity from "update documents faster" to "the contract becomes executable."',
    staysWithYou:
      'FRDD still negotiates and agrees the terms with the provider; the agent only makes the resulting agreement machine-readable and monitorable.',
    precondition:
      'Requires the Data Sharing Agreement template itself to be redesigned into structured fields — a decision that sits above this initiative.',
    agentIds: ['sourcing'],
    lever: 'both',
    // Build overridden up from the sourcing agent's own M: redesigning the DSA template
    // into structured fields plus a monitoring/enforcement layer is more than ordinary
    // sourcing-agent work — it makes the contract itself executable.
    buildSize: 'L',
    materialitySize: 'L',
  },

  // Initiative 3 — control framework & data quality monitoring (steps 4-6)
  {
    id: 'dq-checks-maturation',
    initiativeId: 'control',
    stepNumber: 4,
    sequence: 1,
    branch: 'always',
    title: 'Mature draft DQ checks into validated requirements',
    takesOver:
      'Takes the draft DQ checks produced at intake and matures them into validated data quality requirements, ready to be enforced. This maturing pattern applies to DQ only — the other intake answers are facts you establish, not concepts that mature.',
    staysWithYou: 'FRDD decides when a draft check is mature enough to become an enforced requirement.',
    precondition: "Depends on initiative 1's intake scan having produced the draft checks in the first place.",
    agentIds: ['control-quality'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'M',
  },
  {
    id: 'coverage-analysis',
    initiativeId: 'control',
    stepNumber: 4,
    sequence: 2,
    branch: 'always',
    title: 'Show which critical data elements are unprotected',
    takesOver:
      'Shows which critical data elements have no control or a weak one, and where controls pile up on top of each other, as a priority list instead of a hunch.',
    staysWithYou: 'The owner decides what gets tackled first.',
    precondition: 'Needs the CDE registration and the control framework to be complete enough to compare against.',
    agentIds: ['coverage-analysis'],
    lever: 'ai',
    buildSize: 'S',
    materialitySize: 'M',
  },
  {
    id: 'dq-check-execution',
    initiativeId: 'control',
    stepNumber: 5,
    sequence: 3,
    branch: 'always',
    title: 'Execute DQ checks against validated requirements',
    takesOver:
      'Runs the validated data quality requirements against the data in the lakehouse and presents the results together with the deviations.',
    staysWithYou:
      'FRDD decides what happens with a deviation — correct it, request redelivery, or accept it with an explanation.',
    precondition: 'Requires the DQ requirements to already be validated; it cannot run against a draft.',
    agentIds: ['dq-execution'],
    lever: 'automation',
    buildSize: 'M',
    materialitySize: 'M',
  },
  {
    id: 'ml-anomaly-detection',
    initiativeId: 'control',
    stepNumber: 5,
    sequence: 4,
    branch: 'always',
    title: 'Catch anomalies the rules did not anticipate',
    takesOver:
      'Looks at patterns in deliveries — a value, a volume or a distribution that deviates from what is normal — and flags it before it reaches a report. Stands alongside the rule-based checks: the rules catch what you anticipated, this catches what you did not.',
    staysWithYou: 'An analyst assesses every signal; nothing is blocked automatically.',
    precondition: 'Needs enough history to establish what "normal" looks like, and active attention to false positives or the signal gets ignored.',
    agentIds: ['anomaly-detection'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'M',
  },
  {
    id: 'control-evidence-assembly',
    initiativeId: 'control',
    stepNumber: 6,
    sequence: 5,
    branch: 'always',
    title: 'Assemble the control evidence package automatically',
    takesOver:
      'Records that a control ran, what came out of it, and why that is sufficient — exactly what a supervisor asks for, and what is now put together by hand.',
    staysWithYou: 'The owner signs off on the package before it goes external.',
    precondition: 'Depends on the outcomes of controls and checks already being captured somewhere the agent can read.',
    agentIds: ['control-evidence'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },

  // Initiative 4 — data lineage & impact analysis (steps 3-7)
  {
    id: 'lineage-in-plain-language',
    initiativeId: 'lineage',
    stepNumber: 3,
    sequence: 1,
    branch: 'always',
    title: 'Answer "where does this come from" in plain language',
    takesOver:
      'Answers business and technical lineage in a single response — this is the MVP that is already planned, and the starting point for everything else in this initiative: deriving lineage instead of maintaining it.',
    staysWithYou: 'The user interprets the answer; the agent establishes nothing on its own.',
    precondition: 'The lineage graph and catalogue need to be queryable together, not held in separate systems.',
    agentIds: ['lineage-qa'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'M',
  },
  {
    id: 'semantic-bridge-code-to-meaning',
    initiativeId: 'lineage',
    stepNumber: 4,
    sequence: 2,
    branch: 'always',
    title: 'Bridge code to meaning',
    takesOver:
      'Reads the transformation logic and explains in plain language what it does, linked to the FRIM term and the attribute it produces — filling the gap between technical lineage, which the platform largely delivers on its own, and business lineage, which no one currently maintains.',
    staysWithYou: 'A specialist confirms the explanation before it counts as established meaning.',
    precondition: 'Needs the transformation logic itself to be accessible to the agent, not locked inside a black-box job.',
    agentIds: ['semantic-bridge'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'L',
  },
  {
    id: 'chain-gap-detection',
    initiativeId: 'lineage',
    stepNumber: 4,
    sequence: 3,
    branch: 'always',
    title: 'Find where the chain breaks',
    takesOver:
      'Walks the provenance chain and points out where it stops: a step recorded nowhere, a manual hand-off, or an operation that bypasses the platform — a list of weak spots instead of a completeness percentage.',
    staysWithYou: 'The owner decides which gap gets closed and which is acceptable.',
    precondition: 'The pipeline definitions need to be inspectable by the agent, including the parts that currently run outside the platform.',
    agentIds: ['chain-gap'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'M',
  },
  {
    id: 'impact-analysis-before-change',
    initiativeId: 'lineage',
    stepNumber: 5,
    sequence: 4,
    branch: 'always',
    title: 'Show what a change would break, before it goes ahead',
    takesOver:
      'If a source or an attribute changes, lists which data products, datasets and reports are affected — before the change goes ahead, instead of after.',
    staysWithYou: 'The change owner decides whether to proceed.',
    precondition: 'Requires the lineage graph to be complete enough to trust; today it is not.',
    agentIds: ['impact-analysis'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'L',
  },
  {
    id: 'reconciliation-explanation',
    initiativeId: 'lineage',
    stepNumber: 6,
    sequence: 5,
    branch: 'always',
    title: 'Explain why two reports disagree',
    takesOver:
      'Traces a reconciliation difference back through the chain and points to where it diverges — a different reference date, a different filter, a different definition — for the same concept reported two different ways.',
    staysWithYou: 'The report owner decides which figure is correct and what gets corrected.',
    precondition: 'Needs both sides of the discrepancy, and the definitions behind them, to be reachable from the lineage graph.',
    agentIds: ['reconciliation'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'M',
  },
  {
    id: 'regulatory-lineage-axis',
    initiativeId: 'lineage',
    stepNumber: 7,
    sequence: 6,
    branch: 'always',
    title: 'Hold the line from regulation to reported figure',
    takesOver:
      'Connects rule to policy to requirement to FRIM term to attribute to source to reported line, and back — in effect what BCBS 239 asks for.',
    staysWithYou: 'The owner establishes the chain as demonstrable; the agent only assembles the links.',
    precondition:
      'Can only exist once the other links in this initiative already exist — not the one to build first, but the one to hold as the north star.',
    agentIds: ['regulatory-lineage'],
    lever: 'ai',
    buildSize: 'XL',
    materialitySize: 'XL',
  },
]
