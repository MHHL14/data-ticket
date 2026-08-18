import { describe, expect, test } from 'vitest'
import { roleById, roles, stepsForRole } from './roles'
import { GOVERNANCE_STEP_NUMBER, changeSteps } from './process'
import { initiatives } from './initiatives'

describe('the seven roles', () => {
  test('there are seven, each with a unique id', () => {
    expect(roles).toHaveLength(7)
    expect(new Set(roles.map((r) => r.id)).size).toBe(7)
  })

  test('every role uses one of the three screen archetypes, and all three are used', () => {
    const screens = roles.map((r) => r.screen)
    expect(new Set(screens)).toEqual(new Set(['follow', 'queue', 'oversight']))
    expect(screens.filter((s) => s === 'follow')).toHaveLength(1)
    expect(screens.filter((s) => s === 'queue')).toHaveLength(4)
    expect(screens.filter((s) => s === 'oversight')).toHaveLength(2)
  })

  test('the process a role is placed against is six steps, not seven', () => {
    expect(changeSteps.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6])
  })

  test('no role is given the governance flow as a step of the chain', () => {
    for (const role of roles) {
      expect(role.stepNumbers).not.toContain(GOVERNANCE_STEP_NUMBER)
    }
  })

  test('every step a role claims is one of the six', () => {
    const known = new Set(changeSteps.map((s) => s.number))
    for (const role of roles) {
      expect(role.stepNumbers.length).toBeGreaterThan(0)
      for (const number of role.stepNumbers) {
        expect(known.has(number)).toBe(true)
      }
    }
  })

  test('every one of the six steps is owned by at least one role', () => {
    const owned = new Set(roles.flatMap((r) => r.stepNumbers))
    for (const step of changeSteps) {
      expect(owned.has(step.number)).toBe(true)
    }
  })

  test('stepsForRole reads the real step titles out of the process, in order', () => {
    const steps = stepsForRole('common-data-integration')
    expect(steps.map((s) => s.number)).toEqual([4, 5])
    expect(steps.map((s) => s.title)).toEqual([
      'Apply common transformation logic and integration',
      'Create data products and consumer data sets',
    ])
  })

  test('GRID sits at both ends of the chain and the requester holds those two steps', () => {
    const gridSteps = changeSteps.filter((s) => s.responsible === 'GRID').map((s) => s.number)
    expect(gridSteps).toEqual([1, 6])
    expect(roleById('grid-user').stepNumbers).toEqual(gridSteps)
  })

  test('the requester owns nothing in the middle — that is where the waiting is', () => {
    const gridUser = roleById('grid-user')
    expect(gridUser.screen).toBe('follow')
    for (const number of [2, 3, 4, 5]) {
      expect(gridUser.stepNumbers).not.toContain(number)
    }
  })

  test('DQ requirements are set at the requirements step; the checks are run at integration', () => {
    const dcgs = roleById('dcgs')
    const integration = roleById('common-data-integration')

    const requirements = changeSteps.find((s) => s.id === 'requirements')!
    const integrationStep = changeSteps.find((s) => s.id === 'transformation')!

    expect(dcgs.stepNumbers).toContain(requirements.number)
    expect(dcgs.stepNumbers).not.toContain(integrationStep.number)
    expect(integration.stepNumbers).toContain(integrationStep.number)
    expect(integration.stepNumbers).not.toContain(requirements.number)
    expect(dcgs.watches!.toLowerCase()).toContain('never runs the checks')
  })

  test('the data product owner is accountable across every FRDD step and neither GRID end', () => {
    const frddSteps = changeSteps.filter((s) => s.responsible === 'FRDD').map((s) => s.number)
    expect(frddSteps).toEqual([2, 3, 4, 5])
    expect(roleById('data-product-owner').stepNumbers).toEqual(frddSteps)
  })

  test('two desks share the translation step — the proposal and the approval are different jobs', () => {
    expect(roleById('requirements-modelling').stepNumbers).toEqual([2])
    expect(roleById('lexicon-expert').stepNumbers).toEqual([2])
    expect(roleById('requirements-modelling').accountableFor).not.toBe(roleById('lexicon-expert').accountableFor)
  })

  test('only the oversight roles state what they watch, and the two watch different things', () => {
    for (const role of roles) {
      if (role.screen === 'oversight') {
        expect(role.watches).toBeTruthy()
      } else {
        expect(role.watches).toBeUndefined()
      }
    }
    expect(roleById('dcgs').watches).not.toBe(roleById('data-product-owner').watches)
  })

  test('every persona is a stand-in: a first name with a last initial, never a colleague from the programme', () => {
    const programmeNames = initiatives.flatMap((i) => i.owners.map((o) => o.fullName.toLowerCase()))
    for (const role of roles) {
      const { persona } = role
      // First name, an optional Dutch tussenvoegsel, then a last initial —
      // never a full surname.
      expect(persona.name).toMatch(/^[A-Z][a-z]+ (?:[a-z]+ )?[A-Z][a-z]*\.$/)
      expect(persona.initials).toHaveLength(2)
      expect(persona.jobTitle.length).toBeGreaterThan(0)
      expect(persona.department.length).toBeGreaterThan(0)
      expect(persona.accentColor).toMatch(/^var\(--[a-z-]+\)$/)
      expect(programmeNames).not.toContain(persona.name.toLowerCase())
    }
  })

  test('every persona gets its own accent colour, so seven cards stay apart', () => {
    const colors = roles.map((r) => r.persona.accentColor)
    expect(new Set(colors).size).toBe(colors.length)
  })

  test('no role leaks programme vocabulary', () => {
    const ownerNames = initiatives.flatMap((i) => i.owners.map((o) => o.fullName.toLowerCase()))
    const forbidden = [/\binitiatives?\b/i, /\blevers?\b/i, /\bbusiness case\b/i]
    for (const role of roles) {
      const text = [role.name, role.accountableFor, role.watches ?? '', role.persona.jobTitle, role.persona.department]
        .join(' ')
        .toLowerCase()
      for (const pattern of forbidden) {
        expect(pattern.test(text)).toBe(false)
      }
      for (const name of ownerNames) {
        expect(text.includes(name)).toBe(false)
      }
    }
  })

  test('roleById throws rather than returning undefined for an unknown role', () => {
    // @ts-expect-error — deliberately outside the union, to prove the guard is real
    expect(() => roleById('auditor')).toThrow(/auditor/)
  })
})
