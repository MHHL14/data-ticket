import { describe, expect, test } from 'vitest'
import { content } from './index'
import { TSHIRT_SIZES } from './types'

const anacredit = content.useCases.find((u) => u.id === 'anacredit')!

describe('the workflow', () => {
  test('has exactly ten steps, numbered 1 to 10 in order', () => {
    expect(content.workflow.steps.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  test('nine steps have at least one agent and exactly one has none', () => {
    const withAgents = content.workflow.steps.filter((s) => s.agents.length > 0)
    const withoutAgents = content.workflow.steps.filter((s) => s.agents.length === 0)
    expect(withAgents.length).toBe(9)
    expect(withoutAgents.length).toBe(1)
  })

  test('the no-agent step gives a reason and has no rows to run', () => {
    const noAgentStep = content.workflow.steps.find((s) => s.agents.length === 0)!
    expect(noAgentStep.number).toBe(10)
    expect(noAgentStep.noAgentReason).toBeTruthy()
    expect(noAgentStep.noAgentReason!.length).toBeGreaterThan(20)
    expect(noAgentStep.rows).toEqual([])
  })

  test('every other step has no noAgentReason set', () => {
    for (const step of content.workflow.steps) {
      if (step.agents.length > 0) {
        expect(step.noAgentReason).toBeUndefined()
      }
    }
  })

  test('every agent on every step carries a build status', () => {
    for (const step of content.workflow.steps) {
      for (const agent of step.agents) {
        expect(['to-build', 'live']).toContain(agent.status)
        expect(agent.name.length).toBeGreaterThan(0)
      }
    }
  })

  test('today, every agent in the workflow is to-build', () => {
    const allAgents = content.workflow.steps.flatMap((s) => s.agents)
    expect(allAgents.length).toBeGreaterThan(0)
    for (const agent of allAgents) {
      expect(agent.status).toBe('to-build')
    }
  })

  test('every step with agents has at least one row carrying an open question', () => {
    for (const step of content.workflow.steps) {
      if (step.agents.length === 0) continue
      const uncertainRows = step.rows.filter((r) => r.uncertainty !== undefined)
      expect(uncertainRows.length).toBeGreaterThanOrEqual(1)
    }
  })

  test('every step has a human decision that ends it', () => {
    for (const step of content.workflow.steps) {
      expect(step.humanDecision.length).toBeGreaterThan(0)
    }
  })

  test('every row references one of its own step\'s agents', () => {
    for (const step of content.workflow.steps) {
      const agentIds = new Set(step.agents.map((a) => a.id))
      for (const row of step.rows) {
        expect(agentIds.has(row.agentId)).toBe(true)
      }
    }
  })

  test('the business-needs step (step 1) figures match useCases.ts for AnaCredit', () => {
    const step1 = content.workflow.steps.find((s) => s.number === 1)!
    const values = step1.stats?.map((s) => s.value) ?? []
    expect(values).toContain(anacredit.requirementCount)
    expect(values).toContain(anacredit.datasets.length)
    expect(step1.arrives.length).toBeGreaterThan(0)
  })

  test('the FRIM and BLDM mapping steps state the same 88/44/26/18 split as useCases.ts', () => {
    const frim = content.workflow.steps.find((s) => s.id === 'frim-mapping')!
    const bldm = content.workflow.steps.find((s) => s.id === 'bldm-mapping')!
    expect(frim.stats?.find((s) => s.label === 'FRIM term exists')?.value).toBe(anacredit.frimExists)
    expect(frim.stats?.find((s) => s.label === 'New term needed')?.value).toBe(anacredit.newTerm)
    expect(bldm.stats?.find((s) => s.label === 'Element expression needed')?.value).toBe(anacredit.elementExpressionNeeded)
  })

  test('no step leaks programme vocabulary in its own content strings', () => {
    const ownerNames = content.initiatives.flatMap((i) => i.owners.map((o) => o.fullName))
    const forbidden = ['initiative', 'lever: ai', ...ownerNames.map((n) => n.toLowerCase())]

    for (const step of content.workflow.steps) {
      const haystacks = [
        step.title,
        step.arrives,
        step.humanDecision,
        step.noAgentReason ?? '',
        ...step.rows.flatMap((r) => [r.label, r.proposal, r.reasoning, r.uncertainty ?? '']),
      ]
      for (const text of haystacks) {
        const lower = text.toLowerCase()
        for (const word of forbidden) {
          expect(lower.includes(word)).toBe(false)
        }
      }
      // No stand-alone t-shirt size letter anywhere in this step's text.
      const combined = haystacks.join(' ')
      for (const size of TSHIRT_SIZES) {
        const re = new RegExp(`\\b${size}\\b`)
        expect(re.test(combined)).toBe(false)
      }
    }
  })
})
