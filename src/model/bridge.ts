/**
 * RECONCILING IS NOT MAKING EQUAL, AND THE OUTCOME IS NOT A YES OR A NO.
 *
 * The standard defines it as *"comparing items or outcomes and **explaining the
 * differences**"*, which changes the question a screen is allowed to ask. An
 * intake that asks *do they agree* has asked the wrong thing: two returns can
 * agree to the euro and still be counting two different books, and two that
 * differ by a quarter of a million can be entirely correct. The question with
 * an answer is **can you name and quantify every cause** — so what this file
 * produces is a named, quantified bridge with a residual, and the residual is
 * the part of the answer that is worth the most.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHY THIS IS ARITHMETIC AND NOT PROSE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A bridge whose parts do not add up to the gap they are explaining is not a
 * weaker bridge. It is a different number presented as this one, and it is the
 * exact failure the source forbids in as many words: **no figure may ever be
 * adjusted so that a total appears to add up.** So the residual is never
 * declared, never rounded and never nudged — it is what is left after the
 * causes somebody named, and where nothing names any of the difference the
 * residual is the whole of it.
 *
 * That is why `bridgeOf` takes the two figures and the causes and returns the
 * remainder, rather than taking a remainder somebody worked out. There is one
 * subtraction and it is here.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE SPINE IS FIXED AND EXTENSIBLE AT THE SAME TIME, AND THAT IS PRESCRIBED
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The design enumerates the axes two reports can part company on, in six
 * groups. It is a good list and it is not a closed one: the supervisor's own
 * template says the row headings are *"provided for illustrative purposes only
 * and should be adapted by the bank"*. Naming a cause nobody wrote down is
 * therefore **expected behaviour** rather than an escape hatch, which is why a
 * driver here carries an axis id *or* a name somebody typed, and both reach the
 * subtraction on identical terms.
 *
 * **And the count is read off the list, never written into it.** The design
 * says *fourteen axes* and then enumerates more than fourteen. Where a document
 * disagrees with itself the environment counts, because a constant repeating
 * the word would put a figure on a screen that disagrees with the list beside
 * it — and every screen in this project that has done that has been found out
 * by somebody counting on their fingers.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND MOST OF THE SPINE CARRIES NO FIGURE HERE, WHICH IS SAID RATHER THAN HIDDEN
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Three of the axes resolve to something this estate's registers actually hold
 * — which close each report is struck on, which entities were delivering at it,
 * and which attributes of the term each report asks for. The rest are real
 * causes of real differences and there is nothing here to count them with: no
 * register in this environment says what a netting convention or a provisioning
 * basis is worth in records. An axis that cannot carry a figure says so on its
 * own declaration, enters the bridge named and unquantified, and leaves the
 * residual exactly where it found it. That is the honest shape, and it is also
 * the finding: the machine names what it can count, and puts what it cannot
 * squarely on the table with the question attached.
 *
 * Nothing in this file reads the estate. It takes numbers and gives numbers
 * back, so the same rule can be read by a chain, by a test, and by a finger.
 */

/** The six groups the design puts the axes in, in its own order. */
export type AxisGroup =
  | 'perimeter'
  | 'population-filter'
  | 'measurement-basis'
  | 'time'
  | 'expression'
  | 'human'

export const AXIS_GROUPS: readonly { id: AxisGroup; label: string }[] = [
  { id: 'perimeter', label: 'Perimeter' },
  { id: 'population-filter', label: 'Population filter' },
  { id: 'measurement-basis', label: 'Measurement basis' },
  { id: 'time', label: 'Time' },
  { id: 'expression', label: 'Expression' },
  { id: 'human', label: 'Human intervention' },
]

export interface Axis {
  id: string
  group: AxisGroup
  /** What it is called, in the words somebody picking it would use. */
  label: string
  /** What it means, in one line, so the option is choosable without a manual. */
  detail: string
  /**
   * WHY NOTHING HERE PUTS A FIGURE AGAINST IT, WHERE NOTHING DOES.
   *
   * Null on the axes this estate's registers can actually count. A sentence on
   * the rest, and the sentence is shown against the cause rather than swallowed
   * — an axis somebody expected, that turns out to carry no figure, is the
   * difference between a residual they can act on and one they distrust.
   */
  uncounted: string | null
}

/** Why an axis that this environment cannot count cannot be counted, said once each. */
const NOTHING_MEASURES_IT =
  'Nothing in this estate measures what this is worth in records, so it is named against the difference and carries no figure.'

/**
 * THE SPINE, IN THE DESIGN'S OWN GROUPS AND ITS OWN ORDER.
 *
 * Perimeter first because it is the cheapest to check and the commonest cause;
 * human intervention last because it is the one nobody writes down, and a list
 * that buried it in the middle would have people stop reading before they
 * reached the reason half of these differences exist.
 */
export const AXES: readonly Axis[] = [
  {
    id: 'consolidation-scope',
    group: 'perimeter',
    label: 'Consolidation scope',
    detail: 'The two are consolidated on different bases — accounting against prudential, say.',
    /*
      The basis is registered once for the bank rather than once per report, so
      there is nothing here that could say these two are consolidated
      differently — let alone what the difference is worth.
    */
    uncounted:
      'This bank registers one consolidation basis, not one per report, so nothing here can say these two are consolidated differently.',
  },
  {
    id: 'reporting-unit',
    group: 'perimeter',
    label: 'Reporting unit',
    detail: 'An entity is inside one of the two and not the other, or was not delivering at one of the closes.',
    uncounted: null,
  },
  {
    id: 'population',
    group: 'perimeter',
    label: 'Population',
    detail: 'The two do not ask for the same data of this term, so they are not counting the same rows.',
    uncounted: null,
  },
  {
    id: 'threshold',
    group: 'population-filter',
    label: 'Threshold',
    detail: 'A boundary applied by one and not the other — or applied per debtor by one and per instrument by the other.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'counterparty-exclusion',
    group: 'population-filter',
    label: 'Counterparty exclusion',
    detail: 'A class of counterparty one of the two leaves out.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'derogations',
    group: 'population-filter',
    label: 'Derogations',
    detail: 'A waiver or national option that takes exposures out of one population and not the other.',
    /*
      The same shortfall Task 10 found and stated rather than papered over.
      There is no structured policy index to resolve a derogation against, so a
      derogation is a sentence somebody typed with no clause behind it and there
      is nothing to resolve it to a set of exposures with.
    */
    uncounted:
      'There is no structured policy index to resolve a derogation against, so nothing here can turn one into a set of exposures.',
  },
  {
    id: 'definition',
    group: 'measurement-basis',
    label: 'Definition',
    detail: 'The two mean different things by the same word.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'classification',
    group: 'measurement-basis',
    label: 'Classification',
    detail: 'The same exposure is put in a different class by each of them.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'valuation',
    group: 'measurement-basis',
    label: 'Valuation',
    detail: 'The two carry the same position at different values.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'recognition',
    group: 'measurement-basis',
    label: 'Recognition and derecognition',
    detail: 'A position is on one book and off the other at the same date.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'netting',
    group: 'measurement-basis',
    label: 'Netting',
    detail: 'One nets what the other reports gross.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'provisions',
    group: 'measurement-basis',
    label: 'Provisions',
    detail: 'One is stated after loss allowance and the other before it.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'status-definition',
    group: 'measurement-basis',
    label: 'Status definition',
    detail: 'Default, forbearance or stage is read one way by one of them and another way by the other.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'reference-date',
    group: 'time',
    label: 'Reference date',
    detail: 'The two are struck on different closes, because they are filed on different cadences.',
    uncounted: null,
  },
  {
    id: 'verification-status',
    group: 'time',
    label: 'Verification status',
    detail: 'One uses audited figures and the other the most recent ones.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'process-timing',
    group: 'time',
    label: 'Process timing',
    detail: 'One was struck before a rebuild that the other was struck after.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'precision',
    group: 'expression',
    label: 'Precision',
    detail: 'The two are reported to different precisions, so they cannot agree below the coarser one.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'geography',
    group: 'expression',
    label: 'Geography',
    detail: 'A country or currency breakdown one of them applies and the other does not.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'version',
    group: 'expression',
    label: 'Version',
    detail: 'The two were produced against different versions of the same requirement or taxonomy.',
    uncounted: NOTHING_MEASURES_IT,
  },
  {
    id: 'manual-adjustment',
    group: 'human',
    label: 'Manual intervention',
    detail: 'Somebody adjusted one chain by hand and not the other. It is the cause nobody writes down.',
    uncounted:
      'A manual adjustment is by definition outside the chain that records anything, so nothing here can find one, let alone size it.',
  },
]

/** One axis by name, or nothing. Null rather than a throw: an id can arrive from a stored answer. */
export function axisById(id: string): Axis | null {
  return AXES.find((axis) => axis.id === id) ?? null
}

/* ======================================================================== */
/*  THE BAND A DIFFERENCE IS JUDGED INSIDE                                  */
/* ======================================================================== */

/**
 * Exact, or an interval read off the precision this bank declared. The design
 * offers exactly these two and the second is the interesting one — see below.
 */
export type ToleranceBasis = 'exact' | 'declared-precision'

export interface Tolerance {
  basis: ToleranceBasis
  /** How far the residual may be from nothing before it is a break. In the bridge's own unit. */
  width: number
  /** What decided it, in words, naming the precision where a precision decided it. */
  says: string
}

/**
 * WHAT A DECLARED PRECISION IS WORTH AS A BAND, AND WHY THE TRAP IS ARITHMETIC.
 *
 * A precision is not a presentation choice. Figures filed to the nearest
 * thousand cannot distinguish a difference smaller than a thousand — there is
 * no such difference visible in what was filed — so the band a residual is
 * judged inside is the precision itself. Declare to the unit and the band is
 * one: every remainder is a break. Declare to the million and a remainder of
 * four thousand disappears.
 *
 * That ordering is the whole warning §9 attaches to this field. **Declaring
 * more precision than you hold manufactures failures** — you narrow your own
 * band until differences that were always going to be there start arriving as
 * exceptions somebody has to work. It is a failure the bank builds for itself
 * by answering a dropdown upwards, because *to the unit* looks more diligent
 * than *to the thousand*.
 *
 * An unregistered precision gives a band of nothing rather than a default,
 * because a band nobody chose is a tolerance nobody could defend.
 */
export const BAND: Record<string, number> = { units: 1, thousands: 1_000, millions: 1_000_000 }

/**
 * AND THE ONE ASSUMPTION IN THIS FILE, STATED WHERE IT IS MADE.
 *
 * A declared precision is the precision figures are **reported** to, and it is
 * registered as a money precision. This bridge is denominated in records,
 * because records are what the estate holds and a monetary bridge would have to
 * be invented. Reading one as the other is a step nothing counted, and it is
 * the sort of step that is invisible once it is inside a formula.
 *
 * So it is not inside a formula. The sentence the band carries says what the
 * step is, on the row where the band is applied, and a reader who does not
 * accept it can set the tolerance to exact and get the arithmetic without it.
 * That is the honest shape available here: the alternative is to drop the band
 * altogether, and with it §9's whole point — that declaring more precision than
 * you hold narrows your own tolerance until differences that were always there
 * report as breaks.
 */
export function toleranceFrom(basis: ToleranceBasis, declaredPrecision: string): Tolerance {
  if (basis === 'exact') {
    return {
      basis,
      width: 0,
      says: 'Judged exactly: any remainder at all is a remainder somebody has to name.',
    }
  }

  const width = BAND[declaredPrecision] ?? 0

  return {
    basis,
    width,
    says:
      width === 0
        ? 'No precision is registered, so there is no interval to judge inside and the reconciliation is judged exactly.'
        : `Judged inside the precision you declared — read across to ${width.toLocaleString('en-GB')} records, which is a step nothing here counted and the one assumption in this bridge. Declaring a finer precision narrows the band, and every difference that was always there starts arriving as a break.`,
  }
}

/* ======================================================================== */
/*  THE BRIDGE                                                              */
/* ======================================================================== */

/** One named cause of the difference, with what it is worth or with nothing. */
export interface Driver {
  /** An axis off the spine, or the id of the cause somebody named themselves. */
  axisId: string
  label: string
  /**
   * What it is worth, in the bridge's own unit — or null where this
   * environment holds no figure for it. Null is not zero: zero is a cause that
   * turned out to account for nothing, and null is a cause nothing here can
   * size. Printing them the same would let an unmeasured cause read as a
   * measured cause of no consequence.
   */
  amount: number | null
  says: string
  /** True where somebody named this rather than picking it off the spine. */
  named?: boolean
}

/**
 * The three endings §6.6 allows, plus the one that is not an ending at all.
 *
 * *Explained* is the valid ending the design insists on: a difference wholly
 * accounted for by named causes is **not** a failure, and a screen that read it
 * as one would send somebody to reconcile arithmetic that is already right.
 * *Unexplained* is where the two remaining endings live — A is wrong, or B is —
 * and this environment does not choose between them, because nothing in it
 * knows which book is right.
 */
export type Ending = 'nothing-to-explain' | 'explained' | 'within-tolerance' | 'unexplained'

export const ENDING_SAYS: Record<Ending, string> = {
  'nothing-to-explain': 'The two figures already agree, so there is no difference to explain.',
  explained: 'Every record of the difference is named and quantified. A difference explained by a method is a valid ending.',
  'within-tolerance': 'What is left is inside the band your declared precision gives, so it is not distinguishable in what you file.',
  unexplained:
    'Part of the difference is named by nothing. Either one of the two is wrong, or a cause nobody has written down is at work — and nothing here can tell you which.',
}

export interface Bridge {
  from: number
  to: number
  /** From minus to. The gap the drivers are explaining. */
  difference: number
  drivers: readonly Driver[]
  /** The drivers that carry no figure, so the reader knows what the residual is still holding. */
  unquantified: readonly Driver[]
  /** What no driver accounts for. Never declared, never nudged. */
  residual: number
  withinTolerance: boolean
  tolerance: Tolerance
  ending: Ending
}

/**
 * THE ONE SUBTRACTION.
 *
 * Everything the drivers are worth, taken off the gap. What is left is the
 * residual, and it is the number the whole situation exists to produce: a
 * reconciliation that comes back *they do not tie* has told nobody anything,
 * and one that comes back *they differ by 41,000 records, of which 37,000 is
 * the close each is struck on and 4,000 is named by nothing* has told them
 * where to go.
 */
export function bridgeOf(
  from: number,
  to: number,
  drivers: readonly Driver[],
  tolerance: Tolerance,
): Bridge {
  const difference = from - to
  const residual = drivers.reduce((left, driver) => left - (driver.amount ?? 0), difference)
  const withinTolerance = Math.abs(residual) <= tolerance.width

  /*
    The order matters and it is the argument. Two figures that already agreed
    have a residual of nothing and nobody explained anything; a difference
    wholly named has a residual of nothing and somebody did. They read
    identically as a number and mean opposite things about the work, so the
    first branch is the one that separates them.
  */
  const named = drivers.some((driver) => driver.amount !== null && driver.amount !== 0)

  const ending: Ending =
    /*
      Two figures that already agreed **and** nothing named as being at work.
      Two causes that cancel — a book that grew and a population that shrank by
      the same amount — are two figures that agree for a reason somebody found,
      and calling that *nothing to explain* would throw the finding away.
    */
    difference === 0 && residual === 0 && !named ? 'nothing-to-explain'
    : residual === 0 ? 'explained'
    : withinTolerance ? 'within-tolerance'
    : 'unexplained'

  return {
    from,
    to,
    difference,
    drivers,
    unquantified: drivers.filter((driver) => driver.amount === null),
    residual,
    withinTolerance,
    tolerance,
    ending,
  }
}
