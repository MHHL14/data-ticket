import { entities } from './entities'
import {
  INPUT_KINDS,
  canStart,
  isAnswered,
  isCounted,
  labelOf,
  matches,
  missingRequired,
  mustBeSupplied,
  optionsFor,
  problemsWith,
  readFieldValue,
  takesOptions,
  unbuiltBehind,
  valueKindOf,
  type Answers,
  type Field,
} from './fields'

/* A well-formed field of each shape, to vary one thing at a time against. */
const aTextField: Field = {
  id: 'in-your-own-words',
  label: 'What you need to report, in your own words',
  kind: 'textarea',
  required: true,
  readBy: ['intake-agent'],
  why: 'Every requirement points back at a phrase in it',
  options: { from: 'typed' },
}

const aChoiceField: Field = {
  id: 'cadence',
  label: 'Cadence',
  kind: 'dropdown',
  required: true,
  readBy: ['intake-agent'],
  why: 'A rhythm is tested against what the suppliers actually deliver',
  options: {
    from: 'list',
    options: [
      { id: 'monthly', label: 'Monthly' },
      { id: 'quarterly', label: 'Quarterly' },
    ],
  },
}

const anEntityField: Field = {
  id: 'entities-here',
  label: 'Entities',
  kind: 'multi',
  required: true,
  readBy: ['availability-readiness'],
  why: 'Availability is answered per entity',
  options: { from: 'register', register: 'entities' },
}

const anAmountField: Field = {
  id: 'materiality-here',
  label: 'Materiality',
  kind: 'number',
  required: false,
  readBy: ['control-quality-requirements'],
  why: 'A deviation either earns a decision or does not, and this is where that line sits',
  options: { from: 'typed' },
  unit: 'EUR',
}

/**
 * A FIGURE THAT IS ONLY HALF AN ANSWER WITHOUT THE LEVEL IT IS READ AT.
 *
 * The design's own example: twenty-five thousand euro **per debtor** rather
 * than per instrument. Both halves are the bank's judgement and only one of
 * them is a number, which is why this shape exists at all — see the kind's own
 * note in `fields.ts`.
 */
const aMeasureField: Field = {
  id: 'threshold-here',
  label: 'Threshold',
  kind: 'measure',
  required: false,
  readBy: ['control-quality-requirements'],
  why: 'The boundary decides which rows enter the population, and reading it per debtor rather than per instrument counts a different one',
  options: {
    from: 'list',
    options: [
      { id: 'per-debtor', label: 'Per debtor' },
      { id: 'per-instrument', label: 'Per instrument' },
    ],
  },
  unit: 'EUR',
}

describe('the input kinds', () => {
  /**
   * THE KINDS ARE THE VOCABULARY EVERY LATER SCREEN DRAWS FROM.
   *
   * A screen that needed a tenth would be drawing a control this model never
   * declared, and the info panel beside it would have nothing to say about how
   * it is answered. The nine are the design's own — the ninth included, which
   * arrived when the threshold's *per debtor rather than per instrument* was
   * read as what the design says it is: a judgement the bank makes, and so an
   * answer rather than a caption.
   */
  test('there are nine, each named once', () => {
    expect(INPUT_KINDS).toHaveLength(9)
    expect(new Set(INPUT_KINDS).size).toBe(INPUT_KINDS.length)
  })

  test('the kinds that offer a choice are the ones that take options', () => {
    expect(INPUT_KINDS.filter(takesOptions)).toEqual(['dropdown', 'cascading', 'multi', 'measure'])
  })

  test('the kinds that carry a figure are the ones that are counted', () => {
    expect(INPUT_KINDS.filter(isCounted)).toEqual(['number', 'measure'])
  })

  /**
   * AN UPLOAD HOLDS NO VALUE IN THIS MODEL, AND SAYING SO IS THE POINT.
   *
   * A file is not an answer the environment can pre-fill, compare or carry
   * from one situation to the next — it is a thing a person hands over, read
   * by whatever reads it and not by this model. Giving it a value kind would
   * invite a later screen to store the file in the session, which is the one
   * place a hundred megabytes must never end up.
   */
  test('every kind but upload has a value kind', () => {
    for (const kind of INPUT_KINDS) {
      if (kind === 'upload') expect(valueKindOf(kind)).toBeNull()
      else expect(valueKindOf(kind)).not.toBeNull()
    }
  })
})

describe('a well-formed field', () => {
  test('the examples above are all well formed', () => {
    for (const field of [aTextField, aChoiceField, anEntityField, anAmountField, aMeasureField]) {
      expect(problemsWith(field), field.id).toEqual([])
    }
  })

  /**
   * EVERY FIELD NAMES A CAPABILITY THAT READS IT, AND SAYS WHY.
   *
   * These two are one rule wearing two hats. A field nobody reads is a
   * question asked for the form's sake, and the environment's whole argument
   * is that it asks for nothing it does not use. A field with no reason is
   * worse: the info panel prints *what it needs from you, and why*, and a
   * field arriving without the second half turns that heading into a list of
   * labels — which is the form a bank already has.
   */
  test('a field with no reader is not well formed', () => {
    expect(problemsWith({ ...aTextField, readBy: [] })).not.toEqual([])
  })

  test('a field with no reason is not well formed', () => {
    expect(problemsWith({ ...aTextField, why: '' })).not.toEqual([])
  })

  /**
   * THE REASON IS ONE SENTENCE, AND THE MODEL HOLDS IT TO THAT.
   *
   * It is drawn in a panel beside a field somebody is trying to answer. A
   * paragraph there is a paragraph nobody reads, and the constraint has been
   * given often enough on this project to be worth pinning rather than
   * remembering.
   */
  test('a reason that runs to two sentences is not well formed', () => {
    expect(problemsWith({ ...aTextField, why: 'It is read by the intake. And by the next agent too' })).not.toEqual([])
  })

  test('a chooser with nothing to choose from is not well formed', () => {
    expect(problemsWith({ ...aChoiceField, options: { from: 'typed' } })).not.toEqual([])
    expect(problemsWith({ ...aChoiceField, options: { from: 'list', options: [] } })).not.toEqual([])
  })

  test('a typed field carrying a list of options is not well formed', () => {
    expect(problemsWith({ ...aTextField, options: aChoiceField.options })).not.toEqual([])
  })

  /**
   * A MEASURE IS COUNTED AND CHOSEN AT ONCE, WHICH IS WHY IT IS IN BOTH LISTS.
   *
   * It carries a figure, so it needs a unit like any other counted thing; and
   * it carries the basis that figure is read on, chosen from the field's own
   * options like any other chooser. Neither half is optional and neither half
   * is a special case for one field: whichever field later asks for a limit,
   * a floor or a tolerance, the level it is read at is the same kind of
   * judgement and gets the same shape.
   */
  test('the two counted kinds are the ones that carry a unit', () => {
    expect(problemsWith({ ...anAmountField, unit: undefined })).not.toEqual([])
    expect(problemsWith({ ...aMeasureField, unit: undefined })).not.toEqual([])
    for (const field of [aTextField, aChoiceField, anEntityField]) {
      expect(problemsWith({ ...field, unit: 'EUR' }), field.id).not.toEqual([])
    }
  })

  test('a measure with nothing to read the figure on is not well formed', () => {
    expect(problemsWith({ ...aMeasureField, options: { from: 'typed' } })).not.toEqual([])
    expect(problemsWith({ ...aMeasureField, options: { from: 'list', options: [] } })).not.toEqual([])
  })

  /**
   * A WARNING THAT SAYS NOTHING IS WORSE THAN NO WARNING.
   *
   * The line is drawn in yellow beside a field somebody is answering, so an
   * empty one is a marked, coloured, entirely blank paragraph. Whether a field
   * *needs* one cannot be settled here — that is a judgement about the
   * particular question, and a list of the fields that must carry one would be
   * one file's knowledge written into another's rules. What can be settled
   * here is that a warning which exists says something.
   */
  test('a warning that is there but says nothing is not well formed', () => {
    expect(problemsWith({ ...anAmountField, warning: '   ' })).not.toEqual([])
    expect(problemsWith({ ...anAmountField, warning: 'Declaring a line you cannot defend is worse than none' })).toEqual(
      [],
    )
  })
})

describe('where the options come from', () => {
  test('a literal list is its own options', () => {
    expect(optionsFor(aChoiceField).map((option) => option.id)).toEqual(['monthly', 'quarterly'])
  })

  /**
   * THE ENTITY REGISTER IS THE ESTATE'S OWN, NOT A LIST COPIED BESIDE IT.
   *
   * An entity added to the register has to appear in every field that offers
   * entities, without anybody remembering to add it twice. That is the same
   * argument the situations make about naming agents by id, and it is the
   * reason a register is an option source rather than a convention.
   */
  test('a register field offers the register', () => {
    expect(optionsFor(anEntityField).map((option) => option.id)).toEqual(entities.map((entity) => entity.id))
  })

  test('a typed field offers nothing to choose from', () => {
    expect(optionsFor(aTextField)).toEqual([])
  })

  /**
   * A FIELD WHOSE REGISTER NOBODY HAS BUILT SAYS SO, AND OFFERS NO LIST.
   *
   * The alternative is a plausible-looking dropdown of options somebody typed
   * out here, which would be this environment inventing the very register it
   * is arguing has to be built. Four screens already say that nothing on the
   * selected list answers a question; a field does it the same way, with the
   * cost of the absence attached rather than a shrug.
   */
  test('an unbuilt register offers no options, and names what is missing and what it costs', () => {
    const field: Field = {
      ...anEntityField,
      options: {
        from: 'unbuilt',
        dependency: { name: 'Structured policy & regulation index', costs: 'It is typed out by hand' },
      },
    }
    expect(problemsWith(field)).toEqual([])
    expect(optionsFor(field)).toEqual([])
    expect(unbuiltBehind(field)?.name).toBe('Structured policy & regulation index')
    expect(unbuiltBehind(field)?.costs).not.toBe('')
  })

  test('a field with a register behind it has nothing unbuilt behind it', () => {
    expect(unbuiltBehind(anEntityField)).toBeNull()
  })

  /**
   * WHAT IS PRINTED FOR A CHOSEN VALUE IS A RULE, NOT A COMPONENT'S HABIT.
   *
   * A stored value is an id and a screen prints a label, so something has to
   * turn one into the other — and where the register is unbuilt there is
   * nothing to turn it in, so the value is its own label. That was a sentence
   * in a comment until a component drew a row of blank chips for the
   * derogations this bank actually declared. It is a function now, and the
   * component that skips it is the only one that can get it wrong.
   */
  test('a chosen value prints its label, and prints itself where there is no list', () => {
    expect(labelOf(aChoiceField, 'monthly')).toBe('Monthly')
    expect(labelOf(anEntityField, entities[0]!.id)).toBe(entities[0]!.name)
    expect(labelOf(aMeasureField, 'per-instrument')).toBe('Per instrument')

    const unbuilt: Field = {
      ...anEntityField,
      options: {
        from: 'unbuilt',
        dependency: { name: 'Structured policy & regulation index', costs: 'It is typed out by hand' },
      },
    }
    expect(labelOf(unbuilt, 'A national option taken on the retail exposure boundary')).toBe(
      'A national option taken on the retail exposure boundary',
    )
  })
})

describe('a value against its field', () => {
  test('a value of the wrong kind does not match', () => {
    expect(matches(aChoiceField, { kind: 'text', text: 'monthly' })).toBe(false)
    expect(matches(aTextField, { kind: 'choice', option: 'monthly' })).toBe(false)
  })

  test('a choice matches only when the option exists', () => {
    expect(matches(aChoiceField, { kind: 'choice', option: 'monthly' })).toBe(true)
    expect(matches(aChoiceField, { kind: 'choice', option: 'fortnightly' })).toBe(false)
  })

  test('a multi-select matches only when every option exists', () => {
    expect(matches(anEntityField, { kind: 'choices', options: [entities[0]!.id, entities[1]!.id] })).toBe(true)
    expect(matches(anEntityField, { kind: 'choices', options: [entities[0]!.id, 'a-bank-nobody-has'] })).toBe(false)
  })

  /**
   * COUNTED, NEVER STORED — WHICH FOR A FIELD MEANS A FIGURE IS A NUMBER.
   *
   * A threshold typed into a string is a threshold nothing can compare, and
   * the first screen that wanted to would parse it back out with whatever
   * separator the visitor's keyboard produced. The unit travels with it,
   * checked, because a figure whose unit has drifted from its field is worse
   * than no figure at all.
   */
  test('an amount is a number, carrying the unit its field declares', () => {
    expect(matches(anAmountField, { kind: 'amount', amount: 25_000, unit: 'EUR' })).toBe(true)
    expect(matches(anAmountField, { kind: 'amount', amount: 25_000, unit: 'USD' })).toBe(false)
    expect(matches(anAmountField, { kind: 'amount', amount: Number.NaN, unit: 'EUR' })).toBe(false)
  })

  /**
   * A MEASURE IS BOTH HALVES, AND THE SECOND HALF IS THE ONE THAT IS OFTEN
   * DECIDED FOR THE VISITOR.
   *
   * Twenty-five thousand euro per debtor and twenty-five thousand euro per
   * instrument are the same figure over two different populations, and which
   * one this bank means is exactly the judgement the design says no package
   * can contain. So the basis is checked like any other choice — a basis the
   * field does not offer is refused — and a visitor who reads the boundary the
   * other way gets an answer that fits, rather than one that is quietly
   * dropped.
   */
  test('a measure carries its figure and the basis it is read on, both checked', () => {
    expect(matches(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-debtor' })).toBe(true)
    expect(matches(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-instrument' })).toBe(true)
    expect(matches(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-obligor' })).toBe(false)
    expect(matches(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'USD', basis: 'per-debtor' })).toBe(false)
    expect(matches(aMeasureField, { kind: 'measure', amount: Number.NaN, unit: 'EUR', basis: 'per-debtor' })).toBe(
      false,
    )
    expect(matches(aMeasureField, { kind: 'amount', amount: 25_000, unit: 'EUR' })).toBe(false)
  })

  test('a measure with a figure and a basis counts as answered', () => {
    expect(isAnswered(aMeasureField, { kind: 'measure', amount: 0, unit: 'EUR', basis: 'per-instrument' })).toBe(true)
    expect(isAnswered(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR', basis: '' })).toBe(false)
    expect(isAnswered(aMeasureField, undefined)).toBe(false)
  })
})

describe('the run is gated on what is required', () => {
  const fields = [aTextField, aChoiceField, anEntityField, anAmountField]

  const answered: Answers = {
    'in-your-own-words': { kind: 'text', text: 'The quarterly exposure return' },
    cadence: { kind: 'choice', option: 'quarterly' },
    'entities-here': { kind: 'choices', options: [entities[0]!.id] },
  }

  test('nothing answered means every required field is missing, and the agents cannot start', () => {
    expect(missingRequired(fields, {}).map((field) => field.id)).toEqual([
      'in-your-own-words',
      'cadence',
      'entities-here',
    ])
    expect(canStart(fields, {})).toBe(false)
  })

  /**
   * THE OPTIONAL FIELD NEVER GATES, WHICH IS THE HALF THAT IS EASY TO GET
   * WRONG.
   *
   * Only a required field holds the button. A threshold left alone is a use
   * case with no threshold, which is a real answer and not an unfinished form
   * — and an environment that blocked on it would be teaching visitors to type
   * a number they do not have, which is the same failure as declaring more
   * precision than you hold.
   */
  test('every required field answered starts the agents, with the optional one still empty', () => {
    expect(missingRequired(fields, answered)).toEqual([])
    expect(canStart(fields, answered)).toBe(true)
  })

  /**
   * EMPTY IS NOT ANSWERED, AND A MULTI-SELECT IS WHERE THAT BITES.
   *
   * Every one of these fields arrives pre-filled, so the only way a required
   * one goes missing is that somebody cleared it — and clearing every entity
   * out of a perimeter is one click. The gate has to catch the cleared field
   * as firmly as the never-answered one, because on screen the two look
   * identical.
   */
  test('a required field cleared to nothing gates the run again', () => {
    const cleared: Answers = { ...answered, 'entities-here': { kind: 'choices', options: [] } }
    expect(missingRequired(fields, cleared).map((field) => field.id)).toEqual(['entities-here'])
    expect(canStart(fields, cleared)).toBe(false)
  })

  /**
   * THE ASTERISK IS NOT THE GATE, AND A PRE-FILLED FIELD IS WHERE THEY PART.
   *
   * §2.1 gives the mark one meaning — *required before the agents can start* —
   * against *everything else is pre-filled from what this bank already
   * registered, and changeable*. A required field that arrives answered is in
   * the second half of that sentence: the gate still holds, and there is
   * nothing being asked of the visitor, so a mark beside it is an instruction
   * to do what is already done. Clear it and the mark returns with the gate.
   */
  test('a required field that arrives answered asks nothing of the visitor', () => {
    expect(missingRequired(fields, answered)).toEqual([])
    for (const field of fields) expect(mustBeSupplied(field, answered), field.id).toBe(false)

    const cleared: Answers = { ...answered, 'entities-here': { kind: 'choices', options: [] } }
    expect(mustBeSupplied(anEntityField, cleared)).toBe(true)
    expect(mustBeSupplied(aChoiceField, cleared)).toBe(false)
  })

  test('on a blank form the mark and the gate say the same thing', () => {
    for (const field of fields) expect(mustBeSupplied(field, {}), field.id).toBe(field.required)
  })

  test('a blank line of text is not an answer either', () => {
    const blank: Answers = { ...answered, 'in-your-own-words': { kind: 'text', text: '   ' } }
    expect(canStart(fields, blank)).toBe(false)
  })

  /**
   * A VALUE THAT DOES NOT FIT ITS FIELD IS NOT AN ANSWER.
   *
   * It reaches here from one place: a session file written by an older version
   * of this environment, or by hand. Treating it as an answer would run the
   * agents over a consolidation basis that is not one of the four, and every
   * figure below it would be counted on a perimeter nobody chose.
   */
  test('an answer naming an option that does not exist does not count as answered', () => {
    const wrong: Answers = { ...answered, cadence: { kind: 'choice', option: 'fortnightly' } }
    expect(isAnswered(aChoiceField, wrong.cadence)).toBe(false)
    expect(canStart(fields, wrong)).toBe(false)
  })
})

describe('reading a value back', () => {
  /**
   * A STORED ANSWER OUTLIVES THE CODE THAT WROTE IT, SO IT IS CHECKED.
   *
   * The same rule the session already holds itself to: anything unreadable is
   * dropped rather than trusted. It is checked *against its field*, which is
   * the only place that knows a cadence has two options and a threshold is
   * counted in euro per debtor.
   */
  test('a good value reads back as itself', () => {
    expect(readFieldValue(aChoiceField, { kind: 'choice', option: 'monthly' })).toEqual({
      kind: 'choice',
      option: 'monthly',
    })
    expect(readFieldValue(anAmountField, { kind: 'amount', amount: 25_000, unit: 'EUR' })).toEqual({
      kind: 'amount',
      amount: 25_000,
      unit: 'EUR',
    })
    expect(
      readFieldValue(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-instrument' }),
    ).toEqual({ kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-instrument' })
  })

  test('a figure that arrives as a string is not read as a figure', () => {
    expect(readFieldValue(anAmountField, { kind: 'amount', amount: '25000', unit: 'EUR' })).toBeNull()
    expect(readFieldValue(aMeasureField, { kind: 'measure', amount: '25000', unit: 'EUR', basis: 'per-debtor' })).toBeNull()
  })

  /**
   * A STORED MEASURE WITHOUT ITS BASIS IS HALF AN ANSWER, AND HALF IS NOT
   * ENOUGH.
   *
   * It is what a file written before the basis was answerable looks like, and
   * taking it would mean this model choosing the missing half itself — which
   * is the whole failure the kind exists to end.
   */
  test('a measure missing the level it is read on reads back as nothing', () => {
    expect(readFieldValue(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR' })).toBeNull()
    expect(
      readFieldValue(aMeasureField, { kind: 'measure', amount: 25_000, unit: 'EUR', basis: 'per-obligor' }),
    ).toBeNull()
  })

  test('rubbish reads back as nothing at all', () => {
    expect(readFieldValue(aChoiceField, null)).toBeNull()
    expect(readFieldValue(aChoiceField, 'monthly')).toBeNull()
    expect(readFieldValue(aChoiceField, { kind: 'choice', option: 'fortnightly' })).toBeNull()
    expect(readFieldValue(aTextField, { kind: 'choice', option: 'monthly' })).toBeNull()
  })
})
