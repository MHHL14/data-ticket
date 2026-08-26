import {
  PORTFOLIOS,
  demandAsUseCase,
  demandId,
  isDemandId,
  readDemand,
  type RaisedDemand,
} from './demand'
import { useCases } from './useCases'

const DEMAND: RaisedDemand = {
  id: 'user-1',
  name: 'Internal credit risk MI — CRE concentration',
  kind: 'internal',
  cadence: 'Monthly',
  granularity: 'Portfolio',
  purpose: 'Steering the commercial real estate book against the concentration limits.',
  wording: 'I want a monthly view of the CRE book by default status and stage, with collateral behind it.',
  basis: [{ kind: 'inheritance', id: 'corep-credit' }],
  inheritsFrom: 'corep-credit',
  scope: { entityIds: ['mainbank', 'ics'], portfolioIds: ['commercial-real-estate'], fromPeriod: '2025-01' },
  imported: null,
  added: [],
  raisedAt: '2026-06',
}

/**
 * THE DEMAND IS WHAT THE PERSON SUPPLIED, AND NOTHING THE AGENT WORKED OUT.
 *
 * Everything derived from it — the requirements, the piles, the conflicts, the
 * availability, the gaps — is counted from the estate at the period it is
 * asked for, exactly like every other figure here. What is stored is only the
 * part that cannot be derived: what a person typed and what they selected.
 */

describe('a raised demand', () => {
  test('carries an id nothing else in the environment can be mistaken for', () => {
    expect(isDemandId('user-1')).toBe(true)
    expect(isDemandId('corep-credit')).toBe(false)
    expect(useCases.some((useCase) => isDemandId(useCase.id))).toBe(false)
  })

  test('mints a fresh id that does not collide with one already raised', () => {
    expect(demandId([])).toBe('user-1')
    expect(demandId([DEMAND])).toBe('user-2')
    expect(isDemandId(demandId([DEMAND]))).toBe(true)
  })

  /**
   * The whole acceptance test of this path: once it exists it is a consumer,
   * and a consumer created by a visitor must be indistinguishable from the ten
   * that shipped — same shape, same fields, counted the same way. The one
   * thing that marks it is the flag the screens use to say *you* made this.
   */
  test('becomes a consumer of exactly the shape the ten built-in ones have', () => {
    const useCase = demandAsUseCase(DEMAND, 12)

    expect(useCase.id).toBe('user-1')
    expect(useCase.name).toBe(DEMAND.name)
    expect(useCase.kind).toBe('internal')
    expect(useCase.cadence).toBe('Monthly')
    expect(useCase.granularity).toBe('Portfolio')
    expect(useCase.requirementCount).toBe(12)
    expect(useCase.userCreated).toBe(true)
    expect(Object.keys(useCase).sort()).toEqual(Object.keys({ ...useCases[0]!, userCreated: true }).sort())
  })

  /**
   * Its tier is `assumed` and it says so like every other consumer. A use case
   * somebody invented five minutes ago is the least established thing on the
   * screen, and printing no tier at all beside ten that carry one would make it
   * the one row a reader cannot place.
   */
  test('carries the same provenance tier the screens print beside every consumer', () => {
    expect(demandAsUseCase(DEMAND, 12).provenance).toBe('assumed')
  })

  test('offers portfolios to scope it to, each with a name a person recognises', () => {
    expect(PORTFOLIOS.length).toBeGreaterThan(1)
    for (const portfolio of PORTFOLIOS) expect(portfolio.label).not.toBe('')
  })
})

describe('reading a demand back', () => {
  test('round-trips through storage unchanged', () => {
    expect(readDemand(JSON.parse(JSON.stringify(DEMAND)))).toEqual(DEMAND)
  })

  test('drops one it cannot read rather than trusting it', () => {
    expect(readDemand(null)).toBeNull()
    expect(readDemand({ ...DEMAND, id: '' })).toBeNull()
    expect(readDemand({ ...DEMAND, name: '' })).toBeNull()
    expect(readDemand({ ...DEMAND, raisedAt: 'not-a-period' })).toBeNull()
    expect(readDemand({ ...DEMAND, kind: 'not-a-kind' })).toBeNull()
  })

  /**
   * A basis the library cannot resolve is dropped on its own, for the reason a
   * single unreadable decision is: the rest of what the person supplied is
   * still what they supplied.
   */
  test('drops an unreadable basis and keeps the rest of the demand', () => {
    const read = readDemand({ ...DEMAND, basis: [{ kind: 'nonsense' }, { kind: 'inheritance', id: 'corep-credit' }] })
    expect(read?.basis).toEqual([{ kind: 'inheritance', id: 'corep-credit' }])
  })

  /**
   * THE LIST SOMEBODY BROUGHT IS ITS LINES, AND A STORED ONE WITH NONE IS NO
   * LIST.
   *
   * It was a file name and a count of rows until §4's mode B was built, and a
   * session written then holds exactly that. Restored as a list of no lines it
   * would put a file name on the screen with nothing behind it and a residue of
   * nought — which reads as *every line of your list was recognised*, the one
   * thing this mode may never say without having read them.
   */
  test('reads the list somebody brought as its lines, and refuses one with none', () => {
    const brought = { fileName: 'cre-mi-requirements.csv', lines: ['Days past due', 'Counterparty vibe score'] }

    expect(readDemand({ ...DEMAND, imported: brought })?.imported).toEqual(brought)
    expect(readDemand({ ...DEMAND, imported: { fileName: 'old.xlsx', rows: 24 } })?.imported).toBeNull()
    expect(readDemand({ ...DEMAND, imported: { fileName: '', lines: ['Days past due'] } })?.imported).toBeNull()
    expect(readDemand({ ...DEMAND, imported: { fileName: 'blank.csv', lines: ['  ', ''] } })?.imported).toBeNull()
    /* And a line that is not a line at all goes, without taking the file with it. */
    expect(readDemand({ ...DEMAND, imported: { fileName: 'part.csv', lines: ['Days past due', 7] } })?.imported).toEqual(
      { fileName: 'part.csv', lines: ['Days past due'] },
    )
  })

  test('drops a scope entity or portfolio the environment does not hold', () => {
    const read = readDemand({
      ...DEMAND,
      scope: { entityIds: ['mainbank', 'nowhere'], portfolioIds: ['commercial-real-estate', 'nothing'], fromPeriod: '2025-01' },
    })

    expect(read?.scope.entityIds).toEqual(['mainbank'])
    expect(read?.scope.portfolioIds).toEqual(['commercial-real-estate'])
  })
})
