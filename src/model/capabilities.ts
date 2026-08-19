/**
 * The capability catalogue — everything that would have to be built for the
 * environment to answer what it claims to answer.
 *
 * **Three kinds of thing get built, and conflating them is how a management
 * team stops believing.** An *agent* reasons over content: it proposes a term,
 * points at a source, spots a conflict, explains a transformation in ordinary
 * words. A *register* holds structured data: no intelligence at all, but the
 * precondition for intelligence. A *coupling* connects what already exists:
 * no model gets smarter, nothing gets retyped. A room that hears "twenty-four
 * AI use cases" checks out; a room that hears "five of these are databases and
 * three are plumbing" starts asking the right questions.
 *
 * **A capability has no home.** There is no `blockId` here and no
 * `triggerId`. Which blocks and which triggers a capability serves is
 * *derived* from the touchpoints the views declare — the places in the
 * environment where a question cannot be answered without it. That is why the
 * count of places is a fact from the model rather than a claim, and it is the
 * part nobody in the room can argue away, because they clicked those places
 * themselves. The t-shirt sizes are the opposite: one person's estimate,
 * shown as one, and an owner who disagrees with a size is giving you exactly
 * what you came for.
 *
 * **The lever is not the kind.** `ai` · `automation` · `both` runs alongside
 * agent/register/coupling and mostly agrees with it. Where the two diverge,
 * that divergence is the information: coverage analysis is called an agent but
 * is really set arithmetic and needs no model at all, while the structured
 * lexicon index is a register whose contents have to be read out of documents
 * before they can be indexed. Sourcing agreement consistency is `both` for the
 * reason Willem gave — writing a change through every place it is recorded is
 * automation, noticing that two of those places already disagree is not.
 *
 * **Nothing here is a composition, and the one that was described something
 * else.** The catalogue carried an *intake scan*: an orchestration of four
 * agents answering the seven intake questions in one pass, priced at XL
 * because an orchestration costs what its parts cost. The reasoning was right
 * and the subject was wrong. The initiative owner's own second use case is an
 * **intake agent** — a leaf agent that helps a person *write* a request:
 * business requirements, CDEs, quality requirements, entity scope, policy
 * translated into requirement definitions. It answers no questions about a
 * request and it runs no other agent, so it is priced as what it is.
 *
 * **The seven answers at once are not a sixth thing to build.** They are what
 * you get when the intake agent, the FRIM & BLDM agent and the availability
 * agent run inside the one integrated workflow — an *effect* of the container,
 * not a capability beside it. There is nothing here to add for it, and adding
 * one back would be pricing the same four agents twice and calling the total
 * a fifth. The composition machinery stays, because `composedOf` is the
 * model's only way of saying a capability is nothing but its parts and the
 * next real one should not arrive to an unguarded field — but it currently
 * describes nothing, and `capabilities.test.ts` pins that as a statement
 * rather than leaving it to be discovered.
 *
 * **The domain scan is not a capability, it is a third place one capability
 * looks.** A *cross-domain term search* used to sit beside availability &
 * readiness. It is the same question — *can this be delivered?* — asked in a
 * third place: is the attribute modelled in the physical model · is the data
 * present in the store · and, only when neither, has the customer or credit
 * domain already done it. Two entries made it read as two things to fund, and
 * hid the two facts that matter about it.
 *
 * The first is **the price**. Folding the scan in is what took this
 * capability's build size up: reading this domain's own models is
 * configuration, while access to another domain's models does not exist today
 * and is real work before one question can be asked of it. Somebody comparing
 * sizes deserves to know that the L is the scan.
 *
 * The second is **the conditionality**. Two entries in a list carried it by
 * accident of order — the scan came after the availability answer, so it read
 * as something you reach only if you got that far. One entry loses that, so it
 * has to be said instead: the agent asks the other domains **only when it
 * cannot answer at home**. An agent that asks them first is asking them for
 * something it already has, and the whole saving is in not asking.
 *
 * **Nothing here exists yet.** All thirty carry `to-build`. The bank runs
 * quality rules and holds a lineage graph today, but it holds them in the
 * *registers* — and those registers are exactly where `registers.ts` marks
 * what does and does not exist. The capability is the thing that would read
 * them and reason; not one of those has been built. Saying so plainly is
 * cheaper than being caught claiming otherwise.
 *
 * **Five capabilities belong to no initiative**, which is a project
 * organisation question rather than a technical one and is left standing as
 * one: agent orchestration, the provenance log, the snapshot store, the
 * transformation proposal and delivery monitoring. The last two are the whole
 * of the integration block, which is how that block comes to carry no
 * initiative at all.
 *
 * **Nothing here is jointly owned.** Every capability carries exactly one
 * initiative or none at all — there is no entry with two. That is a finding
 * rather than a gap in the authoring: the August owner conversations divided
 * the work cleanly, and the difficulty that came out of them was never *who
 * shares this*, it was *whose work does somebody else's depend on*. A model
 * that answered the difficulty by putting two names on one row would be
 * answering a question nobody asked, and hiding the two that were.
 *
 * **What does cross a boundary crosses it in one of two ways, and the
 * difference matters.** The Availability & Readiness agent is the first: it belongs to
 * translation, because the question is asked at intake, but its touchpoints
 * land in sourcing, because that is where the answer lives. Block and
 * initiative disagree, and the owner is still the owner. The impact of a
 * sourcing change is the second: it belongs to sourcing outright, and it
 * depends on lineage work owned by somebody else, so its owner cannot deliver
 * it alone. One is a crossing of place, the other a crossing of sequence, and
 * calling either of them shared ownership would lose the whole of what makes
 * them worth showing. Both only become visible if you take the ecosystem as
 * the structure and the initiatives as a label; taking the initiatives as the
 * structure is what hides them.
 */

import type { Capability } from './types'

export const capabilities: readonly Capability[] = [
  // ── Agents ───────────────────────────────────────────────────────────────
  {
    id: 'intake-agent',
    name: 'Intake agent',
    purpose:
      'Helps the requester turn a loose question — arriving by mail or in a meeting, in whatever form it first took — into the use case stated properly: business requirements, CDEs, data quality requirements, entity scope, and the translation of policy and regulation into requirement definitions. It does not answer questions about a request — it helps someone write a request worth answering.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // A leaf agent, priced as one. It was carried at XL on the reasoning that
    // an orchestration is only as cheap as the four things underneath it —
    // sound reasoning about a different capability. This one runs nothing.
    //
    // The catalogue used to carry a separate `request-interpreter` beside
    // this one, turning a loose question into the terms the bank already has
    // names for. The programme owner decided the two are one capability under
    // Willem's name: reading somebody's question and helping them write it up
    // properly is the same conversation, not two agents handed off between.
    // Folded in here rather than bolted on as a second sentence — the reads,
    // the writes and the dependency below were already this agent's own, so
    // nothing had to be added to absorb it. Do not re-add
    // `request-interpreter` from the design spec; that document predates the
    // fold.
    build: 'L',
    materiality: 'XL',
    reads: ['policy-library', 'lexicon', 'structured-lexicon-index', 'dur', 'cde-registration', 'dq-rule-catalogue'],
    writes: ['dur', 'provenance-log'],
    humanDecision:
      'The requester writes the request and owns every word of it. The agent asks for what is missing and offers wording; nothing goes forward until the requester says it asks for what they meant.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'definition-policy',
    name: 'Definition & policy',
    purpose:
      'Finds the policy or regulation a definition has to rest on and quotes the passage it rests on, so a definition is never just somebody’s wording.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['policy-library', 'lexicon', 'structured-lexicon-index'],
    writes: ['lexicon', 'provenance-log'],
    humanDecision:
      'A definition owner approves or rejects the proposed basis; the agent never writes a definition into the lexicon on its own.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'frim-bldm-proposal',
    name: 'FRIM & BLDM agent',
    purpose:
      'Proposes the FRIM term and the BLDM attribute for each requirement, and flags where a proposed new term closely resembles an existing one. Where a term is genuinely new, it prepares the approval dossier — proposal, impact and comparable earlier decisions — so approving becomes a decision rather than an investigation.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // L rather than M. The catalogue had it at M and called it the only
    // capability carrying maximum materiality at a feasible effort. The owner
    // sizes it L, and the near-duplicate detection and the approval dossier
    // are why: proposing a term against a list is not the same build as
    // deciding a proposed term resembles one already there, and neither is
    // assembling the impact and the comparable earlier decisions behind it.
    // It keeps its place at the front of the schedule on materiality against
    // feasibility — it is no longer alone in that, and the two beside it are
    // the other two of the owner's five that matter most.
    build: 'L',
    materiality: 'XL',
    reads: ['lexicon', 'structured-lexicon-index', 'bldm', 'pdm', 'policy-library'],
    writes: ['lexicon', 'bldm', 'provenance-log'],
    humanDecision:
      'The data modeller accepts the proposed term and attribute, changes them, or rules that a genuinely new term is needed.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'element-expression',
    name: 'Element expression',
    purpose:
      'Writes out how a derived figure is actually calculated, tests that expression against real data, and assembles the approval file for it.',
    kind: 'agent',
    // Writing the expression is reasoning; running it against the data and
    // assembling the file is not.
    lever: 'both',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    reads: ['bldm', 'pdm', 'store', 'lexicon', 'structured-lexicon-index'],
    writes: ['bldm', 'provenance-log'],
    humanDecision:
      'The owner of the calculation signs off the expression; a failing test is reported to that owner, never quietly adjusted until it passes.',
    initiativeIds: ['translation'],
    dependsOn: ['frim-bldm-proposal'],
    composedOf: [],
  },
  {
    id: 'cross-report-conflict-detection',
    name: 'Cross-report conflict detection',
    purpose:
      'Spots that two reports have been using the same term to mean two different things, and says since when.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['lexicon', 'structured-lexicon-index', 'dur', 'policy-library'],
    writes: ['provenance-log'],
    humanDecision:
      'The two consumers and the definition owner decide which reading holds, or that both are legitimate and must therefore be named apart.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'pdm-functional-mapping',
    name: 'PDM functional mapping',
    purpose:
      'Proposes the mapping from the requirement to the physical data model. Closes the gap between knowing which attribute you need and knowing where it physically lives.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    reads: ['pdm', 'bldm', 'store', 'lexicon'],
    writes: ['pdm', 'provenance-log'],
    humanDecision:
      'The modeller accepts or redraws the mapping before anything is changed in the physical model.',
    initiativeIds: ['translation'],
    dependsOn: ['frim-bldm-proposal'],
    composedOf: [],
  },
  {
    id: 'availability-readiness',
    name: 'Availability & Readiness agent',
    purpose:
      'Answers whether a mapped requirement can actually be delivered: is the attribute modelled in the physical data model, is the data present in the data store — for which entities, with how much history, at what quality — and, when it is not modelled here, has the customer or credit domain already done it. It reports near matches rather than a yes or no: available, but at a different granularity, or available for Basel but not for this report.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // L rather than M, and the domain scan is the whole of the difference.
    // Reading this domain's physical model and this domain's store is
    // configuration; being able to see another domain's models at all does not
    // exist today and is real work before a single question can be asked of
    // it. The size is where that shows up, and it is why the fold made the
    // capability more expensive rather than cheaper.
    build: 'L',
    materiality: 'XL',
    reads: [
      'store',
      'pdm',
      'source-registrations',
      'standard-feed-definition',
      'data-sharing-agreement',
      'structured-delivery-agreements',
      // The domain scan's own three, folded in with it. Without them the fold
      // is a longer sentence on the same agent.
      'lexicon',
      'structured-lexicon-index',
      'bldm',
    ],
    writes: ['provenance-log'],
    humanDecision:
      'A sourcing analyst confirms the degree before the request is routed down the branch where there is nothing to do or the branch where there is months of it. Where the answer came from another domain, that domain’s owner confirms it is the same concept and that they can deliver it onward.',
    // The first crossing the environment exists to show: the question belongs
    // to the intake, so it belongs to Willem's initiative — but the answer
    // lives with sourcing, a block away from the person who owns it.
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'golden-source',
    name: 'Golden source',
    purpose:
      'Points at which system should be the source for an attribute, and says where the data actually came from when that turns out to be somewhere else.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['source-registrations', 'lineage-graph', 'standard-feed-definition', 'store'],
    writes: ['source-registrations', 'provenance-log'],
    humanDecision:
      'The sourcing owner registers the golden source; a disagreement between the registered source and the observed one is escalated, never silently overwritten.',
    initiativeIds: ['sourcing'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'sourcing-agreement-consistency',
    name: 'Sourcing agreement consistency',
    purpose:
      'Carries a change through every place a delivery arrangement is written down, and flags where two of those places already disagree with each other.',
    kind: 'agent',
    // Writing the change through consistently is automation. Spotting that two
    // artefacts already diverged is not — that is the half nobody has today.
    lever: 'both',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: [
      'data-sharing-agreement',
      'standard-feed-definition',
      'structured-delivery-agreements',
      'source-registrations',
    ],
    writes: ['structured-delivery-agreements', 'data-sharing-agreement', 'provenance-log'],
    humanDecision:
      'The agreement owner approves a change before it is written through, and rules on every divergence the agent surfaces.',
    initiativeIds: ['sourcing'],
    dependsOn: ['structured-delivery-agreements'],
    composedOf: [],
  },
  {
    id: 'impact-of-sourcing-change',
    name: 'Impact of a sourcing change',
    purpose:
      'Says what breaks downstream when a source system changes what it sends — which reports, which figures, which consumers, and by when.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    reads: [
      'lineage-graph',
      'source-registrations',
      'standard-feed-definition',
      'structured-delivery-agreements',
      'store',
    ],
    writes: ['provenance-log'],
    humanDecision:
      'The sourcing owner and each affected consumer agree the change window between them; the agent only draws the blast radius.',
    // The second crossing: it belongs to sourcing, but it cannot answer
    // anything without the lineage initiative's work underneath it. Christel
    // cannot deliver her fourth use case alone, and the dependency says so.
    initiativeIds: ['sourcing'],
    dependsOn: ['impact-analysis'],
    composedOf: [],
  },
  {
    id: 'transformation-proposal',
    name: 'Transformation proposal',
    purpose:
      'Proposes the transformation that turns delivered source data into the shape a data product needs.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // The most expensive thing in the catalogue with the lowest relative
    // return — and the block where human expertise is strongest today.
    build: 'XL',
    materiality: 'S',
    reads: ['pdm', 'bldm', 'store', 'lineage-graph', 'standard-feed-definition'],
    writes: ['provenance-log'],
    humanDecision:
      'The engineer who owns the pipeline reviews and rewrites the proposal; here more than anywhere the agent is a first draft and nothing more.',
    initiativeIds: [],
    dependsOn: ['pdm-functional-mapping'],
    composedOf: [],
  },
  {
    id: 'control-quality-requirements',
    name: 'Control & quality requirements',
    purpose:
      'Proposes, at the moment a requirement is written, which quality rules and which controls it will need — and whether it is critical enough to need them at all.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['cde-registration', 'control-framework', 'dq-rule-catalogue', 'policy-library', 'lexicon'],
    writes: ['dq-rule-catalogue', 'control-framework', 'provenance-log'],
    humanDecision:
      'The control owner promotes a proposed rule from concept to agreed and sets its threshold; a rule the agent wrote is a draft until they do.',
    initiativeIds: ['control'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'dq-execution',
    name: 'DQ execution',
    purpose:
      'Runs the agreed quality rules over a period’s data and reports what failed, on what volume, and against which agreed threshold.',
    kind: 'agent',
    // Running the rules at scale is automation. Judging whether a breach
    // matters for this figure, this period, this consumer is not.
    lever: 'both',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['dq-rule-catalogue', 'store', 'cde-registration'],
    writes: ['control-evidence-store', 'provenance-log'],
    humanDecision:
      'A breach is judged by the data owner: accepted with a stated reason, escalated, or held back from reporting.',
    initiativeIds: ['control'],
    dependsOn: ['control-quality-requirements'],
    composedOf: [],
  },
  {
    id: 'anomaly-detection',
    name: 'Anomaly detection',
    purpose:
      'Finds the movement in a figure that no rule was ever written for, by comparing it against how that figure has behaved before.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    reads: ['store', 'snapshot-store', 'dq-rule-catalogue'],
    writes: ['provenance-log'],
    humanDecision:
      'An analyst decides whether a flagged movement is an error or simply what happened that month, and that judgement is recorded either way.',
    initiativeIds: ['control'],
    dependsOn: ['snapshot-store'],
    composedOf: [],
  },
  {
    id: 'control-evidence-assembly',
    name: 'Control evidence assembly',
    purpose:
      'Puts together the evidence pack behind a control sign-off — what ran, on what data, with what result, over what chain — instead of somebody rebuilding it by hand each quarter.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['control-framework', 'dq-rule-catalogue', 'lineage-graph', 'store', 'control-evidence-store'],
    writes: ['control-evidence-store', 'provenance-log'],
    humanDecision:
      'The control owner signs the pack. The agent assembles it and never signs it — that distinction is the whole reason a pack is worth anything.',
    // It reads the lineage graph, because a pack that cannot show the chain
    // behind a figure is not evidence — but reading somebody else's register
    // is not co-ownership, and the owner conversations put this squarely with
    // control. The reliance is recorded where it belongs, in `reads`.
    initiativeIds: ['control'],
    dependsOn: ['control-evidence-store', 'dq-execution'],
    composedOf: [],
  },
  {
    id: 'coverage-analysis',
    name: 'Coverage analysis',
    purpose:
      'Counts what is not covered: attributes with no rule, critical elements with no control, requirements with nothing sourced behind them.',
    kind: 'agent',
    // Called an agent because that is where it lives in the conversation, but
    // it is set arithmetic over registers the bank already has. No model
    // required, which is exactly why it is the cheapest real win in the list.
    lever: 'automation',
    status: 'to-build',
    build: 'S',
    materiality: 'L',
    reads: ['cde-registration', 'control-framework', 'dq-rule-catalogue', 'store', 'dur', 'source-registrations'],
    writes: ['provenance-log'],
    humanDecision:
      'The control owner decides which gaps are accepted and which go on the plan; the count itself is a fact and not a judgement.',
    initiativeIds: ['control'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'lineage-qa',
    name: 'Lineage Q&A',
    purpose:
      'Answers where a figure came from in ordinary language, so the question no longer needs somebody who can read the lineage graph.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    reads: ['lineage-graph', 'store', 'pdm', 'lexicon', 'structured-lexicon-index'],
    writes: ['provenance-log'],
    humanDecision:
      'The person asking judges whether the answer is complete enough to rely on; where the business half of the graph is thin the agent says so instead of guessing.',
    initiativeIds: ['lineage'],
    dependsOn: ['semantic-bridge'],
    composedOf: [],
  },
  {
    id: 'impact-analysis',
    name: 'Impact analysis',
    purpose:
      'Traces forward from any change — a source, a transformation, a definition — to everything that would have to move with it.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    reads: ['lineage-graph', 'store', 'pdm', 'bldm', 'dur'],
    writes: ['provenance-log'],
    humanDecision:
      'The change owner decides the scope and the sequence; the agent draws the blast radius and marks where the graph is too thin to be sure of it.',
    initiativeIds: ['lineage'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'chain-gap-detection',
    name: 'Chain gap detection',
    purpose:
      'Finds the places where the chain from source to report simply stops — a step nobody mapped, a figure with nothing recorded behind it.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'M',
    reads: ['lineage-graph', 'store', 'pdm', 'source-registrations'],
    writes: ['lineage-graph', 'provenance-log'],
    humanDecision:
      'A data owner confirms whether a gap is a missing mapping or a genuinely broken chain — and which of the two it is decides who has to fix it.',
    initiativeIds: ['lineage'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'reconciliation-explanation',
    name: 'Reconciliation explanation',
    purpose:
      'Explains why two reports that ought to show the same figure do not: a different definition, a different cut-off, a different population.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    reads: ['lineage-graph', 'store', 'snapshot-store', 'lexicon', 'structured-lexicon-index'],
    writes: ['provenance-log'],
    humanDecision:
      'The two report owners agree which figure is right, or that both are and the difference is now explained rather than argued about again next quarter.',
    initiativeIds: ['lineage'],
    dependsOn: ['semantic-bridge', 'snapshot-store'],
    composedOf: [],
  },
  {
    id: 'semantic-bridge',
    name: 'Semantic bridge',
    purpose:
      'Reads what a transformation actually does to the data and says what it means in business terms — which is the half of lineage the bank does not have.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // The piece you cannot buy anywhere, which is why it is priced high and
    // why everything downstream of business lineage waits on it.
    build: 'XL',
    materiality: 'L',
    reads: ['lineage-graph', 'store', 'pdm', 'bldm', 'lexicon', 'structured-lexicon-index'],
    writes: ['lineage-graph', 'provenance-log'],
    humanDecision:
      'A business owner accepts or corrects the plain-language reading before it is written back into the graph as if it were true.',
    initiativeIds: ['lineage'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'regulatory-lineage',
    name: 'Regulatory lineage',
    purpose:
      'Traces a reported figure back to the article of regulation that requires it, and forward from a changed regulation to every figure it touches.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // The highest ambition in the catalogue and the longest path to it. A
    // direction of travel, not a plan for next year.
    build: 'XL',
    materiality: 'XL',
    reads: ['policy-library', 'lexicon', 'structured-lexicon-index', 'lineage-graph', 'dur'],
    writes: ['provenance-log'],
    humanDecision:
      'Regulatory reporting owns the reading of the article; the agent proposes the link and never asserts that the bank is compliant.',
    initiativeIds: ['lineage'],
    dependsOn: ['semantic-bridge'],
    composedOf: [],
  },

  // ── Registers to build ───────────────────────────────────────────────────
  {
    id: 'structured-lexicon-index',
    name: 'Structured lexicon index',
    purpose:
      'The lexicon as searchable structured data rather than a shelf of documents, so a term, its status and its basis can be found without reading anything.',
    kind: 'register',
    // A register, but the contents have to be read out of prose before they
    // can be indexed — and that reading is not something a script does.
    lever: 'both',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['lexicon', 'policy-library'],
    writes: ['structured-lexicon-index'],
    humanDecision:
      'A definition owner confirms each extracted definition against the document it came from, once, before it is indexed as authoritative.',
    initiativeIds: ['translation'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'structured-delivery-agreements',
    name: 'Structured delivery agreements',
    purpose:
      'Delivery arrangements held as structured data rather than as signed documents, so what arrived can be checked against what was promised.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    reads: ['data-sharing-agreement', 'standard-feed-definition'],
    writes: ['structured-delivery-agreements'],
    humanDecision:
      'The agreement owner confirms, at conversion, that the structured version says what the signed document says.',
    initiativeIds: ['sourcing'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'provenance-log',
    name: 'Provenance log',
    purpose:
      'A record of which agent proposed what, what it read to propose it, and what the person reviewing it decided.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    // Cheap now and expensive later, and without it nothing above is
    // accountable to anyone.
    build: 'S',
    materiality: 'L',
    reads: [],
    writes: ['provenance-log'],
    humanDecision: '',
    initiativeIds: [],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'control-evidence-store',
    name: 'Control evidence store',
    purpose:
      'The evidence behind a control sign-off, kept where it can be produced again instead of rebuilt by hand every time somebody asks for it.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    build: 'M',
    materiality: 'M',
    reads: ['control-framework', 'dq-rule-catalogue'],
    writes: ['control-evidence-store'],
    humanDecision: '',
    initiativeIds: ['control'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'snapshot-store',
    name: 'Point-in-time snapshot store',
    purpose:
      'A frozen copy of each period’s data, so a figure reported two years ago can be reproduced exactly as it stood then.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    reads: ['store'],
    writes: ['snapshot-store'],
    humanDecision: '',
    initiativeIds: [],
    dependsOn: [],
    composedOf: [],
  },

  // ── Couplings ────────────────────────────────────────────────────────────
  {
    id: 'one-integrated-workflow',
    name: 'One integrated workflow',
    purpose:
      'A single place where business users and policy owners work together, replacing separate interfaces and standalone DUR templates. No model gets smarter here — the saving comes purely from removing retyping and handovers, and everything below runs inside it.',
    kind: 'coupling',
    // The clearest case in the catalogue for why the lever runs alongside the
    // kind. It is the owner's first use case and the container for his other
    // four, and not one line of it is a model.
    lever: 'automation',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    reads: ['dur', 'lexicon', 'structured-lexicon-index', 'pdm'],
    writes: ['dur', 'provenance-log'],
    humanDecision: '',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'delivery-monitoring-orchestration',
    name: 'Delivery monitoring & orchestration',
    purpose:
      'Watches what arrived against what was promised and sets the next run going, so a late or incomplete delivery is noticed by the system rather than by whoever happens to open the file.',
    kind: 'coupling',
    lever: 'automation',
    status: 'to-build',
    build: 'M',
    materiality: 'M',
    reads: ['structured-delivery-agreements', 'store', 'standard-feed-definition'],
    writes: ['provenance-log'],
    humanDecision:
      'A delivery manager decides whether to run the period on an incomplete delivery or hold it, and that call is recorded against the period.',
    // Unowned, with the transformation proposal. Between them they are the
    // whole of the integration block, which is how that block comes to carry
    // no initiative at all.
    initiativeIds: [],
    dependsOn: ['structured-delivery-agreements'],
    composedOf: [],
  },
  {
    id: 'agent-orchestration',
    name: 'Agent orchestration',
    purpose:
      'Runs the agents in order, hands each one what the last produced, and keeps a record of the whole run — without it none of the above works together.',
    kind: 'coupling',
    lever: 'automation',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    reads: ['agent-orchestration'],
    writes: ['agent-orchestration', 'provenance-log'],
    humanDecision:
      'A person can stop, resume or override a run at any step. An orchestration that cannot be interrupted is not a human-in-the-loop design, whatever it says on the slide.',
    initiativeIds: [],
    dependsOn: ['provenance-log'],
    composedOf: [],
  },
]

export function capabilityById(id: string): Capability {
  const capability = capabilities.find((candidate) => candidate.id === id)
  if (!capability) throw new Error(`Unknown capability: ${id}`)
  return capability
}

export function capabilitiesToBuild(): Capability[] {
  return capabilities.filter((capability) => capability.status === 'to-build')
}

/**
 * WHO CARRIES WHAT, AS ONE PARTITION READ FROM BOTH ENDS.
 *
 * The initiatives screen prints both halves in one sentence — "25 of the 30
 * capabilities" between the initiatives, "the other 5 belong to nobody" — and
 * it used to compute the first half by summing each initiative's own count.
 * That is one addend per initiative that carries a capability, so a capability
 * with two owners would have been counted twice and the two halves of one
 * sentence would have stopped adding up. The catalogue has no such capability
 * today; the model has always permitted one, and a screen that starts lying
 * quietly the day the data grows a legitimate shape is worse than one that is
 * wrong now.
 *
 * Both halves come off these two functions, which are complements by
 * construction. The parameter is there so a test can hand in a catalogue with a
 * shared capability, which the real one cannot produce.
 */
export function ownedCapabilities(within: readonly Capability[] = capabilities): Capability[] {
  return within.filter((capability) => capability.initiativeIds.length > 0)
}

/** The capabilities nobody has been made responsible for. A project question, left standing as one. */
export function unownedCapabilities(within: readonly Capability[] = capabilities): Capability[] {
  return within.filter((capability) => capability.initiativeIds.length === 0)
}

export function capabilitiesOfKind(kind: Capability['kind']): Capability[] {
  return capabilities.filter((capability) => capability.kind === kind)
}

export function capabilitiesForInitiative(initiativeId: string): Capability[] {
  return capabilities.filter((capability) => capability.initiativeIds.includes(initiativeId))
}
