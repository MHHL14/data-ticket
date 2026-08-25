import type { BlockId, TermStatus, TriggerId } from '../model/types'
import { CLOSING_ID, type ClosingId, type EntranceId, type UnderneathId } from '../model/destinations'
import { termsAwaitingApproval } from '../model/proposals'
import { capabilitiesToBuild } from '../model/capabilities'
import { agents } from '../model/agents'
import { situations } from '../model/situations'
import { initiatives } from '../model/initiatives'
import { requirementsAsAt } from '../model/requirements'
import { attributeById } from '../model/attributes'
import { approvedAsAt, termById, terms, type TermOverlay } from '../model/terms'
import { deliversIn, entities } from '../model/entities'
import { dataProductsAsAt } from '../model/dataProducts'
import { rulesAsAt } from '../model/dqRules'
import type { Period } from '../model/periods'

/**
 * Every figure below is counted, never stored. There are two splits here,
 * not one, and they answer different questions.
 *
 * termCountsByStatus() counts the lexicon itself: each term once, regardless
 * of how often anyone asks for it. This is the 50/30/20 shape the tail in
 * terms.ts was generated to — a design target, not a number on the screen,
 * but one this function happens to reproduce closely because that is what
 * it was built from.
 *
 * requirementCountsByStatus() counts demand: every one of the 558
 * requirements, weighted by how often each term gets requested. These two
 * numbers diverge, and the divergence is not noise — the most-requested
 * attributes (default status, PD, LGD, collateral value, exposure at
 * default, the SME indicator) are almost all derived concepts, so weighting
 * by request pulls the split away from the lexicon's per-term shape and
 * toward needs-derivation. That is a real property of demand on this
 * estate, not an artefact of counting it wrong.
 *
 * Neither function reads off a total anyone wrote down in advance: if a
 * term's status ever changes, both counts move with it, automatically,
 * because nothing here is recorded twice.
 */

export function requirementCountsByStatus(period: Period): Record<TermStatus, number> {
  const counts: Record<TermStatus, number> = { 'in-lexicon': 0, 'needs-derivation': 0, 'new-term': 0 }

  for (const requirement of requirementsAsAt(period)) {
    const attribute = attributeById(requirement.attributeId)
    counts[termById(attribute.termId).status] += 1
  }

  return counts
}

/**
 * The requirements raised as at the period, not the register's final size.
 * This returned requirements.length and so stood at 558 in every one of the
 * 54 periods, which made the block count in the nav the one figure the period
 * switch could not move.
 */
export function requirementTotal(period: Period): number {
  return requirementsAsAt(period).length
}

/** The lexicon split: how the terms themselves divide, each counted once. */
export function termCountsByStatus(): Record<TermStatus, number> {
  const counts: Record<TermStatus, number> = { 'in-lexicon': 0, 'needs-derivation': 0, 'new-term': 0 }

  for (const term of terms) {
    counts[term.status] += 1
  }

  return counts
}

export function termTotal(): number {
  return terms.length
}

/**
 * The terms actually in force as at the period, which is not the size of the
 * lexicon and must not be printed as though it were.
 *
 * "0 of the 192 terms in the lexicon are read differently as at Jan 2022" was
 * false at both ends of the fraction once the lexicon stopped starting from
 * zero: 192 is what the lexicon reaches by June 2026, and in January 2022 it
 * held 151. Every other figure on that screen is as at the chosen period, and
 * a denominator that is not makes the whole ratio a claim about a different
 * month than its own numerator.
 */
export function termTotalAsAt(period: Period, overlay?: TermOverlay): number {
  return terms.filter((term) => approvedAsAt(term, period, overlay)).length
}

/**
 * The number a block is headed with — on its dashboard tile and on the block
 * screen itself — or null when there is nothing to count yet.
 *
 * Integration & Products carried a hardcoded 14 here once, flagged in a
 * comment as stated rather than counted, and then a null while the block had
 * no model behind it — because a figure a visitor cannot check, on a page that
 * cannot account for it, is exactly what costs the other two hundred their
 * credibility. It is a count again now, and it is the same fourteen: eleven
 * data products and three consumer data sets. The difference is that this one
 * moves with the period and the screen behind it lists every row it counts.
 *
 * All four are counted from the model, and each one is a figure the screen
 * behind it can account for by listing the rows: the requirements raised, the
 * entities that deliver, the products standing, and the quality rules in force
 * at the chosen period.
 *
 * ALL FOUR MOVE WITH THE PERIOD, AND SOURCING DID NOT. It answered
 * `entities.length` in all 54 months while the screen it leads to showed two
 * rows in January 2022 and a caption reading "2 of the 6 entities were
 * delivering as at Jan 2022". A figure that disagrees with its own screen is
 * the contradiction this environment cannot afford, and it was caught while
 * these four were printed in the nav. They are not any more — the two ways in
 * took that place — but the tile and the block screen still print them, so the
 * rule is unchanged and only the wall it hung on has moved. It counts the
 * entities delivering as at the period now, which is exactly the population
 * the table behind it lists: an entity that had not onboarded has no row
 * there, so it has no place in the count either.
 *
 * The return type keeps its null. Nothing answers null today, and the moment a
 * block does the nav has to show a dash rather than a zero — a block with
 * nothing to count and a block whose count happens to be nought are different
 * statements, and this environment has already paid for confusing that pair
 * once at the delivery level.
 */
export function blockCount(blockId: BlockId, period: Period): number | null {
  switch (blockId) {
    case 'requirements':
      return requirementTotal(period)
    case 'sourcing':
      return entities.filter((entity) => deliversIn(entity, period)).length
    case 'integration':
      return dataProductsAsAt(period).length
    /*
      THE ONE FIGURE THAT MOVED WHEN THE BLOCK GOT A SCREEN, AND WHY IT HAD TO.

      This counted the definition conflicts open at the period, which was the
      only thing in the block the model could count while the block had no
      screen. It has one now, and the rule every other entry here follows is
      that a nav figure is a population the screen behind it lists: the block
      opens on its rule catalogue, so the number beside it is the rules in
      force at the period, and a visitor can count the rows. The conflicts are
      still counted — the requirements block prints them, and the lineage tab
      reconciles them — but a nav figure a screen cannot account for is exactly
      what costs the counted ones their credibility.
    */
    case 'quality':
      return rulesAsAt(period).length
  }
}

/**
 * The same for the three destinations underneath, under the same rule: a
 * number only where the screen behind it can account for it.
 *
 * To be built counts the capabilities still to build, which is the figure that
 * screen is entirely about. Initiatives counts the initiatives, one per row.
 *
 * Architecture counts nothing, and that is not an omission. The screen behind
 * it is a drawing rather than a list — bands, registers on them, capabilities
 * attached — so there is no single population a figure in the nav could be
 * counting. Every candidate figure would be an answer to a question nobody
 * asked, and a number a visitor cannot check on the screen it points at is
 * exactly what costs the counted ones their credibility. A dash, and the
 * screen speaks for itself.
 *
 * None of these move with the period. The estate has a history; what has not
 * been built yet does not.
 */
export function underneathCount(id: UnderneathId): number | null {
  switch (id) {
    case 'to-be-built':
      return capabilitiesToBuild().length
    case 'architecture':
      return null
    case 'initiatives':
      return initiatives.length
  }
}

/**
 * THE TWO FIGURES BESIDE THE TWO ENTRANCES.
 *
 * Eight and twelve — the two numbers this way in is described by, in the spec,
 * in the nav and on the two screens behind it. Counted here rather than
 * written down anywhere, under the rule every other figure in this file lives
 * by: the day a ninth situation is declared the nav has to say nine without
 * anybody editing it, because a figure the screen behind it cannot account for
 * is what costs every counted number in this environment its credibility.
 *
 * Neither moves with the period and neither moves with a decision. What a
 * department could do, and which agents would do it, is not a reading of a
 * month.
 *
 * Never null, unlike the blocks and the three underneath: both screens are
 * lists, and both list exactly the population counted here.
 */
export function entranceCount(id: EntranceId): number {
  switch (id) {
    case 'situations':
      return situations.length
    case 'agents':
      return agents().length
  }
}

/**
 * WHAT EACH OF THOSE FIGURES IS A COUNT OF, IN ONE WORD OR TWO.
 *
 * Here rather than beside the labels, because it has to move with the
 * arithmetic above it and nowhere else: the sourcing figure was the entities
 * once and could be the registers tomorrow, and a noun kept next to the label
 * would go on saying the old thing while the number said the new one.
 *
 * It exists because the nav prints bare numbers — 8, 12, 19, 4 and the
 * visitor's own — each counting a different population, and nothing beside
 * them says which. The two at the top are the sharpest case: eight and twelve
 * sit one above the other and both are about agents, so read cold they look
 * like one population counted two ways, which is the one thing this
 * environment cannot be caught doing. It is not read aloud on the screen — the
 * nav was cut back to labels and figures deliberately — but it names the
 * population for anybody who hovers, and for everybody reading with a screen
 * reader, who otherwise hears "All agents, 12" directly under "Start from a
 * situation, 8" and has nothing to tell the two apart.
 *
 * The four blocks are still named here although the nav no longer lists them.
 * Their figures are still counted — `blockCount` above is untouched and the
 * estate still offers it — they are simply not printed in the chrome any more.
 * A noun deleted the moment its label left the nav would have to be reinvented
 * by whoever prints one of those figures next, and it would be reinvented
 * differently, which is the drift this function exists to prevent.
 */
export function countsWhat(id: BlockId | UnderneathId | ClosingId | EntranceId): string | null {
  switch (id) {
    case 'requirements':
      return 'requirements raised'
    case 'sourcing':
      return 'entities delivering'
    /*
      Both kinds, because `blockCount` counts both — eleven data products and
      three consumer data sets. Calling the fourteen "data products" here would
      have put a wrong noun on a right number, which is worse than no noun:
      the dashboard tile heads the same block with *11 data products*, and a
      reader comparing the two would find the environment apparently counting
      one thing twice and getting a different answer.
    */
    case 'integration':
      return 'data products and consumer data sets'
    case 'quality':
      return 'quality rules in force'
    case 'to-be-built':
      return 'capabilities still to build'
    case 'initiatives':
      return 'initiatives'
    /*
      The visitor's own, and the only figure here that starts at nought for
      everybody. It is counted in `SideNav` rather than by either function
      above, because it is a reading of the person and not of the estate.
    */
    case CLOSING_ID:
      return 'decisions you have taken'
    /* The drawing has no single population to count; see `underneathCount`. */
    case 'architecture':
      return null
    /*
      THE TWO NOUNS THAT SAY WHAT THE TWO ENTRANCES ARE STRUCTURALLY.

      *Eight* and *twelve* sit one above the other in the nav, and read cold
      they look like two counts of the same thing — twelve agents, and eight of
      something that is also agents. The nouns are where the difference gets
      said: one door offers chains of agents working in turn, the other offers
      an agent by itself. A reader who cannot see the screen hears the
      distinction the design is built on rather than two numbers.
    */
    case 'situations':
      return 'situations, each a chain of agents working in turn'
    case 'agents':
      return 'agents you can run on their own'
  }
}

/**
 * The same for the ways in, under the same rule: a number only where the
 * screen behind it lists the population it counts.
 *
 * Explore counts the terms sitting in the approval queue at the period, which
 * is exactly what that screen puts in front of a visitor who has not asked
 * anything yet — one proposal per row, each with three buttons on it. It is
 * the one figure in the nav a visitor can move themselves: approve a term and
 * it falls by one, here and on every screen that reads the queue, which is
 * what tells them the decision landed rather than lit up.
 */
export function wayInCount(id: TriggerId, period: Period, overlay?: TermOverlay): number | null {
  switch (id) {
    case 'explore':
      return termsAwaitingApproval(period, overlay).length
    /*
      The other three have no screen yet, so they are not in the nav to be
      counted. A figure beside a destination that draws nothing would be the
      environment counting a room nobody can walk into.
    */
    default:
      return null
  }
}
