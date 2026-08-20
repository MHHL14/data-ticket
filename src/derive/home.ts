import { periodLabel, type Period } from '../model/periods'
import type { Block } from '../model/blocks'
import { blocks } from '../model/blocks'
import { type Action, actionsForBlock } from '../model/actions'
import type { Estate } from './withSession'
import { sourcesAsAt } from '../model/sources'
import { dataProductsAsAt } from '../model/dataProducts'
import { rulesAsAt } from '../model/dqRules'
import { deliversIn, entities } from '../model/entities'

/**
 * WHAT THE FRONT DOOR SAYS ABOUT EACH BLOCK.
 *
 * Three things, in the order a person reads them: how big it is, what is wrong
 * with it, and what you can do about that. Everything here is counted through
 * the estate handed in — which is the estate as *this* visitor has left it, so
 * a term they approved two screens ago is one fewer waiting here — and nothing
 * is stored.
 *
 * **Counted at a period that the screen then names.** The dashboard has no
 * period control and does not want one: it says how the estate stands, and how
 * it stands is a fact about the latest close. But a figure with no month on it
 * is a figure nobody can date, so the period travels with the tiles and the
 * screen prints it in the sentence. See `HomeView`.
 *
 * **Attention is a list that can legitimately be empty.** At the opening of
 * the record there are no data products, so nothing about them can be wrong.
 * An empty list is the answer in that case rather than a slot showing zero,
 * and the screen says so in words — a dashboard that draws an empty box has
 * told the reader nothing about whether it looked.
 */

export interface TileFigure {
  id: string
  count: number
  /** What the number is of, in the plural, so the tile reads as a sentence. */
  of: string
}

export interface TileAttention {
  id: string
  count: number
  /** What is wrong, in words, with the count already in the sentence. */
  says: string
}

export interface HomeTile {
  block: Block
  figures: TileFigure[]
  attention: TileAttention[]
  actions: Action[]
}

/** Kept off the list where there is nothing to attend to, rather than shown as nought. */
function attend(id: string, count: number, says: (count: number) => string): TileAttention[] {
  return count > 0 ? [{ id, count, says: says(count) }] : []
}

function requirementsTile(estate: Estate, period: Period): HomeTile {
  const waiting = estate.termsAwaitingApproval(period).length
  const conflicts = estate.conflictCount(period)
  const unrequested = estate.unrequestedAttributeCount(period)

  return {
    block: blocks[0]!,
    figures: [
      { id: 'requirements', count: estate.requirementTotal(period), of: 'requirements raised' },
      { id: 'attributes', count: estate.requestedAttributeCount(period), of: 'attributes they resolve to' },
      { id: 'terms', count: estate.termTotalAsAt(period), of: 'lexicon terms in force' },
    ],
    attention: [
      ...attend('conflicts', conflicts, (count) =>
        `${count} ${count === 1 ? 'term is' : 'terms are'} read by a consumer in a way that departs from the agreed definition`,
      ),
      ...attend('waiting', waiting, (count) =>
        `${count} ${count === 1 ? 'term sits' : 'terms sit'} in the approval queue, waiting on somebody`,
      ),
      ...attend('unrequested', unrequested, (count) =>
        `${count} attributes are sourced, stored and rebuilt every month, and asked for by nobody`,
      ),
    ],
    actions: actionsForBlock('requirements'),
  }
}

function sourcingTile(estate: Estate, period: Period): HomeTile {
  const standing = sourcesAsAt(period)
  const live = entities.filter((entity) => deliversIn(entity, period))
  const contested = estate.contestedSources(period).length
  const below = estate.entitiesBelowStandard(period).length
  const late = live.filter((entity) => (estate.timelinessFor(entity.id, period)?.daysLate ?? 0) > 0).length
  const drifting = estate.driftingAgreementCount(period)

  return {
    block: blocks[1]!,
    figures: [
      { id: 'registers', count: standing.filter((source) => source.authoritative).length, of: 'registers of record' },
      { id: 'entities', count: live.length, of: 'entities delivering' },
      { id: 'unsourced', count: estate.sourcingGapCount(), of: 'attributes with no source registered' },
    ],
    attention: [
      ...attend('contested', contested, (count) =>
        `${count} ${count === 1 ? 'register is' : 'registers are'} contested — two candidates claim to be where the datum is established`,
      ),
      ...attend('late', late, (count) =>
        `${count} ${count === 1 ? 'entity arrived' : 'entities arrived'} in ${periodLabel(period)} after the deadline ${count === 1 ? 'its agreement sets' : 'their agreements set'}`,
      ),
      ...attend('below', below, (count) =>
        `${count} ${count === 1 ? 'entity is delivering' : 'entities are delivering'} less than ${count === 1 ? 'it' : 'they'} signed up to`,
      ),
      ...attend('drifting', drifting, (count) =>
        `${count} delivery ${count === 1 ? 'agreement has' : 'agreements have'} drifted from what actually arrives`,
      ),
    ],
    actions: actionsForBlock('sourcing'),
  }
}

function integrationTile(estate: Estate, period: Period): HomeTile {
  const standing = dataProductsAsAt(period)
  const broken = estate.chainsNotDocumented(period).length
  const orphaned = estate.productsFeedingNoDataSet(period).length
  const afterTheClose = estate.runsAfterTheClose(period).length

  return {
    block: blocks[2]!,
    figures: [
      { id: 'products', count: standing.filter((product) => product.kind === 'product').length, of: 'data products' },
      {
        id: 'sets',
        count: standing.filter((product) => product.kind === 'consumer-data-set').length,
        of: 'consumer data sets drawn from them',
      },
      { id: 'served', count: estate.consumersWithADataSet(period).length, of: 'consumers served by a data set' },
    ],
    attention: [
      ...attend('broken', broken, (count) =>
        `${count} ${count === 1 ? 'chain cannot' : 'chains cannot'} be read end to end — a step in ${count === 1 ? 'it' : 'each'} is written down nowhere`,
      ),
      ...attend('orphaned', orphaned, (count) =>
        `${count} ${count === 1 ? 'product feeds' : 'products feed'} no data set at all`,
      ),
      ...attend('after-the-close', afterTheClose, (count) =>
        `${count} ${count === 1 ? 'rebuild' : 'rebuilds'} in ${periodLabel(period)} finished after the close ${count === 1 ? 'it was' : 'they were'} meant to serve`,
      ),
    ],
    actions: actionsForBlock('integration'),
  }
}

function qualityTile(estate: Estate, period: Period): HomeTile {
  const quality = estate.qualityAsAt(period)
  const deviations = estate.openDeviations(period).length
  const uncovered = estate.uncoveredAsAt(period).length
  const broken = estate.brokenChains(period).length

  return {
    block: blocks[3]!,
    figures: [
      { id: 'rules', count: rulesAsAt(period).length, of: 'quality rules in force' },
      /*
        The two figures on this screen that belong to a month rather than to
        the estate, so both name the month. Everything else on a tile is a
        state — what stands, what is registered, what is in force — and states
        take their date from the sentence at the top of the screen.
      */
      { id: 'checked', count: quality.checked, of: `checks ran in ${periodLabel(period)}` },
      { id: 'passed', count: quality.passed, of: 'of them passed' },
    ],
    attention: [
      ...attend('deviations', deviations, (count) =>
        `${count} ${count === 1 ? 'check deviated' : 'checks deviated'} in ${periodLabel(period)} and ${count === 1 ? 'is' : 'are'} still open`,
      ),
      ...attend('uncovered', uncovered, (count) =>
        `${count} critical data ${count === 1 ? 'element has' : 'elements have'} no control standing over ${count === 1 ? 'it' : 'them'}`,
      ),
      ...attend('broken-chains', broken, (count) =>
        `${count} ${count === 1 ? 'consumer has' : 'consumers have'} a chain with at least one break in it`,
      ),
    ],
    actions: actionsForBlock('quality'),
  }
}

/**
 * The four, in the order the blocks are in — which is the order of the
 * question they answer: what we need, where it comes from, how it gets built,
 * whether we can trust it. A dashboard that reordered them by how much was
 * wrong would put the estate's shape at the mercy of a month's figures.
 */
export function homeTiles(estate: Estate, period: Period): HomeTile[] {
  return [
    requirementsTile(estate, period),
    sourcingTile(estate, period),
    integrationTile(estate, period),
    qualityTile(estate, period),
  ]
}
