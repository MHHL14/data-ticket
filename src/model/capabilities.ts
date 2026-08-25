/**
 * The capability catalogue — everything that would have to be built for the
 * environment to answer what it claims to answer.
 *
 * **Thirteen use cases with a name beside each, and six preconditions with
 * none.** These thirteen are not a list this environment composed. They are
 * the selection the four initiative owners made in August 2026, under the
 * names their own organisations use, and it was approved. The catalogue held
 * twenty until now, under names written here from a design spec, and where the
 * two disagreed the catalogue was wrong: an owner who does not recognise their
 * own use case does not believe the rest of the list either. Two entries were
 * merged into one, two more were folded into a capability that covers both,
 * and five were not selected at all.
 *
 * **The owners number theirs 1–6 and 8–14, and that numbering is not carried
 * here.** There is no seven; something stood there and went, and tidying the
 * sequence up would be this environment editing somebody else's minutes. It is
 * recorded in prose instead of as a field, for the reason the three orderings
 * below are kept apart: a number on a row is read as a rank, and this one
 * ranks nothing. The three orderings that mean something — what is needed
 * most, what can be started, how deep it reaches — are each derived from
 * something a reader can check, and a fourth that could only be checked
 * against a spreadsheet nobody in the room has would be the one figure here
 * that has to be taken on trust.
 *
 * **Three kinds of thing get built, and conflating them is how a management
 * team stops believing.** An *agent* reasons over content: it proposes a term,
 * points at a source, spots a conflict, explains a transformation in ordinary
 * words. A *register* holds structured data: no intelligence at all, but the
 * precondition for intelligence. A *coupling* connects what already exists:
 * no model gets smarter, nothing gets retyped. A room that hears "thirteen AI
 * use cases" checks out; a room that hears "twelve of these are agents, one is
 * the workflow they all run inside, and six are the floor underneath" starts
 * asking the right questions.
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
 * **The lever is not the kind, and where the owners' word and the lever
 * disagree the owners' word wins.** `ai` · `automation` · `both` runs
 * alongside agent/register/coupling and mostly agrees with it. The DQ
 * monitoring agent is the case worth reading: running an agreed catalogue of
 * checks over a month's records is automation and only the movement nobody
 * wrote a rule for needs a model, so `both` would be the more literal answer —
 * and its owners file the whole of it under AI. It is recorded as they file
 * it. This catalogue has just finished paying for the habit of knowing better
 * than an owner about an owner's own use case.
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
 * **Nothing here is a composition.** The composition machinery stays, because
 * `composedOf` is the model's only way of saying a capability is nothing but
 * its parts and the next real one should not arrive to an unguarded field —
 * but it currently describes nothing, and `capabilities.test.ts` pins that as
 * a statement rather than leaving it to be discovered. The one entry that ever
 * claimed to be a composition turned out to describe the intake agent, which
 * is a leaf: it helps a person *write* a request — business requirements,
 * CDEs, quality requirements, entity scope, policy translated into requirement
 * definitions — and runs no other agent at all.
 *
 * **What the selection cost is recorded on the capability that pays it.** Two
 * of the thirteen depend on something the owners did not select, and neither
 * absence may be smoothed over. The sourcing agreement agent was to write one
 * change consistently through every artefact a delivery arrangement is
 * recorded in; that only means anything once those artefacts are machine
 * readable, and the register that would have made them so is not on the list.
 * The sourcing impact agent asks which downstream products depend on a source;
 * what survives of lineage is the Q&A MVP, which answers questions and does
 * not compute a blast radius. Neither is expressible in `dependsOn`, because
 * what they wait on is not a capability any more — see `UnbuiltDependency` in
 * `types.ts` for why that is a separate field rather than a dangling id.
 *
 * **The domain scan is not a capability, it is a third place one capability
 * looks.** A *cross-domain term search* used to sit beside availability &
 * readiness. It is the same question — *can this be delivered?* — asked in a
 * third place: is the attribute modelled in the physical model · is the data
 * present in the store · and, only when neither, has the customer or credit
 * domain already done it. Two entries made it read as two things to fund, and
 * hid the two facts that matter about it: that folding the scan in is what
 * took this capability's build size up, because access to another domain's
 * models does not exist today; and that the agent asks the other domains
 * **only when it cannot answer at home**, which two entries in a list carried
 * by accident of order and one entry has to say.
 *
 * **Nothing here exists yet.** All nineteen carry `to-build`. The bank runs
 * quality rules and holds a lineage graph today, but it holds them in the
 * *registers* — and those registers are exactly where `registers.ts` marks
 * what does and does not exist. The capability is the thing that would read
 * them and reason; not one of those has been built. Saying so plainly is
 * cheaper than being caught claiming otherwise.
 *
 * **Six capabilities belong to no initiative, and that is the finding rather
 * than the administration.** They are the shared preconditions — the
 * structured lexicon index, the structured policy & regulation index, the
 * provenance log, the control evidence store, the point-in-time snapshot store
 * and agent orchestration. They deliver nothing on their own, which is
 * precisely why nobody has been made responsible for them, and they are the
 * floor the thirteen stand on. Whether they ever get an owner is a programme
 * question and is left standing as one.
 *
 * **The initiatives no longer carry equal weight, and that is the selection
 * speaking.** Five use cases sit under the translation owner, four under the
 * control owners, three under sourcing and one under lineage — the Q&A agent
 * that is the September MVP. The catalogue used to hold five per initiative,
 * which was tidy and was authored; this is what was chosen, and a programme
 * where one initiative carries one use case is a fact a room should be looking
 * at rather than a shape to even out.
 *
 * **Seven of the thirteen have been filed and six have not, and the six are
 * not scattered.** Being selected in a room and being put into the bank's own
 * register of use cases are two different events, so the submitter is a column
 * of its own beside the owner rather than a synonym for it. Read as a count it
 * is administration. Read as a shape it is the finding: the six unfiled are
 * every use case the sourcing owner carries, the whole of what the lineage
 * owner carries, and the two rows the control owners carry on the comparing
 * rung — the one that watches a period's data and the one that traces two
 * figures back to where they part company — while every one of the
 * translation owner's five has been filed. The parts of the estate this
 * environment leans on hardest are exactly the parts nobody has filed for, and
 * `submissionByInitiative` counts that rather than asserting it.
 *
 * **The integration block carries no use case and no owner.** Every question
 * asked there is answered by somebody else's agent — the mapping is the
 * translation owner's, the chain and its breaks are lineage's, the arrival of
 * a delivery is sourcing's. The block is served by its neighbours, and the
 * environment shows that by counting rather than by saying it.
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
 * difference matters.** The availability & readiness agent is the first: it
 * belongs to translation, because the question is asked at intake, but its
 * touchpoints land in sourcing, because that is where the answer lives. Block
 * and initiative disagree, and the owner is still the owner. The second used
 * to be the impact of a sourcing change leaning on lineage work owned by
 * somebody else — a crossing of sequence, and the sharper of the two. The
 * selection turned it into something worse and simpler: the work it leans on
 * is not being done by anybody, so there is no second owner to talk to. It is
 * an unbuilt dependency now rather than a crossing, and it is recorded as one.
 */

import type { Capability } from './types'

export const capabilities: readonly Capability[] = [
  // ── Agents ───────────────────────────────────────────────────────────────
  {
    id: 'intake-agent',
    name: 'Intake agent',
    purpose:
      'Helps the requester turn a loose question — arriving by mail or in a meeting, in whatever form it first took — into the use case stated properly: business requirements, CDEs, data quality requirements, entity scope, and every requirement definition set against the policy or the article of regulation it has to rest on, quoted rather than paraphrased. It does not answer questions about a request — it helps someone write a request worth answering, and one whose definitions are never merely somebody’s wording.',
    whatYouDoWithIt: 'Create a new data requirements request',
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
    reads: [
      'policy-library',
      'structured-policy-index',
      'lexicon',
      'structured-lexicon-index',
      'dur',
      'cde-registration',
      'dq-rule-catalogue',
    ],
    writes: ['dur', 'provenance-log'],
    humanDecision:
      'The requester writes the request and owns every word of it. The agent asks for what is missing, offers wording, and names the passage each definition would rest on; nothing goes forward until the requester says it asks for what they meant, and until the owner of a definition accepts the basis the agent quoted for it.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index', 'structured-policy-index'],
    unbuiltDependencies: [],
    submittedBy: 'Willem Klomp',
    composedOf: [],
  },
  {
    id: 'frim-bldm-proposal',
    name: 'FRIM & BLDM agent',
    purpose:
      'Proposes the FRIM term and the BLDM attribute for each requirement and, where the figure is derived, the expression that calculates it — written out, and tested against real data rather than asserted. The same comparison that finds the attribute finds the near-duplicate: a proposed term that closely resembles one already agreed, or an agreed term that two reports have quietly been reading differently, and from which month. Where a term is genuinely new it prepares the approval dossier — the proposal, the impact, the reports that would stop reconciling, and comparable earlier decisions — so that approving becomes a decision rather than an investigation.',
    whatYouDoWithIt: 'Map requirements to FRIM terms and BLDM attributes',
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
    // ITS OWNER RECORDS IT AS BOUGHT RATHER THAN BUILT, TODAY.
    //
    // The one entry on the selected list with a product already under it: the
    // capability is being taken as software-as-a-service while the rest of
    // this is a build. That does not take it off the list and it does not make
    // the size wrong — an owner who buys the model still owns the reads, the
    // writes, the register it proposes into and every one of the decisions
    // below — and a catalogue that quietly dropped a use case because somebody
    // had found a supplier for part of it would be understating the programme
    // by exactly the thing that is furthest along.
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
    reads: [
      'lexicon',
      'structured-lexicon-index',
      'bldm',
      'pdm',
      'store',
      'dur',
      'policy-library',
      'structured-policy-index',
    ],
    writes: ['lexicon', 'bldm', 'provenance-log'],
    humanDecision:
      'The data modeller accepts the proposed term, attribute and expression, changes them, or rules that a genuinely new term is needed. Where the agent finds one term carrying two readings, the two consumers and the definition owner decide which reading holds — or that both are legitimate and must therefore be named apart. A failing expression test goes back to the owner of the calculation and is never quietly adjusted until it passes.',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index', 'structured-policy-index'],
    unbuiltDependencies: [],
    submittedBy: 'Willem Klomp',
    composedOf: [],
  },
  {
    id: 'availability-readiness',
    name: 'Availability & readiness agent',
    purpose:
      'Answers whether a mapped requirement can actually be delivered: is the attribute modelled in the physical data model, is the data present in the data store — for which entities, with how much history, at what quality — and, when it is not modelled here, has the customer or credit domain already done it. It reports near matches rather than a yes or no: available, but at a different granularity, or available for Basel but not for this report.',
    whatYouDoWithIt: 'Check what data and history is available per entity',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // L rather than M, and the domain scan is the whole of the difference.
    // Reading this domain's physical model and this domain's store is
    // configuration; being able to see another domain's models at all does not
    // exist today and is real work before a single question can be asked of
    // it. The size is where that shows up, and it is why the fold made the
    // capability more expensive rather than cheaper.
    //
    // Its owner puts a figure on it as well as a letter — a benefit of L and
    // between half a million and a million euro of it. The letter is what the
    // model carries, because two rows on the owners' sheet are money and the
    // other eleven are t-shirts, and a column mixing the two cannot be read
    // down at all.
    //
    // AND THE LETTER IS L, WHICH IT HAD NOT BEEN UNTIL THE SHEET WAS ACTUALLY
    // READ DOWN.
    //
    // This row carried XL from before the selection, when the sizes here were
    // authored rather than collected, and the cut whose whole point was to
    // reset every size to the owners' sheet left it standing. The proof that
    // it is wrong is the other money row, further down this file and written
    // in the same pass: the Data Quality Generator's nought-to-half-a-million
    // is priced M *because* it is "the band below the availability agent's,
    // whose owner priced an L at half a million to a million". Two rows
    // translating one scale, disagreeing about where the scale starts. The
    // generator's reasoning is the sound half — this is the row that moves.
    build: 'L',
    materiality: 'L',
    // Retrieving. It looks in three places and reports what it found, including the near miss. It changes nothing and
    // asserts nothing, and its owner still puts half a million to a million euro against it — which is the ladder's
    // argument in one row. The two rows above it in the materiality column are the intake and the FRIM & BLDM agent,
    // both two rungs deeper and both proposing; this one earns its money without touching anything.
    rung: 1,
    reads: [
      'store',
      'pdm',
      'source-registrations',
      'standard-feed-definition',
      'data-sharing-agreement',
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
    // to the intake, so it belongs to the translation initiative — but the
    // answer lives with sourcing, a block away from the person who owns it.
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    unbuiltDependencies: [],
    submittedBy: 'Willem Klomp',
    composedOf: [],
  },
  {
    id: 'pdm-functional-mapping',
    name: 'PDM functional mapping agent',
    purpose:
      'Proposes the mapping from the requirement to the physical data model, and where in the products already being built it would land. Closes the gap between knowing which attribute you need and knowing where it physically lives.',
    whatYouDoWithIt: 'Map requirements to the physical model and draft the SQL',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // Sized L by its owner, and a second estimate from the person who would
    // build it puts it between L and XL. The lower of the two is carried,
    // because a size in this catalogue is what the owner will defend in the
    // room — but the disagreement is the kind of thing publishing sizes is
    // supposed to produce, so it is written down rather than averaged away.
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
    unbuiltDependencies: [],
    submittedBy: 'Willem Klomp, with Frits',
    composedOf: [],
  },
  {
    id: 'golden-source',
    name: 'Golden source agent',
    purpose:
      'Says where a datum genuinely originates rather than where it also happens to sit, and where two candidates contradict each other. It does not resolve the contradiction — it puts it on the table inside a minute, instead of inside a fortnight of asking around.',
    whatYouDoWithIt: 'Find the authoritative source of a datum',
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
    unbuiltDependencies: [],
    submittedBy: '',
    composedOf: [],
  },
  {
    id: 'sourcing-agreement-consistency',
    name: 'Sourcing agreement (DSA) agent',
    purpose:
      'Holds one delivery arrangement across the artefacts it is recorded in: writes a proposed change through all of them, and reports where two of them already contradict each other today.',
    whatYouDoWithIt: 'Change or create a delivery sourcing agreement',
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
    /*
      THREE DOCUMENTS, AND NOT THE STORE.

      The store arrived here with the arrivals work, during the cut: reading
      what turned up against what was signed means reading the data. That work
      is gone — none of the four places this row still declares needs a single
      figure out of the store, because all four are questions about what three
      hand-kept documents say, and one of them is a question about whether they
      say the same thing. A register listed that nothing reads is a chip on the
      architecture drawing, a line in the block's provenance, and a dependency
      in somebody's sizing, all resting on nothing.
    */
    reads: ['data-sharing-agreement', 'standard-feed-definition', 'source-registrations'],
    writes: ['data-sharing-agreement', 'provenance-log'],
    humanDecision:
      'The agreement owner approves a change before it is written through, and rules on every divergence the agent surfaces.',
    initiativeIds: ['sourcing'],
    dependsOn: [],
    // THE FOLD THIS ROW ASSERTED, AND WHY THE PURPOSE ABOVE IS A CLAUSE
    // SHORTER THAN IT WAS.
    //
    // The catalogue used to carry *delivery monitoring* as its own entry. When
    // it was cut this row absorbed it, on an argument that reads well: what
    // was signed, read against what turned up, is the same artefact
    // administration one step later in time. So the purpose above grew a third
    // clause about arrivals, the human decision grew a delivery manager to
    // take the call, and all four of delivery monitoring's declared places
    // moved here. With a fifth arriving from the structured register named
    // below, that took a row which had declared three places of its own to
    // eight, and to near the top of the most-needed list, on a build its owner
    // sized M.
    //
    // The argument was never the owners'. They had modelled watching
    // deliveries as a capability, put it in front of the room, and not
    // selected it; crediting half of its work to a survivor made the one
    // figure in this environment that is a fact — the count of places the
    // screens declare — say that dropping five capabilities had cost nothing,
    // which is the single thing that count exists to show. All four places are
    // declared nowhere now and the clause has gone with them, so this row
    // stands at four: the three it declared before the cut, and
    // `entity-drawer:meaning`, which came across from the structured register
    // named below and is a question about the three documents rather than
    // about a delivery. `touchpoints.test.ts` pins the four that went, and the
    // four screens still drawing those figures say in words that nothing on
    // the selected list answers them.
    //
    // What is not a fold is the register underneath. *Machine-readable
    // sourcing agreements* would have held the delivery arrangement, the
    // register of authorised sources and the feed definition as one structured
    // thing, and it was not selected. Everything above still works on three
    // hand-kept documents, which is why the agent both reads and writes prose,
    // and why the write is to the agreement rather than to any structured
    // form of it.
    unbuiltDependencies: [
      {
        name: 'Machine-readable sourcing agreements',
        costs:
          'The delivery arrangement, the register of authorised sources and the feed definition stay three hand-kept documents. While they are documents, “write the change through consistently” is a person editing prose in three places and reading it back to check — so the half of this agent that carries a change through is a draft somebody retypes, and only the half that spots two documents already disagreeing arrives intact.',
      },
    ],
    submittedBy: '',
    composedOf: [],
  },
  {
    id: 'impact-of-sourcing-change',
    name: 'Sourcing impact agent',
    purpose:
      'Says what breaks downstream when a source system changes what it sends — which data products, which figures, which consumers, and by when. Asked before a provider is asked for anything, rather than after.',
    whatYouDoWithIt: 'Analyse impact when a source or data product changes',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    build: 'L',
    materiality: 'L',
    // Retrieving. A blast radius is a walk over the graph, read out. Nothing is proposed and nothing is changed.
    rung: 1,
    reads: ['lineage-graph', 'source-registrations', 'standard-feed-definition', 'store'],
    writes: ['provenance-log'],
    humanDecision:
      'The sourcing owner and each affected consumer agree the change window between them; the agent only draws the blast radius.',
    initiativeIds: ['sourcing'],
    dependsOn: [],
    // THE SECOND, AND IT IS SHARPER THAN THE CROSSING IT REPLACED.
    //
    // This used to depend on the lineage initiative's impact analysis, which
    // made it the crossing of sequence the owner conversations recorded:
    // Christel could not deliver it alone, and the person she needed had a
    // name. Impact analysis was not selected. What remains of lineage is the
    // Q&A MVP, which answers where a figure came from and does not compute
    // what a change reaches — so there is no longer a second owner to talk to,
    // which is a worse position than the one anybody wrote down.
    unbuiltDependencies: [
      {
        name: 'Impact analysis',
        costs:
          'A blast radius is a forward walk over a lineage graph, and the only lineage capability selected answers questions rather than computing one. So this agent can say which products read a register and stops there: the consumers on the far end, the reports that would have to move and the date by which they would have to move stay a fortnight of asking around — which is the fortnight it was put on the list to remove.',
      },
    ],
    submittedBy: '',
    composedOf: [],
  },
  {
    id: 'control-quality-requirements',
    name: 'Data Quality Generator',
    purpose:
      'Says which quality requirements follow from the definition and the CDE status, and which control regime comes with them — delivered as draft checks, so that nobody has to think them up from nothing at the moment a requirement is written.',
    whatYouDoWithIt: 'Generate data quality requirements and checks',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // Its owners put a money band on this one rather than a letter — nought to
    // half a million. That is the band below the availability agent's, whose
    // owner priced an L at half a million to a million, so it is carried as
    // the letter below L. The id is the one the catalogue was authored with
    // and stays: an id is an address, and renaming every address to follow a
    // name is how a link somebody sent last week stops resolving.
    build: 'M',
    materiality: 'M',
    // Proposing. Every rule it writes is a draft until the control owner promotes it and sets the threshold.
    rung: 3,
    reads: [
      'cde-registration',
      'control-framework',
      'dq-rule-catalogue',
      'policy-library',
      'structured-policy-index',
      'lexicon',
    ],
    writes: ['dq-rule-catalogue', 'control-framework', 'provenance-log'],
    humanDecision:
      'The control owner promotes a proposed rule from concept to agreed and sets its threshold; a rule the agent wrote is a draft until they do.',
    initiativeIds: ['control'],
    dependsOn: ['structured-policy-index'],
    unbuiltDependencies: [],
    submittedBy: 'Frits',
    composedOf: [],
  },
  {
    id: 'dq-monitoring',
    name: 'DQ Monitoring & Anomaly Detection',
    purpose:
      'Watches a period’s data: runs the agreed quality rules over it and reports what failed, on what volume and against which agreed threshold — and, beside that, looks at how each figure has behaved before and flags the movement nobody ever wrote a rule for, before it lands in a report.',
    whatYouDoWithIt: 'Monitor data quality and detect anomalies',
    kind: 'agent',
    // Their owners' own word. Running an agreed catalogue over a month's
    // records is automation and the movement nobody wrote a rule for is not,
    // so `both` is the more literal answer — and the people whose programme
    // this is file it under AI, which is what it says here. See the note on
    // the lever at the top of this file.
    lever: 'ai',
    status: 'to-build',
    // ONE CAPABILITY OUT OF TWO, AND THE MERGE IS THE OWNERS' OWN.
    //
    // The catalogue carried *DQ execution* and *anomaly detection* as separate
    // entries, priced M and L. Their owners put them on one row, and the row
    // is right: both are the same act of watching a month go by, differing
    // only in what they compare against — an agreed threshold, or how the
    // figure has behaved before. Two entries let a programme fund the checks
    // somebody already thought of and postpone the ones nobody did, which is
    // the half that finds what the catalogue cannot.
    build: 'L',
    materiality: 'L',
    // Comparing, on both halves: agreed rules against the data, and this month's figure against its own history. It flags;
    // the analyst and the data owner rule.
    rung: 2,
    reads: ['dq-rule-catalogue', 'store', 'cde-registration', 'snapshot-store'],
    writes: ['control-evidence-store', 'provenance-log'],
    humanDecision:
      'A breach is judged by the data owner: accepted with a stated reason, escalated, or held back from reporting. A flagged movement no rule was written for is judged by an analyst — an error, or simply what happened that month — and that judgement is recorded either way, because a flag nobody ruled on is what teaches a room to stop reading flags.',
    initiativeIds: ['control'],
    dependsOn: ['control-quality-requirements', 'snapshot-store'],
    unbuiltDependencies: [],
    submittedBy: '',
    composedOf: [],
  },
  {
    id: 'smart-control-framework',
    name: 'Smart Control Framework',
    purpose:
      'Reads the control framework against what is actually there and reports both halves of it: the evidence pack behind a sign-off — what ran, on what data, with what result, over what chain, and why that suffices — and the population nothing is watching at all, which is every critical element with no control or a weak one, every attribute with no rule, every requirement with nothing sourced behind it, and every place where controls are stacking up on the same thing.',
    whatYouDoWithIt: 'Collect and validate control evidence',
    kind: 'agent',
    // Assembling a pack out of runs, chains and thresholds needs a model.
    // Counting what nothing is watching is set arithmetic over registers the
    // bank already keeps. Its owners file it as both, and for once the lever
    // and the word agree exactly.
    lever: 'both',
    status: 'to-build',
    // TWO ENTRIES FOLDED INTO ONE, AND THE SEAM HAS TO BE INVISIBLE.
    //
    // The catalogue carried *control evidence assembly* and *coverage
    // analysis* apart, and read down a list they are two different jobs: one
    // drafts a document for somebody outside the bank, the other counts rows.
    // Their owners describe one framework that is smart about itself, and the
    // reason the fold is right rather than tidy is what each half does to the
    // other. A pack that proves one control at one close is read as assurance
    // unless something beside it says what that pack is silent about; and a
    // count of what nothing is watching is a spreadsheet unless it arrives
    // attached to the evidence somebody is actually reading. Apart, a
    // programme funds the pack — which is what a supervisor asks for — and
    // leaves the counting for later, which is the cheap half and the half that
    // finds things.
    //
    // The sizes came out M and S; the merged row is sized M by its owners,
    // and the value they put on it is about three FTE in the reporting
    // department, which is the money band below the letter L.
    build: 'M',
    materiality: 'M',
    // Drafting, and filed at the deeper of its two halves. The counting is rung 2 arithmetic; the pack is a document
    // somebody outside the bank reads, which is exactly why review is not approval.
    rung: 4,
    reads: [
      'control-framework',
      'dq-rule-catalogue',
      'lineage-graph',
      'store',
      'control-evidence-store',
      'cde-registration',
      'dur',
      'source-registrations',
    ],
    writes: ['control-evidence-store', 'provenance-log'],
    humanDecision:
      'The control owner signs the pack. The agent assembles it and never signs it — that distinction is the whole reason a pack is worth anything. The same owner decides which of the gaps it counts are accepted and which go on the plan; the count itself is a fact and not a judgement.',
    // It reads the lineage graph, because a pack that cannot show the chain
    // behind a figure is not evidence — but reading somebody else's register
    // is not co-ownership, and the owner conversations put this squarely with
    // control. The reliance is recorded where it belongs, in `reads`.
    initiativeIds: ['control'],
    dependsOn: ['control-evidence-store', 'dq-monitoring'],
    unbuiltDependencies: [],
    submittedBy: 'Cynthia Moussa',
    composedOf: [],
  },
  {
    id: 'reconciliation-explanation',
    name: 'Reconciliation agent',
    purpose:
      'One concept, two reports, a different figure. Traces the difference back and points at the place where the two part company: a different definition, a different cut-off, a different population.',
    whatYouDoWithIt: 'Reconcile one or more reports',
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
    // Under the control owners rather than under lineage, which is where this
    // catalogue had filed it. Reconciling two readings of one figure is a
    // control question — it is what a reporting department does at close — and
    // the people who selected it put it on their own list. The lineage graph
    // it reads is somebody else's register, and reading one is not owning it.
    initiativeIds: ['control'],
    dependsOn: ['snapshot-store'],
    unbuiltDependencies: [],
    submittedBy: '',
    composedOf: [],
  },
  {
    id: 'lineage-qa',
    name: 'Lineage Q&A agent',
    purpose:
      'Answers “where does this come from, and what happens to it on the way?” in ordinary language, across business and technical lineage at once — reading out what each step does to the data, tied back to the FRIM term and the attribute, and saying where the chain stops: a step nobody wrote down, a manual handling in between, a figure with nothing recorded behind it, something that goes on outside the platform altogether.',
    whatYouDoWithIt: 'Understand where the data comes from',
    kind: 'agent',
    lever: 'ai',
    status: 'to-build',
    // THE ONE WITH A DATE ON IT.
    //
    // Its owner has it as the MVP, for September — the only entry on the list
    // that is a commitment rather than an intention, which is why it is in the
    // second wave beside the things nothing can start without.
    //
    // `chain-gap-detection` used to sit beside this as its own entry. You find
    // a break in a chain by walking the chain; there is no separate act by
    // which somebody looks only for breaks, and pricing one made the graph
    // work look like two builds. Folded in here — the gap is part of the
    // answer, which is why the answer covers where it stops as well as where
    // it comes from.
    //
    // What the *selection* folded in is the plain-language reading itself. The
    // catalogue carried a `semantic-bridge` that read transformation logic and
    // said in ordinary words what it did to the data; it was not selected, and
    // its question is this agent's own — an answer to "what happens to it on
    // the way" that could not read a step is a technical graph with a friendly
    // sentence in front of it.
    //
    // What did not come with any of that is a write into the lineage graph.
    // This agent answers; recording a confirmed gap, or a confirmed reading of
    // a step, is the work its answer creates for somebody, and an agent that
    // quietly wrote its own findings into the graph would be the one thing
    // this design says nothing does.
    build: 'M',
    materiality: 'M',
    // Retrieving. It walks the chain and reads it out, including where it stops. The confirmed gap is somebody's work,
    // not this agent's write.
    rung: 1,
    reads: ['lineage-graph', 'store', 'pdm', 'bldm', 'source-registrations', 'lexicon', 'structured-lexicon-index'],
    writes: ['provenance-log'],
    humanDecision:
      'The person asking judges whether the answer is complete enough to rely on; where the business half of the graph is thin the agent says so instead of guessing. Where the walk stops, a data owner confirms whether that is a missing mapping or a genuinely broken chain — and which of the two it is decides who has to fix it. A plain-language reading of a step is accepted or corrected by a business owner before anybody quotes it.',
    initiativeIds: ['lineage'],
    dependsOn: ['structured-lexicon-index'],
    unbuiltDependencies: [],
    submittedBy: '',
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
    reads: ['lexicon'],
    writes: ['structured-lexicon-index'],
    humanDecision:
      'A definition owner confirms each extracted definition against the document it came from, once, before it is indexed as authoritative.',
    // A shared precondition. It carries four of the translation initiative's
    // five, the lineage MVP and the workflow they run inside, and belongs to
    // none of them — which is why it used to be filed under translation and is
    // not any more. It delivers nothing on its own; putting a name beside it
    // would answer a question this environment is meant to be asking.
    initiativeIds: [],
    dependsOn: [],
    unbuiltDependencies: [],
    submittedBy: '',
    composedOf: [],
  },
  {
    id: 'structured-policy-index',
    name: 'Structured policy & regulation index',
    purpose:
      'Policy and regulation held in a form an agent can retrieve from: each document parsed, cut into pieces, indexed, and searchable by what it says rather than by what it is called — so that a requirement can be set against the passage it rests on, quoted, with a reference somebody can look up.',
    kind: 'register',
    // A register, and the same shape as the lexicon index: the contents have
    // to be read out of prose before anything can be indexed. Nothing in it
    // reasons.
    lever: 'both',
    status: 'to-build',
    build: 'M',
    materiality: 'L',
    // Retrieving, and it reaches no further. Finding the passage is this; deciding a requirement rests on it is the
    // intake agent's proposal and the definition owner's decision.
    rung: 1,
    reads: ['policy-library'],
    writes: ['structured-policy-index'],
    // THE LOAD-BEARING CHOICE IN THIS ONE IS LEGAL, NOT TECHNICAL.
    //
    // The chain is ordinary — parse, cut into pieces, embed and index,
    // retrieve — and there is exactly one decision in it that a room has to
    // take rather than a supplier: **you cut on the clause, and never on a
    // word count.** Cut on tokens and the retrieval works and the citation is
    // worthless: the agent comes back with *chunk 47*, and nobody has ever
    // defended a requirement to a supervisor by naming a chunk. Cut on the
    // clause and the same retrieval returns something that can be quoted,
    // looked up, and disagreed with — which is the whole of why three agents
    // read this rather than reading the documents.
    //
    // It hangs off no capability for the same reason as the lexicon index:
    // the intake agent, the FRIM & BLDM agent and the Data Quality Generator
    // all read it, none of them owns it, and the register that three agents
    // need and nobody is responsible for is the finding rather than a filing
    // problem.
    humanDecision:
      'A policy owner confirms, once per document, that the pieces it was cut into are the clauses that document actually has — and that the reference stored against each one is the reference a person would cite. An index nobody has checked against the source is a machine quoting itself.',
    initiativeIds: [],
    dependsOn: [],
    unbuiltDependencies: [],
    submittedBy: '',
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
    unbuiltDependencies: [],
    submittedBy: '',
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
    unbuiltDependencies: [],
    submittedBy: '',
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
    unbuiltDependencies: [],
    submittedBy: '',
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
    // XL, and the only XL on the selected list. It was carried at L here,
    // which was this catalogue sizing a container by what it contains; its
    // owner sizes the container itself, and a single place where two
    // departments do their work is the largest build on the list even though
    // none of it is intelligent.
    build: 'XL',
    materiality: 'L',
    // Orchestrating. It holds one piece of work across the desks it has to cross, which is a handover with state — and
    // that is what this rung costs before it does anything else.
    rung: 5,
    reads: ['dur', 'lexicon', 'structured-lexicon-index', 'pdm'],
    writes: ['dur', 'provenance-log'],
    humanDecision: '',
    initiativeIds: ['translation'],
    dependsOn: ['structured-lexicon-index'],
    unbuiltDependencies: [],
    submittedBy: 'Willem Klomp',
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
    unbuiltDependencies: [],
    submittedBy: '',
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
 * The initiatives screen prints both halves in one sentence — so many of the
 * capabilities between the initiatives, the rest belonging to nobody — and it
 * used to compute the first half by summing each initiative's own count. That
 * is one addend per initiative that carries a capability, so a capability with
 * two owners would have been counted twice and the two halves of one sentence
 * would have stopped adding up. The catalogue has no such capability today;
 * the model has always permitted one, and a screen that starts lying quietly
 * the day the data grows a legitimate shape is worse than one that is wrong
 * now.
 *
 * Both halves come off these two functions, which are complements by
 * construction. The parameter is there so a test can hand in a catalogue with a
 * shared capability, which the real one cannot produce.
 */
export function ownedCapabilities(within: readonly Capability[] = capabilities): Capability[] {
  return within.filter((capability) => capability.initiativeIds.length > 0)
}

/** The capabilities nobody has been made responsible for: the six shared preconditions. A programme question, left standing as one. */
export function unownedCapabilities(within: readonly Capability[] = capabilities): Capability[] {
  return within.filter((capability) => capability.initiativeIds.length === 0)
}

/**
 * The use cases nobody has filed, and the finding this environment is here to
 * make about the selection.
 *
 * Six of the thirteen. Each was approved in a room and has sat since without
 * being put into the bank's own register of use cases — so a programme reading
 * its register sees seven and a programme reading its minutes sees thirteen.
 * Counted rather than written down, because the moment one of the six is filed
 * the sentence has to move on its own.
 */
export function unsubmittedCapabilities(within: readonly Capability[] = capabilities): Capability[] {
  return ownedCapabilities(within).filter((capability) => capability.submittedBy === '')
}

/**
 * WHERE THE UNFILED ONES FALL, WHICH IS THE HALF OF THE FINDING A COUNT LOSES.
 *
 * Six of thirteen unfiled is an administrative fact. Six of thirteen unfiled
 * where they are *every* use case one owner carries, *all* of what a second
 * owner carries, and none at all of what a third does is an argument — and the
 * two sentences are the same number. So the shape is counted here rather than
 * left to a reader to reconstruct from thirteen rows, and it is counted rather
 * than written down because the day somebody files one of the six the shape
 * has to change without anybody editing a screen.
 *
 * Every initiative comes back, including the ones with nothing unfiled. An
 * initiative dropped for having filed everything is the most interesting row
 * in the answer — it is the contrast the other three are read against — and a
 * function that returned only the gaps would make a screen unable to say so.
 */
export function submissionByInitiative(
  within: readonly Capability[] = capabilities,
): { initiativeId: string; carried: number; unfiled: number }[] {
  const order: string[] = []
  const carried = new Map<string, Capability[]>()

  for (const capability of ownedCapabilities(within)) {
    for (const initiativeId of capability.initiativeIds) {
      if (!carried.has(initiativeId)) {
        order.push(initiativeId)
        carried.set(initiativeId, [])
      }
      carried.get(initiativeId)!.push(capability)
    }
  }

  return order.map((initiativeId) => {
    const owned = carried.get(initiativeId)!
    return {
      initiativeId,
      carried: owned.length,
      unfiled: owned.filter((capability) => capability.submittedBy === '').length,
    }
  })
}

/** Everything the selection left standing on something nobody is building, with what each absence costs. */
export function capabilitiesOnUnbuiltGround(within: readonly Capability[] = capabilities): Capability[] {
  return within.filter((capability) => capability.unbuiltDependencies.length > 0)
}

export function capabilitiesOfKind(kind: Capability['kind']): Capability[] {
  return capabilities.filter((capability) => capability.kind === kind)
}

export function capabilitiesForInitiative(initiativeId: string): Capability[] {
  return capabilities.filter((capability) => capability.initiativeIds.includes(initiativeId))
}
