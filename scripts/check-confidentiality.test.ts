import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { filesToCheck, findViolations } from './check-confidentiality'

describe('findViolations — system identifiers', () => {
  test('flags a system identifier', () => {
    const found = findViolations('a.ts', 'const system = "AAB.SYS.000000"') // confidentiality-check:allow-example
    expect(found).toHaveLength(1)
    expect(found[0]!.pattern).toBe('system identifier')
  })

  test('flags a lowercase system identifier too', () => {
    expect(findViolations('a.ts', 'aab.sys.020122')).toHaveLength(1) // confidentiality-check:allow-example
  })

  test('accepts text that merely mentions the rule', () => {
    expect(findViolations('a.ts', 'no identifiers of the AAB dot SYS form')).toHaveLength(0)
  })

  test('reports the line number', () => {
    const found = findViolations('a.ts', 'line one\nAAB.SYS.111111\nline three') // confidentiality-check:allow-example
    expect(found[0]!.line).toBe(2)
  })
})

describe('findViolations — email addresses', () => {
  test('flags an email address', () => {
    const found = findViolations('a.ts', 'contact willem.klomp@example.com for details') // confidentiality-check:allow-example
    expect(found).toHaveLength(1)
    expect(found[0]!.pattern).toBe('email address')
  })

  test('does not flag an npm scope specifier', () => {
    expect(findViolations('a.ts', "import '@testing-library/jest-dom'")).toHaveLength(0)
  })

  test('does not flag a pinned package version', () => {
    expect(findViolations('a.ts', '@fontsource/carlito@5.0.16/index.min.css')).toHaveLength(0)
  })
})

describe('findViolations — IP addresses', () => {
  test('flags an IPv4 address', () => {
    expect(findViolations('a.ts', 'internal host at 10.20.30.40')).toHaveLength(1) // confidentiality-check:allow-example
  })

  test('does not flag a three-part semver string', () => {
    expect(findViolations('a.ts', 'react version 19.2.8')).toHaveLength(0)
  })
})

describe('findViolations — general behaviour', () => {
  test('accepts ordinary content', () => {
    expect(findViolations('a.ts', 'The FRIM lexicon holds approved terms.')).toHaveLength(0)
  })

  test('accepts every term on the allowed vocabulary list', () => {
    const allowed = [
      'FRIM',
      'BLDM',
      'PDM',
      'DDS',
      'DUR',
      'CDE',
      'GRID',
      'FRDD',
      'DPO',
      'RegAI',
      'RegNexus',
      'AnaCredit',
      'FINREP',
      'Basel',
      'IFRS9',
      'Mainbank',
      'AAHG',
      'ABF',
      'ICS',
      'Neuflize',
      'Bethmann',
      'Clearing',
      'New10',
      'Willem',
      'Christel',
      'Martijn',
      'Cynthia',
    ]
    for (const term of allowed) {
      expect(findViolations('a.ts', `The ${term} process is on track.`)).toEqual([])
    }
  })

  /**
   * AND THE SURNAMES ARE OUT, BECAUSE THE AUDIENCE CHANGED.
   *
   * Naming colleagues has always been allowed and the environment names
   * eight people. What changed is who can read it: a password-protected link
   * goes to a management team who know these people, a public repository is
   * indexed and cloned by anybody, and a full name on a synthetic bank's
   * investment agenda is a different thing there. The owners are first names
   * now, and this is what stops a surname coming back the next time somebody
   * pastes a table out of a deck.
   *
   * Asked as the pair rather than as either half: the first name is what the
   * product is meant to print, and it goes on being allowed above.
   */
  test('flags an owner’s surname, wherever it lands', () => {
    for (const surname of ['Klomp', 'Rademan', 'Blaak', 'Moussa']) { // confidentiality-check:allow-example
      const found = findViolations('src/model/initiatives.ts', `    owner: 'Someone ${surname}',`)
      expect(found.map((violation) => violation.pattern)).toEqual(['owner surname'])
    }
  })

  test('does not flag its own rule definitions', () => {
    const source = readFileSync(join(import.meta.dirname, 'check-confidentiality.ts'), 'utf8')
    expect(findViolations('scripts/check-confidentiality.ts', source)).toEqual([])
  })

  test('does not flag its own test fixtures', () => {
    const source = readFileSync(join(import.meta.dirname, 'check-confidentiality.test.ts'), 'utf8')
    expect(findViolations('scripts/check-confidentiality.test.ts', source)).toEqual([])
  })

  test('the self-exemption marker does not exempt unmarked lines in the same file', () => {
    const source = `line one\nAAB.SYS.222222\nline three` // not marked — must still be flagged
    const found = findViolations('scripts/check-confidentiality.test.ts', source)
    expect(found).toHaveLength(1)
    expect(found[0]!.line).toBe(2)
  })

  test('the marker has no effect on a file it is not scoped to', () => {
    const source = 'AAB.SYS.333333 // confidentiality-check:allow-example'
    const found = findViolations('src/content/opportunities.ts', source)
    expect(found).toHaveLength(1)
  })
})

describe('findViolations — every file in src/', () => {
  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry)
      return statSync(full).isDirectory() ? walk(full) : [full]
    })
  }

  test('the entire src tree is free of confidentiality violations', () => {
    const root = join(import.meta.dirname, '..')
    const files = walk(join(root, 'src'))
    const violations = files.flatMap((file) => {
      const relative = file.slice(root.length + 1)
      return findViolations(relative, readFileSync(file, 'utf8'))
    })
    expect(violations).toEqual([])
  })
})

/**
 * WHAT THE CHECK IS ALLOWED NOT TO LOOK AT.
 *
 * The check guards a deployment, so the population it walks has to be the
 * population that gets deployed. It walked `src` and `scripts`, which is where
 * a system identifier would most likely be typed — and is not where the risk
 * ends. `index.html` ships verbatim to every visitor and was never read; so
 * does everything under `public`. A checker with a hole in it is worse than no
 * checker, because the build passing is taken as the answer.
 *
 * Probed rather than reasoned about: an identifier planted in `index.html`
 * passed the check cleanly before this test existed.
 */
describe('what the check walks', () => {
  const ROOT = join(import.meta.dirname, '..')

  test('reads every file that ships to a visitor, not only the source', () => {
    const walked = filesToCheck(ROOT).map((file) => file.slice(ROOT.length + 1))

    /* The page itself, which is served verbatim and is not part of src. */
    expect(walked).toContain('index.html')
    /* Everything served alongside it. */
    expect(walked.some((file) => file.startsWith('public/'))).toBe(true)
    /* And what it always covered. */
    expect(walked.some((file) => file.startsWith('src/'))).toBe(true)
    expect(walked.some((file) => file.startsWith('scripts/'))).toBe(true)
  })

  /**
   * The build output is generated from files that were already checked, and it
   * is regenerated on the deploying machine. Reading it would double every run
   * and report one violation twice, under two paths, one of which nobody can
   * fix.
   */
  test('does not read the build output or anything installed', () => {
    const walked = filesToCheck(ROOT).map((file) => file.slice(ROOT.length + 1))

    for (const excluded of ['dist/', 'node_modules/', '.git/']) {
      expect(walked.filter((file) => file.startsWith(excluded))).toEqual([])
    }
  })

  test('everything it walks is clean right now', () => {
    const violations = filesToCheck(ROOT).flatMap((file) =>
      findViolations(file.slice(ROOT.length + 1), readFileSync(file, 'utf8')),
    )
    expect(violations).toEqual([])
  })
})
