import type { BlockId } from './types'

/**
 * The four blocks, in one place, because the nav and the screen behind it
 * must never be able to disagree. They did: the nav marked Sourcing as the
 * current page while the heading below it read "Requirements & Definitions",
 * which tells a visitor with no guide that either the nav or the screen is
 * lying and gives them no way to tell which.
 *
 * A block is a capability with an addressable owner rather than a department,
 * so the label names the work and the question names what the block answers.
 * The question is the block's subtitle from the design: what we need and what
 * it means · where it comes from · how it gets built and delivered · can we
 * trust it, and can we prove it.
 *
 * `holds` is what the block contains. It is written in the present tense of the
 * model rather than as a promise — which was what let a block say what was
 * coming without claiming any of it was there. All four have screens now, so
 * `built` is true four times over and the flag has stopped distinguishing
 * anything. It stays because the next block added to this environment will
 * arrive without a screen for a while, and a nav that could not say so is the
 * nav disagreeing with the screen again.
 */

/**
 * A place inside a block.
 *
 * A tab exists where one block holds two populations that answer genuinely
 * different questions — Sourcing holds *where does this originate* and *who
 * sends it to us*, and those are a register and a legal entity, with different
 * columns, different counts and different drawers. Two blocks would put a wall
 * between two halves of one answer; one muddled list would put a register and
 * a delivering entity in the same table with half the columns empty in every
 * row.
 *
 * They live here rather than in the view because the URL has to validate one,
 * and a tab the URL accepted but no screen drew would be the nav disagreeing
 * with the screen in a new place.
 */
export interface BlockTab {
  id: string
  label: string
}

export interface Block {
  id: BlockId
  label: string
  question: string
  holds: string
  /** Whether there is a screen behind it. Three of the four today. */
  built: boolean
  /**
   * The tabs inside it, first one being the default. Empty where the block is
   * a single list, which is most of them.
   */
  tabs: readonly BlockTab[]
}

export const blocks: readonly Block[] = [
  {
    id: 'requirements',
    label: 'Requirements & Definitions',
    question: 'what we need, and what it means',
    holds: 'the requirements every consumer raised, the attributes they resolve to, the lexicon terms behind them and the definitions each consumer applies',
    built: true,
    tabs: [],
  },
  {
    id: 'sourcing',
    label: 'Sourcing',
    question: 'where it comes from',
    holds: 'the authoritative sources, the six delivering entities, their delivery agreements, and what actually arrived each month',
    built: true,
    tabs: [
      { id: 'sources', label: 'Sources' },
      { id: 'entities', label: 'Delivering entities' },
    ],
  },
  {
    id: 'integration',
    label: 'Integration & Products',
    question: 'how it gets built and delivered',
    holds: 'the data products, the consumer data sets drawn from them, the transformation steps between — documented or not — and the monthly rebuilds',
    built: true,
    tabs: [
      { id: 'products', label: 'Products' },
      /*
        Named for what it holds rather than for a month somebody picked
        elsewhere. It read "This period" while a switch in the top bar decided
        which period that was; there is no such switch, and a tab whose name
        points at a control that no longer exists is the nav describing a
        product that is not there. The tab asks its own month now, in its own
        words, directly under this label.
      */
      { id: 'period', label: 'Rebuilds' },
    ],
  },
  {
    id: 'quality',
    label: 'Quality, Controls & Lineage',
    question: 'can we trust it, and can we prove it',
    holds: 'the data quality rules and their runs, the critical data elements, the controls over them, the evidence packs, and the lineage that connects all of it back to a source',
    built: true,
    /*
      Three populations and three questions, which is one more than either of
      the other tabbed blocks needs. The catalogue is a list of rules; the
      month is a list of runs against six books; the coverage is a list of
      critical elements and what stands over them. Put in one table they would
      share four columns out of eleven, and the finding each one carries would
      be buried in the other two.
    */
    tabs: [
      { id: 'rules', label: 'Rules' },
      /* Named for what it holds, under the rule above. */
      { id: 'period', label: 'Checks run' },
      { id: 'coverage', label: 'Coverage' },
      /*
        The fourth is not a fourth population: it is the same estate read as
        edges rather than as rows. It sits in this block because the block is
        named for it, because a chain is what an examiner asks for first, and
        because the answer to "can we prove it" is a chain or it is nothing.
      */
      { id: 'lineage', label: 'Lineage' },
    ],
  },
]

export function blockById(id: BlockId): Block {
  const block = blocks.find((candidate) => candidate.id === id)
  if (!block) throw new Error(`Unknown block: ${id}`)
  return block
}

/**
 * The blocks that have a screen behind them — all four of them now.
 *
 * WHERE `BUILT_BLOCK` WENT. A constant here named the one block a visitor
 * could always be sent to, and exactly one screen used it: the placeholder
 * that stood where an unbuilt block should have been, offering a way out of a
 * dead end. There are no dead ends left, so the placeholder is gone and the
 * constant with it — a "block you can always be sent to" in an environment
 * where every block has a screen is a distinction that has stopped
 * distinguishing anything, and leaving it would have quietly implied the other
 * three were still somewhere you could get stuck.
 *
 * Two screens still say how far the environment has got — the investment list,
 * and the drawer of any capability no place has declared yet — and both read
 * this rather than filtering the list themselves. Now that it answers four,
 * both had to stop saying that a capability at zero is a screen nobody has
 * built: it is not any more, and saying so would be the environment claiming
 * an excuse it no longer has.
 */
export function builtBlocks(): Block[] {
  return blocks.filter((block) => block.built)
}

/** The tabs of a block, or none where the destination is not a block at all. */
export function tabsFor(destination: string): readonly BlockTab[] {
  return blocks.find((candidate) => candidate.id === destination)?.tabs ?? []
}

/**
 * Whether this destination has this tab.
 *
 * The URL is typed, truncated and forwarded, so a tab it names has to be
 * checked against the block it names — otherwise `#/sourcing?tab=nonsense`
 * would draw the default tab under an address claiming otherwise, which is the
 * same silent substitution the unknown-selection notice exists to prevent one
 * level up.
 */
export function isBlockTab(destination: string, tab: string): boolean {
  return tabsFor(destination).some((candidate) => candidate.id === tab)
}

/** The tab a block opens on when the URL names none. Null where a block has no tabs. */
export function defaultTab(destination: string): string | null {
  return tabsFor(destination)[0]?.id ?? null
}
