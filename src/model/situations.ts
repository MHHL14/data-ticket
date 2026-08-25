/**
 * THE EIGHT SITUATIONS — THE FIRST OF THE TWO WAYS IN.
 *
 * There are two doors into this environment and they are **structurally
 * different**, which is the entire reason there are two rather than one list
 * with a filter on it. A situation is a *chain*: several agents working in
 * turn, each handing the next one what it found, with a person deciding
 * between them. The other door is one agent on its own. A visitor who arrives
 * knowing the shape of their problem — *I have to set up a new use case* —
 * wants the first; a visitor who knows exactly which piece of work they want
 * doing wants the second. Offering the same twelve agents twice, once flat and
 * once grouped, would be two lists of the same thing and would teach a visitor
 * nothing about how the work actually runs.
 *
 * **Grouped as the bank itself divides the work: Change · Run · Govern.** Not
 * by block, and not by which agent leads. A person arriving with a problem
 * knows whether something is *arriving*, whether the *cycle came round*, or
 * whether somebody outside the department is *asking to be shown* — and that
 * is a division they already hold in their head before they open anything. The
 * four blocks are a division of the estate, which is a different question, and
 * they are where the *agents* are listed rather than where the situations are.
 *
 * **Four, two and two, and the lopsidedness is the finding.** Half the
 * situations are in Change because that is where a demand arrives, a
 * definition gets settled and a source gets agreed — the part of this bank's
 * data work where the argument actually happens. Evening the three groups out
 * would be tidier and would say something untrue about where the effort goes.
 *
 * **Eight different verbs, because the first word carries the distinction.**
 * Nobody reads eight titles to the end. *Set up · Change · Source · Define ·
 * Perform · Reconcile · Validate · Establish* — the first word alone tells a
 * visitor which one they came for, and `situations.test.ts` pins that as a
 * constraint rather than leaving it to whoever writes the ninth.
 *
 * **A chain names capability ids and nothing else.** The agents are the
 * twelve in `capabilities.ts`; naming them by id rather than repeating their
 * names here means a chain cannot go on citing an agent that has been renamed
 * or dropped — which this catalogue has just spent a whole task doing. Every
 * id is checked against the catalogue by the test, and checked to be an
 * *agent* rather than a register: a precondition takes no turn in front of a
 * person and could never be drawn as a step.
 *
 * **Not every agent appears in a chain, and that is not a gap.** The PDM
 * functional mapping agent is nobody's situation today; it is reached through
 * the other door, on its own. A model that forced every agent into some chain
 * would be inventing situations to fill a table.
 */

export type SituationGroup = 'change' | 'run' | 'govern'

export interface SituationGroupRecord {
  id: SituationGroup
  label: string
}

/**
 * WHERE THE LINE UNDER EACH GROUP WENT.
 *
 * Each of these carried a `question` — *something new is arriving, or
 * something has moved* under Change, and the equivalents under Run and
 * Govern — drawn under the heading on the entrance screen. It was the screen
 * explaining its own heading: Change · Run · Govern is the bank's own
 * vocabulary and needs no gloss, and three glosses cost three lines on a
 * screen whose whole argument is that all eight situations are visible at
 * once. The field goes with the line rather than staying behind unread,
 * because a field nothing draws is a field the next person has to work out
 * whether they may change.
 */
export const situationGroups: readonly SituationGroupRecord[] = [
  { id: 'change', label: 'Change' },
  { id: 'run', label: 'Run' },
  { id: 'govern', label: 'Govern' },
]

export interface Situation {
  id: string
  /**
   * Verb first, and the verb is unique across the eight. See the file comment:
   * the first word is the only part of this a visitor scanning a list of eight
   * reliably reads.
   */
  title: string
  group: SituationGroup
  /** The agents, as capability ids, in the order they take their turn. */
  chain: readonly string[]
  /*
    WHAT A SITUATION STILL DOES NOT CARRY: THE FIELDS IT ASKS.

    The field model itself has landed — `fields.ts` says what a field is, and
    `bankProfile.ts` holds the eight facts only this bank knows. Half of what a
    situation asks therefore needs no declaration here at all: a field names the
    agents that read it, a situation names the agents it runs, and *what only
    you know* is the intersection of the two, computed rather than listed. A
    table kept here saying which situation shows which of the eight would be a
    second place that answer lived, and it would fall out of step in silence
    the first time a chain changed.

    What is still absent is each situation's own questions — the demand in the
    person's own words, the framework and its version, the two reports being
    reconciled. Those are particular to one screen each and arrive with it,
    because a list written here would be a list nothing draws and nobody could
    tell whether it was still true.
  */
}

export const situations: readonly Situation[] = [
  /* ── Change ─────────────────────────────────────────────────────────────
     Four, and they are the two halves of a demand's life either side of the
     two halves of a source's. Something is wanted; something already wanted
     changed; something wanted cannot be got; something that supplies it moved.
  */
  {
    id: 'set-up-a-use-case',
    title: 'Set up a new use case',
    group: 'change',
    /*
      The intake writes the request, FRIM & BLDM settles what each requirement
      means in the bank's own terms, the DQ Generator says what would have to
      hold for the figure to be trusted, and availability answers last — on
      purpose. Asking *can we get this* before anyone has agreed *what this is*
      is how a data request comes back answered about the wrong attribute.
    */
    chain: ['intake-agent', 'frim-bldm-proposal', 'control-quality-requirements', 'availability-readiness'],
  },
  {
    id: 'change-a-use-case',
    title: 'Change an existing use case',
    group: 'change',
    /*
      The same opening two, because a change is still a demand that has to be
      written down and translated — but as a *delta* against what already
      exists. The third step differs and that difference is the whole
      situation: a new use case asks what quality would have to hold, a changed
      one asks what the change breaks upstream.
    */
    chain: ['intake-agent', 'frim-bldm-proposal', 'impact-of-sourcing-change', 'availability-readiness'],
  },
  {
    id: 'source-a-data-gap',
    title: 'Source a data gap',
    group: 'change',
    /* Where the first situation ends. Availability said no; this is what happens next. */
    chain: ['availability-readiness', 'golden-source', 'sourcing-agreement-consistency'],
  },
  {
    id: 'define-source-impact',
    title: 'Define impact of a changing source',
    group: 'change',
    /* The chain run backwards: the change starts at the supply and works out who was depending on it. */
    chain: ['impact-of-sourcing-change', 'lineage-qa', 'sourcing-agreement-consistency'],
  },

  /* ── Run ────────────────────────────────────────────────────────────────
     Two, and they are what the monthly cycle actually asks: did the data hold,
     and do two figures that ought to agree agree.
  */
  {
    id: 'perform-a-quality-check',
    title: 'Perform a data quality check',
    group: 'run',
    /*
      Monitoring finds the movement, the generator says whether a rule already
      covers it, and lineage answers the question a failed check always raises
      next: where did this figure come from.
    */
    chain: ['dq-monitoring', 'control-quality-requirements', 'lineage-qa'],
  },
  {
    id: 'reconcile-two-reports',
    title: 'Reconcile two data sets or reports',
    group: 'run',
    /*
      The bridge is built first, then walked back to where the two figures part
      company, and FRIM & BLDM answers last because the commonest reason two
      reports disagree is that they are reading one term two ways.
    */
    chain: ['reconciliation-explanation', 'lineage-qa', 'frim-bldm-proposal'],
  },

  /* ── Govern ─────────────────────────────────────────────────────────────
     Two, and both of them end up in front of somebody outside the department.
  */
  {
    id: 'validate-controls',
    title: 'Validate controls and collect evidence',
    group: 'govern',
    chain: ['smart-control-framework', 'dq-monitoring', 'lineage-qa'],
  },
  {
    id: 'establish-lineage',
    title: 'Establish lineage for a report',
    group: 'govern',
    /*
      Lineage leads, the golden source agent settles where each end of the
      chain is supposed to start, and the control framework closes it by saying
      what is watching each step — which is the half of a lineage dossier that
      makes it evidence rather than a drawing.
    */
    chain: ['lineage-qa', 'golden-source', 'smart-control-framework'],
  },
]

export function situationById(id: string): Situation {
  const found = situations.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Unknown situation: ${id}`)
  return found
}

export function situationsIn(group: SituationGroup): Situation[] {
  return situations.filter((situation) => situation.group === group)
}

/**
 * The word a visitor actually reads. One function rather than
 * `title.split(' ')[0]` written out wherever it is needed, because the
 * uniqueness of these eight words is a design constraint and the test that
 * pins it has to be asking the same question the screen does.
 *
 * *Set up* is two words and its verb is nevertheless "Set": the constraint is
 * that the eight first words differ, and they do.
 */
export function firstVerb(situation: Situation): string {
  return situation.title.split(' ')[0] ?? ''
}
