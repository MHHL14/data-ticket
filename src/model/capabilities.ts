/**
 * The capability catalogue — everything that would have to be built for the
 * environment to answer what it claims to answer.
 *
 * **Twenty use cases with a name beside each, and five preconditions with
 * none.** The catalogue used to hold thirty entries, and thirty is a catalogue
 * rather than a programme: at that length a room stops reading the rows and
 * starts asking how many of them are real. Five per owner is a programme. Four
 * of the five that left were never capabilities at all but behaviours of
 * another one, and each has been folded into the capability whose behaviour it
 * was — purpose, registers and human decision together, so that a reader
 * cannot tell where the seam was. The fifth was dropped outright.
 *
 * **Three kinds of thing get built, and conflating them is how a management
 * team stops believing.** An *agent* reasons over content: it proposes a term,
 * points at a source, spots a conflict, explains a transformation in ordinary
 * words. A *register* holds structured data: no intelligence at all, but the
 * precondition for intelligence. A *coupling* connects what already exists:
 * no model gets smarter, nothing gets retyped. A room that hears "twenty AI
 * use cases" checks out; a room that hears "five of these are databases and
 * three are plumbing" starts asking the right questions.
 *
 * **A capability has no home.** There is no `blockId` here and no
 * `triggerId`. Which blocks and which triggers a capability serves is
 * *derived* from the touchpoints the views declare — the places in the
 * environment where a question cannot be answered without it. That is why the
 * count of places is a fact from the model rather than a claim, and it is the
 * part nobody in the room can argue away, because they clicked those places
 * themselves. The t-shirt sizes are the opposite: the owners' own estimates,
 * shown as estimates, and an owner who disagrees with a size is giving you
 * exactly what you came for.
 *
 * **The lever is not the kind.** `ai` · `automation` · `both` runs alongside
 * agent/register/coupling and mostly agrees with it. Where the two diverge,
 * that divergence is the information: coverage analysis is called an agent but
 * is really set arithmetic and needs no model at all, while the structured
 * lexicon index is a register whose contents have to be read out of documents
 * before they can be indexed. The sourcing agreement agent is `both` for the
 * reason its owner gave — writing a change through every place it is recorded
 * is automation, noticing that two of those places already disagree is not.
 *
 * **The rung is neither of those, and it is the axis a room asks about
 * first.** Agents differ in how deep into the process they reach — retrieve ·
 * compare · propose · draft · orchestrate · write back — and that, rather than
 * cost or ambition, is what risk is a function of. It is a property of the
 * capability, so it lives on the row; the six rungs and the risk each one
 * carries are in `agentLadder.ts`. A capability is filed at the *deepest* rung
 * it reaches and never the shallowest thing it happens to do, and the top rung
 * is empty on purpose.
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
 * **Nothing here exists yet.** All twenty-five carry `to-build`. The bank runs
 * quality rules and holds a lineage graph today, but it holds them in the
 * *registers* — and those registers are exactly where `registers.ts` marks
 * what does and does not exist. The capability is the thing that would read
 * them and reason; not one of those has been built. Saying so plainly is
 * cheaper than being caught claiming otherwise.
 *
 * **Five capabilities belong to no initiative, and that is the finding rather
 * than the administration.** They are the shared preconditions — the
 * structured lexicon index, the provenance log, the control evidence store,
 * the point-in-time snapshot store and agent orchestration. They deliver
 * nothing on their own, which is precisely why nobody has been made
 * responsible for them, and they are the floor the other twenty stand on.
 * Whether they ever get an owner is a programme question and is left standing
 * as one.
 *
 * **The integration block carries no use case and no owner.** Every question
 * asked there is answered by somebody else's agent — the mapping is Willem's,
 * the chain and its breaks are Cynthia's, the arrival of a delivery is
 * Christel's. The block is served by its neighbours, and the environment shows
 * that by counting rather than by saying it.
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
      'Helps the requester turn a loose question — arriving by mail or in a meeting, in whatever form it first took — into the use case stated properly: business requirements, CDEs, data quality requirements, entity scope, and every requirement definition set against the policy or the article of regulation it has to rest on, quoted rather than paraphrased. It does not answer questions about a request — it helps someone write a request worth answering, and one whose definitions are never merely somebody’s wording.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // A leaf agent, priced as one. It was carried at XL on the reasoning that
    // an orchestration is only as cheap as the four things underneath it —
    // sound reasoning about a different capability. This one runs nothing.
    //
    // Two entries have been folded into this one, and neither is a second
    // sentence bolted on. The catalogue used to carry a `request-interpreter`
    // beside it, turning a loose question into terms the bank already has
    // names for; and a `definition-policy` agent, finding the passage a
    // definition has to rest on and quoting it. Both are the same
    // conversation: reading somebody's question, and helping them write it up
    // so that every definition in it has a basis. The reads and the dependency
    // below were already this agent's own, which is the evidence nothing had
    // to be invented to absorb them.
    //
    // What did *not* come with the fold is the write into the lexicon that
    // `definition-policy` carried, and that is deliberate rather than
    // forgotten. The basis this agent quotes lands in the request; it reaches
    // the lexicon only through the approval dossier the FRIM & BLDM agent
    // prepares, and giving two agents a write into the same register would put
    // two doors on the one thing this design keeps single.
    build: 'L',
    materiality: 'XL',
    // Proposing. It offers wording, requirements and the passage a definition would rest on; the requester owns every word.
    rung: 3,
    reads: ['policy-library', 'lexicon', 'structured-lexicon-index', 'dur', 'cde-registration', 'dq-rule-catalogue'],
    writes: ['dur', 'provenance-log'],
    humanDecision:
      'The requester writes the request and owns every word of it. The agent asks for what is missing, offers wording, and names the passage each definition would rest on; nothing goes forward until the requester says it asks for what they meant, and until the owner of a definition accepts the basis the agent quoted for it.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'frim-bldm-proposal',
    name: 'FRIM & BLDM agent',
    purpose:
      'Proposes the FRIM term and the BLDM attribute for each requirement and, where the figure is derived, the expression that calculates it — written out, and tested against real data rather than asserted. The same comparison that finds the attribute finds the near-duplicate: a proposed term that closely resembles one already agreed, or an agreed term that two reports have quietly been reading differently, and from which month. Where a term is genuinely new it prepares the approval dossier — the proposal, the impact, the reports that would stop reconciling, and comparable earlier decisions — so that approving becomes a decision rather than an investigation.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // L rather than M. The catalogue had it at M and called it the only
    // capability carrying maximum materiality at a feasible effort. The owner
    // sizes it L, and the comparison and the approval dossier are why:
    // proposing a term against a list is not the same build as deciding a
    // proposed term resembles one already there, and neither is assembling the
    // impact and the comparable earlier decisions behind it.
    //
    // TWO ENTRIES FOLDED IN, AND ONE OF THEM CARRIES THE ARGUMENT.
    //
    // `element-expression` was a separate capability for writing out how a
    // derived figure is calculated and testing it. Proposing an attribute and,
    // where it is derived, writing the derivation beside it, is one act;
    // splitting them means building one agent that gives half an answer.
    //
    // `cross-report-conflict-detection` was a separate capability for spotting
    // that two reports mean two different things by one term. It is the same
    // comparison as the near-duplicate check, run against a different set —
    // and keeping it apart was the more expensive mistake of the two. This
    // environment turns writing a fourth definition of a term from six weeks'
    // work into four minutes'. The six weeks were the only governance there
    // was, and taking them away without putting something back leaves fourteen
    // definitions where there were four. The comparison is the brake. Because
    // it lives inside the agent that proposes, the brake cannot be descoped
    // separately from the accelerator — whoever funds the proposal funds the
    // comparison. That is the difference between a governance agreement and a
    // property of the system, and it only holds while this is one entry.
    build: 'L',
    materiality: 'XL',
    // Proposing, although the comparison inside it is a rung 2 behaviour — it points at a near-duplicate rather than
    // asserting one. Filed at the deeper of the two, because a capability filed at its safest half would understate what
    // it does.
    rung: 3,
    reads: ['lexicon', 'structured-lexicon-index', 'bldm', 'pdm', 'store', 'dur', 'policy-library'],
    writes: ['lexicon', 'bldm', 'provenance-log'],
    humanDecision:
      'The data modeller accepts the proposed term, attribute and expression, changes them, or rules that a genuinely new term is needed. Where the agent finds one term carrying two readings, the two consumers and the definition owner decide which reading holds — or that both are legitimate and must therefore be named apart. A failing expression test goes back to the owner of the calculation and is never quietly adjusted until it passes.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'pdm-functional-mapping',
    name: 'PDM functional mapping',
    purpose:
      'Proposes the mapping from the requirement to the physical data model, and where in the products already being built it would land. Closes the gap between knowing which attribute you need and knowing where it physically lives.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    // Proposing. It draws a mapping; the modeller redraws it or accepts it before the physical model moves.
    rung: 3,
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
    // Retrieving. It looks in three places and reports what it found, including the near miss. It changes nothing, and it
    // carries the highest materiality in the catalogue — which is the ladder's argument in one row.
    rung: 1,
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
    name: 'Golden source agent',
    purpose:
      'Says where a datum genuinely originates rather than where it also happens to sit, and where two candidates contradict each other. It does not resolve the contradiction — it puts it on the table inside a minute, instead of inside a fortnight of asking around.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    // Proposing. It names a source and puts the contradiction on the table; it does not settle it.
    rung: 3,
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
    name: 'Sourcing agreement agent',
    purpose:
      'Writes a proposed change consistently through every artefact a delivery arrangement is recorded in, and reports where two of those artefacts already contradict each other today.',
    kind: 'agent',
    // Writing the change through consistently is automation. Spotting that two
    // artefacts already diverged is not — that is the half nobody has today.
    lever: 'both',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    // Drafting. It writes the change through the artefacts themselves, which is why the agreement owner reviews rather than
    // merely approves.
    rung: 4,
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
      'Says what breaks downstream when a source system changes what it sends — which reports, which figures, which consumers, and by when. Asked before a provider is asked for anything, rather than after.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    // Retrieving. A blast radius is a walk over the graph, read out. Nothing is proposed and nothing is changed.
    rung: 1,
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
    id: 'control-quality-requirements',
    name: 'DQ requirements from definition',
    purpose:
      'Says which quality requirements follow from the definition and the CDE status, and which control regime comes with them — delivered as draft checks, so that nobody has to think them up from nothing at the moment a requirement is written.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'M',
    // Proposing. Every rule it writes is a draft until the control owner promotes it and sets the threshold.
    rung: 3,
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
    materiality: 'M',
    // Comparing. It runs agreed rules against the data and reports the difference against an agreed threshold.
    rung: 2,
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
      'The rule-based checks catch what somebody thought of. This looks at how a figure has behaved before and flags the movement nobody wrote a rule for, before it lands in a report.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    // Comparing — against how the figure has behaved before rather than against a rule. It flags; the analyst rules.
    rung: 2,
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
      'Puts together the evidence pack behind a control sign-off — what ran, on what data, with what result, over what chain, and why that suffices — instead of somebody rebuilding it by hand each quarter. Precisely what a supervisor asks for.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    // Drafting. The pack is an artefact somebody outside the bank reads, which is exactly why review is not approval.
    rung: 4,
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
      'Counts what is not covered: critical elements with no control or a weak one, attributes with no rule, requirements with nothing sourced behind them — and where controls are stacking up on the same thing. A list to work down instead of a feeling.',
    kind: 'agent',
    // Called an agent because that is where it lives in the conversation, but
    // it is set arithmetic over registers the bank already has. No model
    // required, which is exactly why it is the cheapest real win in the list.
    lever: 'automation',
    status: 'to-build',
    build: 'S',
    materiality: 'M',
    // Comparing. Set arithmetic over registers the bank already keeps: what is covered against what exists.
    rung: 2,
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
      'Answers “where does this come from, and what happens to it on the way?” in ordinary language, across business and technical lineage at once — including where the chain stops: a step nobody wrote down, a manual handling in between, a figure with nothing recorded behind it, something that goes on outside the platform altogether.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // `chain-gap-detection` used to sit beside this as its own entry. You find
    // a break in a chain by walking the chain; there is no separate act by
    // which somebody looks only for breaks, and pricing one made the graph
    // work look like two builds. Folded in here — the gap is part of the
    // answer, which is why the answer covers where it stops as well as where
    // it comes from.
    //
    // What did not come with it is the write into the lineage graph that entry
    // carried. This agent answers; recording a confirmed gap is the work its
    // answer creates for somebody, and an agent that quietly wrote its own
    // findings into the graph would be the one thing this design says nothing
    // does.
    build: 'M',
    materiality: 'M',
    // Retrieving. It walks the chain and reads it out, including where it stops. The confirmed gap is somebody's work,
    // not this agent's write.
    rung: 1,
    reads: ['lineage-graph', 'store', 'pdm', 'source-registrations', 'lexicon', 'structured-lexicon-index'],
    writes: ['provenance-log'],
    humanDecision:
      'The person asking judges whether the answer is complete enough to rely on; where the business half of the graph is thin the agent says so instead of guessing. Where the walk stops, a data owner confirms whether that is a missing mapping or a genuinely broken chain — and which of the two it is decides who has to fix it.',
    initiativeIds: ['lineage'],
    dependsOn: ['semantic-bridge'],
    composedOf: [],
  },
  {
    id: 'impact-analysis',
    name: 'Impact analysis',
    purpose:
      'Traces forward from any change — a source, a transformation, a definition — to every data product, data set and report that would have to move with it, before the change goes ahead.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    // Retrieving. Forward over the same graph, with the thin places marked.
    rung: 1,
    reads: ['lineage-graph', 'store', 'pdm', 'bldm', 'dur'],
    writes: ['provenance-log'],
    humanDecision:
      'The change owner decides the scope and the sequence; the agent draws the blast radius and marks where the graph is too thin to be sure of it.',
    initiativeIds: ['lineage'],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'reconciliation-explanation',
    name: 'Reconciliation explanation',
    purpose:
      'One concept, two reports, a different figure. Traces the difference back and points at the place where the two part company: a different definition, a different cut-off, a different population.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    // Comparing. Two figures that should agree, and the point at which they part company.
    rung: 2,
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
      'Reads the transformation logic and says in ordinary language what it does to the data, tied back to the FRIM term and the attribute. Fills the gap between technical lineage, which the platform largely delivers on its own, and business lineage, which nobody keeps.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // The piece you cannot buy anywhere, and everything downstream of business
    // lineage waits on it. Sized L by its owner rather than the XL this
    // catalogue used to carry, which is the kind of disagreement the sizes are
    // published to produce.
    build: 'L',
    materiality: 'L',
    // Drafting. It writes the business half of the lineage graph, and a business owner corrects the reading before it is
    // recorded as true — review rather than approval, which is what this rung means.
    rung: 4,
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
      'Traces from the rule through policy, requirement, FRIM term, attribute and source to the line in the report — and back again. Effectively what BCBS 239 asks for.',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // The highest ambition in the catalogue and the longest path to it: it can
    // only be built once the rest is there. A direction of travel, not a plan
    // for next year.
    build: 'XL',
    materiality: 'XL',
    // Retrieving. The longest walk in the catalogue and still a walk: it proposes the link and never asserts compliance.
    rung: 1,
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
      'The lexicon exists; what is missing is a form an agent can search reliably, recognise a duplicate in, and compare two definitions with. The shelf of documents as structured data, so a term, its status and its basis can be found without reading anything.',
    kind: 'register',
    // A register, but the contents have to be read out of prose before they
    // can be indexed — and that reading is not something a script does.
    lever: 'both',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    // Retrieving. A register reaches no further into the process than making something findable.
    rung: 1,
    reads: ['lexicon', 'policy-library'],
    writes: ['structured-lexicon-index'],
    humanDecision:
      'A definition owner confirms each extracted definition against the document it came from, once, before it is indexed as authoritative.',
    // A shared precondition. It carries four of the translation initiative's
    // five and one of the lineage initiative's, and belongs to neither — which
    // is why it used to be filed under translation and is not any more. It
    // delivers nothing on its own; putting a name beside it would answer a
    // question this environment is meant to be asking.
    initiativeIds: [],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'structured-delivery-agreements',
    name: 'Machine-readable sourcing agreements',
    purpose:
      'The delivery arrangement, the register of authorised sources and the feed definition describe one model between them, but are kept by hand in separate documents by different people — so they drift apart. Held as structured data instead, a change can be carried through all three consistently, and what arrived can be checked against what was promised.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    // L rather than the M this catalogue used to carry. It is the precondition
    // under the sourcing agreement agent: while the three artefacts are
    // documents, carrying a change through them means editing prose in three
    // places, and its owner sizes the conversion accordingly.
    build: 'L',
    materiality: 'L',
    // Retrieving, for the same reason as the index: it makes three documents checkable, and checks nothing itself.
    rung: 1,
    reads: ['data-sharing-agreement', 'standard-feed-definition', 'source-registrations'],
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
      'What an agent based itself on, where it was unsure, and what the person did with it. A record of which agent proposed what, what it read to propose it, and what the reviewer decided.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    // Cheap if you take it from the start, expensive if you have to build it
    // in later — and without it nothing above is accountable to anyone.
    build: 'S',
    materiality: 'L',
    // Retrieving. It is the record everything above it is read back out of.
    rung: 1,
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
      'Where an assembled evidence pack lands and can be found again, instead of being rebuilt by hand every time somebody asks for it.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    build: 'M',
    materiality: 'M',
    // Retrieving. Where a pack lands so it can be found again.
    rung: 1,
    reads: ['control-framework', 'dq-rule-catalogue'],
    writes: ['control-evidence-store'],
    humanDecision: '',
    // A shared precondition, and it used to be filed under control because
    // that is who fills it. Filling it is not owning it: it delivers nothing
    // on its own, and it is the floor under an evidence pack rather than a use
    // case beside one.
    initiativeIds: [],
    dependsOn: [],
    composedOf: [],
  },
  {
    id: 'snapshot-store',
    name: 'Point-in-time snapshot store',
    purpose:
      'A frozen copy of each period’s data, so a figure reported two years ago can be reproduced exactly as it stood then. Without it, reproducibility is a promise — and model validation requires it.',
    kind: 'register',
    lever: 'automation',
    status: 'to-build',
    build: 'L',
    materiality: 'M',
    // Retrieving. A frozen copy, read rather than reasoned over.
    rung: 1,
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
    // Orchestrating. It holds one piece of work across the desks it has to cross, which is a handover with state — and
    // that is what this rung costs before it does anything else.
    rung: 5,
    reads: ['dur', 'lexicon', 'structured-lexicon-index', 'pdm'],
    writes: ['dur', 'provenance-log'],
    humanDecision: '',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    composedOf: [],
  },
  {
    id: 'delivery-monitoring',
    name: 'Delivery monitoring',
    purpose:
      'Does what was signed actually arrive? Timeliness, completeness, and the difference between the arrangement and what turned up — month after month, with the patterns in it, rather than one file at a time as somebody happens to open it.',
    kind: 'coupling',
    lever: 'automation',
    status: 'to-build',
    build: 'M',
    materiality: 'M',
    // Comparing. What arrived against what was signed, month after month.
    rung: 2,
    reads: ['structured-delivery-agreements', 'store', 'standard-feed-definition'],
    writes: ['provenance-log'],
    humanDecision:
      'A delivery manager decides whether to run the period on an incomplete delivery or hold it, and that call is recorded against the period.',
    // It used to hang on nobody and to be called delivery monitoring *and
    // orchestration*, which put the handover between agents on the same row as
    // watching a file arrive. The handover is agent orchestration, a shared
    // precondition; what is left is the same artefact administration as the
    // machine-readable agreements, one step further along in time — so it is
    // the sourcing owner's fifth use case.
    initiativeIds: ['sourcing'],
    dependsOn: ['structured-delivery-agreements'],
    composedOf: [],
  },
  {
    id: 'agent-orchestration',
    name: 'Agent orchestration',
    purpose:
      'Holds the state of a piece of work and hands it on: runs the agents in order, gives each one what the last produced, and keeps a record of the whole run. Without it no multi-agent action works together at all.',
    kind: 'coupling',
    lever: 'automation',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    // Orchestrating, and the definition of the rung: it runs the agents in order and hands each one what the last
    // produced.
    rung: 5,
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
 * The initiatives screen prints both halves in one sentence — "20 of the 25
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

/** The capabilities nobody has been made responsible for: the five shared preconditions. A programme question, left standing as one. */
export function unownedCapabilities(within: readonly Capability[] = capabilities): Capability[] {
  return within.filter((capability) => capability.initiativeIds.length === 0)
}

export function capabilitiesOfKind(kind: Capability['kind']): Capability[] {
  return capabilities.filter((capability) => capability.kind === kind)
}

export function capabilitiesForInitiative(initiativeId: string): Capability[] {
  return capabilities.filter((capability) => capability.initiativeIds.includes(initiativeId))
}
