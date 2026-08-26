import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  capabilities,
  capabilityById,
  capabilitiesOnUnbuiltGround,
  capabilitiesToBuild,
  missingRegistersFor,
  ownedCapabilities,
  submissionByInitiative,
  unownedCapabilities,
  unsubmittedCapabilities,
  whatItCannotDo,
  whatItWorksFrom,
} from './capabilities'
import { WRITE_BACK } from './agentLadder'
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
   * The initiatives screen said "25 of the 30 capabilities" and then "the other
   * 5 belong to nobody", at a moment when the catalogue held thirty. The 25
   * was a sum of each initiative's own count — one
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
   * The second crossing, and what the selection did to it.
   *
   * A capability whose owner cannot deliver it alone used to be an edge in
   * this graph: the impact of a sourcing change belonged to sourcing and
   * depended on the lineage initiative's impact analysis. Impact analysis was
   * not selected, so that edge is gone — and what replaced it is worse rather
   * than better, because there is no longer a second owner on the other end of
   * it. This pins that the difficulty survived the cut in the field built for
   * it, instead of quietly leaving the model with the capability it was about.
   *
   * The first crossing — a capability whose touchpoints land in a block its
   * initiative does not own — cannot be asserted here, because a capability
   * has no block until the views declare their touchpoints. It is pinned in
   * `touchpoints.test.ts` as *a capability is needed in a block its own
   * initiative does not own*.
   */
  test('the owner who cannot deliver alone still cannot, and it is recorded as unbuilt ground rather than as a crossing', () => {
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
    expect(crossing.map((capability) => capability.id)).not.toContain('impact-of-sourcing-change')

    expect(capabilityById('impact-of-sourcing-change').unbuiltDependencies.map((entry) => entry.name)).toEqual([
      'Impact analysis',
    ])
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
 * THIRTEEN IS WHAT WAS CHOSEN, AND NOTHING HERE MAY ROUND IT.
 *
 * The catalogue was authored from the ecosystem, grew to thirty entries, and
 * was cut to twenty on the reasoning that five use cases per owner is a
 * programme where thirty is a list. Five per owner was tidy and it was
 * authored. In August 2026 the four owners selected thirteen between them —
 * five, four, three and one — and that selection was approved. It is not a
 * shape anybody would draw; it is what happened, and a catalogue that evened
 * it back out would be putting its own authorship in front of a decision the
 * people whose programme it is actually took.
 *
 * So the shape is pinned rather than the prose: thirteen carrying an owner,
 * six carrying none, nineteen in total, and the four uneven counts named. Any
 * of those failing means the catalogue has started growing back or tidying
 * itself up, and both are the same failure.
 */
describe('thirteen use cases and six shared preconditions', () => {
  test('exactly thirteen carry an initiative and exactly six carry none', () => {
    expect(ownedCapabilities()).toHaveLength(13)
    expect(unownedCapabilities()).toHaveLength(6)
    expect(capabilities).toHaveLength(19)
  })

  /**
   * Uneven on purpose, and named rather than counted in the aggregate: a test
   * asserting only that the four add up to thirteen would pass on any
   * redistribution, and which owner carries how many is the part of the
   * selection a room reacts to.
   */
  test('the four initiatives carry five, three, four and one — and the one is the September MVP', () => {
    const carried: Record<string, number> = { translation: 5, sourcing: 3, control: 4, lineage: 1 }

    for (const initiative of initiatives) {
      const owned = capabilities.filter((capability) => capability.initiativeIds.includes(initiative.id))
      expect(owned, `${initiative.name} carries ${owned.length}`).toHaveLength(carried[initiative.id]!)
    }

    expect(capabilities.filter((capability) => capability.initiativeIds.includes('lineage')).map((c) => c.id)).toEqual([
      'lineage-qa',
    ])
  })

  /**
   * Twelve of the thirteen are agents somebody can click on, and the
   * thirteenth is the workflow the rest of them run inside. Pinned because it
   * is the sentence the whole programme is described with, and because a
   * catalogue that quietly reclassified the workflow as an agent would turn a
   * container into a thirteenth model.
   */
  test('twelve of the thirteen are agents, and the one that is not is the workflow', () => {
    const owned = ownedCapabilities()

    expect(owned.filter((capability) => capability.kind === 'agent')).toHaveLength(12)
    expect(owned.filter((capability) => capability.kind !== 'agent').map((capability) => capability.id)).toEqual([
      'one-integrated-workflow',
    ])
  })

  /**
   * The six that hold everything else up, and the finding is that none of them
   * has a name beside it. Named by id rather than counted, because the count
   * above would be satisfied by any six — and which six belong to nobody is
   * the whole of what the room is being asked to decide.
   */
  test('the six with no owner are the shared preconditions, not six use cases nobody got round to', () => {
    expect(unownedCapabilities().map((capability) => capability.id).sort()).toEqual([
      'agent-orchestration',
      'control-evidence-store',
      'provenance-log',
      'snapshot-store',
      'structured-lexicon-index',
      'structured-policy-index',
    ])
  })
})

/**
 * THE SIXTH PRECONDITION, AND THE ONE DECISION INSIDE IT THAT IS NOT
 * TECHNICAL.
 *
 * Three agents cannot do what they are on the list to do while regulation is a
 * shelf of documents: the intake agent sets each requirement definition
 * against the passage it rests on, the FRIM & BLDM agent prepares an approval
 * dossier out of the same passages, and the Data Quality Generator reads a
 * control regime out of policy. None of the three owns the index; all three
 * need it; nobody has been made responsible for it.
 *
 * The rest of it is an ordinary chain — parse, cut into pieces, embed and
 * index, retrieve — with exactly one choice in it a room has to take rather
 * than a supplier: cut on the clause, not on a word count. That is pinned as
 * prose because it is prose that will be argued with, and because the failure
 * it prevents is silent: an index cut on tokens retrieves perfectly and cites
 * "chunk 47", which is not grounds anybody has ever defended to a supervisor.
 */
describe('the structured policy & regulation index', () => {
  const index = () => capabilityById('structured-policy-index')

  test('it is a register that belongs to nobody, and three agents read it', () => {
    expect(index().kind).toBe('register')
    expect(index().initiativeIds).toEqual([])

    const readers = capabilities.filter((capability) => capability.reads.includes('structured-policy-index'))
    expect(readers.map((capability) => capability.id).sort()).toEqual([
      'control-quality-requirements',
      'frim-bldm-proposal',
      'intake-agent',
    ])
  })

  test('it hangs off no capability — nothing in the catalogue is composed of it or owns it', () => {
    expect(capabilities.filter((capability) => capability.composedOf.includes('structured-policy-index'))).toHaveLength(
      0,
    )
    expect(index().composedOf).toHaveLength(0)
  })

  test('the cut is on the clause, and the reason it is not on a word count is written down', () => {
    expect(index().purpose).toMatch(/clause|passage/i)
    expect(index().humanDecision).toMatch(/clause/i)
    expect(index().humanDecision).toMatch(/reference|cite/i)
  })

  test('the three that read it also wait on it, so nothing is scheduled ahead of its own ground', () => {
    for (const id of ['intake-agent', 'frim-bldm-proposal', 'control-quality-requirements']) {
      expect(capabilityById(id).dependsOn).toContain('structured-policy-index')
    }
  })
})

/**
 * WHO FILED IT, AND WHERE THE SIX THAT NOBODY DID FALL.
 *
 * Being selected in a room and being put into the bank's own register of use
 * cases are two different events, and the submitter earns a column of its own
 * beside the owner because seven of the thirteen have had the second happen to
 * them and six have not. A programme reading its register sees seven; a
 * programme reading the minutes of the August conversation sees thirteen.
 * Collapsing owner and submitter makes six approved use cases look like work
 * in progress.
 *
 * **The count is the smaller half of it.** Six of thirteen unfiled is
 * administration. Six of thirteen unfiled where they are every use case one
 * owner carries, the whole of what a second carries, and none whatsoever of
 * what a third does is an argument — and both sentences report the same
 * number. So the shape is pinned per initiative rather than in the aggregate:
 * an assertion that six are open would pass on any redistribution, including
 * the comfortable one where they are spread evenly and nothing in particular
 * follows.
 */
describe('who submitted the thirteen', () => {
  test('every use case carries an owner, and six of the thirteen have been filed by nobody', () => {
    for (const capability of ownedCapabilities()) {
      expect(capability.initiativeIds).toHaveLength(1)
    }

    expect(unsubmittedCapabilities()).toHaveLength(6)
    expect(ownedCapabilities().filter((capability) => capability.submittedBy !== '')).toHaveLength(7)
  })

  /**
   * The shape, named per initiative. The translation row is the one that makes
   * the other three mean anything: it is the contrast, and a test that only
   * asserted where the gaps are would let it disappear.
   */
  test('the six are not scattered — they are whole initiatives, and one initiative has filed everything', () => {
    const byInitiative = Object.fromEntries(
      submissionByInitiative().map((entry) => [entry.initiativeId, entry]),
    )

    expect(byInitiative['sourcing']).toEqual({ initiativeId: 'sourcing', carried: 3, unfiled: 3 })
    expect(byInitiative['lineage']).toEqual({ initiativeId: 'lineage', carried: 1, unfiled: 1 })
    expect(byInitiative['control']).toEqual({ initiativeId: 'control', carried: 4, unfiled: 2 })
    expect(byInitiative['translation']).toEqual({ initiativeId: 'translation', carried: 5, unfiled: 0 })
  })

  /**
   * Everything the sourcing block and the lineage block lean on is unfiled, and
   * naming the six rather than counting them is what stops that being a
   * statistic. These are the agents the environment's own screens declare they
   * cannot answer without most often.
   */
  test('and they are these six', () => {
    expect(unsubmittedCapabilities().map((capability) => capability.id).sort()).toEqual([
      'dq-monitoring',
      'golden-source',
      'impact-of-sourcing-change',
      'lineage-qa',
      'reconciliation-explanation',
      'sourcing-agreement-consistency',
    ])
  })

  /**
   * The seven were filed by four people between them, and one of the seven
   * records a pair rather than a person — the use case was put in by its owner
   * together with the person who would build it. Kept verbatim, because a
   * model that normalised it to one name would be deciding which half of a
   * joint submission counted.
   */
  test('the seven name who filed them, one of them a pair', () => {
    const filed = ownedCapabilities().filter((capability) => capability.submittedBy !== '')

    for (const capability of filed) {
      expect(capability.submittedBy.length, `${capability.name} is filed by nobody in particular`).toBeGreaterThan(3)
    }

    expect(filed.some((capability) => capability.submittedBy.includes(', with '))).toBe(true)
  })

  /** The six preconditions have no owner, so there is nobody to have filed them. Nobody files a floor. */
  test('the preconditions carry no submitter', () => {
    for (const capability of unownedCapabilities()) {
      expect(capability.submittedBy).toBe('')
    }
  })
})

/**
 * WHAT THE SELECTION COST, STATED AS EXACTLY THAT.
 *
 * Two of the thirteen were selected and the thing underneath them was not.
 * Neither may be smoothed over into "a risk" or a footnote: a room that
 * approved thirteen use cases has to be able to see that two of them will
 * arrive doing less than the sentence beside them says, and why.
 *
 * Pinned on the pair rather than on the prose of either. What is missing has
 * to be named — an absence with no name is a worry — and what its absence
 * costs has to be said in terms of the work, because "risk" is what a slide
 * says when nobody has worked out the consequence.
 */
describe('the two dependencies the selection broke', () => {
  test('exactly two capabilities stand on ground nobody is building', () => {
    expect(capabilitiesOnUnbuiltGround().map((capability) => capability.id).sort()).toEqual([
      'impact-of-sourcing-change',
      'sourcing-agreement-consistency',
    ])
  })

  test('the sourcing agreement agent lost the register that made writing a change through mean anything', () => {
    const [missing] = capabilityById('sourcing-agreement-consistency').unbuiltDependencies

    expect(missing!.name).toBe('Machine-readable sourcing agreements')
    expect(missing!.costs).toMatch(/document/i)
    expect(missing!.costs).toMatch(/three places|by hand|prose/i)
  })

  test('the sourcing impact agent leans on lineage that is not being built', () => {
    const [missing] = capabilityById('impact-of-sourcing-change').unbuiltDependencies

    expect(missing!.name).toBe('Impact analysis')
    expect(missing!.costs).toMatch(/answers questions|does not compute|forward walk/i)
  })

  test('every one of them names what is missing and what its absence costs', () => {
    for (const capability of capabilitiesOnUnbuiltGround()) {
      for (const missing of capability.unbuiltDependencies) {
        expect(missing.name.length).toBeGreaterThan(3)
        expect(missing.costs.length).toBeGreaterThan(80)
      }
    }
  })

  /**
   * The field exists because `dependsOn` cannot hold it: every id in there has
   * to resolve to a capability, and what these two wait on is not one any
   * more. This pins that nobody has quietly solved the problem by putting a
   * nineteenth entry back in the catalogue to depend on.
   */
  test('nothing unbuilt has been smuggled back in as a capability to depend on', () => {
    const names = new Set(capabilities.map((capability) => capability.name))

    for (const capability of capabilitiesOnUnbuiltGround()) {
      for (const missing of capability.unbuiltDependencies) {
        expect(names.has(missing.name)).toBe(false)
      }
    }
  })
})

/**
 * A FOLD IS NOT A DELETION, AND THE FILE SYSTEM IS THE ONLY HONEST WITNESS.
 *
 * Fourteen entries have left the catalogue over two cuts: five folded into a
 * capability whose behaviour they were, two merged into one row by their
 * owners, two folded into a framework that does both, and five simply not
 * selected. A removed id that survives anywhere — in a wave, in a touchpoint,
 * in a view that names the capability behind an answer — is a screen pointing
 * at something that no longer exists, and `capabilityById` throws rather than
 * shrugging.
 *
 * Two of the five that were not selected are still needed by something that
 * was, and their ids are gone all the same: what a capability waits on and
 * cannot have is prose on the capability, in `unbuiltDependencies`, precisely
 * because a live id would let a screen offer a way through to a thing nobody
 * is building.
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
describe('everything that has left the catalogue', () => {
  const removed = [
    // Folded in when the catalogue was cut from thirty to twenty: each was a
    // behaviour of another capability rather than a capability.
    'definition-policy',
    'element-expression',
    'cross-report-conflict-detection',
    'chain-gap-detection',
    'transformation-proposal',
    // Merged by their owners into one row, because both are the same act of
    // watching a month go by.
    'dq-execution',
    'anomaly-detection',
    // Folded into the Smart Control Framework, which assembles the evidence
    // and reports what nothing is watching.
    'control-evidence-assembly',
    'coverage-analysis',
    // Not selected. The first two are the ground under two capabilities that
    // were, which is why `unbuiltDependencies` names them in prose that this
    // scan cannot resolve and a module cannot import.
    'structured-delivery-agreements',
    'impact-analysis',
    'delivery-monitoring',
    'semantic-bridge',
    'regulatory-lineage',
  ]

  const here = fileURLToPath(import.meta.url)

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory).flatMap((entry) => {
      const path = join(directory, entry)
      if (statSync(path).isDirectory()) return sourceFiles(path)
      return /\.(ts|tsx|css)$/.test(entry) && path !== here ? [path] : []
    })
  }

  /**
   * Comments out; everything a module can actually resolve stays.
   *
   * A trailing `// …` counts as a comment as much as a whole line of one does.
   * Left in, this scan reported a file as an offender for *explaining* which id
   * went and why — the one place a removed id is not merely allowed but wanted
   * — and a scan that fires on its own documentation gets read as noise. The
   * `//` has to be at the start of the line or follow a space, so that a `://`
   * inside a string stays code and an id hidden behind a URL still gets caught.
   */
  function code(text: string): string {
    return text
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .map((line) => line.replace(/(^|\s)\/\/.*$/, ''))
      .filter((line) => !/^\s*\*/.test(line))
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
 * THE THIRTEEN, AS THEIR OWNERS NAME THEM.
 *
 * The catalogue was authored from a design spec and named these in the spec's
 * own words — a *sourcing agreement agent*, *DQ requirements from definition*,
 * *coverage analysis*. The owners have since supplied theirs: the names their
 * organisations use, the lever each pulls, the size they put on it and who, if
 * anybody, has actually filed it. Where the two disagree the catalogue was
 * wrong. An owner who does not recognise their own use case does not believe
 * the rest of the list either, so the recognisable part is pinned rather than
 * left to drift back.
 *
 * The whole row is in here on purpose. The sizes are one person's estimate
 * everywhere else in this model and shown as one; these thirteen are the
 * estimate of the people whose programme it is, which is a different claim
 * from the same letter written by somebody else. The submitter is here for the
 * opposite reason: it is the one column on the sheet that is a fact rather
 * than a judgement, and it is the column that says six of these were approved
 * in August and filed by nobody since.
 */
describe('the thirteen, as their owners name them', () => {
  const programme: Record<
    string,
    { id: string; name: string; lever: string; build: string; materiality: string; submittedBy: string }[]
  > = {
    translation: [
      { id: 'one-integrated-workflow', name: 'One integrated workflow', lever: 'automation', build: 'XL', materiality: 'L', submittedBy: 'Willem Klomp' },
      { id: 'intake-agent', name: 'Intake agent', lever: 'ai', build: 'L', materiality: 'XL', submittedBy: 'Willem Klomp' },
      { id: 'frim-bldm-proposal', name: 'FRIM & BLDM agent', lever: 'ai', build: 'L', materiality: 'XL', submittedBy: 'Willem Klomp' },
      { id: 'availability-readiness', name: 'Availability & readiness agent', lever: 'ai', build: 'L', materiality: 'L', submittedBy: 'Willem Klomp' },
      { id: 'pdm-functional-mapping', name: 'PDM functional mapping agent', lever: 'ai', build: 'L', materiality: 'L', submittedBy: 'Willem Klomp, with Frits' },
    ],
    sourcing: [
      { id: 'golden-source', name: 'Golden source agent', lever: 'ai', build: 'M', materiality: 'L', submittedBy: '' },
      { id: 'sourcing-agreement-consistency', name: 'Sourcing agreement (DSA) agent', lever: 'both', build: 'M', materiality: 'L', submittedBy: '' },
      { id: 'impact-of-sourcing-change', name: 'Sourcing impact agent', lever: 'ai', build: 'L', materiality: 'L', submittedBy: '' },
    ],
    control: [
      { id: 'control-quality-requirements', name: 'Data Quality Generator', lever: 'ai', build: 'M', materiality: 'M', submittedBy: 'Frits' },
      { id: 'dq-monitoring', name: 'DQ Monitoring & Anomaly Detection', lever: 'ai', build: 'L', materiality: 'L', submittedBy: '' },
      { id: 'reconciliation-explanation', name: 'Reconciliation agent', lever: 'ai', build: 'L', materiality: 'M', submittedBy: '' },
      { id: 'smart-control-framework', name: 'Smart Control Framework', lever: 'both', build: 'M', materiality: 'M', submittedBy: 'Cynthia Moussa' },
    ],
    lineage: [
      { id: 'lineage-qa', name: 'Lineage Q&A agent', lever: 'ai', build: 'M', materiality: 'M', submittedBy: '' },
    ],
  }

  for (const [initiativeId, selected] of Object.entries(programme)) {
    describe(initiativeById(initiativeId).owner, () => {
      test(`carries these ${selected.length} and no others`, () => {
        expect(capabilities.filter((c) => c.initiativeIds.includes(initiativeId)).map((c) => c.id).sort()).toEqual(
          selected.map((entry) => entry.id).sort(),
        )
      })

      for (const expected of selected) {
        test(`${expected.name} — as named, levered, sized and filed by its owner`, () => {
          const capability = capabilityById(expected.id)
          expect(capability.name).toBe(expected.name)
          expect(capability.lever).toBe(expected.lever)
          expect(capability.build).toBe(expected.build)
          expect(capability.materiality).toBe(expected.materiality)
          expect(capability.initiativeIds).toEqual([initiativeId])
          expect(capability.submittedBy).toBe(expected.submittedBy)
        })
      }
    })
  }
})

/**
 * THE TWO ROWS THE OWNERS PRICED IN MONEY, READ AGAINST EACH OTHER.
 *
 * Eleven of the thirteen carry a letter and two carry a figure: the
 * availability & readiness agent at half a million to a million, the Data
 * Quality Generator at nought to half a million. A column where one row is
 * money and twelve are t-shirts cannot be read down, so both are carried as
 * letters — and the moment that translation is done by hand in two places it
 * can be done inconsistently, which is exactly what happened. The generator's
 * band was translated by reference to the availability agent's — the band
 * below the one an owner priced at half a million to a million, therefore M —
 * while the availability agent itself was left at the XL it had been carrying
 * since before the owners' sheet arrived. One sheet, one scale, two answers.
 *
 * The repair is not a bigger letter for the generator, because the reasoning
 * written beside it is the sound half. It is that the higher of the two bands
 * is L, and that the lower sits one step under it. Pinned as a relation rather
 * than as two letters, because two letters is what drifted.
 */
describe('the money bands and the letters say the same thing', () => {
  test('the band an owner priced at half a million to a million is L', () => {
    expect(capabilityById('availability-readiness').materiality).toBe('L')
  })

  test('the band below it is one step below it, and never the same letter', () => {
    const scale = ['S', 'M', 'L', 'XL']
    const higher = scale.indexOf(capabilityById('availability-readiness').materiality)
    const lower = scale.indexOf(capabilityById('control-quality-requirements').materiality)

    expect(lower).toBe(higher - 1)
  })

  /**
   * And the consequence, which is the part a room hears: the top of the
   * materiality column is the intake and the FRIM & BLDM agent, both of them
   * proposing agents in the translation initiative. Not a retrieval agent, and
   * not two.
   */
  test('the catalogue carries exactly two rows at maximum materiality, and they are the owners’ two', () => {
    expect(capabilities.filter((capability) => capability.materiality === 'XL').map((capability) => capability.id)).toEqual([
      'intake-agent',
      'frim-bldm-proposal',
    ])
  })
})

/**
 * THE FOLD WHOSE SEAM MUST NOT BE FINDABLE.
 *
 * *Control evidence assembly* and *coverage analysis* were two entries, sized
 * M and S, and read down a list they are two different jobs: one drafts a
 * document for somebody outside the bank, the other counts rows. Their owners
 * describe one framework, and the reason that is right rather than tidy is
 * what each half does to the other. A pack that proves one control at one
 * close reads as assurance unless something beside it says what the pack is
 * silent about; a count of what nothing is watching is a spreadsheet unless it
 * arrives attached to the evidence somebody is already reading. Apart, a
 * programme funds the pack, which is what a supervisor asks for, and leaves
 * the counting for later — which is the cheap half and the half that finds
 * things.
 *
 * So the purpose has to carry both, and the human decision has to carry both,
 * and neither may read as a sentence bolted onto the other.
 */
describe('the Smart Control Framework assembles and counts, as one capability', () => {
  const framework = () => capabilityById('smart-control-framework')

  test('its purpose covers the evidence pack and what nothing is watching', () => {
    expect(framework().purpose).toMatch(/evidence pack|pack behind/i)
    expect(framework().purpose).toMatch(/what ran, on what data/i)
    expect(framework().purpose).toMatch(/nothing is watching|no control|with no rule/i)
  })

  test('the human decision covers signing the pack and ruling on the gaps', () => {
    expect(framework().humanDecision).toMatch(/signs the pack/i)
    expect(framework().humanDecision).toMatch(/never signs it/i)
    expect(framework().humanDecision).toMatch(/gaps|accepted|on the plan/i)
  })

  test('it reads what the counting needs, not only what the pack needs', () => {
    for (const registerId of ['control-framework', 'dq-rule-catalogue', 'control-evidence-store', 'cde-registration', 'dur', 'source-registrations']) {
      expect(framework().reads).toContain(registerId)
    }
  })

  /** Filed at the deeper of its two halves. A capability filed at its safest behaviour understates the risk the ladder exists to surface. */
  test('it is filed at drafting, because the pack is a document somebody outside the bank reads', () => {
    expect(framework().rung).toBe(4)
  })
})

/**
 * THE MERGE THEIR OWNERS MADE, AND THE HALF IT PROTECTS.
 *
 * *DQ execution* and *anomaly detection* were separate rows here. On one row
 * they are the same act — watching a month go by — differing only in what each
 * half compares against: an agreed threshold, or how the figure has behaved
 * before. Two rows let a programme fund the checks somebody already thought of
 * and postpone the ones nobody did, and the second half is the only half that
 * can find what the catalogue of rules cannot.
 */
describe('DQ Monitoring & Anomaly Detection runs the rules and watches for what they miss', () => {
  const agent = () => capabilityById('dq-monitoring')

  test('its purpose covers the agreed rules and the movement nobody wrote one for', () => {
    expect(agent().purpose).toMatch(/agreed quality rules|agreed rules/i)
    expect(agent().purpose).toMatch(/threshold/i)
    expect(agent().purpose).toMatch(/nobody ever wrote a rule for|no rule was ever written/i)
  })

  test('the human decision covers the breach and the flagged movement', () => {
    expect(agent().humanDecision).toMatch(/breach/i)
    expect(agent().humanDecision).toMatch(/flagged movement|what happened that month/i)
  })

  test('it reads the history the second half needs as well as the rules the first half runs', () => {
    for (const registerId of ['dq-rule-catalogue', 'store', 'snapshot-store']) {
      expect(agent().reads).toContain(registerId)
    }
  })
})

/**
 * WHAT AN AGENT SAYS ABOUT ITSELF WHEN SOMEBODY OPENS ITS PANEL, AND THE ONE
 * HEADING THAT MAY NEVER BE EMPTY.
 *
 * The info panel has six fixed headings and five of them were already
 * answerable out of this catalogue, out of the register list, out of the field
 * model or out of the chain a situation declares. Three answers were nowhere:
 * what an agent **cannot** do, what it works from besides the questions a form
 * asks, and what the absence of a register it reads actually costs *it*.
 *
 * The last heading is the one that matters. §9 of the design binds the build to
 * a set of statements — no agent appeals to a requirement that does not exist,
 * criticality is never computed, passing validation is not proof, and where the
 * rules are silent the environment says so — and those statements are only
 * worth anything if they are attached to the agent they belong to and are
 * impossible to leave off. So they are a field, they are required of all twelve,
 * and this is where that is enforced.
 */
describe('what an agent may not claim', () => {
  const twelve = capabilities.filter((capability) => capability.kind === 'agent')

  test('all twelve of them are here, so nothing below is asked of a shorter list', () => {
    expect(twelve.length).toBe(12)
  })

  test('every one of the twelve says what it cannot do', () => {
    for (const agent of twelve) {
      expect(whatItCannotDo(agent.id).length).toBeGreaterThan(0)
    }
  })

  /**
   * A SENTENCE RATHER THAN A PHRASE, BECAUSE THE PHRASE IS THE FAILURE MODE.
   *
   * *Cannot decide* is a caption. The design's own example runs to two
   * paragraphs and both of them carry the reason: no language model is
   * involved, and the supervisor expects your interpretation recorded, dated
   * and signed rather than derived. A limit with no reason under it is one a
   * reader assumes is a temporary shortcoming of the demo.
   */
  test('and says it in sentences that carry their own reason', () => {
    for (const agent of twelve) {
      for (const limit of whatItCannotDo(agent.id)) {
        expect(limit.trim().length).toBeGreaterThan(80)
      }
    }
  })

  test('none of the seven that are not agents pretends to have a boundary of its own', () => {
    for (const capability of capabilities.filter((candidate) => candidate.kind !== 'agent')) {
      expect(capability.cannotDo).toBeUndefined()
      expect(capability.worksFrom).toBeUndefined()
      expect(capability.withoutRegister).toBeUndefined()
    }
  })

  test('every one of the twelve says what it works from', () => {
    for (const agent of twelve) {
      expect(whatItWorksFrom(agent.id).trim().length).toBeGreaterThan(40)
    }
  })

  /**
   * THE ITALIC LINE UNDER A REGISTER THAT IS NOT THERE, AND WHY IT IS COUNTED
   * BOTH WAYS ROUND.
   *
   * §3 says a register is listed with whether it exists, and that what is
   * missing carries the consequence with it. A consequence written for a
   * register the agent does not read is a line nobody will ever see; a missing
   * register with no consequence is the panel marking something and shrugging.
   * Both are the same defect from opposite ends, so both are asked.
   */
  test('every register an agent reads that does not exist says what its absence costs that agent', () => {
    for (const agent of twelve) {
      const missing = agent.reads.filter((registerId) => registerById(registerId).status === 'to-build')
      const stated = missingRegistersFor(agent.id).map((entry) => entry.registerId)

      expect([...stated].sort()).toEqual([...missing].sort())
      for (const entry of missingRegistersFor(agent.id)) expect(entry.costs.trim().length).toBeGreaterThan(80)
    }
  })

  test('and nothing states a consequence for a register that exists, or for one it never reads', () => {
    for (const agent of twelve) {
      for (const entry of missingRegistersFor(agent.id)) {
        expect(agent.reads).toContain(entry.registerId)
        expect(registerById(entry.registerId).status).toBe('to-build')
      }
    }
  })

  /**
   * THE ONE LIMIT NOBODY HAS TO WRITE DOWN, BECAUSE IT IS COUNTED.
   *
   * Rung six is *writing back to a register on its own authority*, and it is
   * empty by design — §11 says so in as many words. The panel closes every
   * agent's boundary with that sentence, and it is derived rather than typed so
   * that it cannot go on being said after it has stopped being true.
   */
  test('nothing in the catalogue reaches the rung that changes a register by itself', () => {
    for (const capability of capabilities) expect(capability.rung).toBeLessThan(WRITE_BACK)
  })

  test('an agent that has not been given a boundary is refused rather than drawn empty', () => {
    expect(() => whatItCannotDo('provenance-log')).toThrow()
    expect(() => whatItWorksFrom('provenance-log')).toThrow()
  })
})
