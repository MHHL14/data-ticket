import type { ReactNode } from 'react'
import type { Touchpoint } from '../model/types'
import { touchpoints } from './lineageTouchpoints'
import type { ViewState } from '../routes'
import { MAX_DEPTH } from '../routes'
import { CURRENT_PERIOD, periodLabel } from '../model/periods'
import { attributes, attributeById } from '../model/attributes'
import { blockById } from '../model/blocks'
import { termById } from '../model/terms'
/* Consumers come through the session layer: a raised report is a consumer. */
import { capabilityById } from '../model/capabilities'
import type { LineageBreakKind, LineageDirection, LineageNodeKind, LineageWalk } from '../derive/lineage'
import { CapabilityName, ToBuild } from '../ui/ObjectDrawer'
import { Graph, type GraphEdge, type GraphNode } from '../ui/Graph'
import { lineageNodeId, parseLineageNodeId } from '../model/nodeIds'
import type { Estate } from '../derive/withSession'
import { useEstate } from '../ui/SessionContext'

/**
 * THE CHAIN FROM A REPORTED FIGURE BACK TO THE SOURCE IT CAME FROM — AND
 * FORWARD FROM ANY CHANGE TO EVERYTHING THAT WOULD HAVE TO MOVE WITH IT.
 *
 * One screen, one chain, and a direction control, because they are the same
 * walk with the arrows turned round and drawing them on two screens would let
 * the two answers drift apart. *Where did this come from* converges — a datum
 * has one term, a handful of registers, one delivering book each. *What breaks
 * if this changes* fans out, which is why the two open at different depths:
 * two edges upstream is a chain, and two edges downstream is an estate.
 *
 * **Selecting a node opens that node's own drawer**, which is the payoff for
 * having built one drawer shape per object type across four plans. Seven of the
 * twelve kinds have one; the other five are drawn as text rather than as
 * controls that would swallow a click.
 *
 * **Show what is missing draws the edges the estate does not hold.** The
 * consumers that asked for a datum and have no built path to it are reached by
 * an extract nobody models — there is no edge, so the switch draws one dashed,
 * and it is the single most important line on the screen: an impact analysis
 * run off the built paths alone would miss every one of those people.
 */

/**
 * Four, and every one of them on something this screen cannot do without
 * somebody building it. This is the screen where that is least arguable: the
 * chain it draws is assembled from relations four blocks hold separately, and
 * nothing in the bank reads them together today.
 */
export { touchpoints } from './lineageTouchpoints'

const BLOCK = blockById('quality')

/**
 * The datum the whole environment opens on: the one the very first screen shows
 * two consumers reading differently, which is also the one whose chain runs
 * through every block.
 */
const DEFAULT_ANCHOR = lineageNodeId('attribute', 'default-status')

/**
 * Upstream converges and downstream fans out, so they do not open at the same
 * distance. Two edges back from a datum is its term, its registers and the
 * books that deliver them; two edges forward is every check, every run of every
 * check at every entity, and every consumer. The reader can go further either
 * way — the control is right there — but the screen should open on a chain
 * rather than on a wall.
 */
const DEFAULT_DEPTH: Record<LineageDirection, number> = { upstream: 2, downstream: 1 }

/** The kinds of node that have a drawer of their own to open. */
const OPENABLE: ReadonlySet<LineageNodeKind> = new Set<LineageNodeKind>([
  'attribute',
  'source',
  'entity',
  'data-product',
  'transformation',
  'rule',
  'control',
])

const DIRECTIONS: { id: LineageDirection; label: string }[] = [
  { id: 'upstream', label: 'Where did this come from' },
  { id: 'downstream', label: 'What breaks if this changes' },
]

const BREAK_LABELS: Record<LineageBreakKind, string> = {
  'undocumented-transformation': 'a step nobody wrote down',
  'no-source': 'nothing arrives for it',
  'no-evidence': 'no pack for this close',
  'extract-not-modelled': 'an extract nobody models',
}

/**
 * The anchors worth offering: every consumer, and the most-asked-for
 * attributes. The estate is handed in rather than read from a module, because
 * "every consumer" now includes any report the visitor raised themselves — and
 * a dropdown that could not offer their own report would be the one place in
 * the environment where it is visibly not one of the others.
 */
function anchorOptions(period: string, estate: Estate): { attributes: { id: string; name: string }[] } {
  const asked = attributes
    .map((attribute) => ({ attribute, consumers: estate.useCasesForAttribute(attribute.id, period).length }))
    .filter((row) => row.consumers > 0)
    .sort((left, right) => right.consumers - left.consumers || left.attribute.name.localeCompare(right.attribute.name))
    .slice(0, 20)

  return { attributes: asked.map((row) => ({ id: row.attribute.id, name: row.attribute.name })) }
}

export function LineageView({
  view,
  onChange,
  tabs,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
  tabs: ReactNode
}) {
  const estate = useEstate()
  const anchor = view.node ?? DEFAULT_ANCHOR
  const direction = view.direction ?? 'upstream'
  const depth = view.depth ?? DEFAULT_DEPTH[direction]
  const chain = estate.walk(anchor, direction, CURRENT_PERIOD, depth)
  const options = anchorOptions(CURRENT_PERIOD, estate)

  const controls = (
    <div className="lineage__controls">
      <label className="lineage__field">
        <span className="lineage__field-label">Chain for</span>
        <select
          className="arch__select"
          value={anchor}
          onChange={(event) => onChange({ ...view, node: event.target.value, selected: null })}
        >
          <optgroup label="A report">
            {estate.consumers(CURRENT_PERIOD).map((useCase) => (
              <option value={lineageNodeId('use-case', useCase.id)} key={useCase.id}>
                {useCase.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="An attribute">
            {options.attributes.map((option) => (
              <option value={lineageNodeId('attribute', option.id)} key={option.id}>
                {option.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>

      <div className="lineage__field" role="group" aria-label="Direction">
        <span className="lineage__field-label">Direction</span>
        <div className="lineage__toggle">
          {DIRECTIONS.map((candidate) => (
            <button
              className="lineage__toggle-button"
              type="button"
              key={candidate.id}
              aria-pressed={candidate.id === direction}
              /*
                The depth resets to the new direction's own default rather than
                carrying across. Two edges is a chain one way and a wall the
                other, and a reader who flipped the arrow and got a wall would
                reasonably conclude the screen had broken.
              */
              onClick={() => onChange({ ...view, direction: candidate.id, depth: undefined })}
            >
              {candidate.label}
            </button>
          ))}
        </div>
      </div>

      <label className="lineage__field">
        <span className="lineage__field-label">Depth</span>
        <select
          className="arch__select"
          value={depth}
          onChange={(event) => onChange({ ...view, depth: Number(event.target.value) })}
        >
          {Array.from({ length: MAX_DEPTH }, (_, index) => index + 1).map((option) => (
            <option value={option} key={option}>
              {option} {option === 1 ? 'edge' : 'edges'}
            </option>
          ))}
        </select>
      </label>

      <button
        className="arch__switch"
        type="button"
        aria-pressed={view.missing === true}
        onClick={() => onChange({ ...view, missing: !view.missing })}
      >
        Show what is missing
      </button>
    </div>
  )

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">{BLOCK.label}</h1>
        <hr className="list__rule" />
        {tabs}
        <p className="list__caption" data-testid="caption-chain">
          {chain.origin === null ? (
            <>
              Nothing in the estate carries <strong>{anchor}</strong> as at {periodLabel(CURRENT_PERIOD)}, so there is no
              chain to draw. Pick another below — an address can outlive the thing it pointed at.
            </>
          ) : (
            <>
              <strong>{chain.steps.length} steps</strong> from {chain.origin.label},{' '}
              {direction === 'upstream' ? 'walking back to where it came from' : 'walking forward to what depends on it'}
              , as at {periodLabel(CURRENT_PERIOD)}.{' '}
              {chain.complete
                ? 'The chain ends here: nothing further in this direction.'
                : `Bound at ${depth} ${depth === 1 ? 'edge' : 'edges'} — there is more beyond it.`}
            </>
          )}
        </p>
        <p className="list__caption" data-testid="caption-breaks">
          {chain.breaks.length === 0 ? (
            <>Nothing on this chain is broken: every step of it can be read end to end.</>
          ) : (
            <>
              <strong>
                {chain.breaks.length} {chain.breaks.length === 1 ? 'break' : 'breaks'} on this chain
              </strong>{' '}
              — {[...new Set(chain.breaks.map((row) => BREAK_LABELS[row.kind]))].join(', ')}. Across the estate,{' '}
              {estate.brokenChains(CURRENT_PERIOD).length} of the {estate.consumers(CURRENT_PERIOD).length} consumers have a chain with at least one break
              in it. A percentage would be a figure nobody can act on; the list below names them.
            </>
          )}
        </p>
      </header>

      {controls}

      {chain.origin !== null && (
        <Chain view={view} onChange={onChange} chain={chain} showMissing={view.missing === true} />
      )}

      {view.missing === true && chain.breaks.length > 0 && (
        <section className="lineage__breaks" aria-label="What is missing on this chain">
          <h2 className="lineage__breaks-title">What is missing</h2>
          <ul className="callout__list">
            {chain.breaks.map((row) => (
              <li key={`${row.kind}:${row.nodeId}`} data-testid="break">
                <strong>{row.label}</strong> — {row.says}
              </li>
            ))}
          </ul>
          <p className="callout__requires">
            <span>Requires · </span>
            <CapabilityName
              capabilityId={capabilityById('lineage-qa').id}
              name={capabilityById('lineage-qa').name}
            />
            <ToBuild />
          </p>
        </section>
      )}

      <Reconciliation view={view} anchor={anchor} />
    </section>
  )
}

/** The drawing, and the same chain underneath it as text. */
function Chain({
  view,
  onChange,
  chain,
  showMissing,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
  chain: LineageWalk
  showMissing: boolean
}) {
  const brokenAt = new Map(chain.breaks.map((row) => [row.nodeId, row]))

  const nodes: GraphNode[] = chain.steps.map((step) => {
    const broken = showMissing ? brokenAt.get(step.node.id) : undefined

    return {
      id: step.node.id,
      label: step.node.label,
      sub: step.node.sub,
      lane: step.node.lane,
      broken: broken !== undefined,
      breakSays: broken?.says,
      openable: OPENABLE.has(step.node.kind),
    }
  })

  const edges: GraphEdge[] = chain.edges.map((edge) => ({
    from: edge.from,
    to: edge.to,
    says: edge.says,
    missing: showMissing && edge.broken,
  }))

  /*
    THE EDGES THE ESTATE DOES NOT HOLD.

    A consumer that asked for this datum and has no data set built for it still
    gets the figure — somebody sends it an extract — and nothing anywhere
    records that path. So it is drawn, dashed, from the product the extract is
    taken out of, and only when the reader has asked to see what is missing.
    Every one of these is somebody an impact analysis run off the built paths
    alone would fail to warn.
  */
  if (showMissing && chain.takingAnExtract.length > 0) {
    const product = chain.steps.find((step) => step.node.kind === 'data-product')
    const from = product?.node.id ?? chain.steps[0]!.node.id

    for (const useCaseId of chain.takingAnExtract) {
      const id = lineageNodeId('use-case', useCaseId)
      if (!nodes.some((node) => node.id === id)) continue
      edges.push({
        from,
        to: id,
        says: 'It takes an extract. Nothing in this estate records how the figure reaches it, or which version of it arrives.',
        missing: true,
      })
    }
  }

  return (
    <Graph
      label={`The chain for ${chain.origin!.label}`}
      nodes={nodes}
      edges={edges}
      selected={view.selected}
      onSelect={(nodeId) => onChange({ ...view, selected: nodeId })}
      /*
        The chain is the artefact somebody actually forwards — "where did this
        figure come from" is the question an examiner asks — so it leaves as a
        file carrying every step, every relation and every break, named for the
        datum it is anchored on and the month it was walked at.
      */
      exportAs={{ what: `Chain for ${chain.origin!.label}`, period: CURRENT_PERIOD }}
      caption={
        <>
          Four lanes, one per block, in the order the nav puts them. A dashed line is a relation this estate does not
          hold; a solid one is a relation it does.{' '}
          {chain.direction === 'downstream' && chain.consumers.length + chain.takingAnExtract.length > 0 && (
            <>
              <strong>{chain.consumers.length}</strong> of the consumers downstream of this are reached by a data set
              built for them, and <strong>{chain.takingAnExtract.length}</strong> by an extract nobody models.
            </>
          )}
        </>
      }
    />
  )
}

/**
 * WHERE TWO REPORTS ON THIS TERM STOP AGREEING.
 *
 * The full answer to the conflict the very first screen shows, and it belongs
 * at the end of a chain rather than beside a definition: the point of walking
 * both chains is to be able to say the data underneath them is the same data,
 * so what separates the two figures is upstream of every register.
 */
function Reconciliation({ view, anchor }: { view: ViewState; anchor: string }) {
  const estate = useEstate()
  const { kind, modelId } = parseLineageNodeId(anchor)
  if (kind !== 'attribute') return null

  const attribute = attributes.some((candidate) => candidate.id === modelId) ? attributeById(modelId) : null
  if (attribute === null || attribute.orphan) return null

  const rows = estate.reconciliationsFor(attribute.termId, CURRENT_PERIOD)
  if (rows.length === 0) return null

  const reconciliation = capabilityById('reconciliation-explanation')

  return (
    <section className="lineage__reconciliation" aria-label="Where two reports on this term stop agreeing">
      <h2 className="lineage__breaks-title">Where two reports on this term stop agreeing</h2>
      <p className="lineage__note">
        {rows.length} {rows.length === 1 ? 'pair' : 'pairs'} of consumers of{' '}
        <strong>{termById(attribute.termId).name}</strong> produce figures that will not tie as at{' '}
        {periodLabel(CURRENT_PERIOD)}. Each row names the point they part company — which is the difference between a
        conversation about the lexicon and an afternoon of arithmetic.
      </p>
      <table className="minitable" aria-label="Where two reports part company">
        <thead>
          <tr>
            <th scope="col">Between</th>
            <th scope="col">They part at</th>
            <th scope="col">Which is</th>
            <th scope="col">Since</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const first = row.divergences[0]!

            return (
              <tr key={`${row.left.useCaseId}|${row.right.useCaseId}`} data-testid="divergence">
                <td>
                  {row.left.useCaseName}
                  <span className="table__sub">and {row.right.useCaseName}</span>
                </td>
                <td>
                  {first.where}
                  <span className="table__sub">
                    {row.shared.length} nodes of chain in common, {row.left.sourceIds.length} registers each
                  </span>
                </td>
                <td>{first.says}</td>
                <td>{row.since === null ? <span className="table__none">undated</span> : periodLabel(row.since)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="callout__requires">
        <span>Requires · </span>
        <CapabilityName capabilityId={reconciliation.id} name={reconciliation.name} />
        <ToBuild />
      </p>
    </section>
  )
}
