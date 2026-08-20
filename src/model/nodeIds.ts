/**
 * THE NAMING GRAMMAR FOR EVERY OBJECT IN THE ESTATE, IN ONE PLACE.
 *
 * A node id — `attribute:days-past-due`, `rule:days-past-due:r1` — is not a
 * derivation. It counts nothing, it reads nothing, and no decision anybody
 * takes can change what one says. It is the one string that names an object
 * of any of the twelve kinds, and it is what the URL carries when a visitor
 * sends a chain to a colleague.
 *
 * It lives here, in the model, rather than beside the graph that draws with
 * it, for exactly that reason. Every screen reads its *figures* through the
 * session layer, so that a decision cannot move a number on one screen and
 * leave it standing on another — and a rule with exceptions in it is not a
 * rule anybody keeps. Keeping an id grammar out of the derivations is what
 * lets that rule have none: the router parses an id without reaching for a
 * counted function, because parsing an id was never counting anything.
 *
 * `derive/lineage.ts` re-exports both, so the graph's own callers are
 * unaffected by where they are defined.
 */

export type LineageNodeKind =
  | 'term'
  | 'attribute'
  | 'use-case'
  | 'delivery'
  | 'entity'
  | 'source'
  | 'transformation'
  | 'data-product'
  | 'rule'
  | 'run'
  | 'control'
  | 'evidence'

export function lineageNodeId(kind: LineageNodeKind, modelId: string): string {
  return `${kind}:${modelId}`
}

/**
 * Split on the first colon and no others. Rule, control, run and evidence ids
 * carry colons of their own — `days-past-due:r1` — and a split on every colon
 * would hand back a model id the model has never heard of.
 */
export function parseLineageNodeId(id: string): { kind: LineageNodeKind; modelId: string } {
  const at = id.indexOf(':')
  return { kind: id.slice(0, at) as LineageNodeKind, modelId: id.slice(at + 1) }
}
