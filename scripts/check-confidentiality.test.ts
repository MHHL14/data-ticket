import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { findViolations } from './check-confidentiality'

describe('findViolations — system identifiers', () => {
  test('flags a system identifier', () => {
    const found = findViolations('a.ts', 'const system = "AAB.SYS.026275"') // confidentiality-check:allow-example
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
      'Willem Klomp',
      'Christel Rademan',
      'Martijn Blaak',
      'Cynthia Moussa',
    ]
    for (const term of allowed) {
      expect(findViolations('a.ts', `The ${term} process is on track.`)).toEqual([])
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
