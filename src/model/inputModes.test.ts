import {
  INPUT_MODES,
  inputMode,
  lineOfUnrecognisedId,
  linesOfACsv,
  linesPastedIn,
  matchAList,
  modeOfOrigin,
  tallyOfModes,
  unrecognisedLineId,
  type InputModeId,
} from './inputModes'
import { attributeById, attributes } from './attributes'
import { termById, terms } from './terms'

/**
 * THE THREE ARE NOT EQUAL, AND THE MODEL IS WHERE THAT IS WRITTEN DOWN.
 *
 * §4 offers three ways to state a demand — a regulation, a list, a description
 * — and the whole of its opening claim is that they buy different things. A
 * screen that offered them as three boxes of equal weight would be the one
 * dishonesty this environment cannot survive: somebody would type a paragraph,
 * receive twenty requirements, and have no way of knowing that not one of them
 * could be cited to anything.
 *
 * So what these pin is not that three modes exist. It is that each one says
 * what it produces and what it cannot, that a row derived under one of them
 * carries exactly the grounds that mode can give it, and that the mode which
 * matches a list against the estate reports what it failed to recognise rather
 * than quietly returning the part that worked.
 */

describe('the three ways to state a demand', () => {
  test('there are three of them and no fourth', () => {
    expect(INPUT_MODES.map((mode) => mode.id)).toEqual(['regulation', 'list', 'description'])
    expect(INPUT_MODES.map((mode) => mode.letter)).toEqual(['A', 'B', 'C'])
  })

  test('every one of them says what you supply and what it costs you', () => {
    for (const mode of INPUT_MODES) {
      expect(mode.name.trim()).not.toBe('')
      expect(mode.supply.trim()).not.toBe('')
      expect(mode.costs.trim()).not.toBe('')
    }
  })

  /**
   * One line, because the screen draws it under the legend of the block it
   * belongs to and the owner's standing instruction on every screen in this
   * plan is to cut elements rather than words. A paragraph here is a paragraph
   * three times over, at the top of the form.
   */
  test('what it costs is a line and not a paragraph', () => {
    for (const mode of INPUT_MODES) {
      expect(mode.costs.length).toBeLessThanOrEqual(220)
    }
  })

  /**
   * The load-bearing inequality. Only the mode that starts from a selection out
   * of the library can put a clause behind a requirement; the other two say so
   * rather than attaching the nearest article they can find.
   */
  test('only the regulation gives a requirement a clause', () => {
    expect(INPUT_MODES.filter((mode) => mode.cites).map((mode) => mode.id)).toEqual(['regulation'])
  })

  /**
   * And the mode that does cite says what it still cannot give, under the name
   * of the thing that would give it. The cascading framework · module ·
   * version, the cell coordinates, the dimensions and the published validation
   * rules all hang off a register nobody has built, and this environment states
   * that in the same shape it states every other missing precondition.
   */
  test('the regulation names what is missing to give the rest of what it would give', () => {
    const regulation = inputMode('regulation')
    expect(regulation.unbuilt).not.toBeUndefined()
    expect(regulation.unbuilt!.name.trim()).not.toBe('')
    expect(regulation.unbuilt!.costs.trim()).not.toBe('')
    /* In step with the line the screen actually draws, or the screen says less than the model knows. */
    expect(regulation.costs).toContain(regulation.unbuilt!.name)
  })

  test('a mode can be looked up by id and an unknown one is refused', () => {
    for (const mode of INPUT_MODES) expect(inputMode(mode.id).name).toBe(mode.name)
    expect(() => inputMode('taxonomy' as InputModeId)).toThrow()
  })
})

describe('which mode a derived row came out of', () => {
  test('a selection the library resolves is the regulation, and carries its clause', () => {
    expect(modeOfOrigin('basis', true)).toBe('regulation')
  })

  /**
   * A basis somebody supplied in their own words is a description wearing a
   * basis field's label. It resolves to nothing, so what the agent actually
   * read was the text — and the row has to be counted where its grounds are.
   */
  test('a basis the library cannot resolve is a description', () => {
    expect(modeOfOrigin('basis', false)).toBe('description')
  })

  test('what somebody wrote is a description, and a row off their list is the list', () => {
    expect(modeOfOrigin('wording', false)).toBe('description')
    expect(modeOfOrigin('import', false)).toBe('list')
  })

  /**
   * Two origins are not ways of stating a demand at all. A row somebody typed
   * in themselves was not derived, and a definition followed across from
   * another report is a fourth kind of grounds §6.1 asks for beside the three.
   * Counting either as a mode would credit a mode with work it did not do.
   */
  test('a row you added and a definition you inherited are neither', () => {
    expect(modeOfOrigin('added-by-hand', false)).toBeNull()
    expect(modeOfOrigin('inherited', true)).toBeNull()
  })
})

/**
 * §4's own argument, made arithmetically. A technical package fills about sixty
 * per cent of a requirements dossier and the rest is §5 — a figure worth being
 * able to *show* on the demand in front of somebody rather than assert at them.
 */
describe('how a set of derived rows splits across the three', () => {
  const cited = { from: 'basis' as const, citations: [{ citable: true }] }
  const wrote = { from: 'wording' as const, citations: [{ citable: false }] }
  const brought = { from: 'import' as const, citations: [{ citable: false }] }
  const mine = { from: 'added-by-hand' as const, citations: [{ citable: false }] }

  test('counts each row under the mode that produced it', () => {
    expect(tallyOfModes([cited, cited, wrote, brought])).toEqual({
      regulation: 2,
      description: 1,
      list: 1,
      neither: 0,
    })
  })

  /**
   * A row nobody stated a demand for is counted apart. Folded into any of the
   * three it would make that one look better than it is — and the row somebody
   * typed themselves is exactly the one no mode may take credit for.
   */
  test('and keeps the rows that came out of no mode at all out of the three', () => {
    expect(tallyOfModes([mine, mine])).toEqual({ regulation: 0, description: 0, list: 0, neither: 2 })
  })

  test('nothing derived is nought everywhere rather than an absent key', () => {
    expect(tallyOfModes([])).toEqual({ regulation: 0, description: 0, list: 0, neither: 0 })
  })
})

describe('a list, matched line by line', () => {
  const anAttribute = attributes.find((attribute) => !attribute.orphan)!

  test('a line naming something the model holds resolves to it', () => {
    const matched = matchAList([anAttribute.name])
    expect(matched.unrecognised).toEqual([])
    expect(matched.recognised).toEqual([{ line: anAttribute.name, attributeIds: [anAttribute.id] }])
  })

  test('a line naming a term in the lexicon resolves to what carries it', () => {
    const term = terms.find((candidate) => attributes.some((attribute) => attribute.termId === candidate.id))!
    const matched = matchAList([term.name])
    expect(matched.unrecognised).toEqual([])
    expect(matched.recognised[0]!.attributeIds.length).toBeGreaterThan(0)
    for (const id of matched.recognised[0]!.attributeIds) {
      expect(attributeById(id).termId).toBe(term.id)
    }
  })

  test('case and punctuation do not decide whether a line is recognised', () => {
    const matched = matchAList([`  ${anAttribute.name.toUpperCase()} `])
    expect(matched.recognised[0]!.attributeIds).toEqual([anAttribute.id])
  })

  /**
   * THE POINT OF THE WHOLE MODE. What it did not recognise is the output, not
   * an error state: a line naming nothing here is the second and more expensive
   * kind of not having something — not that the datum is missing, but that
   * nobody can tell whether it is.
   */
  test('a line naming nothing here is reported rather than dropped', () => {
    const matched = matchAList([anAttribute.name, 'Counterparty vibe score'])
    expect(matched.unrecognised).toEqual(['Counterparty vibe score'])
    expect(matched.recognised.map((row) => row.line)).toEqual([anAttribute.name])
  })

  test('every line comes back somewhere, whichever list it lands in', () => {
    const lines = [anAttribute.name, 'Counterparty vibe score', termById(anAttribute.termId).name]
    const matched = matchAList(lines)
    expect(matched.recognised.length + matched.unrecognised.length).toBe(lines.length)
  })

  /**
   * It invents nothing. A near match is not a match: the estate holds an
   * attribute whose name begins with this line, and resolving to it would be
   * the agent deciding what somebody meant.
   */
  test('a line that merely resembles something here is not recognised', () => {
    const [first] = anAttribute.name.split(' ')
    expect(matchAList([first!]).unrecognised).toEqual([first])
  })

  /**
   * EVERY NAME IN THE ESTATE ANSWERS TO ITSELF, AND NONE OF THEM ANSWERS TO
   * SOMETHING ELSE'S.
   *
   * The index is a map from a normalised name to what carries it, so two
   * attributes reaching the same normalised name would silently lose one of
   * them — and the loss would show up as a line in somebody's residue under a
   * heading claiming nothing here names it. Checked over the whole estate
   * rather than a sample, because that is the only version of this claim worth
   * making.
   */
  test('every attribute in the estate is recognised by its own name, and resolves to itself', () => {
    for (const attribute of attributes) {
      expect(matchAList([attribute.name]).recognised).toEqual([
        { line: attribute.name, attributeIds: [attribute.id] },
      ])
    }
  })

  test('and every term in the lexicon resolves to attributes that carry it', () => {
    for (const term of terms) {
      for (const row of matchAList([term.name]).recognised) {
        for (const id of row.attributeIds) expect(attributeById(id).termId).toBe(term.id)
      }
    }
  })
})

/**
 * A LINE NOTHING NAMES STILL NEEDS A NAME OF ITS OWN.
 *
 * A chain's table joins on the id it passes around and every other row in it is
 * about an attribute. These are about no attribute at all — which is the whole
 * finding — so they carry an identity a reader never sees and the table asks
 * for the line back.
 */
describe('naming a line nothing here recognises', () => {
  test('the line comes back out of its own key, and nothing else does', () => {
    expect(lineOfUnrecognisedId(unrecognisedLineId(0, 'Counterparty vibe score'))).toBe('Counterparty vibe score')
    expect(lineOfUnrecognisedId('days-past-due')).toBeNull()
    expect(lineOfUnrecognisedId('unrecognised-line:')).toBeNull()
  })

  /**
   * Two rows of somebody's spreadsheet may carry the same phrase, and a key made
   * of the phrase alone would fold the second into the first. A list that came
   * back a row shorter than it went in is the failure this whole mode exists to
   * avoid.
   */
  test('two lines carrying the same phrase are two things, and both keep the phrase', () => {
    const first = unrecognisedLineId(0, 'Counterparty vibe score')
    const second = unrecognisedLineId(1, 'Counterparty vibe score')

    expect(first).not.toBe(second)
    expect(lineOfUnrecognisedId(second)).toBe('Counterparty vibe score')
  })

  /** A phrase with a colon in it is one phrase, however many pieces the key splits into. */
  test('and a line that has a colon in it survives the round trip', () => {
    expect(lineOfUnrecognisedId(unrecognisedLineId(3, 'Exposure: at default'))).toBe('Exposure: at default')
  })
})

describe('the file a list arrives in', () => {
  test('one name per line, blank lines and the line endings of either platform aside', () => {
    expect(linesOfACsv('Days past due\r\n\r\nIFRS 9 stage\n')).toEqual(['Days past due', 'IFRS 9 stage'])
  })

  /**
   * The first column and nothing else. A requirements spreadsheet carries a
   * description, an owner and a due date beside the name, and reading the whole
   * row as one string would leave every line unrecognised for a reason nobody
   * could see.
   */
  test('the first column of a row, with its quotes taken off', () => {
    expect(linesOfACsv('"Days past due",who wants it,when\nIFRS 9 stage,Frits,June')).toEqual([
      'Days past due',
      'IFRS 9 stage',
    ])
  })

  test('a semicolon does the same work as a comma, because this audience exports both', () => {
    expect(linesOfACsv('Days past due;description\nIFRS 9 stage;description')).toEqual([
      'Days past due',
      'IFRS 9 stage',
    ])
  })

  test('an empty file is no lines rather than one empty one', () => {
    expect(linesOfACsv('')).toEqual([])
    expect(linesOfACsv('\n \n')).toEqual([])
  })

  /**
   * AND THE SAME LIST TYPED IN RATHER THAN HANDED OVER, WHERE A COMMA IS PART
   * OF A NAME.
   *
   * In a file the comma separates columns. In a box headed *the names on it,
   * one to a line* it is inside one — *PD — regulatory, through-the-cycle* is
   * an attribute this estate holds — and cutting there would put half of
   * somebody's phrase in the residue under a heading claiming nothing here
   * names it.
   */
  test('a list typed in keeps its commas, and still drops the blank lines', () => {
    expect(linesPastedIn('PD — regulatory, through-the-cycle\n\nDays past due')).toEqual([
      'PD — regulatory, through-the-cycle',
      'Days past due',
    ])
    expect(linesPastedIn('  \r\n')).toEqual([])
  })

  test('and a name typed in with its comma still resolves to what the estate holds', () => {
    const typed = linesPastedIn('PD — regulatory, through-the-cycle')
    expect(matchAList(typed).unrecognised).toEqual([])
  })
})
