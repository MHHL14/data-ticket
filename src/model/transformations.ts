import { IN_FORCE_AT_OPEN, inForceAsAt, periodIndex, type Period, type RecordDate } from './periods'
import { dataProductById, existsAsAt } from './dataProducts'

/**
 * The steps between what arrives and what is published.
 *
 * **A step that is undocumented cannot say what it means, and this file does
 * not let it pretend otherwise.** `what` is empty for those four, and it is
 * empty on purpose: there is no sentence to print because nobody ever wrote
 * one, the logic exists only as code, and reading it takes a specialist. A
 * model that filled the field in with something plausible would be inventing
 * the one thing the block exists to show is missing — and it would be the
 * easiest lie in the environment to tell, because nobody reading the screen
 * could check it.
 *
 * **Documented and inside-the-platform are two different axes**, and the
 * estate carries a case of each on its own. There is a step inside the
 * platform nobody wrote down — the calibration overlay, which runs every month
 * and has never been described anywhere — and there is a manual step off the
 * platform that is written up, signed off and audited. Collapsing the two into
 * one flag would say that anything manual is undocumented and anything
 * automated is understood, and both halves of that are false.
 *
 * **The chain is walked, never listed.** `chainTo` follows the outputs
 * backwards through the inputs, so a step added anywhere upstream turns up in
 * every chain running through it without anybody maintaining a second list of
 * what depends on what. That second list is exactly what a lineage graph is,
 * and the reason the bank's is thin is that somebody has to keep it.
 *
 * **A step has a life.** One of them stopped when the register it read was
 * retired in May 2024, and another started that same month to paper over the
 * replacement. A chain drawn as at 2023 contains the first and not the second,
 * which is what makes the period switch reach this block rather than stopping
 * at the ones with prettier data.
 */

/** One end of a step: a register the data came from, or a product it lands in. */
export type StepEndpoint =
  | { kind: 'source'; id: string }
  | { kind: 'data-product'; id: string }

/** Where the step runs. Outside means a person does it, by hand, off the platform. */
export type StepLocation = 'in-platform' | 'outside-platform'

export interface Transformation {
  id: string
  /** A short name for the step itself, which exists whether or not anybody described it. */
  name: string
  /**
   * What it does, in plain words. **Empty when nobody wrote it down** — see
   * `documented`. Not a placeholder and not a summary: the absence itself.
   */
  what: string
  documented: boolean
  where: StepLocation
  inputs: StepEndpoint[]
  output: StepEndpoint
  /** From when it has run, or the marker for the ones already running when the record opened. */
  since: RecordDate
  /** The period it stopped in, or null while it still runs. */
  until: Period | null
  /**
   * The entities it exists for, where it exists only for some of them. Empty
   * means it runs over everything that arrives, which is most of them.
   */
  entityIds: string[]
}

const source = (id: string): StepEndpoint => ({ kind: 'source', id })
const product = (id: string): StepEndpoint => ({ kind: 'data-product', id })

/**
 * Twenty-three steps, authored rather than generated. A pipeline is not a time
 * series: what each step does, and whether anybody wrote it down, is exactly
 * the kind of thing a generator would flatten into noise.
 */
export const transformations: readonly Transformation[] = [
  // ── Into the exposure and arrears product ────────────────────────────────
  {
    id: 'ingest-arrears',
    name: 'Land the arrears position',
    what: 'Takes the arrears position as it stood at the close and lands one row per exposure, carrying the oldest unpaid obligation and the days counted from its due date.',
    documented: true,
    where: 'in-platform',
    inputs: [source('arrears-register')],
    output: product('exposure-and-arrears'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    id: 'derive-default-status',
    name: 'Apply the default definition',
    what: 'Marks an exposure in default once the past-due threshold is breached or an unlikely-to-pay trigger stands against the file, and applies the cure period before it comes back out.',
    documented: true,
    where: 'in-platform',
    inputs: [source('arrears-register')],
    output: product('exposure-and-arrears'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    /**
     * The downstream half of the contest the sourcing block reports. Two
     * registers count default from different events; this step applies both
     * and lets the recovery flag win, which is a decision nobody ever took —
     * it is simply the order the steps happen to run in.
     */
    id: 'overlay-recovery-default',
    name: 'Overlay the recovery flag',
    what: 'Overlays the recovery register’s own default flag on top of the arrears one, for files accepted into recovery. Which of the two answers is a question nobody has decided; this step settles it by running second.',
    documented: true,
    where: 'in-platform',
    inputs: [source('collections-register')],
    output: product('exposure-and-arrears'),
    since: '2024-05',
    until: null,
    entityIds: [],
  },

  // ── Into the collateral and security product ─────────────────────────────
  {
    id: 'ingest-legacy-collateral',
    name: 'Land the legacy collateral values',
    what: 'Reads the last appraised value held against each pledge, as recorded by the branch that took the security, and carries it forward unchanged.',
    documented: true,
    where: 'in-platform',
    inputs: [source('legacy-collateral-register')],
    output: product('collateral-and-security'),
    since: IN_FORCE_AT_OPEN,
    until: '2024-05',
    entityIds: [],
  },
  {
    id: 'ingest-collateral-valuations',
    name: 'Land the appraised valuations',
    what: 'Reads the value recorded by an accredited valuer with its appraisal date, and indexes it forward to the reporting date.',
    documented: true,
    where: 'in-platform',
    inputs: [source('collateral-valuation-register')],
    output: product('collateral-and-security'),
    since: '2024-05',
    until: null,
    entityIds: [],
  },
  {
    /**
     * THE MAY 2024 SCAR, SEEN FROM THIS BLOCK.
     *
     * The collateral register was replaced and the pledge identifiers did not
     * survive the move for two of the entities. Somebody has remapped them by
     * hand every month since, in a workbook that lives on their own drive.
     * Nobody wrote down what the mapping does, and the person who built it has
     * since moved teams. This is the step the requirements block already
     * refers to; it is a condition rather than an anecdote, which is why it is
     * one of four rather than the only one.
     */
    id: 'align-legacy-collateral-keys',
    name: 'Realign the pledge identifiers',
    what: '',
    documented: false,
    where: 'outside-platform',
    inputs: [source('legacy-collateral-register'), source('collateral-valuation-register')],
    output: product('collateral-and-security'),
    since: '2024-05',
    until: null,
    entityIds: ['mainbank', 'new10'],
  },
  {
    /**
     * Manual, and documented — which is the pair the other axis needs. The Q4
     * revaluation runs outside the platform because the indices the valuations
     * team maintains are not in it, and the procedure is written up and signed
     * off. Off the platform is not the same as unknown.
     */
    id: 'reconcile-collateral-revaluation',
    name: 'Apply the year-end revaluation',
    what: 'At each year end the valuations team revalues pledged collateral against indices it maintains itself, and hands the result back as a correction file. The procedure is written up and signed off; it is still a person with a spreadsheet.',
    documented: true,
    where: 'outside-platform',
    inputs: [source('market-data-store')],
    output: product('collateral-and-security'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the obligor rating product ──────────────────────────────────────
  {
    id: 'ingest-rating-grades',
    name: 'Land the obligor grades',
    what: 'Reads the grade the approved rating model assigned to each obligor, with the date it was assigned and the model version that produced it.',
    documented: true,
    where: 'in-platform',
    inputs: [source('rating-store')],
    output: product('obligor-rating'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the regulatory risk parameter product ───────────────────────────
  {
    id: 'load-model-outputs',
    name: 'Land the model outputs',
    what: 'Reads what the capital models produced for each exposure at the close — the exposure value, the through-the-cycle default probability and the loss given default — under the model version in force.',
    documented: true,
    where: 'in-platform',
    inputs: [source('provisioning-store'), source('rating-store')],
    output: product('credit-risk-parameters'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    /**
     * Inside the platform, running every month since before this record
     * opened, and nobody has ever written down what it does. That is the case
     * that stops "undocumented" being read as "manual": this one is automated,
     * scheduled, monitored, and unreadable to anybody who cannot read the code.
     */
    id: 'apply-downturn-calibration',
    name: 'Apply the downturn calibration',
    what: '',
    documented: false,
    where: 'in-platform',
    inputs: [source('provisioning-store')],
    output: product('credit-risk-parameters'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the forbearance and workout product ─────────────────────────────
  {
    id: 'ingest-concessions',
    name: 'Land the concessions granted',
    what: 'Reads every concession granted on a facility to a counterparty in financial difficulty, with the date it was granted and the terms it changed.',
    documented: true,
    where: 'in-platform',
    inputs: [source('lending-register')],
    output: product('forbearance-and-workout'),
    since: '2022-07',
    until: null,
    entityIds: [],
  },
  {
    id: 'classify-non-performing',
    name: 'Classify non-performing exposures',
    what: 'Decides whether the exposure meets the default or impairment criteria, and whether the cure period has elapsed since it last did.',
    documented: true,
    where: 'in-platform',
    inputs: [source('arrears-register')],
    output: product('forbearance-and-workout'),
    since: '2022-07',
    until: null,
    entityIds: [],
  },

  // ── Into the counterparty profile product ────────────────────────────────
  {
    id: 'ingest-counterparty-master',
    name: 'Land the counterparty record',
    what: 'Reads the legal identity, the economic activity classification and the country held against each counterparty, and what has been re-established since it was taken on.',
    documented: true,
    where: 'in-platform',
    inputs: [source('counterparty-master'), source('onboarding-record')],
    output: product('counterparty-profile'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    id: 'derive-sme-indicator',
    name: 'Assess the SME indicator',
    what: 'Assesses turnover, balance sheet total and headcount at group level against the thresholds, and sets the indicator from the outcome.',
    documented: true,
    where: 'in-platform',
    inputs: [source('counterparty-master')],
    output: product('counterparty-profile'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the group and connections product ───────────────────────────────
  {
    id: 'ingest-group-links',
    name: 'Land the group links',
    what: 'Reads the control and dependence links between counterparties, with the date each link was established, and resolves them into one group per connected client.',
    documented: true,
    where: 'in-platform',
    inputs: [source('group-structure-register')],
    output: product('group-and-connections'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the instrument and market data product ──────────────────────────
  {
    id: 'ingest-instrument-terms',
    name: 'Land the instrument terms and the close',
    what: 'Reads the contractual terms of every instrument held, issued or pledged against, and the prices, rates and curves as they stood at the close.',
    documented: true,
    where: 'in-platform',
    inputs: [source('instrument-master'), source('market-data-store')],
    output: product('instrument-and-market'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the ledger position product ─────────────────────────────────────
  {
    id: 'ingest-ledger-balances',
    name: 'Land the booked position',
    what: 'Reads the booked position of every account once the close has been signed off, and applies the payments settled against each obligation.',
    documented: true,
    where: 'in-platform',
    inputs: [source('general-ledger'), source('payments-register')],
    output: product('ledger-position'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the impairment and staging product ──────────────────────────────
  {
    id: 'ingest-impairment-output',
    name: 'Land the impairment output',
    what: 'Reads what the impairment engine produced for each exposure at the close, and the allowance held against it under the model version in force.',
    documented: true,
    where: 'in-platform',
    inputs: [source('provisioning-store')],
    output: product('impairment-and-staging'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    id: 'apply-staging-rules',
    name: 'Apply the staging rules',
    what: 'Assigns the stage from the significant-increase test and the default flag, and records which of the two triggers moved it.',
    documented: true,
    where: 'in-platform',
    inputs: [source('provisioning-store'), source('arrears-register')],
    output: product('impairment-and-staging'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },

  // ── Into the lifetime loss parameter product ─────────────────────────────
  {
    /**
     * The newest product in the estate is fed by a manual step nobody wrote
     * down. That is what a recalibration delivered under time pressure leaves
     * behind: the parameters are produced, somebody copies them in each month,
     * and eighteen months later it is still the arrangement.
     */
    id: 'load-lifetime-parameters',
    name: 'Copy in the lifetime parameters',
    what: '',
    documented: false,
    where: 'outside-platform',
    inputs: [source('provisioning-store')],
    output: product('lifetime-loss-parameters'),
    since: '2025-01',
    until: null,
    entityIds: [],
  },

  // ── Into the consumer data sets ──────────────────────────────────────────
  {
    id: 'assemble-anacredit-set',
    name: 'Assemble the AnaCredit submission',
    what: 'Joins the exposure, what secures it, the obligor and the group it belongs to into the loan-by-loan shape the template asks for, and drops anything out of reporting scope.',
    documented: true,
    where: 'in-platform',
    inputs: [
      product('exposure-and-arrears'),
      product('collateral-and-security'),
      product('obligor-rating'),
      product('counterparty-profile'),
      product('group-and-connections'),
    ],
    output: product('anacredit-delivery'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    id: 'assemble-ecl-set',
    name: 'Assemble the ECL calculation input',
    what: 'Joins the booked position, the stage, the loss parameters and what secures the exposure into the shape the impairment calculation runs on, per scenario.',
    documented: true,
    where: 'in-platform',
    inputs: [
      product('ledger-position'),
      product('impairment-and-staging'),
      product('lifetime-loss-parameters'),
      product('exposure-and-arrears'),
      product('collateral-and-security'),
    ],
    output: product('ecl-calculation-set'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
  {
    /**
     * The steering pack has always been assembled in a workbook, by the
     * analyst who owns it, from extracts of five products. It is the oldest
     * undocumented step in the estate and the least remarked on, because it
     * has never once failed.
     */
    id: 'assemble-portfolio-mi',
    name: 'Assemble the steering pack',
    what: '',
    documented: false,
    where: 'outside-platform',
    inputs: [
      product('exposure-and-arrears'),
      product('obligor-rating'),
      product('credit-risk-parameters'),
      product('collateral-and-security'),
      product('forbearance-and-workout'),
    ],
    output: product('credit-portfolio-mi'),
    since: IN_FORCE_AT_OPEN,
    until: null,
    entityIds: [],
  },
]

export function transformationById(id: string): Transformation {
  const step = transformations.find((candidate) => candidate.id === id)
  if (!step) throw new Error(`Unknown transformation: ${id}`)
  return step
}

/** The same lookup for callers handed an id from a URL, which needs a null it can render around. */
export function findTransformation(id: string): Transformation | null {
  return transformations.find((candidate) => candidate.id === id) ?? null
}

/** The steps nobody wrote down. Counted here so no screen has to say "several". */
export function undocumentedTransformations(): Transformation[] {
  return transformations.filter((step) => !step.documented)
}

/** The steps a person does by hand, off the platform. Not the same set as the one above. */
export function transformationsOutsidePlatform(): Transformation[] {
  return transformations.filter((step) => step.where === 'outside-platform')
}

/** Whether the step was running as at the period. A step has a life, like a register. */
export function runsAsAt(step: Transformation, period: Period): boolean {
  if (!inForceAsAt(step.since, period)) return false
  return step.until === null || periodIndex(step.until) > periodIndex(period)
}

export function transformationsAsAt(period: Period): Transformation[] {
  return transformations.filter((step) => runsAsAt(step, period))
}

/** Every step whose output is this product, in the order they were authored to run. */
export function transformationsProducing(dataProductId: string): Transformation[] {
  return transformations.filter((step) => step.output.id === dataProductId)
}

/**
 * The inputs that existed as at the period.
 *
 * The ECL assembly names the lifetime loss parameters among its inputs, and
 * that product was stood up in January 2025. Printing the input list unfiltered
 * would have the screen claim, as at 2023, that a calculation was drawing on a
 * product that did not exist — which is the same edge-of-the-record mistake
 * this environment has already paid for twice, wearing a third hat.
 */
export function inputsAsAt(step: Transformation, period: Period): StepEndpoint[] {
  return step.inputs.filter((input) => input.kind === 'source' || existsAsAt(dataProductById(input.id), period))
}

export interface Chain {
  /** The steps, with everything an input depends on before the step that consumes it. */
  steps: Transformation[]
  /** The ones nobody wrote down. Empty means the chain can be read end to end. */
  undocumented: Transformation[]
  /**
   * Whether the whole chain can be read. **False does not mean it does not
   * run** — every one of these steps runs every month. It means that between
   * the register and the published product there is a stretch nobody can
   * explain without reading code, which is what an examiner asks about first
   * and what a definition change has to be reasoned through blind.
   */
  documented: boolean
}

/**
 * The chain that produces this product, as at the period.
 *
 * Walked backwards from the output through the inputs, so a step added
 * upstream turns up in every chain running through it. The visited set guards
 * against a product that comes to feed itself — nothing does today, and a walk
 * that would loop rather than say so is a walk that will one day hang the
 * screen instead of drawing it.
 */
export function chainTo(dataProductId: string, period: Period): Chain {
  const steps: Transformation[] = []
  const seenSteps = new Set<string>()
  const seenProducts = new Set<string>()

  function visit(productId: string): void {
    if (seenProducts.has(productId)) return
    seenProducts.add(productId)

    for (const step of transformationsProducing(productId)) {
      if (!runsAsAt(step, period)) continue

      for (const input of inputsAsAt(step, period)) {
        if (input.kind === 'data-product') visit(input.id)
      }

      if (seenSteps.has(step.id)) continue
      seenSteps.add(step.id)
      steps.push(step)
    }
  }

  visit(dataProductId)

  const undocumented = steps.filter((step) => !step.documented)
  return { steps, undocumented, documented: undocumented.length === 0 }
}
