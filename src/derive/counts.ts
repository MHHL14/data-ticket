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
 * these four were printed down the left of every screen. It counts the
 * entities delivering as at the period now, which is exactly the population
 * the table behind it lists: an entity that had not onboarded has no row
 * there, so it has no place in the count either.
 *
 * **NOTHING ON A SCREEN CALLS THIS TODAY, AND THAT IS WORTH SAYING RATHER THAN
 * LEAVING TO BE DISCOVERED.** The four figures were in the nav; the nav was cut
 * back to the front door and the two ways in. The populations are all still
 * printed — the dashboard tile heads each block with them and the block screen
 * says them in its caption — but each of those counts the population where it
 * prints it rather than reading it from here, so what this function holds now
 * is the *definition* of which population heads a block, offered on the estate
 * and pinned by `counts.test.ts`. It is kept rather than deleted because the
 * definition is the part that drifts: the next screen to head a block with a
 * number has one answer to look up instead of a fifth to invent.
 *
 * The return type keeps its null. Nothing answers null today, and the moment a
 * block does, whatever prints the figure has to show a dash rather than a
 * zero — a block with nothing to count and a block whose count happens to be
 * nought are different statements, and this environment has already paid for
 * confusing that pair once at the delivery level.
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
      that a printed figure is a population the screen behind it lists: the
      block opens on its rule catalogue, so the number heading it is the rules
      in force at the period, and a visitor can count the rows. The conflicts
      are still counted — the requirements block prints them, and the lineage
      tab reconciles them — but a figure the screen it heads cannot account for
      is exactly what costs the counted ones their credibility.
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
 * attached — so there is no single population any figure beside it could be
 * counting. Every candidate figure would be an answer to a question nobody
 * asked, and a number a visitor cannot check on the screen it points at is
 * exactly what costs the counted ones their credibility. A dash, and the
 * screen speaks for itself.
 *
 * These three were printed down the left of every screen until the nav was cut
 * back to the front door and the two ways in, and like `blockCount` above
 * nothing on a screen asks them today. `ui/SideNav.tsx` records that the group
 * is hidden rather than removed, that all three addresses still resolve, and
 * what that costs; putting the group back is putting two elements back, and
 * the figures are here waiting when it happens.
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
 * It exists because a bare number over a label says nothing about what it
 * counts. **The nav prints two of them today — 8 and 12** — and they are the
 * sharpest case there is: eight and twelve sit one directly above the other
 * and both are about agents, so read cold they look like one population
 * counted two ways, which is the one thing this environment cannot be caught
 * doing. The noun is not read aloud on the screen — the nav was cut back to
 * labels and figures deliberately — but it names the population for anybody
 * who hovers, and for everybody reading with a screen reader, who otherwise
 * hears "All agents, 12" directly under "Start from a situation, 8" and has
 * nothing to tell the two apart.
 *
 * **The other eight are named for figures no screen asks about today, and that
 * is why this list is four times the length of the nav.** The four blocks, the
 * three underneath and the closing screen were all entries here when the nav
 * carried them; the groups they sat in are hidden — see `ui/SideNav.tsx` — and
 * the branches below are unreached until they come back. They are kept for the
 * reason `blockCount` above is kept: a noun deleted the moment its label left
 * the nav would have to be reinvented by whoever prints that figure next, and
 * it would be reinvented differently, which is the drift this function exists
 * to prevent. The type is the guard on that — a destination added to any of
 * those four groups has to answer here whether or not anything draws it yet.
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
      everybody. Neither function above answers it, and neither should: it is a
      reading of the person rather than of the estate, so whatever draws the
      closing entry counts the session itself. The nav did, until the group it
      sat in was hidden; the noun stays here so that the next thing to print it
      does not have to invent one.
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
 * the one figure here a visitor can move themselves: approve a term and it
 * falls by one, wherever it is printed and on every screen that reads the
 * queue, which is what tells them the decision landed rather than lit up.
 *
 * A way in is not a place any more, so none of these is drawn in the nav. They
 * are printed beside the action each block answers that trigger with — see
 * `ui/BlockActions.tsx` — under exactly the rule above: a number only where the
 * screen it opens lists the population it counts.
 */
export function wayInCount(id: TriggerId, period: Period, overlay?: TermOverlay): number | null {
  switch (id) {
    case 'explore':
      return termsAwaitingApproval(period, overlay).length
    /*
      The other three are answered here by the session layer, which counts each
      one off the population its own action lists — see `derive/withSession.ts`.
      Null is what a record with no session can honestly say about them, and a
      figure invented here rather than counted there would be the environment
      counting a room nobody can walk into.
    */
    default:
      return null
  }
}
