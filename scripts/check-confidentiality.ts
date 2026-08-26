import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

export interface Violation {
  file: string
  line: number
  pattern: string
  text: string
}

/**
 * Some lines in this checker's own source and its test file need to contain
 * literal examples of the patterns below — a regex definition that names an
 * example, or a test fixture that deliberately embeds a match. Rather than
 * exempting a whole file (which would blind the checker to a real violation
 * landing anywhere else in that file), a line is only exempt when it carries
 * this exact marker. Copy/pasting the marker onto an unrelated line in an
 * unrelated file does nothing — the file-suffix check below keeps the
 * exemption scoped to this checker and its test.
 */
const SELF_TEST_MARKER = 'confidentiality-check:allow-example'

const SELF_EXEMPT_FILE_SUFFIXES = ['check-confidentiality.ts', 'check-confidentiality.test.ts']

function isSelfExempt(file: string, text: string): boolean {
  return SELF_EXEMPT_FILE_SUFFIXES.some((suffix) => file.endsWith(suffix)) && text.includes(SELF_TEST_MARKER)
}

const RULES: { name: string; regex: RegExp }[] = [
  // The absolute rule: internal system identifiers must never appear.
  { name: 'system identifier', regex: /\bAAB\.SYS\.\d{4,}\b/gi },

  // Email addresses identify a real person or a real internal domain, and
  // this prototype only ever needs to name colleagues by name (which the
  // confidentiality rule explicitly allows), never by address. Checked
  // against every current file: zero matches, including against npm scope
  // specifiers such as "@testing-library/jest-dom" and "@fontsource/carlito"
  // in package imports and tokens.css, which lack a leading local-part or a
  // letters-only TLD and so do not trip this pattern.
  { name: 'email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi },

  /*
    THE FOUR SURNAMES, NOW THAT THIS REPOSITORY IS PUBLIC.

    Colleagues may be named — the confidentiality rule has always allowed
    that, and the environment names eight people — but the audience changed
    underneath the rule. A password-protected link goes to a management team
    who know these people; a public repository is indexed, cloned and read by
    anybody, and a full name on a synthetic bank's investment agenda is a
    different thing there. So the owners are first names, and this is what
    stops a surname coming back the next time somebody pastes a table out of
    a deck.

    First names are not checked, because they are what the product is meant to
    print. It is the pairing that is out.
  */
  {
    name: 'owner surname',
    regex: /\b(?:Klomp|Rademan|Blaak|Moussa)\b/g, // confidentiality-check:allow-example
  },

  // Raw IPv4 addresses point at real infrastructure. None appear anywhere in
  // the repository today (checked with a broad four-dot-group scan), and the
  // content in this prototype has no legitimate reason to quote one, so this
  // rule has no known false-positive surface to weigh against the risk it
  // catches.
  { name: 'IP address', regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g },
]

export function findViolations(file: string, contents: string): Violation[] {
  const violations: Violation[] = []
  const lines = contents.split('\n')

  lines.forEach((text, index) => {
    if (isSelfExempt(file, text)) return

    for (const rule of RULES) {
      rule.regex.lastIndex = 0
      if (rule.regex.test(text)) {
        violations.push({ file, line: index + 1, pattern: rule.name, text: text.trim() })
      }
    }
  })

  return violations
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return []

  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry)
    if (entry === 'node_modules' || entry === 'dist' || entry === '.git' || entry === 'out') return []
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

/**
 * EVERYTHING THAT REACHES A VISITOR, WHICH IS NOT THE SAME AS EVERYTHING IN src.
 *
 * This check guards a deployment, so the population it reads has to be the
 * population that gets deployed. It read `src` and `scripts` — the places an
 * identifier is most likely to be *typed*, and not the places it can end up.
 * `index.html` is served verbatim to every visitor and was never opened; so is
 * everything under `public`. That was not a theoretical gap: an identifier
 * planted in `index.html` passed the check cleanly, and the build went green.
 *
 * A checker with a hole in it is worse than no checker at all, because a build
 * that passes is read as the answer rather than as the question.
 *
 * `dist` stays out, and that is not the same kind of omission. It is generated
 * from files this already reads and it is rebuilt on the deploying machine, so
 * reading it would report every violation twice — once at a path somebody can
 * fix and once at a path nobody can.
 */
export function filesToCheck(root = '.'): string[] {
  const under = (path: string) => join(root, path)

  return [
    ...walk(under('src')),
    ...walk(under('scripts')),
    ...walk(under('public')),
    /* Served verbatim, and the one shipped file that is in no directory. */
    ...[under('index.html'), under('vercel.json')].filter((file) => existsSync(file)),
  ]
}

function main(): void {
  const files = filesToCheck()
  const violations = files.flatMap((file) => findViolations(file, readFileSync(file, 'utf8')))

  if (violations.length > 0) {
    for (const violation of violations) {
      console.error(`${violation.file}:${violation.line} — ${violation.pattern}: ${violation.text}`)
    }
    console.error(`\n${violations.length} confidentiality violation(s). Build blocked.`)
    process.exit(1)
  }

  console.log('No confidentiality violations found.')
}

if (process.argv[1]?.endsWith('check-confidentiality.ts')) {
  main()
}
