import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { estateWith, overlayOf } from './withSession'
import { EMPTY_SESSION, parseSession, withDecision } from '../model/session'
import { decide, proposalById, termsAwaitingApproval } from '../model/proposals'
import { termTotalAsAt } from './counts'
import { availabilityFor } from './availability'
import { approvedAsAt, definitionAt, termById, terms } from '../model/terms'

/**
 * THE ESTATE AS THE VISITOR HAS LEFT IT.
 *
 * The hard part of a session was never storing what somebody decided — it is
 * that everything counted has to count it. Approve a term and the approval
 * queue is one shorter, the lexicon in force is one longer, and the seven
 * degree answer for the attribute carrying it stops saying "nobody has agreed
 * what this means". If any one of those does not move, the decision was a
 * button that lit up.
 *
 * These tests pin both halves: that a decision reaches every figure that
 * depends on it, and that the record underneath is untouched by it.
 */

const AT_2026 = '2026-06'
const TERM = 'pd-ifrs9-lifetime'
const PROPOSAL = proposalById(`term-approval:${TERM}`, AT_2026)!

function accepted(period = AT_2026) {
  return withDecision(EMPTY_SESSION, decide(PROPOSAL, 'accept', {}, period))
}

describe('an estate with nothing decided', () => {
  test('answers exactly what the counted functions answer', () => {
    const estate = estateWith(EMPTY_SESSION)

    expect(estate.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
    expect(estate.availabilityFor(TERM, AT_2026)).toBe(availabilityFor(TERM, AT_2026))
    expect(estate.termsAwaitingApproval(AT_2026)).toEqual(termsAwaitingApproval(AT_2026))
    expect(estate.approvedAsAt(termById(TERM), AT_2026)).toBe(false)
  })

  test('carries an overlay that names nothing', () => {
    expect(overlayOf(EMPTY_SESSION)).toEqual({ approvedFrom: {}, redefinedFrom: {} })
  })
})

describe('one accepted proposal', () => {
  test('takes the term out of the approval queue', () => {
    const before = termsAwaitingApproval(AT_2026).length
    const estate = estateWith(accepted())

    expect(estate.termsAwaitingApproval(AT_2026)).toHaveLength(before - 1)
    expect(estate.termApprovalProposals(AT_2026).some((candidate) => candidate.id === PROPOSAL.id)).toBe(false)
    expect(estate.proposalById(PROPOSAL.id, AT_2026)).toBeNull()
  })

  test('adds it to the lexicon in force at the period', () => {
    expect(estateWith(accepted()).termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026) + 1)
  })

  /**
   * The availability answer is the one that matters, because it is the answer
   * the whole environment is built to give quickly. It read "have the data,
   * not the concept" only because nobody had agreed the concept; once somebody
   * has, the question becomes a coverage question and the degree says so.
   */
  test('changes the seven-degree answer for the attribute carrying it', () => {
    expect(availabilityFor(TERM, AT_2026)).toBe('data-without-concept')

    const estate = estateWith(accepted())
    expect(estate.availabilityFor(TERM, AT_2026)).not.toBe('data-without-concept')
    expect(estate.availabilityBasis(TERM, AT_2026).reason).not.toBe('awaiting-approval')
  })

  /**
   * A decision taken in June 2026 was not taken in March 2023. Applied
   * backwards through the record it would make the period switch — the control
   * this environment is most often asked to demonstrate — say something untrue
   * about every month before the decision.
   */
  test('holds from the period it was taken in, and not before', () => {
    const estate = estateWith(accepted('2025-06'))

    expect(estate.approvedAsAt(termById(TERM), '2026-06')).toBe(true)
    expect(estate.approvedAsAt(termById(TERM), '2025-01')).toBe(false)
    expect(estate.termTotalAsAt('2025-01')).toBe(termTotalAsAt('2025-01'))
  })

  test('leaves the record itself exactly as it shipped', () => {
    const before = JSON.stringify(terms)
    const estate = estateWith(accepted())
    estate.termTotalAsAt(AT_2026)
    estate.availabilityFor(TERM, AT_2026)

    expect(JSON.stringify(terms)).toBe(before)
    expect(termTotalAsAt(AT_2026)).toBe(estate.termTotalAsAt(AT_2026) - 1)
    expect(approvedAsAt(termById(TERM), AT_2026)).toBe(false)
    expect(availabilityFor(TERM, AT_2026)).toBe('data-without-concept')
  })
})

describe('an adjusted proposal', () => {
  const adjusted = withDecision(
    EMPTY_SESSION,
    decide(PROPOSAL, 'adjust', { adjustment: 'Over the remaining life only, excluding the drawn commitment.' }, AT_2026),
  )

  test('settles the term on the wording the visitor gave it', () => {
    const estate = estateWith(adjusted)

    expect(estate.approvedAsAt(termById(TERM), AT_2026)).toBe(true)
    expect(estate.definitionAt(termById(TERM), AT_2026)).toBe(
      'Over the remaining life only, excluding the drawn commitment.',
    )
    expect(definitionAt(termById(TERM), AT_2026)).not.toBe(
      'Over the remaining life only, excluding the drawn commitment.',
    )
  })
})

/**
 * Rejecting is a decision, and what it decides is that nothing changes. An
 * environment that moved a figure on a rejection would be reading it as a
 * different kind of yes.
 */
describe('a rejected proposal', () => {
  const rejected = withDecision(
    EMPTY_SESSION,
    decide(PROPOSAL, 'reject', { reason: 'The population is not the one this report counts.' }, AT_2026),
  )

  test('leaves every figure where it was, and stays in the queue', () => {
    const estate = estateWith(rejected)

    expect(estate.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
    expect(estate.availabilityFor(TERM, AT_2026)).toBe(availabilityFor(TERM, AT_2026))
    expect(estate.termsAwaitingApproval(AT_2026)).toHaveLength(termsAwaitingApproval(AT_2026).length)
  })

  test('is still recorded, so the visitor can be told what they decided', () => {
    expect(estateWith(rejected).decisionFor(PROPOSAL.id)?.reason).toBe(
      'The population is not the one this report counts.',
    )
  })
})

describe('resetting', () => {
  test('returns every figure to its starting value', () => {
    const decided = estateWith(accepted())
    expect(decided.termTotalAsAt(AT_2026)).not.toBe(termTotalAsAt(AT_2026))

    const reset = estateWith(EMPTY_SESSION)
    expect(reset.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
    expect(reset.availabilityFor(TERM, AT_2026)).toBe(availabilityFor(TERM, AT_2026))
    expect(reset.termsAwaitingApproval(AT_2026)).toEqual(termsAwaitingApproval(AT_2026))
    expect(reset.decisionFor(PROPOSAL.id)).toBeNull()
  })

  test('a stored session that cannot be read leaves the estate as it shipped', () => {
    const estate = estateWith(parseSession('{"version":1,"decisions":["nonsense"],"requests":[]}'))
    expect(estate.termTotalAsAt(AT_2026)).toBe(termTotalAsAt(AT_2026))
  })
})

/**
 * THE ONE THAT KEEPS THE OTHERS TRUE.
 *
 * Every test above proves the session layer moves a figure. None of them
 * proves a *screen* reads it. If one view imports a counted function directly,
 * one figure on one screen will not move when a decision lands — and a
 * visitor who catches two screens disagreeing about the same number has no
 * reason to believe either of them.
 *
 * So the rule is absolute and mechanical rather than remembered: nothing under
 * `views/`, `ui/` or `App.tsx` imports a value from `derive/` except through
 * this file, and nothing imports the two term readers a decision can change.
 * Types are exempt — a type is erased before anything renders and cannot put a
 * figure on a screen.
 */
describe('every screen reads the session layer', () => {
  const ROOT = join(process.cwd(), 'src')

  function sourceFiles(): string[] {
    const found = [join(ROOT, 'App.tsx')]

    for (const directory of ['views', 'ui']) {
      for (const name of readdirSync(join(ROOT, directory), { recursive: true, encoding: 'utf8' })) {
        if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name)) continue
        found.push(join(ROOT, directory, name))
      }
    }

    return found
  }

  /** Every import statement in the file: whether it is type-only, and where from. */
  function imports(source: string): { typeOnly: boolean; from: string; specifiers: string }[] {
    return [...source.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+'([^']+)'/gs)].map((match) => ({
      typeOnly: match[1] !== undefined,
      specifiers: match[2]!,
      from: match[3]!,
    }))
  }

  test('no screen imports a counted function except through withSession', () => {
    const offenders: string[] = []

    for (const file of sourceFiles()) {
      for (const line of imports(readFileSync(file, 'utf8'))) {
        if (!line.from.includes('derive/') || line.typeOnly) continue
        if (line.from.endsWith('derive/withSession')) continue
        offenders.push(`${file.replace(ROOT, '')} reads ${line.from}`)
      }
    }

    expect(offenders).toEqual([])
  })

  test('no screen reads a term past the decisions taken on it', () => {
    const guarded = ['approvedAsAt', 'definitionAt', 'termsAwaitingApproval', 'termApprovalProposals', 'proposalById']
    const offenders: string[] = []

    for (const file of sourceFiles()) {
      for (const line of imports(readFileSync(file, 'utf8'))) {
        if (line.typeOnly) continue
        if (!/model\/(terms|proposals)$/.test(line.from)) continue

        for (const name of guarded) {
          if (new RegExp(`(^|[\\s,{])${name}\\s*(,|$|\\s)`).test(line.specifiers)) {
            offenders.push(`${file.replace(ROOT, '')} reads ${name} from ${line.from}`)
          }
        }
      }
    }

    expect(offenders).toEqual([])
  })
})
