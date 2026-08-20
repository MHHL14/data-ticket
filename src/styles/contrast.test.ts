import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * CONTRAST, COMPUTED FROM THE TOKENS RATHER THAN LOOKED AT.
 *
 * The automated pass in `a11y/axe.test.tsx` runs in a DOM with no layout, so it
 * cannot answer a contrast question at all — a rule that measures needs
 * something rendered to measure. Running the same check in a real browser
 * against the built page does answer it, and it found exactly two failures
 * across every screen in this environment; the trouble with leaving it there is
 * that a browser pass is a thing somebody has to remember to run.
 *
 * So the ratios are computed here, from the palette, against the surfaces the
 * palette actually puts text on. That is both repeatable and stronger than a
 * screenshot: it checks the number rather than an impression of it, and a
 * colour changed in `tokens.css` falls over in a test rather than in a room.
 *
 * **The tinted callouts are the point of the list below.** Body text on white
 * is the case everybody checks. Body text on a tinted block — the green fill
 * behind a definition, the yellow fill behind a caveat, the tint on a selected
 * row — is the case nobody checks, and this environment is built out of tinted
 * blocks. Every surface any text is set on is named here, and a pair that is
 * not in this list is a pair nothing is checking.
 *
 * AA, not AAA: 4.5:1 for body text and 3:1 for text that is large — 24px, or
 * 18.66px where it is bold. The large-text allowance is claimed by name for the
 * two places that use it rather than applied wherever it would be convenient.
 */

const TOKENS = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8')

/**
 * A custom property's value, resolved through however many other custom
 * properties it is defined in terms of.
 *
 * Resolved rather than read literally, because half this palette is written as
 * `--text-body: var(--dark-grey)`. Checking the literal would be checking that
 * a string contains the word `var`, which is not a contrast check.
 */
function token(name: string, depth = 0): string {
  const match = TOKENS.match(new RegExp(`\\n\\s*--${name}:\\s*([^;]+);`))
  if (match === null) throw new Error(`No token --${name} in tokens.css`)

  const value = match[1]!.trim()
  const indirect = value.match(/^var\(--([\w-]+)\)$/)
  if (indirect === null) return value
  if (depth > 8) throw new Error(`--${name} resolves in a circle`)
  return token(indirect[1]!, depth + 1)
}

function channel(hex: string, at: number): number {
  const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance. The hex is required to be six digits; a shorthand would silently misparse. */
function luminance(hex: string): number {
  const cleaned = hex.trim()
  if (!/^#[0-9a-fA-F]{6}$/.test(cleaned)) throw new Error(`Not a six-digit hex colour: ${hex}`)
  return 0.2126 * channel(cleaned, 1) + 0.7152 * channel(cleaned, 3) + 0.0722 * channel(cleaned, 5)
}

export function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (light! + 0.05) / (dark! + 0.05)
}

/** Every surface any text in this environment is set on. */
const SURFACES = {
  white: 'white',
  'the green tint behind a block': 'green-vlight',
  'the green tint behind a pill': 'green-lighter',
  'the yellow tint behind a caveat': 'yellow-vlight',
  'the dark application bar': 'surface-dark',
} as const

/**
 * What is set on what, and at what size. Each entry is a real pairing in
 * `app.css`, not a combination that would be legal if anyone used it.
 */
const PAIRINGS: readonly { text: string; on: keyof typeof SURFACES; large?: true; why: string }[] = [
  { text: 'text-body', on: 'white', why: 'Every paragraph and every table cell.' },
  { text: 'text-body', on: 'the green tint behind a block', why: 'A definition, a callout, a selected row.' },
  { text: 'text-body', on: 'the yellow tint behind a caveat', why: 'Every caveat and every synthetic-data note.' },
  { text: 'text-muted', on: 'white', why: 'The sub-line under a name, and every counted figure in the nav.' },
  { text: 'text-muted', on: 'the green tint behind a block', why: 'The same sub-lines inside a tinted panel.' },
  { text: 'text-muted', on: 'the green tint behind a pill', why: 'The same again on a selected row.' },
  { text: 'text-muted', on: 'the yellow tint behind a caveat', why: 'The quiet half of a caveat.' },
  { text: 'text-heading', on: 'white', why: 'Every heading, and every name that opens a drawer.' },
  { text: 'text-heading', on: 'the green tint behind a block', why: 'A heading inside a tinted panel.' },
  { text: 'text-heading', on: 'the green tint behind a pill', why: 'The text of a pill.' },
  { text: 'white', on: 'the dark application bar', why: 'The product name and the labels in the top bar.' },
  { text: 'text-on-dark', on: 'the dark application bar', why: 'The quieter text in the top bar.' },
  { text: 'yellow', on: 'the dark application bar', large: true, why: 'The one accent in the top bar.' },
  {
    text: 'text-on-dark-muted',
    on: 'the dark application bar',
    why: 'What the last session import did, said back in the bar.',
  },
]

describe('every pairing in the palette clears WCAG AA', () => {
  test.each(PAIRINGS)('$text on $on — $why', ({ text, on, large }) => {
    const ratio = contrast(token(text), token(SURFACES[on]))
    expect(ratio).toBeGreaterThanOrEqual(large === true ? 3 : 4.5)
  })
})

/**
 * The two the browser pass actually caught, kept as their own tests because a
 * regression here is a regression somebody will argue is fine.
 *
 * The muted grey was the brand's own medium grey, which reads at 3.86:1 on
 * white — under the bar, on every screen, in the sub-line under every object's
 * name and in every counted figure in the nav. The white-on-green button was
 * 3.84:1: the primary action of the environment, and the one control most
 * likely to be photographed.
 */
describe('the two the browser pass caught', () => {
  test('the muted grey clears the bar on white and on every tint', () => {
    for (const surface of ['white', 'green-vlight', 'green-lighter', 'yellow-vlight'] as const) {
      expect(contrast(token('text-muted'), token(surface))).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('a solid button clears the bar with its label on it', () => {
    expect(contrast(token('white'), token('button-fill'))).toBeGreaterThanOrEqual(4.5)
  })

  /**
   * And it is still a quieter grey than the body text, or the fix has traded
   * one problem for another: three greys that all read the same are not a
   * hierarchy, they are three greys.
   */
  test('and it is still visibly quieter than the body text', () => {
    expect(luminance(token('text-muted'))).toBeGreaterThan(luminance(token('text-body')))
  })
})
