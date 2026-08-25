import { entities } from './entities'
import {
  INPUT_KINDS,
  canStart,
  isAnswered,
  matches,
  missingRequired,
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
  id: 'threshold-here',
  label: 'Threshold',
  kind: 'number',
  required: false,
  readBy: ['control-quality-requirements'],
  why: 'The boundary decides which rows enter the population',
  options: { from: 'typed' },
  unit: 'EUR per debtor',
}

describe('the input kinds', () => {
  /**
   * EIGHT KINDS, AND THE LIST IS THE VOCABULARY EVERY LATER SCREEN DRAWS FROM.
   *
   * A screen that needed a ninth would be drawing a control this model never
   * declared, and the info panel beside it would have nothing to say about how
   * it is answered. The eight are the design's own.
   */
  test('there are eight, each named once', () => {
    expect(INPUT_KINDS).toHaveLength(8)
    expect(new Set(INPUT_KINDS).size).toBe(INPUT_KINDS.length)
  })

  test('the three that offer a choice are the three that take options', () => {
    expect(INPUT_KINDS.filter(takesOptions)).toEqual(['dropdown', 'cascading', 'multi'])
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
    for (const field of [aTextField, aChoiceField, anEntityField, anAmountField]) {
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
   * A NUMBER WITHOUT A UNIT IS A NUMBER NOBODY CAN CHECK.
   *
   * The threshold in the design is not *25,000* — it is 25,000 euro **per
   * debtor**, and the same figure read per instrument counts a different
   * population. The unit is where that lives, so a number field without one is
   * malformed and a field that is not a number may not carry one.
   */
  test('a number needs a unit, and only a number may have one', () => {
    expect(problemsWith({ ...anAmountField, unit: undefined })).not.toEqual([])
    expect(problemsWith({ ...aTextField, unit: 'EUR' })).not.toEqual([])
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
    expect(matches(anAmountField, { kind: 'amount', amount: 25_000, unit: 'EUR per debtor' })).toBe(true)
    expect(matches(anAmountField, { kind: 'amount', amount: 25_000, unit: 'EUR per instrument' })).toBe(false)
    expect(matches(anAmountField, { kind: 'amount', amount: Number.NaN, unit: 'EUR per debtor' })).toBe(false)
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
    expect(readFieldValue(anAmountField, { kind: 'amount', amount: 25_000, unit: 'EUR per debtor' })).toEqual({
      kind: 'amount',
      amount: 25_000,
      unit: 'EUR per debtor',
    })
  })

  test('a figure that arrives as a string is not read as a figure', () => {
    expect(readFieldValue(anAmountField, { kind: 'amount', amount: '25000', unit: 'EUR per debtor' })).toBeNull()
  })

  test('rubbish reads back as nothing at all', () => {
    expect(readFieldValue(aChoiceField, null)).toBeNull()
    expect(readFieldValue(aChoiceField, 'monthly')).toBeNull()
    expect(readFieldValue(aChoiceField, { kind: 'choice', option: 'fortnightly' })).toBeNull()
    expect(readFieldValue(aTextField, { kind: 'choice', option: 'monthly' })).toBeNull()
  })
})
