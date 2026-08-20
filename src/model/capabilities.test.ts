import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { capabilities, capabilityById, capabilitiesToBuild, ownedCapabilities, unownedCapabilities } from './capabilities'
import type { Capability } from './types'
import { registerById } from './registers'
import { initiativeById, initiatives } from './initiatives'

describe('capabilities', () => {
  test('ids are unique', () => {
    expect(new Set(capabilities.map((capability) => capability.id)).size).toBe(capabilities.length)
  })

  test('every register it reads or writes exists', () => {
    for (const capability of capabilities) {
      for (const id of [...capability.reads, ...capability.writes]) {
        expect(() => registerById(id)).not.toThrow()
      }
    }
  })

  test('every initiative it belongs to exists', () => {
    for (const capability of capabilities) {
      for (const id of capability.initiativeIds) {
        expect(() => initiativeById(id)).not.toThrow()
      }
    }
  })

  test('every dependency and every part is a real capability', () => {
    const known = new Set(capabilities.map((capability) => capability.id))
    for (const capability of capabilities) {
      for (const id of [...capability.dependsOn, ...capability.composedOf]) {
        expect(known.has(id)).toBe(true)
      }
    }
  })

  test('nothing depends on itself, directly or through a chain', () => {
    const byId = new Map(capabilities.map((capability) => [capability.id, capability]))
    function reaches(from: string, target: string, seen = new Set<string>()): boolean {
      if (seen.has(from)) return false
      seen.add(from)
      const node = byId.get(from)
      if (!node) return false
      return node.dependsOn.some((next) => next === target || reaches(next, target, seen))
    }
    for (const capability of capabilities) {
      expect(reaches(capability.id, capability.id)).toBe(false)
    }
  })

  test('most of the catalogue still has to be built', () => {
    expect(capabilitiesToBuild().length).toBeGreaterThan(capabilities.length / 2)
  })

  /*
    This slot used to hold `the intake scan is a composition, not an agent`,
    and it pinned the wrong thing. The catalogue described an orchestration of
    four agents that answered the seven intake questions in one pass; the
    initiative owner's own five describe a leaf agent that helps a person
    *write* a request — business requirements, CDEs, quality requirements,
    entity scope, policy translated into requirement definitions — and runs no
    other agent at all. The old test could only pass by keeping the wrong
    thing, so it is replaced rather than relaxed.
  */
  test('the intake agent is a leaf agent — it helps somebody write a request, it does not run other agents', () => {
    const intake = capabilityById('intake-agent')
    expect(intake.kind).toBe('agent')
    expect(intake.composedOf).toHaveLength(0)
  })

  /**
   * Nothing in the catalogue is a composition today, and that is a statement
   * rather than an oversight: the one entry that was is now known to have
   * described something else, and the "seven answers at once" it stood for is
   * an effect of the integrated workflow rather than a thing to build. The
   * `composedOf` mechanism stays — it is the model's only way of saying a
   * capability is nothing but its parts — but this pins the fact that no
   * capability currently uses it, so the several universally-quantified tests
   * about compositions elsewhere are known-empty on purpose instead of
   * silently vacuous.
   */
  test('no capability in the catalogue is a composition today', () => {
    expect(capabilities.filter((capability) => capability.composedOf.length > 0)).toHaveLength(0)
  })

  /*
    This slot used to hold `a capability may belong to two initiatives`, and
    it asked for the wrong thing. Nothing in the source material puts one
    capability under two owners; the test could only be satisfied by inventing
    an ownership, and an invented ownership on a model whose whole subject is
    ownership is the wrong kind of invention. The three tests below pin what
    the owner conversations actually recorded instead — the absence of joint
    ownership, and the two crossings that do exist, which are of two different
    kinds and neither of them shared ownership.
  */

  test('no capability is jointly owned — every one has exactly one owner or none', () => {
    for (const capability of capabilities) {
      expect(capability.initiativeIds.length).toBeLessThanOrEqual(1)
    }
  })

  test('some capabilities belong to no initiative at all', () => {
    expect(unownedCapabilities().length).toBeGreaterThan(0)
  })

  /**
   * A REDUCE AND ITS COMPLEMENT AGREE ONLY WHILE NOBODY SHARES.
   *
   * The initiatives screen says "25 of the 30 capabilities" and then "the other
   * 5 belong to nobody". The 25 was a sum of each initiative's own count — one
   * addend per initiative that carries it — and the 5 was counted the other way
   * round, off the capabilities with no initiative at all. Those two are the
   * same partition only while no capability has two owners. The catalogue has
   * none today and the test above pins that; the *model* permits two, and the
   * day one appeared the screen would have read "26 of the 30 … the other 5"
   * and gone on saying it without anything failing.
   *
   * Both sides come off one partition now, and both are tested here against a
   * catalogue that does have a shared capability, because the real one cannot
   * produce the case that broke it.
   */
  test('a capability two initiatives both carry is counted once, not once per owner', () => {
    const catalogue: Capability[] = [
      { ...capabilities[0]!, id: 'shared', initiativeIds: ['translation', 'sourcing'] },
      { ...capabilities[1]!, id: 'sole', initiativeIds: ['lineage'] },
      { ...capabilities[2]!, id: 'nobodys', initiativeIds: [] },
    ]

    expect(ownedCapabilities(catalogue).map((capability) => capability.id)).toEqual(['shared', 'sole'])
    expect(unownedCapabilities(catalogue).map((capability) => capability.id)).toEqual(['nobodys'])
    expect(ownedCapabilities(catalogue).length + unownedCapabilities(catalogue).length).toBe(catalogue.length)

    // What summing each initiative's own count would have printed instead.
    expect(catalogue.reduce((total, capability) => total + capability.initiativeIds.length, 0)).toBe(3)
  })

  /**
   * The second crossing: a capability whose owner cannot deliver it alone,
   * because something it depends on is owned by somebody else. Christel's
   * fourth use case leans on the lineage initiative's graph, and the
   * dependency edge is where that shows up rather than the ownership field.
   *
   * The first crossing — a capability whose touchpoints land in a block its
   * initiative does not own — cannot be asserted here, because a capability
   * has no block until the views declare their touchpoints. It is pinned in
   * `touchpoints.test.ts` as *a capability is needed in a block its own
   * initiative does not own*.
   */
  test('a dependency crosses an initiative boundary, so its owner cannot deliver it alone', () => {
    const crossing = capabilities.filter((capability) =>
      capability.dependsOn.some((dependencyId) => {
        const dependency = capabilityById(dependencyId)
        return (
          capability.initiativeIds.length > 0 &&
          dependency.initiativeIds.length > 0 &&
          !dependency.initiativeIds.some((id) => capability.initiativeIds.includes(id))
        )
      }),
    )
    expect(crossing.map((capability) => capability.id)).toContain('impact-of-sourcing-change')
  })

  /**
   * The five of initiative 1, as their owner names them.
   *
   * The catalogue was authored from a design spec and named these five in the
   * spec's own words. The owner has since supplied his — the names his
   * organisation uses, the lever each one pulls and the size he puts on it —
   * and where the two disagree the catalogue was wrong. An owner who does not
   * recognise his own use case does not believe the rest of the list either,
   * so the recognisable part is pinned rather than left to drift back.
   *
   * Sizes are in here with the names on purpose. They are one person's
   * estimate everywhere else in this model and shown as one; these five are
   * the estimate of the person whose programme it is, and that is a different
   * claim from the same letter written by somebody else.
   */
  test('the five of initiative 1 carry the names, levers and sizes their owner gave them', () => {
    const five = [
      { id: 'one-integrated-workflow', name: 'One integrated workflow', lever: 'automation', build: 'L', materiality: 'L' },
      { id: 'intake-agent', name: 'Intake agent', lever: 'ai', build: 'L', materiality: 'XL' },
      { id: 'frim-bldm-proposal', name: 'FRIM & BLDM agent', lever: 'ai', build: 'L', materiality: 'XL' },
      { id: 'availability-readiness', name: 'Availability & Readiness agent', lever: 'ai', build: 'L', materiality: 'XL' },
      { id: 'pdm-functional-mapping', name: 'PDM functional mapping', lever: 'ai', build: 'L', materiality: 'L' },
    ]

    for (const expected of five) {
      const capability = capabilityById(expected.id)
      expect(capability.name).toBe(expected.name)
      expect(capability.lever).toBe(expected.lever)
      expect(capability.build).toBe(expected.build)
      expect(capability.materiality).toBe(expected.materiality)
      expect(capability.initiativeIds).toEqual(['translation'])
    }
  })

  /**
   * The second fold, and the same shape as the one below it. The catalogue
   * used to carry a separate `request-interpreter` — turning a loose question
   * in a consumer's own words into checkable terms. The programme owner
   * decided the two are one capability under Willem's name: the intake agent
   * already turns a request into something answerable, and the interpreter's
   * job was the first step of that same conversation, not a second agent
   * beside it. Pinned on the reads and the purpose rather than on prose alone
   * — every register the interpreter touched was already this agent's own,
   * which is the evidence nothing had to be added to fold it in.
   */
  test('the intake agent carries the request interpreter itself, and nothing carries it beside', () => {
    expect(capabilities.map((capability) => capability.id)).not.toContain('request-interpreter')

    const intake = capabilityById('intake-agent')
    expect(intake.purpose).toMatch(/loose question/i)
    for (const registerId of ['dur', 'lexicon', 'structured-lexicon-index', 'policy-library']) {
      expect(intake.reads).toContain(registerId)
    }
    expect(intake.writes).toContain('dur')
    expect(intake.build).toBe('L')
    expect(intake.materiality).toBe('XL')
  })

  /**
   * The domain scan is not a capability beside the availability agent, it is
   * the third place that agent asks its one question. Is the attribute
   * modelled here · is the data present here · and, only when neither, has
   * another domain already done it. The catalogue used to carry it as its own
   * entry, which read as two things to fund and hid the conditionality: an
   * agent that asks the other domains first is asking them for nothing.
   *
   * Pinned on the reads rather than on the prose, because the reads are what
   * make the fold real — an availability agent that cannot see another
   * domain's models is the old one with a longer sentence.
   */
  test('the availability agent carries the domain scan itself, and nothing carries it beside', () => {
    expect(capabilities.map((capability) => capability.id)).not.toContain('cross-domain-term-search')

    const availability = capabilityById('availability-readiness')
    for (const registerId of ['lexicon', 'structured-lexicon-index', 'bldm']) {
      expect(availability.reads).toContain(registerId)
    }
  })

  test('every agent names where the person decides', () => {
    for (const capability of capabilities.filter((candidate) => candidate.kind === 'agent')) {
      expect(capability.humanDecision.length).toBeGreaterThan(10)
    }
  })
})

/**
 * THIRTY IS A CATALOGUE. FIVE PER OWNER IS A PROGRAMME.
 *
 * The catalogue was authored from the ecosystem and grew to thirty entries,
 * which is the number at which a room stops reading and starts asking how many
 * of them are real. The programme owner's answer is that each initiative has
 * five use cases with a name beside every row, and that everything else is
 * either a behaviour of one of those five or a floor they all stand on.
 *
 * So the shape is pinned rather than the prose: twenty carrying an owner, five
 * carrying none, and five under each of the four initiatives. Any of those
 * three failing means the catalogue has started growing back.
 */
describe('twenty use cases and five shared preconditions', () => {
  test('exactly twenty carry an initiative and exactly five carry none', () => {
    expect(ownedCapabilities()).toHaveLength(20)
    expect(unownedCapabilities()).toHaveLength(5)
    expect(capabilities).toHaveLength(25)
  })

  test('each of the four initiatives carries exactly five', () => {
    for (const initiative of initiatives) {
      const five = capabilities.filter((capability) => capability.initiativeIds.includes(initiative.id))
      expect(five, `${initiative.name} carries ${five.length}`).toHaveLength(5)
    }
  })

  /**
   * The five that hold everything else up, and the finding is that none of
   * them has a name beside it. Named by id rather than counted, because the
   * count above would be satisfied by any five — and which five belong to
   * nobody is the whole of what the room is being asked to decide.
   */
  test('the five with no owner are the shared preconditions, not five use cases nobody got round to', () => {
    expect(unownedCapabilities().map((capability) => capability.id).sort()).toEqual([
      'agent-orchestration',
      'control-evidence-store',
      'provenance-log',
      'snapshot-store',
      'structured-lexicon-index',
    ])
  })
})

/**
 * A FOLD IS NOT A DELETION, AND THE FILE SYSTEM IS THE ONLY HONEST WITNESS.
 *
 * Five entries left the catalogue: four because they were a behaviour of
 * another capability rather than a capability, and one because nothing in the
 * environment calls it. A removed id that survives anywhere — in a wave, in a
 * touchpoint, in a view that names the capability behind an answer — is a
 * screen pointing at something that no longer exists, and `capabilityById`
 * throws rather than shrugging.
 *
 * Asserted against the source tree rather than against the catalogue, because
 * the catalogue is the one place the ids are guaranteed to be gone. This file
 * is excluded from its own scan for the obvious reason.
 *
 * **Comments are stripped before the scan, and that is deliberate.** Where an
 * entry was folded, the fold is written down beside the capability that
 * absorbed it and names the id it absorbed — because the reason a reader is
 * most likely to reach for is the old design document, which still lists all
 * thirty, and a fold that is not recorded gets undone by the next person
 * acting in good faith. Recording it is the opposite of a surviving reference:
 * a comment cannot be resolved by `capabilityById`, and prose is where the
 * argument has to live.
 */
describe('the five that were folded in or dropped', () => {
  const removed = [
    'definition-policy',
    'element-expression',
    'cross-report-conflict-detection',
    'chain-gap-detection',
    'transformation-proposal',
  ]

  const here = fileURLToPath(import.meta.url)

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory).flatMap((entry) => {
      const path = join(directory, entry)
      if (statSync(path).isDirectory()) return sourceFiles(path)
      return /\.(ts|tsx|css)$/.test(entry) && path !== here ? [path] : []
    })
  }

  /** Block comments and whole-line comments out; everything a module can actually resolve stays. */
  function code(text: string): string {
    return text
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*)/.test(line))
      .join('\n')
  }

  test('no removed id survives anywhere under src', () => {
    const src = dirname(dirname(here))
    const offenders = sourceFiles(src).filter((path) => {
      const text = code(readFileSync(path, 'utf8'))
      return removed.some((id) => text.includes(id))
    })

    expect(offenders).toEqual([])
  })
})

/**
 * THE FOLD THAT CARRIES THE WHOLE ARGUMENT.
 *
 * Conflict detection used to be its own entry. It is not: signalling that a
 * proposed term resembles one already in the lexicon and signalling that two
 * reports read one term differently are the same comparison against a
 * different set — and the agent doing the comparing is the agent doing the
 * proposing.
 *
 * That is not tidiness. This environment makes writing a fourth definition of
 * a term four minutes' work instead of six weeks', and the six weeks were the
 * only governance there was. Because the flagging lives inside the proposing
 * agent, the brake cannot be descoped separately from the accelerator: whoever
 * funds the proposal funds the comparison. A catalogue with two entries would
 * let a programme buy the accelerator and defer the brake, and it would be
 * telling the truth about its own model while it did so.
 *
 * Pinned on purpose, reads and human decision together, because a fold that
 * left two sentences stitched end to end would pass a prose test and lose the
 * argument.
 */
describe('the FRIM & BLDM agent proposes and flags, as one capability', () => {
  const agent = () => capabilityById('frim-bldm-proposal')

  test('its purpose covers proposing a term and flagging one that resembles an existing one', () => {
    expect(agent().purpose).toMatch(/proposes/i)
    expect(agent().purpose).toMatch(/resembles|near-duplicate|already/i)
    expect(agent().purpose).toMatch(/read(s|ing)? (it )?differently|two reports|another reading/i)
  })

  test('the human decision covers the comparison as well as the proposal', () => {
    expect(agent().humanDecision).toMatch(/reading|conflict|divergen/i)
  })

  test('it reads what the comparison needs, not only what the proposal needs', () => {
    for (const registerId of ['lexicon', 'structured-lexicon-index', 'bldm', 'pdm', 'dur', 'policy-library']) {
      expect(agent().reads).toContain(registerId)
    }
  })
})

/**
 * The five of each initiative, as their owners name them.
 *
 * The catalogue was authored from a design spec and named these in the spec's
 * own words. The owners have since supplied theirs — the names their
 * organisations use, the lever each pulls and the size they put on it — and
 * where the two disagree the catalogue was wrong. An owner who does not
 * recognise their own use case does not believe the rest of the list either,
 * so the recognisable part is pinned rather than left to drift back.
 *
 * Sizes are in here with the names on purpose. They are one person's estimate
 * everywhere else in this model and shown as one; these twenty are the
 * estimate of the people whose programme it is, and that is a different claim
 * from the same letter written by somebody else.
 */
describe('the twenty, as their owners name them', () => {
  const programme: Record<string, { id: string; name: string; lever: string; build: string; materiality: string }[]> = {
    translation: [
      { id: 'one-integrated-workflow', name: 'One integrated workflow', lever: 'automation', build: 'L', materiality: 'L' },
      { id: 'intake-agent', name: 'Intake agent', lever: 'ai', build: 'L', materiality: 'XL' },
      { id: 'frim-bldm-proposal', name: 'FRIM & BLDM agent', lever: 'ai', build: 'L', materiality: 'XL' },
      { id: 'availability-readiness', name: 'Availability & Readiness agent', lever: 'ai', build: 'L', materiality: 'XL' },
      { id: 'pdm-functional-mapping', name: 'PDM functional mapping', lever: 'ai', build: 'L', materiality: 'L' },
    ],
    sourcing: [
      { id: 'structured-delivery-agreements', name: 'Machine-readable sourcing agreements', lever: 'automation', build: 'L', materiality: 'L' },
      { id: 'golden-source', name: 'Golden source agent', lever: 'ai', build: 'M', materiality: 'L' },
      { id: 'sourcing-agreement-consistency', name: 'Sourcing agreement agent', lever: 'both', build: 'M', materiality: 'L' },
      { id: 'impact-of-sourcing-change', name: 'Impact of a sourcing change', lever: 'ai', build: 'L', materiality: 'L' },
      { id: 'delivery-monitoring', name: 'Delivery monitoring', lever: 'automation', build: 'M', materiality: 'M' },
    ],
    control: [
      { id: 'control-quality-requirements', name: 'DQ requirements from definition', lever: 'ai', build: 'M', materiality: 'M' },
      { id: 'dq-execution', name: 'DQ execution', lever: 'both', build: 'M', materiality: 'M' },
      { id: 'anomaly-detection', name: 'Anomaly detection', lever: 'ai', build: 'L', materiality: 'M' },
      { id: 'control-evidence-assembly', name: 'Control evidence assembly', lever: 'ai', build: 'M', materiality: 'L' },
      { id: 'coverage-analysis', name: 'Coverage analysis', lever: 'automation', build: 'S', materiality: 'M' },
    ],
    lineage: [
      { id: 'lineage-qa', name: 'Lineage Q&A', lever: 'ai', build: 'M', materiality: 'M' },
      { id: 'impact-analysis', name: 'Impact analysis', lever: 'ai', build: 'L', materiality: 'L' },
      { id: 'reconciliation-explanation', name: 'Reconciliation explanation', lever: 'ai', build: 'L', materiality: 'M' },
      { id: 'semantic-bridge', name: 'Semantic bridge', lever: 'ai', build: 'L', materiality: 'L' },
      { id: 'regulatory-lineage', name: 'Regulatory lineage', lever: 'ai', build: 'XL', materiality: 'XL' },
    ],
  }

  for (const [initiativeId, five] of Object.entries(programme)) {
    describe(initiativeById(initiativeId).owner, () => {
      test('carries these five and no others', () => {
        expect(capabilities.filter((c) => c.initiativeIds.includes(initiativeId)).map((c) => c.id).sort()).toEqual(
          five.map((entry) => entry.id).sort(),
        )
      })

      for (const expected of five) {
        test(`${expected.name} — as named, levered and sized by its owner`, () => {
          const capability = capabilityById(expected.id)
          expect(capability.name).toBe(expected.name)
          expect(capability.lever).toBe(expected.lever)
          expect(capability.build).toBe(expected.build)
          expect(capability.materiality).toBe(expected.materiality)
          expect(capability.initiativeIds).toEqual([initiativeId])
        })
      }
    })
  }
})
