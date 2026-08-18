import { content } from '../content'
import type { Owner } from '../content'
import { FlowView } from '../components/FlowView'
import { LandscapeGrid } from '../components/LandscapeGrid'
import type { SessionState, Verdict } from '../session/types'

interface Props {
  session: SessionState
  showFullNames: boolean
}

function ownerLabel(owners: Owner[], showFullNames: boolean): string {
  return owners.map((owner) => (showFullNames ? owner.fullName : owner.initials)).join(' & ')
}

const VERDICT_KICKER: Record<Verdict, string> = {
  believe: 'Believed',
  conditional: 'Conditional',
  blocked: 'Ruled out',
}

/* ============================================================================
   PART 3 — WHAT HAS TO BE BUILT UNDERNEATH

   Derived from content.agents[].reads, not hand-written. Grouping the raw
   `reads` strings by exact text alone would fragment sources that are
   plainly the same thing, described slightly differently by different
   agents. The two lookup tables below make that normalisation explicit so
   it can be checked, rather than folding it invisibly into the grouping
   logic.

   CANONICAL_LABEL merges raw strings that name the same source:
   - 'BLDM' / 'the BLDM' (model, modelling, semantic-bridge, pdm-mapping,
     fit-mapping vs. transformation, lineage-qa) — definite-article
     difference only, same artefact.
   - 'the catalogue' / 'the lakehouse catalogue' / 'the lakehouse catalogue,
     including technical lineage and data profiles' (sourcing, lineage-qa,
     chain-gap vs. pdm-mapping vs. availability) — shorthand and full name
     for the same catalogue; the "including..." clause in availability's
     entry describes facets of it, not a different source.
   - 'lineage' / 'the lineage graph' / 'the full lineage graph' (sourcing
     vs. lineage-qa/chain-gap/reconciliation vs. impact-analysis) — sourcing's
     bare "lineage" is the least certain of these merges: it is plausibly
     the same graph (the golden-source-agent opportunity built on it talks
     about lineage reaching "far enough back to tell an origin apart from a
     copy", which is graph language), but it is the one merge here that
     would benefit most from the architect's eyes.
   - 'control framework' / 'the control framework' (coverage-analysis vs.
     control-quality, control-evidence) — definite-article difference only.
   - 'outcomes of controls' / 'outcomes of controls and checks'
     (coverage-analysis vs. control-evidence) — same record, one phrasing
     adds "and checks".
   - 'the requirements' / 'the requirement' (transformation vs. fit-mapping)
     — singular/plural variant of the same requirement produced at intake.

   SPLIT_READS handles the one entry that names two sources in one string:
   semantic-bridge's 'transformation logic and pipeline definitions' is
   split into its two halves so each can join the component the matching
   single-source agent (transformation; chain-gap) already reads.

   Deliberately NOT merged, though considered: 'the data itself, to test
   against' (modelling), 'the data in the lakehouse' (dq-execution) and
   'historical data and current deliveries' (anomaly-detection) all touch
   data that likely lives in the same place physically, but the framing
   differs enough — test data for a formula, production data DQ checks run
   against, and delivery-pattern history — that collapsing them would assert
   more than the content actually says.
   ============================================================================ */

const SPLIT_READS: Record<string, string[]> = {
  'transformation logic and pipeline definitions': ['Transformation logic', 'Pipeline definitions'],
}

const CANONICAL_LABEL: Record<string, string> = {
  'the outputs of all other agents': 'Outputs of other agents',
  'the status of the dossier': 'Status of the dossier',
  'the incoming question, in whatever form it arrives': 'Incoming question',
  regulation: 'Regulation',
  policy: 'Policy',
  'FRIM Lexicon': 'FRIM Lexicon',
  'earlier data requirements documents': 'Earlier data requirements documents',
  BLDM: 'BLDM',
  'the BLDM': 'BLDM',
  'customer and credit domain models': 'Customer and credit domain models',
  'the lakehouse catalogue, including technical lineage and data profiles': 'Lakehouse catalogue',
  'the lakehouse catalogue': 'Lakehouse catalogue',
  'the catalogue': 'Lakehouse catalogue',
  'the definition from the previous agent': 'Definition from the previous agent',
  'the control framework': 'Control framework',
  'control framework': 'Control framework',
  'CDE registration': 'CDE registration',
  'the data itself, to test against': 'Data to test against',
  'source registrations': 'Source registrations',
  'the Data Sharing Agreement and related artefacts': 'Data Sharing Agreement and related artefacts',
  lineage: 'Lineage graph',
  'the lineage graph': 'Lineage graph',
  'the full lineage graph': 'Lineage graph',
  'the requirements': 'The requirement',
  'the requirement': 'The requirement',
  'existing transformation logic': 'Transformation logic',
  'the validated DQ requirements': 'Validated DQ requirements',
  'the data in the lakehouse': 'Data in the lakehouse',
  'historical data and current deliveries': 'Historical data and current deliveries',
  'outcomes of controls and checks': 'Outcomes of controls and checks',
  'outcomes of controls': 'Outcomes of controls and checks',
  'usage data': 'Usage data',
  'pipeline definitions': 'Pipeline definitions',
  'the datasets on both sides': 'Datasets on both sides',
  'the definitions': 'Definitions',
  'every link the other agents establish': 'Links the other agents establish',
  'the physical data model': 'Physical data model',
  'everything the other agents produce': 'Everything the other agents produce',
}

function labelsForRead(raw: string): string[] {
  return SPLIT_READS[raw] ?? [CANONICAL_LABEL[raw] ?? raw]
}

export interface DerivedComponent {
  label: string
  agentNames: string[]
  opportunityCount: number
}

/**
 * Groups every agent by what it reads, normalised through the tables above,
 * then counts how many opportunities wait on each group: an opportunity
 * waits on a component when any of its `agentIds` reads it. Sorted by that
 * count, descending — the ordering is the argument, not an opinion layered
 * on top. No status is attached here or anywhere downstream: whether a
 * component already exists is not in the content, and this function must
 * not guess it.
 */
export function deriveComponents(): DerivedComponent[] {
  const agentIdsByLabel = new Map<string, Set<string>>()
  for (const agent of content.agents) {
    for (const raw of agent.reads) {
      for (const label of labelsForRead(raw)) {
        const ids = agentIdsByLabel.get(label) ?? new Set<string>()
        ids.add(agent.id)
        agentIdsByLabel.set(label, ids)
      }
    }
  }

  const components = Array.from(agentIdsByLabel.entries()).map(([label, agentIdSet]) => {
    const agentIds = Array.from(agentIdSet)
    const agentNames = agentIds
      .map((id) => content.agents.find((a) => a.id === id)?.name)
      .filter((name): name is string => name !== undefined)
      .sort((a, b) => a.localeCompare(b))
    const opportunityCount = content.opportunities.filter((o) => o.agentIds.some((id) => agentIds.includes(id))).length
    return { label, agentNames, opportunityCount }
  })

  return components.sort((a, b) => b.opportunityCount - a.opportunityCount || a.label.localeCompare(b.label))
}

/**
 * The one screen not built for an owner: for the facilitator, the data
 * architect and the sponsor. Three parts, always in this order — where the
 * initiatives sit against the chain (and overlap), what the four sessions
 * actually produced, and what has to be built underneath, derived rather
 * than hand-written so the last part carries no opinion of its own.
 */
export function OverviewView({ session, showFullNames }: Props) {
  const components = deriveComponents()

  const hasInput = session.responses.length > 0 || session.additions.length > 0

  const believeCount = session.responses.filter((r) => r.verdict === 'believe').length
  const conditionalResponses = session.responses.filter((r) => r.verdict === 'conditional')
  const blockedCount = session.responses.filter((r) => r.verdict === 'blocked').length

  const initiativesWithInput = content.initiatives.filter((initiative) => {
    const opportunityIds = content.opportunities
      .filter((o) => o.initiativeId === initiative.id)
      .map((o) => o.id)
    const hasResponse = session.responses.some((r) => opportunityIds.includes(r.opportunityId))
    const hasAddition = session.additions.some((a) => a.initiativeId === initiative.id)
    return hasResponse || hasAddition
  })

  return (
    <div className="abn-overview">
      <header className="abn-overview__header">
        <img src="/brand/abn-amro-logo.png" alt="ABN AMRO" className="abn-overview__logo" />
        <div>
          <span className="abn-kicker">Cross-initiative</span>
          <h1 className="abn-overview__title">Overview</h1>
          <p className="abn-overview__subtitle">For the facilitator, the data architect and the sponsor.</p>
        </div>
      </header>
      <hr className="abn-gold-line" />

      {/* Part 1 — where the initiatives sit against the chain, and where they overlap. */}
      <section className="abn-overview__section" aria-labelledby="abn-overview-landscape-heading">
        <span className="abn-kicker">1 · The landscape</span>
        <h2 id="abn-overview-landscape-heading" className="abn-overview__heading">
          Where the initiatives sit against the chain
        </h2>
        <hr className="abn-gold-line" />

        <p className="abn-overview__note">
          This step-to-landscape mapping is derived, not observed — the facilitator agreed to treat it as a working
          basis, to be checked with the data architect rather than taken as fact.
        </p>

        <LandscapeGrid />

        <div className="abn-overview__initiative-steps">
          {content.steps.map((step) => {
            const coveringInitiatives = content.initiatives.filter((i) => i.stepNumbers.includes(step.number))
            return (
              <div key={step.number} className="abn-overview__initiative-step">
                <span className="abn-kicker">Step {step.number}</span>
                <div className="abn-overview__initiative-badges">
                  {coveringInitiatives.map((initiative) => (
                    <span
                      key={initiative.id}
                      className="abn-pill abn-overview__initiative-badge"
                      style={{ '--card-accent-color': initiative.laneColor } as React.CSSProperties}
                    >
                      {initiative.number} · {ownerLabel(initiative.owners, showFullNames)}
                    </span>
                  ))}
                  {coveringInitiatives.length > 1 && (
                    <span className="abn-pill abn-overview__overlap-badge">Overlap</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <FlowView stepNumbers={null} />
      </section>

      {/* Part 2 — what the four sessions actually produced. */}
      <section className="abn-overview__section" aria-labelledby="abn-overview-sessions-heading">
        <span className="abn-kicker">2 · What the sessions produced</span>
        <h2 id="abn-overview-sessions-heading" className="abn-overview__heading">
          What the sessions produced
        </h2>
        <hr className="abn-gold-line" />

        {!hasInput ? (
          <p className="abn-overview__empty">No session input has been recorded yet — no owner has been through a step.</p>
        ) : (
          <>
            <p className="abn-overview__sessions-summary">
              {initiativesWithInput.length} of {content.initiatives.length} initiatives have recorded input.
            </p>

            <dl className="abn-overview__verdict-counts">
              <div className="abn-overview__verdict-count">
                <dt className="abn-kicker">{VERDICT_KICKER.believe}</dt>
                <dd className="abn-overview__verdict-value">{believeCount}</dd>
              </div>
              <div className="abn-overview__verdict-count">
                <dt className="abn-kicker">{VERDICT_KICKER.conditional}</dt>
                <dd className="abn-overview__verdict-value">{conditionalResponses.length}</dd>
              </div>
              <div className="abn-overview__verdict-count">
                <dt className="abn-kicker">{VERDICT_KICKER.blocked}</dt>
                <dd className="abn-overview__verdict-value">{blockedCount}</dd>
              </div>
            </dl>

            {conditionalResponses.length > 0 && (
              <div className="abn-overview__conditionals">
                <span className="abn-kicker">Conditional on — the most valuable output of this exercise</span>
                <ul className="abn-overview__conditional-list">
                  {conditionalResponses.map((response) => {
                    const opportunity = content.opportunities.find((o) => o.id === response.opportunityId)
                    return (
                      <li key={response.opportunityId} className="abn-overview__conditional-item">
                        <p className="abn-overview__conditional-title">{opportunity?.title ?? response.opportunityId}</p>
                        <p className="abn-overview__conditional-note">{response.note}</p>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {session.additions.length > 0 && (
              <div className="abn-overview__additions">
                <span className="abn-kicker">Owners&rsquo; own additions</span>
                <ul className="abn-overview__addition-list">
                  {session.additions.map((addition) => {
                    const initiative = content.initiatives.find((i) => i.id === addition.initiativeId)
                    return (
                      <li key={addition.id} className="abn-overview__addition-item">
                        <p className="abn-overview__addition-title">{addition.title}</p>
                        <p className="abn-overview__addition-credit">
                          {initiative ? ownerLabel(initiative.owners, showFullNames) : addition.initiativeId} · Step{' '}
                          {addition.stepNumber}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      {/* Part 3 — what has to be built underneath. Derived, never hand-written. */}
      <section className="abn-overview__section" aria-labelledby="abn-overview-components-heading">
        <span className="abn-kicker">3 · What has to be built underneath</span>
        <h2 id="abn-overview-components-heading" className="abn-overview__heading">
          What has to be built underneath
        </h2>
        <hr className="abn-gold-line" />

        <p className="abn-overview__note">
          Derived from what the agents read, not hand-written. Ordered by how many opportunities wait on it — a
          component several opportunities depend on comes before one that serves a single agent, and that ordering is
          not an opinion. Status is left blank for the data architect to complete.
        </p>

        <table className="abn-overview__components" aria-label="Components the chain rests on">
          <thead>
            <tr>
              <th scope="col">Component</th>
              <th scope="col">Agents that need it</th>
              <th scope="col">Opportunities waiting</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {components.map((component) => (
              <tr key={component.label}>
                <th scope="row" className="abn-overview__component-label">
                  {component.label}
                </th>
                <td className="abn-overview__component-agents">{component.agentNames.join(', ')}</td>
                <td className="abn-overview__component-count">{component.opportunityCount}</td>
                <td
                  className="abn-overview__component-status"
                  data-testid="component-status"
                  aria-label={`Status of ${component.label}, for the data architect to complete`}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
