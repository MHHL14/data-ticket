import type { Attribute } from '../model/types'
import { periodLabel, type Period } from '../model/periods'
import { attributes, findAttribute } from '../model/attributes'
import { isSourced, registrationsForSource } from '../model/sources'
import { lineageNodeId } from '../model/nodeIds'
import { DESKS, SETTLES, type Proposal } from '../model/proposals'
/*
  Where a datum comes from decides where it should be built, so the mapping
  proposal below asks the sourcing derivation rather than reading the
  registrations itself. One answer to "which register is the record for this",
  not two — the sourcing block prints it and the mapping follows it, and a
  second reading here is exactly how two screens come to tell one visitor two
  stories about one datum.
*/
import { goldenSourceAsAt } from './sourcing'
import {
  consumerDataSets,
  dataProducts,
  existsAsAt,
  products,
  type DataProduct,
} from '../model/dataProducts'
import {
  chainTo,
  inputsAsAt,
  transformationsAsAt,
  type Chain,
  type Transformation,
} from '../model/transformations'

/**
 * How a datum actually gets built: which product publishes it, what happens
 * between the register and that product, and where that account stops.
 *
 * **Which product holds an attribute is counted, not recorded on the
 * attribute.** The attribute knows what it is; the product knows what it
 * publishes; nothing has to be kept in step, and an attribute that moves
 * between products moves in one place.
 *
 * **An attribute in no product is reported rather than left out.** A real
 * fraction of the estate is in none — counted, never written down here — and a
 * screen that quietly listed only
 * the ones that are would be claiming the estate is complete by declining to
 * mention the part that is not. There are exactly two reasons and the model
 * can tell them apart: nothing in the lexicon says what it is, so nobody ever
 * built anything from it; or no register was ever registered for it and
 * nothing derives it, so there is nothing to build from. The second population
 * is the sourcing block's own gap count, seen from the far end.
 *
 * **The registers a chain reads must be the registers the sourcing block names
 * as the record.** Requirements, Sourcing and Integration describe one estate
 * over the same attributes, and the first place they could quietly disagree is
 * here — a chain that read a register nobody registered, or a golden source
 * nothing downstream touches, would have two screens telling one visitor two
 * stories about where a number came from. `build.test.ts` pins the two against
 * each other at two different periods rather than trusting them to agree.
 */

export interface AttributeBuild {
  attributeId: string
  /** The product that publishes it, or null when nothing does. */
  product: DataProduct | null
  /**
   * Why nothing publishes it, where nothing does. Empty when something does.
   * A sentence rather than a flag: the two reasons cost completely different
   * things to fix and a boolean cannot tell them apart.
   */
  absence: string
  /** The consumer data sets drawn from that product, as at the period. */
  dataSets: DataProduct[]
  /** The steps that build it, inputs before outputs. Empty where there is no product. */
  chain: Chain
  /** The registers those steps read. */
  sourceIds: string[]
}

const EMPTY_CHAIN: Chain = { steps: [], undocumented: [], documented: true }

/** The product that publishes this attribute, or null when none does. */
export function productHolding(attributeId: string): DataProduct | null {
  return products().find((product) => product.attributeIds.includes(attributeId)) ?? null
}

/**
 * The attributes nothing publishes. Counted from the products rather than
 * marked on the attributes, so the population moves the moment a product's
 * contents do.
 */
export function attributesInNoProduct(): Attribute[] {
  const held = new Set(products().flatMap((product) => product.attributeIds))
  return attributes.filter((attribute) => !held.has(attribute.id))
}

/** Why nothing publishes it. Empty when something does. */
function absenceOf(attributeId: string): string {
  const attribute = findAttribute(attributeId)
  if (attribute === null) return 'No attribute in this estate carries that id.'

  if (attribute.orphan) {
    return 'It arrives every month and no lexicon term names it, so nobody has ever built anything from it. A product is a governed set of attributes, and there is nothing here to govern.'
  }

  if (!isSourced(attributeId) && !attribute.derived) {
    return 'No register is registered for it and nothing derives it from anything else, so there is nothing to build a product out of — the same attribute the sourcing block counts among its gaps, seen from the far end.'
  }

  return 'It could be built and no product publishes it. Nothing in this environment records a decision either way, which is itself the answer.'
}

/**
 * The consumer data sets drawn from this product, as at the period.
 *
 * Both ends are checked, and the second one is the one the test caught. The
 * ECL set has named the lifetime loss parameters among its inputs since it was
 * written, and that product was stood up in January 2025 — so asked as at 2024
 * the unguarded answer said a calculation was drawing on a product that did not
 * exist. That is the edge-of-the-record mistake this environment has already
 * paid for twice, arriving from the other direction: not a thing dated too
 * early, but a relation reported before one end of it was there.
 */
export function dataSetsDrawingOn(productId: string, period: Period): DataProduct[] {
  const product = dataProducts.find((candidate) => candidate.id === productId)
  if (product === undefined || !existsAsAt(product, period)) return []

  return consumerDataSets().filter((set) => existsAsAt(set, period) && set.drawsFromIds.includes(productId))
}

/**
 * The registers the chain into this product reads, as at the period.
 *
 * Read off the steps rather than kept beside the product. A step that starts
 * reading a second register puts that register here without anybody
 * maintaining a list, which is precisely the list a lineage graph is and
 * precisely why the bank's is thin.
 */
export function sourcesFeeding(productId: string, period: Period): string[] {
  const chain = chainTo(productId, period)
  const found = new Set<string>()

  for (const step of chain.steps) {
    for (const input of inputsAsAt(step, period)) {
      if (input.kind === 'source') found.add(input.id)
    }
  }

  return [...found]
}

export function buildFor(attributeId: string, period: Period): AttributeBuild {
  const product = productHolding(attributeId)

  if (product === null) {
    return {
      attributeId,
      product: null,
      absence: absenceOf(attributeId),
      dataSets: [],
      chain: EMPTY_CHAIN,
      sourceIds: [],
    }
  }

  return {
    attributeId,
    product,
    absence: '',
    dataSets: dataSetsDrawingOn(product.id, period),
    chain: chainTo(product.id, period),
    sourceIds: sourcesFeeding(product.id, period),
  }
}

/**
 * The products and data sets whose chain nobody can read end to end, as at the
 * period.
 *
 * Not a warning. Every one of these runs, every month, and has done for years.
 * What it says is that between the register and the published figure there is
 * a stretch that exists only as code — which is the answer to *what does this
 * number mean* that an examiner gets today, and the reason a definition change
 * has to be reasoned through blind.
 */
export function chainsNotDocumented(period: Period): DataProduct[] {
  return dataProducts.filter((product) => existsAsAt(product, period) && !chainTo(product.id, period).documented)
}

/**
 * The consumers this product ultimately serves, counted through the data sets
 * drawn from it — never through the attributes.
 *
 * Counted through the attributes it comes out at nine or ten for every product
 * in the estate, because the ten consumers between them ask for nearly
 * everything: truthful, and a column whose every row says the same thing. The
 * sourcing block learned that lesson on its consumer count and dropped the
 * column; here the same figure counted the other way is the most interesting
 * one on the screen, because it is mostly zero. Only three of the ten
 * consumers have a data set built for them at all, and one product feeds no
 * set whatsoever — which is why nobody noticed the month it was not rebuilt.
 */
export function consumersServed(productId: string, period: Period): string[] {
  const product = dataProducts.find((candidate) => candidate.id === productId)
  if (product === undefined || !existsAsAt(product, period)) return []

  if (product.kind === 'consumer-data-set') return [...product.useCaseIds]

  return [...new Set(dataSetsDrawingOn(productId, period).flatMap((set) => set.useCaseIds))]
}

/** The consumers with a data set built for them at all. The other seven take extracts. */
export function consumersWithADataSet(period: Period): string[] {
  return [...new Set(consumerDataSets().filter((set) => existsAsAt(set, period)).flatMap((set) => set.useCaseIds))]
}

/**
 * The products whose chain reads this register, as at the period.
 *
 * The inverse of `sourcesFeeding`, and computed by asking it rather than by
 * keeping a second list the other way round. A register that stops being read
 * disappears from here on its own; a list maintained beside the source would
 * go on naming products for as long as nobody thought to update it, which is
 * the failure the whole sourcing block is about.
 */
export function productsFedBy(sourceId: string, period: Period): DataProduct[] {
  return products().filter(
    (product) => existsAsAt(product, period) && sourcesFeeding(product.id, period).includes(sourceId),
  )
}

/** The steps that read this register directly, as at the period. */
export function stepsReading(sourceId: string, period: Period): Transformation[] {
  return transformationsAsAt(period).filter((step) =>
    inputsAsAt(step, period).some((input) => input.kind === 'source' && input.id === sourceId),
  )
}

/** The products no consumer data set draws from, as at the period. */
export function productsFeedingNoDataSet(period: Period): DataProduct[] {
  return products().filter((product) => existsAsAt(product, period) && dataSetsDrawingOn(product.id, period).length === 0)
}

/* ============================================ what is proposed, and to whom */

/**
 * HOW DOES THIS GET FROM SOURCE TO DATA PRODUCT — PROPOSED RATHER THAN
 * DESCRIBED.
 *
 * The Integration block owns no capability of its own and this is its Change
 * action, so what it proposes is borrowed from its neighbours: where a datum
 * should land is the translation initiative's mapping agent, and what the steps
 * between the register and the product actually do is the lineage initiative's
 * Q&A agent — which reads a step out in ordinary words as well as walking the
 * chain, because the capability that did only the first of those was not
 * selected. The block is served by the people either side of it, which is the
 * finding the environment exists to make about it.
 *
 * **Two states propose and the third does not.** A datum nothing publishes is a
 * mapping to make. A datum that lands somewhere through a chain nobody wrote
 * down is a mapping that runs and cannot be read, which is what an examiner is
 * told today. A datum that lands somewhere through steps that are all described
 * has been mapped, and offering three buttons under that would be asking for a
 * decision nobody has to take.
 *
 * **The product follows the register.** Which product a datum should land in is
 * not a matter of taste here: the chain that already reads the register this
 * datum is the record for runs every month, and landing it anywhere else means
 * standing up a second chain to read a register something already reads. Where
 * that register feeds more than one product, the one already publishing most of
 * what it is the record for is proposed and the others are named as the open
 * question rather than silently dropped.
 */

/** The register of record for a datum feeds these products, best candidate first. */
function landingCandidates(sourceId: string, period: Period): DataProduct[] {
  const held = new Set(registrationsForSource(sourceId, period).map((registration) => registration.attributeId))

  return productsFedBy(sourceId, period).sort((left, right) => {
    const carries = (product: DataProduct): number =>
      product.attributeIds.filter((attributeId) => held.has(attributeId)).length
    return carries(right) - carries(left) || left.name.localeCompare(right.name)
  })
}

/**
 * What this environment cannot say about a mapping it proposes.
 *
 * It holds which registers a chain reads and which attributes a product
 * publishes. It does not hold the logic of a single step — that absence is the
 * block's own finding — so it cannot say whether landing one more datum in a
 * product costs a column or a new step, and an agent that costed it would be
 * inventing the one number somebody would plan against.
 */
const LANDING_QUESTION =
  'What it would take to carry it, in that chain. This estate records which registers a chain reads and which attributes a product publishes; it does not hold the logic of the steps in between, so it cannot say whether this is one more column on a step that already runs or a step that has to be written.'

const DESCRIPTION_QUESTION =
  'What the step actually does. That nothing here holds its logic is the finding rather than a gap in this answer, so the description has to come from whoever runs it — no proposal made here can draft the words, because the words would have to be read out of code this cannot see.'

export function mappingProposal(attributeId: string, period: Period): Proposal | null {
  const attribute = findAttribute(attributeId)
  if (attribute === null) return null

  const built = buildFor(attributeId, period)

  /* ------------------------------------- a datum nothing publishes yet */
  if (built.product === null) {
    const golden = goldenSourceAsAt(attributeId, period)
    /*
      No register, no mapping. Sourcing comes before building and saying so is
      the answer — a proposal to land a datum nothing delivers would be a chain
      built to carry nothing, which is the fifth of the seven degrees dressed up
      as the second.
    */
    if (golden.source === null) return null

    const candidates = landingCandidates(golden.source.id, period)
    if (candidates.length === 0) return null

    const landing = candidates[0]!
    const others = candidates.slice(1)

    return {
      id: `mapping:${attributeId}`,
      proposes: `Land ${attribute.name.toLowerCase()} in ${landing.name}, which the chain out of ${golden.source.name} already builds every month.`,
      basis: [
        {
          what: 'Where it comes from',
          detail: `${golden.source.name} is the register of record for it as at ${periodLabel(period)}, and ${candidates.length === 1 ? 'one product reads that register' : `${candidates.length} products read that register`}.`,
        },
        {
          what: 'Why this product rather than another',
          detail:
            others.length === 0
              ? `${landing.name} is the only thing built on that register, so there is no second chain to choose between. It already publishes ${landing.attributeIds.length} attributes.`
              : `${landing.name} already publishes more of what ${golden.source.name} is the record for than ${others.map((product) => product.name).join(' or ')} does. That is a reason to prefer it and not a finding — the alternatives are named above rather than dropped.`,
        },
        {
          what: 'What would be rebuilt with it',
          detail:
            dataSetsDrawingOn(landing.id, period).length === 0
              ? `No consumer data set is drawn from ${landing.name} as at ${periodLabel(period)}. Anybody reading this datum afterwards would be taking an extract nothing records, which is how a change reaches a report nobody thought to tell.`
              : `${dataSetsDrawingOn(landing.id, period).map((set) => set.name).join(' · ')} — each rebuilt with the mapping in it.`,
        },
        {
          what: 'Why nothing publishes it today',
          detail: built.absence,
        },
      ],
      confidence:
        others.length === 0
          ? {
              level: 'high',
              because: `Exactly one chain in this estate reads ${golden.source.name}, so there is nothing to get wrong about where this lands. What it would cost to carry is a different question and it is left open below.`,
            }
          : {
              level: 'medium',
              because: `${candidates.length} products are built on ${golden.source.name} and this is the one already carrying most of what that register is the record for. That is a preference with a reason under it, not a fact about where the datum belongs.`,
            },
      openQuestion: LANDING_QUESTION,
      wouldChange: {
        hinges: `${golden.source.name} is the register of record for ${attribute.name.toLowerCase()}, and a chain that reads it already runs into ${landing.name}.`,
        otherwise: `Had ${golden.source.name} fed nothing that runs today, there would be no chain to land this in and what came back would have been a product to stand up rather than a mapping to add — which is a different order of work, on a different desk, at a different price.`,
        turnsOn: lineageNodeId('source', golden.source.id),
      },
      settles: { question: SETTLES.build, desk: DESKS.product },
      effect: { kind: 'settle-mapping', attributeId, productId: landing.id },
      wording: {
        accept: 'Take the mapping',
        adjust: 'Take it into another product',
        reject: 'Leave it unmapped',
        askAdjust: 'Which product should carry it, and why?',
        askReject: 'Why should it stay out of the model?',
        decided: {
          accept: 'You took the mapping as proposed',
          adjust: 'You mapped it elsewhere',
          reject: 'You left it unmapped',
        },
      },
    }
  }

  /* ------------------------- a chain that runs and cannot be read end to end */
  const dark = built.chain.undocumented
  if (dark.length === 0) return null

  const first = dark[0]!

  return {
    id: `mapping:${attributeId}`,
    proposes: `Record what ${dark.length === 1 ? 'the step' : `the ${dark.length} steps`} between the register and ${built.product.name} ${dark.length === 1 ? 'does' : 'do'} — ${dark.map((step) => step.name).join(' · ')} — so that the mapping of ${attribute.name.toLowerCase()} can be read as well as run.`,
    basis: [
      {
        what: 'Where it lands',
        detail: `${built.product.name}, rebuilt every month, fed by ${built.sourceIds.length} ${built.sourceIds.length === 1 ? 'register' : 'registers'} and carrying ${built.product.attributeIds.length} attributes.`,
      },
      {
        what: `${dark.length} of ${built.chain.steps.length} steps ${dark.length === 1 ? 'exists' : 'exist'} only as code`,
        detail: `${dark.map((step) => `${step.name} has run since ${step.since === 'in-force-at-open' ? 'before this record opens' : periodLabel(step.since)}`).join('; ')}. The chain runs; nobody can say what it does to the numbers passing through it.`,
      },
      {
        what: 'What this proposal cannot do',
        detail:
          'Draft the description. Nothing in this estate holds the logic of a step — which is the finding rather than a shortcoming of this answer — so what is being proposed is that somebody who can read it writes it down, not that the environment writes it for them.',
      },
    ],
    confidence: {
      level: 'high',
      because:
        'There is no judgement in it. The steps run every month, nothing anywhere describes them, and the only thing being proposed is that what they do is written down — which is what an examiner asks for and what a definition change has to be reasoned through today without.',
    },
    openQuestion: DESCRIPTION_QUESTION,
    wouldChange: {
      hinges: `${first.name} runs between the register and ${built.product.name} every month, and nobody ever wrote down what it does.`,
      otherwise: `Had every step in this chain been described, the mapping would already be readable end to end and there would be nothing here to propose — the answer would have been that ${attribute.name.toLowerCase()} is mapped, which is the rarer half of this estate.`,
      turnsOn: lineageNodeId('transformation', first.id),
    },
    settles: { question: SETTLES.build, desk: DESKS.product },
    effect: { kind: 'settle-mapping', attributeId, productId: built.product.id },
    wording: {
      accept: 'Commission the description',
      adjust: 'Commission it on different terms',
      reject: 'Leave it undescribed',
      askAdjust: 'What should be described, and by whom?',
      askReject: 'Why can this stay unreadable?',
      decided: {
        accept: 'You put the description on a desk',
        adjust: 'You put it there on your own terms',
        reject: 'You left the chain unreadable',
      },
    },
  }
}
