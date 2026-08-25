import { capabilities } from './capabilities'
import { entities } from './entities'
import { situationById, situations } from './situations'
import {
  EMPTY_SESSION,
  isEmptySession,
  readSession,
  serialiseSession,
  withBankProfileValue,
  withoutBankProfileValue,
} from './session'
import { estateWith } from '../derive/withSession'
import {
  canStart,
  isAnswered,
  labelOf,
  matches,
  missingRequired,
  mustBeSupplied,
  optionsFor,
  problemsWith,
  unbuiltBehind,
  type FieldValue,
} from './fields'
import {
  BANK_PROFILE_FIELD_IDS,
  bankProfileField,
  bankProfileFields,
  isBankProfileField,
  prefill,
  profileWith,
  readBankProfileOverlay,
  recursIn,
  registeredProfile,
  whatOnlyYouKnow,
  type BankProfileFieldId,
  type BankProfileOverlay,
} from './bankProfile'

/**
 * EVERY ANSWER THIS FIELD ADMITS, AND WHY IT IS EVERY ONE RATHER THAN SOME.
 *
 * This helper existed once as *some other answer* — one alternative per field,
 * the last option in the list — and a sweep built on it varied each field to
 * exactly one point. That sweep passed with a real derivation sitting in
 * `profileWith`, because the derivation was keyed on the *first* precision
 * option and the sweep only ever tried the last. One point per field cannot
 * catch a conditional; only the whole space can.
 *
 * The space is small enough to walk. Four ratings, four bases, four
 * frameworks, three precisions, six entities. The two open ones are sampled
 * rather than enumerated and there is no way around that: a figure has no
 * finite set of values, and the derogations are sentences out of a register
 * nobody has built, so nothing here knows what the admissible ones are. Both
 * are sampled around what the bank registered, which is where a derivation
 * written by somebody reading this file would be keyed.
 */
function everyAnswerFor(id: BankProfileFieldId): FieldValue[] {
  const field = bankProfileField(id)
  const options = optionsFor(field)
  const registered = registeredProfile[id]

  switch (field.kind) {
    case 'dropdown':
      return options.map((option) => ({ kind: 'choice', option: option.id }))

    case 'multi': {
      /*
        Nothing to choose from where the register is unbuilt, so the sentences
        the bank wrote are the only answers this environment has ever seen —
        one each, both together, none at all, and one nobody has typed yet.
      */
      const unbuilt = options.length === 0
      const known = unbuilt ? registeredValues(registered) : options.map((option) => option.id)
      const unwritten: FieldValue[] = unbuilt
        ? [{ kind: 'choices', options: ['A national option nobody has typed yet'] }]
        : []

      return [
        ...known.map((one): FieldValue => ({ kind: 'choices', options: [one] })),
        { kind: 'choices', options: known },
        { kind: 'choices', options: [] },
        ...unwritten,
      ]
    }

    case 'number':
      return [0, 1, 25_000, 9_999_999].map((amount) => ({ kind: 'amount', amount, unit: field.unit! }))

    case 'measure':
      return options.flatMap((basis) =>
        [0, 25_000, 9_999_999].map((amount): FieldValue => ({
          kind: 'measure',
          amount,
          unit: field.unit!,
          basis: basis.id,
        })),
      )

    default:
      throw new Error(`${id}: no answers enumerated for a ${field.kind}`)
  }
}

function registeredValues(value: FieldValue): string[] {
  return value.kind === 'choices' ? [...value.options] : []
}

/** Two answers, compared the way a screen compares them: by what they say. */
function equal(one: FieldValue, other: FieldValue): boolean {
  return JSON.stringify(one) === JSON.stringify(other)
}

describe('the eight only this bank knows', () => {
  /**
   * EIGHT, AND THEY ARE THE DESIGN'S OWN EIGHT.
   *
   * This is the block the whole demonstration turns on: the machine does the
   * sixty per cent nobody enjoys, and puts the forty per cent that needs
   * judgement on the table with the question attached. A ninth field arriving
   * here would be something the environment had decided a bank must also
   * declare, and one going missing would be a piece of judgement quietly
   * assumed.
   */
  test('there are eight of them, each named once', () => {
    expect(bankProfileFields).toHaveLength(8)
    expect(new Set(BANK_PROFILE_FIELD_IDS).size).toBe(8)
    expect(bankProfileFields.map((field) => field.id)).toEqual([...BANK_PROFILE_FIELD_IDS])
  })

  test('every one of them is a well-formed field', () => {
    for (const field of bankProfileFields) expect(problemsWith(field), field.id).toEqual([])
  })

  /**
   * EVERY FIELD NAMES A CAPABILITY THAT READS IT, AND THE CAPABILITY EXISTS.
   *
   * A field pointing at an agent that has been renamed or dropped is a
   * question whose answer goes nowhere, and it is the failure this catalogue
   * has already paid for once: the chains name agents by id for the same
   * reason, and are checked the same way. It has to be an *agent* rather than
   * a register, because a register takes no turn in front of a person and
   * could never be the thing that needed the answer.
   */
  test('every reader exists in the catalogue, and every one of them is an agent', () => {
    for (const field of bankProfileFields) {
      expect(field.readBy.length).toBeGreaterThan(0)
      for (const id of field.readBy) {
        const capability = capabilities.find((candidate) => candidate.id === id)
        expect(capability, `${field.id} names ${id}`).toBeDefined()
        expect(capability!.kind).toBe('agent')
      }
    }
  })

  test('every field says why the agent cannot work without it, in one sentence', () => {
    for (const field of bankProfileFields) {
      expect(field.why.trim(), field.id).not.toBe('')
      expect(/[.!?]\s+\S/.test(field.why.trim()), field.id).toBe(false)
    }
  })

  test('a field id that is not one of the eight is not one of the eight', () => {
    expect(isBankProfileField('consolidation-basis')).toBe(true)
    expect(isBankProfileField('cadence')).toBe(false)
    expect(() => bankProfileField('cadence' as BankProfileFieldId)).toThrow()
  })
})

describe('registered once', () => {
  /**
   * NOT ONE OF THE EIGHT IS EVER EMPTY, WHICH IS §2.1 MADE INTO A PROPERTY.
   *
   * *There is no empty form in this environment.* A visitor opening any
   * situation finds this block already answered from what the bank registered,
   * and changes what they disagree with. A field arriving here without a
   * registered value would put one empty control in the middle of a filled
   * block — which reads as *we did not know this one* rather than as *nobody
   * has answered it yet*.
   */
  test('every field has a registered value that fits it and counts as answered', () => {
    for (const field of bankProfileFields) {
      const value = registeredProfile[field.id as BankProfileFieldId]
      expect(value, field.id).toBeDefined()
      expect(matches(field, value), field.id).toBe(true)
      expect(isAnswered(field, value), field.id).toBe(true)
    }
  })

  /**
   * COUNTED, NEVER STORED — THE TWO FIGURES ARE FIGURES.
   *
   * The threshold and the materiality line are the only two numbers in the
   * block, and both carry a unit rather than a string somebody would have to
   * parse back out with whatever decimal separator their keyboard produced.
   */
  test('the two figures are numbers with units, not text', () => {
    for (const id of ['thresholds', 'materiality'] as const) {
      const value = registeredProfile[id]
      expect(value.kind === 'amount' || value.kind === 'measure', id).toBe(true)
      if (value.kind !== 'amount' && value.kind !== 'measure') throw new Error('unreachable')
      expect(Number.isFinite(value.amount)).toBe(true)
      expect(value.unit).toBe(bankProfileField(id).unit)
    }
  })

  /**
   * THE LEVEL THE BOUNDARY IS READ AT IS THE ANSWER, NOT THE CAPTION.
   *
   * §5's example for this field is not the figure — it is *the €25,000
   * boundary **at debtor level**, not per instrument*, and the level is
   * precisely what it says no supervisory package can contain. This field held
   * that as *EUR per debtor* written into its unit, which meant the field
   * asked its question and answered half of it unchangeably: a visitor who
   * reads the boundary per instrument had their answer refused by the unit
   * check and handed back the bank's, with nothing on screen to say why.
   *
   * So the basis is one of two the field offers, this bank registered *per
   * debtor* because that is what this bank registered, and a visitor who reads
   * it the other way says so and it sticks.
   */
  test('the threshold offers the level it is read at, and this bank reads it per debtor', () => {
    const field = bankProfileField('thresholds')
    expect(field.kind).toBe('measure')
    expect(optionsFor(field).map((option) => option.id)).toEqual(['per-debtor', 'per-instrument'])

    const registered = registeredProfile.thresholds
    if (registered.kind !== 'measure') throw new Error('unreachable')
    expect(registered.basis).toBe('per-debtor')
    expect(labelOf(field, registered.basis)).toMatch(/debtor/i)
  })

  test('a visitor who reads the boundary per instrument keeps that reading', () => {
    const field = bankProfileField('thresholds')
    const perInstrument: FieldValue = { kind: 'measure', amount: 25_000, unit: field.unit!, basis: 'per-instrument' }

    expect(matches(field, perInstrument)).toBe(true)
    expect(profileWith({ thresholds: perInstrument }).thresholds).toEqual(perInstrument)
    /* And it is still there after the session it was written into is read back. */
    expect(readBankProfileOverlay({ thresholds: perInstrument }).thresholds).toEqual(perInstrument)
  })

  test('the entity perimeter offers the estate register, and is a choice within it', () => {
    const field = bankProfileField('legal-entities')
    expect(optionsFor(field).map((option) => option.id)).toEqual(entities.map((entity) => entity.id))

    const registered = registeredProfile['legal-entities']
    if (registered.kind !== 'choices') throw new Error('unreachable')
    /*
      Fewer than the register holds, and that is the argument rather than an
      oversight. A perimeter that always equalled the whole register would look
      derivable, and this block exists precisely because it is not.
    */
    expect(registered.options.length).toBeLessThan(entities.length)
    expect(registered.options.length).toBeGreaterThan(0)
  })

  /**
   * ONE FIELD'S OPTIONS COME FROM A REGISTER NOBODY HAS BUILT, AND IT SAYS SO.
   *
   * Which derogations and national options apply is a fact about this bank and
   * its national supervisor, chosen from a structured index of policy and
   * regulation — the sixth precondition, which does not exist. A list typed
   * out here would be indistinguishable on screen from a real one, and the
   * visitor would have no way to know the environment had made it up. So the
   * field offers nothing, names what is missing, and says what the absence
   * costs.
   */
  test('derogations wait on a register nobody has built, named with its cost', () => {
    const field = bankProfileField('derogations')
    const unbuilt = unbuiltBehind(field)
    expect(unbuilt).not.toBeNull()
    expect(unbuilt!.name).toMatch(/policy/i)
    expect(unbuilt!.costs.trim()).not.toBe('')
    expect(optionsFor(field)).toEqual([])
  })

  /**
   * WHERE THERE IS NO REGISTER, THE ANSWER IS ITS OWN LABEL — AND THAT IS A
   * RULE NOW RATHER THAN A REMARK.
   *
   * The derogations this bank declared are sentences, because there is no
   * index to look an id up in. A component that reached for an option's
   * `label` would draw two blank chips in the one field whose emptiness this
   * environment is trying to be honest about, so nothing reaches for an
   * option: everything that prints a chosen value asks the field what to
   * print, and the field answers with the sentence itself.
   */
  test('a declared derogation prints as what was written, and an entity as its name', () => {
    const field = bankProfileField('derogations')
    const registered = registeredProfile.derogations
    if (registered.kind !== 'choices') throw new Error('unreachable')

    expect(registered.options.length).toBeGreaterThan(0)
    for (const chosen of registered.options) {
      expect(labelOf(field, chosen)).toBe(chosen)
      expect(labelOf(field, chosen).trim()).not.toBe('')
    }

    const perimeter = bankProfileField('legal-entities')
    const inScope = registeredProfile['legal-entities']
    if (inScope.kind !== 'choices') throw new Error('unreachable')
    for (const chosen of inScope.options) {
      expect(labelOf(perimeter, chosen)).toBe(entities.find((entity) => entity.id === chosen)!.name)
    }
  })

  test('every other field can be checked against something', () => {
    for (const field of bankProfileFields) {
      if (field.id === 'derogations') continue
      expect(unbuiltBehind(field), field.id).toBeNull()
    }
  })
})

describe('pre-filled everywhere it recurs', () => {
  /**
   * WHERE A FIELD RECURS IS DERIVED FROM WHO READS IT, NOT LISTED BY HAND.
   *
   * A situation is a chain of agents; a field names the agents that read it.
   * The block a situation shows is therefore an intersection, computed, and
   * that is what keeps it honest: an agent added to a chain in
   * `situations.ts` immediately brings the facts it needs with it, and a hand
   * kept table of *which situation shows which field* would be a second place
   * for the answer to live and would fall silently out of step the first time
   * a chain changed.
   */
  test('a field appears in exactly the situations whose chain holds one of its readers', () => {
    for (const situation of situations) {
      const shown = whatOnlyYouKnow(situation.id).map((field) => field.id)
      for (const field of bankProfileFields) {
        const read = field.readBy.some((id) => situation.chain.includes(id))
        expect(shown.includes(field.id), `${situation.id} / ${field.id}`).toBe(read)
      }
    }
  })

  /**
   * SETTING UP A NEW USE CASE ASKS ALL EIGHT, BECAUSE THE DESIGN SAYS IT DOES.
   *
   * §6.1 lists *the eight from §5* against the intake, FRIM & BLDM, the DQ
   * Generator and availability. That is the one situation where every fact in
   * this block is needed at once, and it is the test that keeps the derivation
   * above from quietly answering *none*: an intersection that came out empty
   * would still satisfy the rule and would show a blank block on the busiest
   * screen in the environment.
   */
  test('all eight are asked when a new use case is set up', () => {
    expect(whatOnlyYouKnow('set-up-a-use-case').map((field) => field.id)).toEqual([...BANK_PROFILE_FIELD_IDS])
  })

  /**
   * LINEAGE ASKS FOR NOTHING, AND THIS BLOCK IS PART OF WHAT IT DOES NOT ASK.
   *
   * §6.5 says it flatly: the lineage agent comes into motion when a check
   * falls and picks up the attribute that fell. Naming it as a reader of the
   * criticality rating was harmless where it stood — the DQ Generator reads
   * the rating in that same chain — but it was the sole reason the rating
   * appeared in the *What only you know* block of **Reconcile**, whose own
   * table in §6.6 asks for a perimeter, a threshold, derogations and a
   * precision and never for a rating. A reader named for no reason is a wrong
   * block waiting for the first chain that changes.
   *
   * Which is not to say lineage needs nothing at all. §6.8 gives it five
   * fields of its own — the report, the reference period, the depth, the
   * level, and the CDE selection that is the cost knob of the whole programme.
   * Those are that situation's questions and they arrive with it; none of them
   * is one of the eight this bank registered once.
   */
  test('nothing in the block is asked because lineage runs', () => {
    for (const field of bankProfileFields) {
      expect(field.readBy, field.id).not.toContain('lineage-qa')
    }
    expect(whatOnlyYouKnow('reconcile-two-reports').map((field) => field.id)).not.toContain('criticality')
  })

  test('every situation asks at least one of them, and every field is asked somewhere', () => {
    for (const situation of situations) expect(whatOnlyYouKnow(situation.id).length, situation.id).toBeGreaterThan(0)
    for (const id of BANK_PROFILE_FIELD_IDS) expect(recursIn(id).length, id).toBeGreaterThan(0)
  })

  test('the block keeps the order the eight are registered in, wherever it is shown', () => {
    for (const situation of situations) {
      const shown = whatOnlyYouKnow(situation.id).map((field) => field.id)
      expect(shown).toEqual(BANK_PROFILE_FIELD_IDS.filter((id) => shown.includes(id)))
    }
  })

  /**
   * PRE-FILLED IN EVERY SITUATION THAT ASKS IT, WITH NOTHING RETYPED.
   *
   * This is the promise the block is sold on. Registering the consolidation
   * basis once and being asked for it again in the next situation would make
   * the registration worthless, and it is what every intake form this is meant
   * to replace does today.
   */
  test('every field a situation asks arrives already answered', () => {
    const profile = profileWith({})
    for (const situation of situations) {
      const answers = prefill(situation.id, profile)
      for (const field of whatOnlyYouKnow(situation.id)) {
        expect(isAnswered(field, answers[field.id]), `${situation.id} / ${field.id}`).toBe(true)
      }
      expect(Object.keys(answers).sort()).toEqual(whatOnlyYouKnow(situation.id).map((f) => f.id).sort())
    }
  })

  /**
   * CHANGED IN ONE PLACE, CHANGED EVERYWHERE — AND THE REGISTERED FIGURE STAYS
   * WHAT IT WAS.
   *
   * Both halves matter. If a visitor's correction reached only the situation
   * they made it in, the block would be eight questions asked once per screen
   * with a memory of nothing. And if it overwrote what the bank registered,
   * there would be no way back to the record's own answer — the difference
   * between *somebody considered this and disagreed* and *this is what we
   * registered* is the difference the provenance tiers exist to keep.
   */
  test('one correction reaches every situation that asks the field, and leaves the register alone', () => {
    for (const id of BANK_PROFILE_FIELD_IDS) {
      /* Whatever this field admits that the bank did not register — every field has at least one. */
      const different = everyAnswerFor(id).find((answer) => !equal(answer, registeredProfile[id]))
      expect(different, `${id} admits an answer other than the registered one`).toBeDefined()

      const corrected = profileWith({ [id]: different! })
      expect(corrected[id], id).toEqual(different)
      expect(registeredProfile[id], id).not.toEqual(different)

      /* *Everywhere* is only worth something because every one of the eight is asked more than once. */
      const asking = recursIn(id)
      expect(asking.length, id).toBeGreaterThan(1)

      for (const situationId of asking) {
        expect(prefill(situationId, corrected)[id], `${situationId} / ${id}`).toEqual(different)
      }
    }
  })

  test('correcting one field moves nothing else', () => {
    const unit = bankProfileField('materiality').unit!
    const corrected = profileWith({ materiality: { kind: 'amount', amount: 250_000, unit } })
    for (const id of BANK_PROFILE_FIELD_IDS) {
      if (id === 'materiality') expect(corrected[id]).not.toEqual(registeredProfile[id])
      else expect(corrected[id], id).toEqual(registeredProfile[id])
    }
  })

  /**
   * A CORRECTION THAT DOES NOT FIT ITS FIELD IS NOT A CORRECTION.
   *
   * It arrives from a session file written by an older version or edited by
   * hand. Taking it would run four agents on a consolidation basis that is not
   * one of the four, and every count underneath would be counted on a
   * perimeter nobody chose — so the registered answer stands instead.
   */
  test('an overlay value that does not fit its field falls back to what was registered', () => {
    const nonsense = profileWith({ 'consolidation-basis': { kind: 'choice', option: 'whatever-we-feel-like' } })
    expect(nonsense['consolidation-basis']).toEqual(registeredProfile['consolidation-basis'])
  })
})

describe('the run is gated on the required ones', () => {
  /**
   * SIX OF THE EIGHT HOLD THE BUTTON, AND THE TWO THAT DO NOT ARE THE TWO A
   * BANK MAY HONESTLY HAVE NOTHING TO SAY ABOUT.
   *
   * No derogation applies to plenty of use cases, and plenty of populations
   * have no threshold on them. Requiring either would teach a visitor to type
   * something they do not have — the same failure as declaring more precision
   * than you hold, which this very block warns about two fields down.
   *
   * The other six are what the agents cannot run without, which is all this
   * flag has ever been about. It is *not* the asterisk: §2.1 puts these eight
   * in the pre-filled half of its sentence and §6.1 lists them as one row with
   * no mark on it, and the test below is where that lives. Demoting the six to
   * match the mark would have been the wrong repair — it would leave the first
   * screen that offers an empty consolidation basis free to start a run on
   * nothing, which is the failure this gate exists for.
   */
  test('six are required, and the two that are not are the derogations and the threshold', () => {
    const optional = bankProfileFields.filter((field) => !field.required).map((field) => field.id)
    expect(optional).toEqual(['derogations', 'thresholds'])
  })

  /**
   * AND NOT ONE OF THEM CARRIES AN ASTERISK, ANYWHERE IT IS SHOWN.
   *
   * *Everything else is pre-filled from what this bank already registered, and
   * changeable* — that is what §2.1 says this block is, and §6.1's row for the
   * eight carries no mark. A screen that printed six asterisks over the one
   * block a visitor does not have to fill in would be teaching them to
   * re-answer eight questions the bank answered once, which is precisely the
   * intake form this whole thing replaces.
   */
  test('the block asks nothing of the visitor in any situation that shows it', () => {
    for (const situation of situations) {
      const answers = prefill(situation.id, profileWith({}))
      for (const field of whatOnlyYouKnow(situation.id)) {
        expect(mustBeSupplied(field, answers), `${situation.id} / ${field.id}`).toBe(false)
      }
    }
  })

  /**
   * UNTIL SOMEBODY EMPTIES ONE, WHICH IS THE MOMENT THE MARK MEANS SOMETHING.
   *
   * Clearing the perimeter takes one click, and from that click the visitor
   * *does* have something to supply. The mark and the gate arrive together and
   * name the same field, which is the whole reason they are computed from one
   * place rather than declared in two.
   */
  test('a cleared perimeter is asked for again, and it is the only thing asked', () => {
    const fields = whatOnlyYouKnow('set-up-a-use-case')
    const cleared = {
      ...prefill('set-up-a-use-case', profileWith({})),
      'legal-entities': { kind: 'choices' as const, options: [] },
    }

    expect(fields.filter((field) => mustBeSupplied(field, cleared)).map((field) => field.id)).toEqual([
      'legal-entities',
    ])
    expect(missingRequired(fields, cleared).map((field) => field.id)).toEqual(['legal-entities'])
  })

  test('the block as registered starts the agents', () => {
    for (const situation of situations) {
      const fields = whatOnlyYouKnow(situation.id)
      expect(canStart(fields, prefill(situation.id, profileWith({}))), situation.id).toBe(true)
    }
  })

  /**
   * A REQUIRED FIELD CLEARED GATES THE RUN, WHICH IS THE ONLY WAY IT EVER CAN.
   *
   * Everything here arrives answered, so the gate is not there to catch an
   * unfilled form — it is there to catch the visitor who cleared the entity
   * perimeter to see what happened. That takes one click on a multi-select,
   * and an environment that ran the availability agent over an empty perimeter
   * would report that nothing is available anywhere.
   */
  test('clearing the perimeter stops the agents, and names the field that stopped them', () => {
    const fields = whatOnlyYouKnow('set-up-a-use-case')
    const cleared = {
      ...prefill('set-up-a-use-case', profileWith({})),
      'legal-entities': { kind: 'choices' as const, options: [] },
    }

    expect(canStart(fields, cleared)).toBe(false)
    expect(missingRequired(fields, cleared).map((field) => field.id)).toEqual(['legal-entities'])
  })

  test('clearing the threshold stops nothing', () => {
    const fields = whatOnlyYouKnow('set-up-a-use-case')
    const { thresholds: _removed, ...withoutThreshold } = prefill('set-up-a-use-case', profileWith({}))
    expect(canStart(fields, withoutThreshold)).toBe(true)
  })
})

describe('what the environment may not claim', () => {
  /**
   * CRITICALITY IS NEVER COMPUTED, AND THIS IS WHERE THAT IS PINNED.
   *
   * Every organisation that tried to produce this rating with a formula
   * abandoned the attempt, without exception, and an environment that let it
   * look computed would be making exactly the claim the design forbids. So:
   * the four ratings are a fixed list, and the rating that comes out is the
   * one that went in — never a function of anything else in the block.
   */
  test('criticality offers the four ratings and nothing else', () => {
    expect(optionsFor(bankProfileField('criticality')).map((option) => option.label)).toEqual([
      'Critical',
      'Important',
      'Significant',
      'Unimportant',
    ])
  })

  /**
   * THE RATING THAT COMES OUT IS THE ONE THAT WENT IN, FOR EVERY ANSWER THE
   * BLOCK CAN CARRY.
   *
   * *Not computed* is an identity and has to be pinned as one:
   * `profileWith(overlay).criticality` is `overlay.criticality` where there is
   * one and the registered rating where there is not, always, whatever else
   * the overlay says. Anything weaker is a sample, and a sample is what let a
   * real derivation — *precision to the unit means the element is critical* —
   * sit in `profileWith` while every test passed, because it was keyed on the
   * one precision the sample never tried.
   *
   * The first sweep varies one field over its whole space. The second varies
   * two at a time, over the product of theirs, because a derivation keyed on a
   * pair escapes any number of one-at-a-time sweeps and pairs are what a
   * scoring model is made of — *critical when the materiality line is low and
   * the perimeter is wide*. Six hundred-odd combinations is nothing to walk,
   * so there is no reason to leave that door open.
   *
   * What is left uncovered, said out loud: a derivation keyed on three fields
   * at once where none of the three sits at its registered answer, and any
   * figure or derogation sentence outside the sampled ones. Both are reachable
   * by extending the enumeration above rather than by changing the claim.
   */
  test('the rating is the one that was declared, whatever else the block says', () => {
    expect(everyAnswerFor('criticality')).toHaveLength(4)

    for (const id of BANK_PROFILE_FIELD_IDS) {
      for (const answer of everyAnswerFor(id)) {
        /* An answer the field would refuse is dropped by `profileWith`, which would pass this for the wrong reason. */
        expect(matches(bankProfileField(id), answer), `${id} admits its own answers`).toBe(true)

        const expected = id === 'criticality' ? answer : registeredProfile.criticality
        expect(profileWith({ [id]: answer }).criticality, `${id} alone`).toEqual(expected)
      }
    }

    const ids = [...BANK_PROFILE_FIELD_IDS]
    for (let first = 0; first < ids.length; first += 1) {
      for (let second = first + 1; second < ids.length; second += 1) {
        const [one, other] = [ids[first]!, ids[second]!]
        for (const answer of everyAnswerFor(one)) {
          for (const otherAnswer of everyAnswerFor(other)) {
            const overlay = { [one]: answer, [other]: otherAnswer } as BankProfileOverlay
            expect(profileWith(overlay).criticality, `${one} with ${other}`).toEqual(
              overlay.criticality ?? registeredProfile.criticality,
            )
          }
        }
      }
    }
  })

  test('criticality says out loud that no formula produces it', () => {
    expect(bankProfileField('criticality').warning ?? '').toMatch(/formula/i)
  })

  /**
   * DECLARED PRECISION IS A TRAP AND IS SHOWN AS ONE.
   *
   * It is the materiality threshold wearing the clothes of a formatting
   * choice, and that is exactly how it gets answered wrongly: somebody
   * declares figures to the euro because it looks more diligent, and thereby
   * shrinks their own tolerance band until comparisons that were always going
   * to differ start reporting as failures. The field has to say that, and it
   * has to carry the other half too — that a figure may never be nudged so
   * that a total appears to add up.
   */
  test('declared precision warns that more precision than you have manufactures failures', () => {
    const warning = bankProfileField('declared-precision').warning ?? ''
    expect(warning).toMatch(/manufactur/i)
    expect(warning).toMatch(/tolerance/i)
    expect(warning).toMatch(/add up|adjusted|nudged/i)
  })

  test('declared precision is described as a threshold rather than as formatting', () => {
    const field = bankProfileField('declared-precision')
    expect(`${field.why} ${field.warning ?? ''}`).not.toMatch(/format/i)
  })
})

describe('where a correction is kept', () => {
  const overlay = { criticality: { kind: 'choice' as const, option: 'significant' } }

  /**
   * A CORRECTION IS A FACT ABOUT THE VISITOR, SO IT LIVES WHERE THE OTHER
   * FACTS ABOUT THE VISITOR LIVE.
   *
   * The session already holds decisions, raised demands and adjusted
   * assumptions, for one reason: none of them can be derived from the estate,
   * because none of them came from the estate. A corrected consolidation basis
   * is the same kind of thing, and giving it a store of its own would mean two
   * mechanisms with two lifetimes — the visitor's decisions surviving a reload
   * while their perimeter did not, and *reset* clearing one of them.
   */
  test('a correction survives being written out and read back', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'criticality', overlay.criticality)
    const read = readSession(serialiseSession(session))
    expect(read.ok).toBe(true)
    if (!read.ok) throw new Error('unreachable')
    expect(read.session.bankProfile).toEqual(overlay)
  })

  test('a session holding only a correction is not an empty session', () => {
    expect(isEmptySession(EMPTY_SESSION)).toBe(true)
    expect(isEmptySession(withBankProfileValue(EMPTY_SESSION, 'criticality', overlay.criticality))).toBe(false)
  })

  test('setting a correction back removes it rather than writing the registered answer into it', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'criticality', overlay.criticality)
    expect(withoutBankProfileValue(session, 'criticality').bankProfile).toEqual({})
  })

  test('a stored correction that does not fit its field is dropped on the way in', () => {
    expect(readBankProfileOverlay({ criticality: { kind: 'choice', option: 'catastrophic' } })).toEqual({})
    expect(readBankProfileOverlay({ 'a-field-nobody-declared': { kind: 'text', text: 'x' } })).toEqual({})
    expect(readBankProfileOverlay('not a record')).toEqual({})
    expect(readBankProfileOverlay(undefined)).toEqual({})
  })

  /**
   * AND IT DROPS ON ITS OWN, WHICH IS THE HALF THAT MATTERS TO THE VISITOR.
   *
   * A correction is the one thing in a session that cannot be recomputed:
   * somebody considered what the bank registered and disagreed with it.
   * Discarding the other seven to punish the eighth would throw that away over
   * a rating a hand-edited file spelled wrong — so each entry is read on its
   * own and the ones that fit stand.
   */
  test('one unreadable correction does not take the readable ones with it', () => {
    const read = readBankProfileOverlay({
      criticality: { kind: 'choice', option: 'catastrophic' },
      'consolidation-basis': { kind: 'choice', option: 'liquidity' },
      'a-field-nobody-declared': { kind: 'text', text: 'x' },
      materiality: { kind: 'amount', amount: 250_000, unit: 'EUR' },
      thresholds: { kind: 'measure', amount: 40_000, unit: 'EUR', basis: 'per-instrument' },
    })

    expect(read).toEqual({
      'consolidation-basis': { kind: 'choice', option: 'liquidity' },
      materiality: { kind: 'amount', amount: 250_000, unit: 'EUR' },
      thresholds: { kind: 'measure', amount: 40_000, unit: 'EUR', basis: 'per-instrument' },
    })
    /* And the rating the file got wrong is the register's own, not a blank. */
    expect(profileWith(read).criticality).toEqual(registeredProfile.criticality)
  })

  /**
   * AND THE ONE DOOR INTO IT IS THE DOOR EVERYTHING ELSE USES.
   *
   * `estateWith(session)` is how a view reaches a derivation in this
   * environment, and the resolved profile goes through it for the same reason
   * every figure does: an estate is rebuilt whenever the session changes, so
   * nothing read off it can outlive the correction that changed it. A screen
   * reading `registeredProfile` directly would print the bank's answer beside
   * figures counted on the visitor's.
   */
  test('the estate answers with the profile as corrected', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'criticality', overlay.criticality)
    expect(estateWith(session).bankProfile().criticality).toEqual(overlay.criticality)
    expect(estateWith(EMPTY_SESSION).bankProfile()).toEqual(registeredProfile)
  })

  test('a situation reached through the estate is pre-filled from the correction', () => {
    const session = withBankProfileValue(EMPTY_SESSION, 'criticality', overlay.criticality)
    const estate = estateWith(session)
    const situation = situationById('establish-lineage')
    expect(prefill(situation.id, estate.bankProfile()).criticality).toEqual(overlay.criticality)
  })
})
