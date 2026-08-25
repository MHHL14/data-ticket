import {
  LADDER,
  SOURCE_CHANGE_CLASSES,
  classify,
  type SourceChangeClass,
} from './sourceChangeClass'

/**
 * §6.4'S THREE ARGUMENTS, PINNED AS BEHAVIOUR.
 *
 * The class drives the regime, a change cut into pieces to duck a threshold is
 * refused rather than classified, and doubt resolves upward. All three are
 * things a screen could be made to *say*; what is checked here is that the
 * classification actually comes out differently.
 */

const REGISTERED = { amount: 25_000, unit: 'EUR', basis: 'per-debtor' }

/** The ordinary case: certain of the class, and not a slice of something larger. */
function of(which: SourceChangeClass, over: Partial<Parameters<typeof classify>[0]> = {}) {
  return classify({ class: which, partOfALargerChange: false, inDoubt: false, threshold: REGISTERED, ...over })
}

describe('the class drives the regime', () => {
  test('every one of the five falls under a regime of its own', () => {
    const regimes = SOURCE_CHANGE_CLASSES.map((entry) => of(entry.id).regime)

    expect(regimes).not.toContain(null)
    expect(new Set(regimes).size).toBe(SOURCE_CHANGE_CLASSES.length)
  })

  /**
   * *Where it comes from is material; how much of it you use is a
   * notification.* The one sentence the dropdown exists to carry, and the one
   * a severity dial would have flattened.
   */
  test('switching where the data comes from is material, and more of the same source is not', () => {
    expect(of('another-source').regime).toBe('material')
    expect(of('more-or-fresher').regime).toBe('notification')
    expect(LADDER.indexOf('notification')).toBeGreaterThan(LADDER.indexOf('material'))
  })

  test('a schema change is change management', () => {
    expect(of('schema').regime).toBe('change-management')
  })

  /** No impact assessment at all, and it appears as a property of the service agreement. */
  test('a timing change asks for no impact assessment', () => {
    const timing = of('timing')

    expect(timing.assessmentOwed).toBe(false)
    expect(timing.regime).toBe('service-level')
    for (const other of ['another-source', 'more-or-fresher', 'schema', 'retire'] as const) {
      expect(of(other).assessmentOwed).toBe(true)
    }
  })

  /**
   * RETIRING IS A DIFFERENT REGIME, NOT A HEAVIER ONE.
   *
   * The easy mistake, and the one a five-step dropdown invites: read the list
   * as a severity dial and retiring lands at the top of it. It is an exit,
   * lifecycle and retention problem — a tested exit strategy, a named
   * alternative, handover of the data — and none of those is what a materiality
   * assessment produces.
   */
  test('retiring the source is its own regime rather than the heaviest one', () => {
    const retire = of('retire')

    expect(retire.regime).toBe('exit')
    expect(retire.regime).not.toBe('material')
    expect(LADDER).not.toContain('exit')

    const asked = retire.requires.join(' ').toLowerCase()
    expect(asked).toContain('exit strategy')
    expect(asked).toContain('alternative')
    expect(asked).toContain('hand')
  })
})

describe('a change may not be cut into smaller pieces', () => {
  test('a slice of a larger change is refused rather than classified', () => {
    const sliced = of('more-or-fresher', { partOfALargerChange: true })

    expect(sliced.regime).toBeNull()
    expect(sliced.refused).not.toBeNull()
    expect(sliced.refused!.toLowerCase()).toContain('smaller pieces')
  })

  /** And the refusal is not something a shrug gets round: it is read before doubt is. */
  test('the refusal holds even where the class is in doubt', () => {
    const both = of('another-source', { partOfALargerChange: true, inDoubt: true })

    expect(both.regime).toBeNull()
    expect(both.refused).not.toBeNull()
  })

  test('an ordinary change is not refused', () => {
    for (const entry of SOURCE_CHANGE_CLASSES) expect(of(entry.id).refused).toBeNull()
  })
})

describe('in doubt the higher category holds', () => {
  test('doubt lifts a light class to the highest on the ladder', () => {
    const light = of('more-or-fresher')
    const doubted = of('more-or-fresher', { inDoubt: true })

    expect(light.regime).toBe('notification')
    expect(doubted.regime).toBe(LADDER[0])
    expect(doubted.regime).toBe('material')
  })

  test('it lifts the two off the ladder as well, because doubt is doubt about which class it is', () => {
    expect(of('timing', { inDoubt: true }).regime).toBe('material')
    expect(of('timing', { inDoubt: true }).assessmentOwed).toBe(true)
    expect(of('retire', { inDoubt: true }).regime).toBe('material')
  })

  test('and says that it did, rather than presenting the higher category as the reading', () => {
    expect(of('more-or-fresher', { inDoubt: true }).because.toLowerCase()).toContain('doubt')
  })
})

describe('the threshold, which is the most honest field of the eight', () => {
  /**
   * Nowhere in data regulation is there a quantitative threshold. What is
   * required is that the threshold exists, is written down, is applied
   * consistently, and that the classification is signed by two people.
   */
  test('the environment says no quantitative threshold exists rather than supplying one', () => {
    for (const entry of SOURCE_CHANGE_CLASSES) {
      expect(of(entry.id).ladder.toLowerCase()).toContain('no quantitative threshold')
    }
  })

  test('a registered threshold puts the classification on the quantitative ladder, and none puts it on the qualitative one', () => {
    expect(of('schema').ladder).toContain('25,000')
    expect(of('schema', { threshold: null }).ladder.toLowerCase()).toContain('qualitative')
    expect(of('schema', { threshold: null }).ladder).not.toContain('25,000')
  })

  /**
   * FOUR EYES, INCLUDING WHERE YOU CONCLUDE A CRITERION DOES NOT APPLY.
   *
   * The half everybody drops. A timing change owes no impact assessment and
   * still owes the signature, because *we decided this one was out of scope* is
   * exactly the conclusion two people have to have reached.
   */
  test('every outcome is signed by two people, including the one that owes no assessment and the refusal', () => {
    for (const entry of SOURCE_CHANGE_CLASSES) {
      expect(of(entry.id).fourEyes.trim()).not.toBe('')
    }
    expect(of('timing').fourEyes.toLowerCase()).toContain('four')
    expect(of('schema', { partOfALargerChange: true }).fourEyes.trim()).not.toBe('')
  })
})
