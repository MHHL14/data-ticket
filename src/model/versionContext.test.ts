import { CURRENT_PERIOD } from './periods'
import { rulesAsAt } from './dqRules'
import { VERSION_CONTEXT_LINES, versionContext } from './versionContext'

/**
 * THE SIX LINES THAT SAY WHICH WORLD THE FIGURES BELOW THEM CAME FROM.
 *
 * What is pinned here is the property rather than the wording: that all six of
 * §8's lines are there under their own names, that the two the record genuinely
 * does not hold say so rather than carrying an invented version number, that
 * the reference date is a date, and that the rule state is counted off the same
 * function the rest of the environment counts rules with.
 */

const OLD = '2023-06'

function detailOf(period: string, what: string): string {
  const line = versionContext(period).find((candidate) => candidate.what === what)
  if (line === undefined) throw new Error(`no line called ${what}`)
  return line.detail
}

describe('the version context', () => {
  test('carries all six of the lines §8 names, in its order', () => {
    expect(versionContext(CURRENT_PERIOD).map((line) => line.what).slice(0, 6)).toEqual([
      ...VERSION_CONTEXT_LINES,
    ])
  })

  test('the reference date is the month asked for, as a month rather than as words', () => {
    const line = versionContext(OLD).find((candidate) => candidate.what === 'Reference date')!
    expect(line.asMonth).toBe(OLD)
  })

  /**
   * The two the record does not hold, and it says so instead of printing one.
   *
   * A hand-typed module version would be indistinguishable on a cover from a
   * real one, and a cover is the half of an export that gets quoted — which is
   * exactly the reason `model/inputModes.ts` gives for not asking for a
   * framework, a module or a version anywhere in this environment.
   */
  test('says plainly that it holds no module version and no taxonomy version', () => {
    for (const what of ['Module version', 'Taxonomy version']) {
      expect(detailOf(CURRENT_PERIOD, what)).toContain('holds none')
      expect(detailOf(CURRENT_PERIOD, what)).not.toMatch(/\d+\.\d+/)
    }
  })

  test('and no filing date, because nothing in this record is filed anywhere', () => {
    expect(detailOf(CURRENT_PERIOD, 'Filing date')).toContain('holds none')
  })

  /**
   * The one line of the six that is a figure, and it is counted rather than
   * written down — off `rulesAsAt`, which is what the front door counts *quality
   * rules in force* with. Two readings of one population is how a cover comes to
   * disagree with the screen the file was taken from.
   */
  test('the rule state is counted, at the reference date and at the latest close', () => {
    const said = detailOf(OLD, 'Rule state')

    expect(said).toContain(`${rulesAsAt(OLD).length}`)
    expect(said).toContain(`${rulesAsAt(CURRENT_PERIOD).length}`)
    expect(rulesAsAt(OLD).length).toBeLessThan(rulesAsAt(CURRENT_PERIOD).length)
  })

  /**
   * THE HYBRID SENTENCE, AND THE HALF OF IT THAT IS A CLAIM.
   *
   * §8's whole reason for the version context: an export of an old period is
   * old figures under today's rules, and that is written down nowhere as one
   * line. It is only true of an old period — said over the latest close it
   * would be a warning about nothing, which is how a reader learns to skip the
   * one line on the cover that matters.
   */
  test('an export of an earlier month says it is a hybrid; one of the latest close does not', () => {
    const back = versionContext(OLD).map((line) => `${line.what} ${line.detail}`).join(' ')
    const now = versionContext(CURRENT_PERIOD).map((line) => `${line.what} ${line.detail}`).join(' ')

    expect(back).toContain('hybrid')
    expect(now).not.toContain('hybrid')
  })
})
