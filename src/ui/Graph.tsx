import type { ReactNode } from 'react'
import type { BlockId } from '../model/types'
import { blocks } from '../model/blocks'
import { toCsv } from './csv'
import { ExportCsv } from './ExportCsv'

/**
 * A CANVAS FOR ONE CHAIN, IN FOUR LANES.
 *
 * The lanes are the four blocks, in the order the nav puts them, because that
 * is the only ordering in this environment a reader has already learned. A
 * chain that crosses from Sourcing to Integration to Quality is then visible as
 * a crossing rather than as a run of boxes, and the fact that most chains never
 * enter the fourth lane at all is legible without anybody writing it down.
 *
 * **It draws one chain, not an estate.** A dozen nodes is the working size and
 * the layout is deliberately naive: one row per node, in the order the walk
 * found them, so the reading order down the page is the order of the chain and
 * the horizontal position says which block each step belongs to. Laying out the
 * whole graph would need a solver, would produce a hairball nobody can read,
 * and would answer a question nobody asks — you trace a figure, not an estate.
 *
 * **Dashed means the edge is not there.** A solid line is a relation the estate
 * holds. A dashed line is one it does not: an extract that reaches a consumer
 * with nothing modelling how, or a stretch nobody wrote down. The two must
 * never look alike, which is why the dash is paired with a marker on the node
 * and a sentence in the list — a reader who is colour-blind, printing in grey,
 * or looking at a projector three rooms away still gets the distinction.
 *
 * **The picture is not the only copy.** Every node is repeated in an ordered
 * list underneath, carrying the same lane, the same relation and the same
 * break. A graph that only works as a picture excludes anybody using a screen
 * reader, prints as an unlabelled smudge, and cannot be pasted into a document
 * — and this environment's whole argument is that its answers can be forwarded.
 */

export interface GraphNode {
  id: string
  label: string
  /** One quiet line under the name: what kind of thing it is. */
  sub?: string
  lane: BlockId
  /**
   * Whether the chain can be read *through* this node. A break is a property
   * of a place rather than of the drawing, so it is marked on the node, drawn
   * on the edges into it, and stated in the list.
   */
  broken?: boolean
  /** What is wrong here, in a sentence. Only where `broken`. */
  breakSays?: string
  /**
   * Whether this node has something to open. Decided by the caller, because
   * only the caller knows which kinds of object have a drawer — and a node
   * that looked pressable and did nothing would cost more than plain text in a
   * drawing whose whole argument is that every box can be walked into.
   */
  openable?: boolean
}

export interface GraphEdge {
  from: string
  to: string
  /** What the relation says. Carried into the list, never onto the drawing. */
  says: string
  /**
   * True where the estate does not hold this edge at all — the chain is known
   * to reach the far end and nothing records how. Drawn dashed.
   */
  missing?: boolean
}

/* Geometry. Kept here rather than in CSS because the edges are drawn from it:
   a lane width in a stylesheet and a lane width in a path calculation are two
   numbers that will one day disagree, and the disagreement would be invisible
   until a line pointed at the wrong box. */
const LANE_WIDTH = 208
const LANE_GAP = 14
const ROW_HEIGHT = 68
const NODE_HEIGHT = 54
const HEADER_HEIGHT = 26

function laneIndex(lane: BlockId): number {
  return blocks.findIndex((block) => block.id === lane)
}

function position(node: GraphNode, row: number): { x: number; y: number } {
  return { x: laneIndex(node.lane) * (LANE_WIDTH + LANE_GAP), y: HEADER_HEIGHT + row * ROW_HEIGHT }
}

/**
 * THE CHAIN AS A FILE.
 *
 * *Where did this figure come from* is the question an examiner asks and the
 * question a colleague forwards, and its answer is a dozen steps across four
 * blocks. A reader who can see that and not take it away is back to
 * screenshotting a browser window, which is the state this environment exists
 * to replace.
 *
 * Built from the same nodes and edges the picture and the list are built from,
 * in the same walk order, so the three cannot disagree. Every edge into a node
 * is carried, not the first — for the reason the list carries every edge: real
 * chains here fan in, and a file naming one of five arrivals would be a
 * different chain from the one drawn beside it.
 */
function chainCsv(nodes: GraphNode[], edges: GraphEdge[]): string {
  const rowOf = new Map(nodes.map((node, row) => [node.id, row]))

  const rows: string[][] = [['Step', 'Block', 'Name', 'What it is', 'Reached by', 'Not in the estate', 'Broken']]

  nodes.forEach((node, row) => {
    const via = edges.filter(
      (edge) =>
        (edge.to === node.id && (rowOf.get(edge.from) ?? Number.POSITIVE_INFINITY) < row) ||
        (edge.from === node.id && (rowOf.get(edge.to) ?? Number.POSITIVE_INFINITY) < row),
    )

    rows.push([
      String(row + 1),
      blocks[laneIndex(node.lane)]!.label,
      node.label,
      node.sub ?? '',
      via.map((edge) => edge.says).join('\n'),
      via.some((edge) => edge.missing === true) ? 'yes' : '',
      node.broken === true ? (node.breakSays ?? 'yes') : '',
    ])
  })

  return toCsv(rows)
}

export function Graph({
  label,
  nodes,
  edges,
  selected,
  onSelect,
  caption,
  exportAs,
}: {
  /** What the drawing is called to anything not looking at pixels. */
  label: string
  /** In reading order. Row order is this order; the lane decides the column. */
  nodes: GraphNode[]
  edges: GraphEdge[]
  selected?: string | null
  /** Opens the node's own drawer. Only ever called for a node marked openable. */
  onSelect?: (nodeId: string) => void
  caption?: ReactNode
  /**
   * What the file would be called, where the drawing is one somebody would send
   * on. Absent means no export, which is right for a drawing that is an
   * illustration rather than an answer.
   */
  exportAs?: { what: string; period: string }
}) {
  const rowOf = new Map(nodes.map((node, row) => [node.id, row]))
  const width = blocks.length * (LANE_WIDTH + LANE_GAP) - LANE_GAP
  const height = HEADER_HEIGHT + Math.max(nodes.length, 1) * ROW_HEIGHT

  const centre = (nodeId: string): { x: number; y: number } | null => {
    const row = rowOf.get(nodeId)
    const node = nodes.find((candidate) => candidate.id === nodeId)
    if (row === undefined || node === undefined) return null
    const at = position(node, row)
    return { x: at.x + LANE_WIDTH / 2, y: at.y + NODE_HEIGHT / 2 }
  }

  return (
    <div className="graph" data-testid="graph">
      <figure className="graph__figure" aria-label={label} style={{ width, height }}>
        {blocks.map((block, index) => (
          <span
            className="graph__lane"
            key={block.id}
            style={{ left: index * (LANE_WIDTH + LANE_GAP), width: LANE_WIDTH, height }}
          >
            <span className="graph__lane-label">{block.label}</span>
          </span>
        ))}

        {/*
          The lines sit behind the boxes and carry nothing a reader has to
          decode: every relation is written out in the list below, so the
          drawing is free to be a drawing. Hidden from assistive technology
          because the list is the readable copy, and two copies read aloud one
          after the other is worse than one.
        */}
        <svg className="graph__edges" width={width} height={height} aria-hidden="true" focusable="false">
          {edges.map((edge, index) => {
            const from = centre(edge.from)
            const to = centre(edge.to)
            if (from === null || to === null) return null

            const bend = Math.max(18, Math.abs(to.y - from.y) / 2)

            return (
              <path
                className={edge.missing ? 'graph__edge graph__edge--missing' : 'graph__edge'}
                key={`${edge.from}->${edge.to}:${index}`}
                d={`M ${from.x} ${from.y} C ${from.x} ${from.y + bend}, ${to.x} ${to.y - bend}, ${to.x} ${to.y}`}
              />
            )
          })}
        </svg>

        {nodes.map((node, row) => {
          const at = position(node, row)
          const style = { left: at.x, top: at.y, width: LANE_WIDTH, height: NODE_HEIGHT }
          const className = [
            'graph__node',
            node.broken ? 'graph__node--broken' : '',
            selected === node.id ? 'graph__node--on' : '',
          ]
            .filter(Boolean)
            .join(' ')

          const inside = (
            <>
              <span className="graph__node-label">{node.label}</span>
              {node.sub !== undefined && <span className="graph__node-sub">{node.sub}</span>}
            </>
          )

          return onSelect === undefined || node.openable !== true ? (
            <span className={className} key={node.id} style={style} data-testid="graph-node">
              {inside}
            </span>
          ) : (
            <button
              className={`${className} graph__node--link`}
              key={node.id}
              type="button"
              style={style}
              data-testid="graph-node"
              data-node={node.id}
              onClick={() => onSelect(node.id)}
            >
              {inside}
            </button>
          )
        })}
      </figure>

      {caption !== undefined && <p className="graph__caption">{caption}</p>}

      {/*
        The chain as a file. Through the same control every table uses, so it
        builds when the pointer arrives rather than on every redraw, and so a
        click that never hovered first still downloads something — which is the
        bug this had of its own before the two were one component.
      */}
      {exportAs !== undefined && nodes.length > 0 && (
        <ExportCsv
          build={() => chainCsv(nodes, edges)}
          what={exportAs.what}
          period={exportAs.period}
          rows={nodes.length}
          label="Export this chain"
        />
      )}

      {/*
        THE SAME CHAIN, AS TEXT. Not a fallback and not a summary: the same
        nodes, in the same order, each carrying the lane it sits in, the
        relation that reached it and whatever is broken about it. This is what
        prints, what a screen reader reads, and what somebody pastes into a
        mail — which for most of the people this gets forwarded to is the only
        copy they will ever see.
      */}
      <ol className="graph__list" aria-label={`${label} — the same chain as a list`}>
        {nodes.map((node, row) => {
          /*
            THE RELATIONS THAT GOT HERE — ALL OF THEM.

            Every edge touching this node whose other end is already behind us
            in the reading order. Not "the edge pointing at it": a walk upstream
            traverses every edge backwards, so the origin has edges aimed at it
            and arrived through none of them, and taking the direction on trust
            would give the first box a relation it did not arrive through.

            And not *the first* such edge, which is what this was. Every real
            chain in this estate fans in — five entities into one register, four
            registers into one product — so the drawing showed five lines
            arriving while the list named one, and a reader who could only use
            the list had no way to know the other four were there. A list that
            carries less than the picture beside it is not an alternative to the
            picture; it is a summary of it, which is the thing this file's own
            header says it must not be.
          */
          const via = edges.filter(
            (edge) =>
              (edge.to === node.id && (rowOf.get(edge.from) ?? Number.POSITIVE_INFINITY) < row) ||
              (edge.from === node.id && (rowOf.get(edge.to) ?? Number.POSITIVE_INFINITY) < row),
          )

          return (
            <li className="graph__list-item" key={node.id} data-testid="graph-step">
              <span className="graph__list-lane">{blocks[laneIndex(node.lane)]!.label}</span>
              <span className="graph__list-label">{node.label}</span>
              {node.sub !== undefined && <span className="graph__list-sub">{node.sub}</span>}
              {via.map((edge, index) => (
                <span className="graph__list-via" key={`${edge.from}->${edge.to}:${index}`}>
                  {edge.missing ? 'Nothing in the estate records this step · ' : ''}
                  {edge.says}
                </span>
              ))}
              {node.broken === true && node.breakSays !== undefined && (
                <span className="graph__list-break" data-testid="graph-break">
                  {node.breakSays}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
