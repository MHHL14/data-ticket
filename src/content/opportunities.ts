import type { Opportunity } from './types'

export const opportunities: Opportunity[] = [
  // Initiative 1 — translation from regulation to data requirements (steps 1-2).
  // A conditional chain, not a ranking of ten. Revised 18 Aug 2026 after Willem's review of
  // initiative 1: most of the work only happens on the "not available" branch, which is why
  // step 3 of the change process holds the largest FTE pot — that is the branch that fires.
  // Revised again the same day after a second pass with the business owner: the PDM check,
  // the DDS availability check and the cross-domain availability scan turned out to be one
  // agent asking one question against three places, so they collapsed into one entry —
  // five opportunities, not seven. See spec §5, "Initiatief 1 — zeven use cases in volgorde"
  // (the heading is stale; the table beneath it has five).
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
    id: 'availability-readiness-agent',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 4,
    branch: 'always',
    title: 'Availability & Readiness agent',
    takesOver:
      'One question, asked against three places: can this requirement actually be delivered? Checks whether the attribute is already modelled in the physical data model, whether the data itself sits in the DDS — for which entities, with how much history, at what quality — and, when it is not modelled here, whether the customer or credit domain has already done it. Answers with near matches rather than a bare yes or no — available, but at a different level of granularity, or available for Basel but not for this report — because that comparing is the work; the retrieval underneath it is not. Only goes asking the other domains once it has not already found the answer at home, which is the difference between an agent that answers in seconds and one that always runs the full sweep.',
    staysWithYou:
      'FRDD judges whether a near match is good enough to use as-is or whether the data must be sourced after all — that is a professional judgement, not something a rule can settle.',
    precondition: 'Access to the customer and credit domain models, which does not exist today.',
    agentIds: ['pdm-mapping', 'availability', 'model'],
    lever: 'ai',
    // Build went from M to L when the cross-domain scan was folded in: access to the other
    // domains' models is real work, not configuration, so this is no longer the cheapest
    // opportunity in the initiative but level with 2 and 3.
    buildSize: 'L',
    materialitySize: 'XL',
  },
  {
    id: 'pdm-functional-mapping',
    initiativeId: 'translation',
    stepNumber: 2,
    sequence: 5,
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

  // Initiative 2 — data availability & sourcing (step 3 only). Revised 18 Aug 2026, the
  // same pattern as initiative 1: six became four, because two pairs turned out to be one
  // capability each. The whole initiative only runs when the Availability & Readiness
  // agent from initiative 1 comes back with "not available". See spec §5, "Initiatief 2 —
  // vier use cases in volgorde".
  {
    id: 'machine-readable-sourcing-agreements',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 1,
    branch: 'always',
    title: 'Machine-readable sourcing agreements',
    takesOver:
      'The data sharing agreement, the authorised source list and the standard feed definition together describe one model, but are maintained by hand in separate documents by different people, so they drift apart. Structuring them turns everything below this into applying a change instead of editing text, and it is the precondition for entry 3.',
    staysWithYou:
      'FRDD still negotiates and agrees the terms with the provider; the agent only makes the resulting agreement machine-readable and monitorable.',
    precondition:
      'Requires the Data Sharing Agreement template itself to be redesigned into structured fields — a decision that sits above this initiative.',
    agentIds: ['sourcing'],
    lever: 'ai',
    buildSize: 'L',
    materialitySize: 'L',
  },
  {
    id: 'golden-source-agent',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 2,
    branch: 'always',
    title: 'Golden source agent',
    takesOver:
      'One question, asked once: where does this come from? Proposes the authoritative source with its reasoning attached, establishes where the data actually originates rather than where it also happens to sit, and explicitly flags when two candidates contradict each other. It does not resolve the conflict — it puts it on the table in a minute instead of after three rounds of mail.',
    staysWithYou:
      'FRDD designates the authoritative source and agrees scope and timing with the supplier — that conversation stays human work.',
    precondition:
      'Needs source registrations and the catalogue to be reliable enough that candidate sources can actually be compared, plus lineage that reaches far enough back to tell an origin apart from a copy.',
    agentIds: ['sourcing', 'lineage-qa'],
    lever: 'ai',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'sourcing-agreement-agent',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 3,
    branch: 'always',
    title: 'Sourcing agreement agent',
    takesOver:
      'Keeps the agreements right in both directions: writes a single proposed change and applies it consistently across all three artefacts, and reports where they already contradict each other today. The writing is automation; the spotting of divergence is not — that is the honest split behind this one capability.',
    staysWithYou:
      'FRDD reviews the proposed change before it is applied, since it touches contractual artefacts, and decides which divergence gets corrected versus which reflects a deliberate, undocumented exception.',
    precondition:
      'The artefacts need to be structured and machine-readable enough that a single change can propagate across all of them and that divergence is comparable rather than free text scattered across documents — depends on entry 1.',
    agentIds: ['sourcing'],
    lever: 'both',
    buildSize: 'M',
    materialitySize: 'L',
  },
  {
    id: 'sourcing-change-impact',
    initiativeId: 'sourcing',
    stepNumber: 3,
    sequence: 4,
    branch: 'always',
    title: 'Impact of a sourcing change',
    takesOver:
      'Before a provider is asked anything: lists which data products, datasets and reports still lean on a source, drawing on the lineage graph that initiative 4 maintains, before the sourcing change is made rather than after.',
    staysWithYou: 'The change owner decides whether to proceed, given what would be affected.',
    precondition:
      "Depends on initiative 4's lineage graph being complete enough to trust — this opportunity cannot stand on its own.",
    agentIds: ['impact-analysis'],
    lever: 'ai',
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
