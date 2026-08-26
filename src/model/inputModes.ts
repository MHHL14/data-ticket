import type { UnbuiltDependency } from './types'
import type { RequirementOrigin } from './demand'
import { attributes } from './attributes'
import { terms } from './terms'

/**
 * THE THREE WAYS TO STATE A DEMAND, AND THE FACT THAT THEY ARE NOT EQUAL.
 *
 * §4 offers three: you have the regulation, you have a list, or you have a
 * description. Its opening claim is the whole reason this file exists — **they
 * are not equal, and the environment says so.** A regulation gives every
 * requirement a citation. A list is matched and never invented against. A
 * description produces candidates *without* citation, and says so.
 *
 * Written down as data rather than as three headings on a form, for the reason
 * everything else in this environment is written down as data: the same three
 * claims are made in three places — on the block a person fills in, on the row
 * that comes back, and in the file that leaves the room — and three copies of
 * a sentence are how a screen comes to promise a citation that the derivation
 * behind it never produces.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT WAS ALREADY RUNNING BEFORE ANY OF THIS WAS NAMED
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Two of the three. `deriveDataRequirements` has always read a free-text demand
 * *and* a selection out of the policy library, which is C and a partial A
 * combining — and §4 says in as many words that A and C combining is the normal
 * path, because the regulation supplies the structure and your own text says
 * what *your* report wants from it. So the work here was never to build three
 * parsers. It was to name what was already happening, so that a visitor can see
 * which mode they are in and what it costs them, and to build the third.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND WHAT MODE A CANNOT BE HERE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * §4's mode A promises far more than a clause: templates, data points with
 * cell coordinates, dimensions, permitted values, hierarchies, published
 * validation rules with severity, and the cells that overlap other returns.
 * Every one of those hangs off a register this estate does not have — the
 * structured policy & regulation index, the sixth precondition — and typing a
 * plausible list of module names, versions and cell references here would be
 * this environment inventing the very register it argues has to be funded, in
 * a form a visitor could not tell from a real one.
 *
 * So mode A carries an `unbuilt` in the same shape `capabilities.ts` has used
 * four times, and the line the screen draws for it names that register out
 * loud. **Say what it would give and what is missing to give it** is the
 * pattern; a fifth use of it costs nothing and a fifth quiet omission would
 * cost the argument.
 */

export type InputModeId = 'regulation' | 'list' | 'description'

export interface InputMode {
  id: InputModeId
  /** §4's own letter. Kept for the record and for a report; the screen prints names, not letters. */
  letter: 'A' | 'B' | 'C'
  /** What the block asking for it is called, in English and in a visitor's words. */
  name: string
  /** What the person supplies, in one short phrase. */
  supply: string
  /**
   * THE ONE LINE THAT SAYS WHAT THIS MODE CAN AND CANNOT PRODUCE.
   *
   * Drawn under the legend of the block that asks for it, at the moment
   * somebody is choosing which of the three to fill in — which is the only
   * moment it is worth anything. A line rather than a paragraph, on the
   * standing rule that governs every screen in this plan: cut elements, not
   * words. Three paragraphs at the top of a form is the form explaining itself
   * instead of being legible, and the owner has said so five times.
   */
  costs: string
  /** Whether a requirement derived this way can carry a clause at all. Exactly one of the three can. */
  cites: boolean
  /** What is missing to give the rest of what this mode would give, where anything is. */
  unbuilt?: UnbuiltDependency
}

/**
 * In §4's order, which is strongest first. The screen asks them in the order a
 * person actually works — their own words, then the grounds, then the list they
 * already had — and the two orders are allowed to differ, because one is a
 * statement about what the modes buy and the other is a sequence somebody fills
 * in.
 */
export const INPUT_MODES: readonly InputMode[] = [
  {
    id: 'regulation',
    letter: 'A',
    name: 'The regulation and policy it rests on',
    supply: 'A selection out of the library, down to the article',
    costs:
      'Every requirement derived under a selection carries the clause it came from. Cell coordinates, dimensions and published validation rules need a Structured policy & regulation index, which nobody has built.',
    cites: true,
    unbuilt: {
      name: 'Structured policy & regulation index',
      costs:
        'A selection reaches the article and stops there. The rest of what a technical package holds — the templates, the data points with their cell coordinates, the dimensions and permitted values, the hierarchies, the published validation rules with their severity, and the cells that overlap other returns — is not in this estate in any form an agent could read, which is why the framework, the module and the version are not asked for either: four dropdowns of hand-typed names would be indistinguishable on screen from real ones.',
    },
  },
  {
    id: 'list',
    letter: 'B',
    name: 'A list you already have',
    supply: 'A csv, one name to a line',
    costs:
      'Matched line by line against the lexicon and the model, and nothing is invented: a line that names nothing here comes back as unrecognised rather than being dropped.',
    cites: false,
  },
  {
    id: 'description',
    letter: 'C',
    name: 'What you must be able to report, in your own words',
    supply: 'Free text',
    costs:
      'Candidates with no clause behind them, and every row says so. What you wrote is matched against the names this estate already holds — there is no language model here and nothing is read between the lines.',
    cites: false,
  },
]

export function inputMode(id: InputModeId): InputMode {
  const mode = INPUT_MODES.find((candidate) => candidate.id === id)
  /*
    Thrown rather than defaulted. A mode nobody declared would otherwise draw
    the first one's sentence under somebody else's block, which is the single
    failure this file exists to prevent — a screen promising a citation the
    derivation behind it never produces.
  */
  if (mode === undefined) throw new Error(`no such input mode: ${id}`)
  return mode
}

/**
 * WHICH OF THE THREE PRODUCED THIS ROW, OR NEITHER.
 *
 * A derived requirement already records where it came from and whether
 * anything can be cited for it, and between them those two settle the mode
 * without a fourth field having to be stored beside them and kept in step.
 *
 * The interesting case is `basis` with nothing citable behind it. That is
 * somebody's own sentence standing in a field labelled *what it rests on* —
 * the library resolved none of it, so what the agent actually read was the
 * text. Counting it as mode A because of the field it arrived in would credit
 * the regulation with a row that carries no clause, which is exactly the
 * arithmetic this file exists to keep honest.
 *
 * Two origins are not modes at all. A row somebody added by hand was not
 * derived from anything, and a definition followed across from a report that
 * already exists is the fourth kind of grounds §6.1 asks for beside the three.
 * Null rather than a fourth member, because *this was not one of the three
 * ways to state a demand* is what is true about both.
 */
export function modeOfOrigin(origin: RequirementOrigin, citable: boolean): InputModeId | null {
  switch (origin) {
    case 'basis':
      return citable ? 'regulation' : 'description'
    case 'wording':
      return 'description'
    case 'import':
      return 'list'
    case 'inherited':
    case 'added-by-hand':
      return null
  }
}

/** One derived row, in the only two respects the mode it came out of depends on. */
export interface Grounded {
  from: RequirementOrigin
  citations: readonly { citable: boolean }[]
}

/** The mode one derived requirement came out of, read off its own grounds. */
export function modeOfRow(row: Grounded): InputModeId | null {
  return modeOfOrigin(
    row.from,
    row.citations.some((citation) => citation.citable),
  )
}

/**
 * HOW A SET OF DERIVED ROWS SPLITS ACROSS THE THREE, COUNTED.
 *
 * §4 says a technical package fills about sixty per cent of a requirements
 * dossier and the rest is §5, and that figure is the argument for the whole
 * design. An environment that printed *60%* on a screen would be asserting it;
 * one that can say **how many of these particular rows carry a clause and how
 * many rest on somebody's own words** is showing it, at the size of the demand
 * actually in front of the visitor. So the split is counted off the rows the
 * table will draw, on the same rule every other figure here follows.
 *
 * `neither` is not a fourth mode. It is the rows nobody stated a demand for —
 * added by hand, or followed across from a report that already exists — and
 * folding them into any of the three would make one of the three look better
 * than it is.
 */
export function tallyOfModes(rows: readonly Grounded[]): Record<InputModeId | 'neither', number> {
  const tally: Record<InputModeId | 'neither', number> = { regulation: 0, list: 0, description: 0, neither: 0 }
  for (const row of rows) tally[modeOfRow(row) ?? 'neither'] += 1
  return tally
}

/* ======================================================================== */
/*  MODE B — A LIST, MATCHED AND NEVER INVENTED AGAINST                     */
/* ======================================================================== */

/** One line of somebody's list and what it turned out to be, where it turned out to be anything. */
export interface RecognisedLine {
  /** The line as they wrote it, because that is what they will look for on the screen. */
  line: string
  /** What the estate holds under that name. One where a model attribute carries it, several where a term does. */
  attributeIds: readonly string[]
}

export interface MatchedList {
  recognised: readonly RecognisedLine[]
  /** The lines that name nothing here — the output of this mode rather than its error state. */
  unrecognised: readonly string[]
}

/**
 * The name reduced to the part a match can be made on. Case and punctuation
 * are how one person writes *PD — regulatory, through-the-cycle* and another
 * writes *PD - regulatory through the cycle*; neither of them is a different
 * datum, and refusing the second would produce a residue that is about
 * typography rather than about the estate.
 */
function normalised(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * WHAT THE ESTATE ANSWERS TO, BUILT ONCE.
 *
 * The lexicon first and the model second, so that a name carried by both
 * resolves to the attribute that actually exists in the store rather than to
 * every attribute its term happens to name. Orphan attributes are in here on
 * purpose: an orphan is data the store holds and no term defines, and a list
 * naming one has found exactly the thing this environment says nobody can
 * currently see.
 */
function byName(): Map<string, string[]> {
  const index = new Map<string, string[]>()

  for (const term of terms) {
    const carried = attributes.filter((attribute) => !attribute.orphan && attribute.termId === term.id)
    if (carried.length > 0) {
      index.set(
        normalised(term.name),
        carried.map((attribute) => attribute.id),
      )
    }
  }

  for (const attribute of attributes) index.set(normalised(attribute.name), [attribute.id])

  return index
}

const NAMES = byName()

/**
 * A LIST, LINE BY LINE, WITH THE RESIDUE REPORTED RATHER THAN DROPPED.
 *
 * The match is on the whole name and never on part of one. A line reading
 * *value* resembles a dozen attributes and means none of them, and resolving it
 * to the nearest would be the agent deciding what somebody meant — the one
 * thing §4 says this mode does not do. So what comes back is what the estate
 * can stand behind, and everything else comes back as itself.
 *
 * Nothing is de-duplicated. Two lines carrying one name are two lines of
 * somebody's spreadsheet, and a list that came back shorter than it went in
 * would leave a person counting rows to find out what happened to theirs.
 */
export function matchAList(lines: readonly string[]): MatchedList {
  const recognised: RecognisedLine[] = []
  const unrecognised: string[] = []

  for (const line of lines) {
    const found = NAMES.get(normalised(line))
    if (found === undefined) unrecognised.push(line)
    else recognised.push({ line, attributeIds: found })
  }

  return { recognised, unrecognised }
}

/**
 * HOW AN UNRECOGNISED LINE IS NAMED WHERE A TABLE NEEDS A KEY FOR IT.
 *
 * A chain's table joins on the id the chain passes around, and every other row
 * in it is about an attribute. A line nothing here names is about no attribute
 * at all — that is the whole finding — so it needs an identity of its own, and
 * one a reader never sees: the table asks this pair to turn it back into the
 * line the person actually wrote.
 *
 * The position is in the key as well as the line, because two rows of somebody's
 * spreadsheet may carry the same phrase, and a key made of the phrase alone
 * would silently fold the second into the first. A list that came back a row
 * shorter than it went in is the failure this whole mode exists to avoid.
 */
export function unrecognisedLineId(at: number, line: string): string {
  return `unrecognised-line:${at}:${line}`
}

/** The line back out of that key, or null where the key is about something else. */
export function lineOfUnrecognisedId(id: string): string | null {
  const [kind = '', at = '', ...rest] = id.split(':')
  if (kind !== 'unrecognised-line' || at === '' || rest.length === 0) return null
  return rest.join(':')
}

/**
 * THE LINES OF A CSV, WHICH IS THE ONE FILE THIS READS.
 *
 * §4 says a list arrives as a csv or an xlsx. An xlsx is a zip of XML and the
 * dependency to unzip it is already here, so reading one is buildable — but a
 * half-read workbook is worse than no workbook at all, because the mode's whole
 * claim is that it reports what it did not recognise, and a sheet whose shared
 * strings were misread would report a residue that is an artefact of the reader
 * rather than a fact about the estate. **A mode that accepts a file it cannot
 * read is worse than one that says which files it takes**, so this takes a csv
 * and the field says so.
 *
 * The first column and nothing else. A requirements spreadsheet carries a
 * description, an owner and a due date beside the name, and reading a whole row
 * as one string would leave every line unrecognised for a reason nobody looking
 * at the screen could see. Semicolons separate as well as commas, because this
 * audience's own machines export both and a file that opens as a single column
 * is the exact complaint §8 already records about the other direction.
 *
 * A header row is not detected and not skipped. Guessing that the first line is
 * a heading would be guessing, and the honest result is better: *Attribute*
 * appears in the residue, where a reader can see what the agent made of it.
 */
export function linesOfACsv(text: string): string[] {
  return rowsOf(text)
    .map(firstField)
    .filter((line) => line !== '')
}

/**
 * AND THE SAME LIST TYPED IN RATHER THAN HANDED OVER.
 *
 * A second reader for the same thing, and the difference is the comma. In a
 * file it separates columns; in a box headed *the names on it, one to a line*
 * it is part of a name — *PD — regulatory, through-the-cycle* is one attribute
 * this estate holds, and cutting it at the comma would put half of it in the
 * residue under a heading claiming nothing here names it.
 *
 * So what a line is depends on what it arrived in, and both answers live here
 * rather than one of them being written out again beside the box that needed it.
 */
export function linesPastedIn(text: string): string[] {
  return rowsOf(text)
    .map((row) => row.trim())
    .filter((line) => line !== '')
}

/** A newline is a newline on either platform, and a trailing one ends nothing. */
function rowsOf(text: string): string[] {
  return text.split(/\r?\n/)
}

function firstField(row: string): string {
  const quoted = row.match(/^\s*"((?:[^"]|"")*)"/)
  if (quoted !== null) return quoted[1]!.replace(/""/g, '"').trim()
  return row.split(/[,;]/)[0]!.trim()
}
