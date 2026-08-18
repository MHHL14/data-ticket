import { describe, expect, test } from 'vitest'
import { content } from './index'
import { ROW_ATTENTIONS, TSHIRT_SIZES } from './types'
import { changeSteps } from './process'
import { platformsForStep } from './platforms'
import { roles } from './roles'
import {
  activityAttentions,
  activityById,
  activityNumber,
  activityTabs,
  nextActivity,
  stepForActivity,
  workflowActivities,
} from './workflow'

const anacredit = content.useCases.find((u) => u.id === 'anacredit')!
const steps = content.workflow.steps

describe('the six change steps', () => {
  test('holds to the official plate: six steps, numbered 1 to 6 in order', () => {
    expect(steps.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6])
  })

  test('takes every step title and responsibility from the process plate rather than restating it', () => {
    for (const step of steps) {
      const processStep = changeSteps.find((s) => s.number === step.number)!
      expect(step.title).toBe(processStep.title)
      expect(step.responsible).toBe(processStep.responsible)
      expect(step.id).toBe(processStep.id)
    }
  })

  test('every step says what arrives at it, and holds at least one activity', () => {
    for (const step of steps) {
      expect(step.arrives.length).toBeGreaterThan(20)
      expect(step.activities.length).toBeGreaterThanOrEqual(1)
    }
  })

  test('the twelve activities cover the six steps in order, numbered inside their own step', () => {
    expect(workflowActivities).toHaveLength(12)
    expect(workflowActivities.map((a) => a.stepNumber)).toEqual([1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 6])
    for (const step of steps) {
      expect(step.activities.map((a) => a.sequence)).toEqual(step.activities.map((_, index) => index + 1))
    }
  })

  test('an activity is numbered against its step, never as a step of its own', () => {
    expect(activityNumber(activityById('bldm-mapping'))).toBe('2.2')
    expect(activityNumber(activityById('use-case-delivery'))).toBe('6.1')
  })

  test('every activity id is unique, and every row id with it', () => {
    const activityIds = workflowActivities.map((a) => a.id)
    expect(new Set(activityIds).size).toBe(activityIds.length)
    const rowIds = workflowActivities.flatMap((a) => a.rows.map((r) => r.id))
    expect(new Set(rowIds).size).toBe(rowIds.length)
  })
})

describe('the anatomy of an activity', () => {
  test('every activity says what happens there in one line', () => {
    for (const activity of workflowActivities) {
      expect(activity.oneLine.length).toBeGreaterThan(20)
    }
  })

  test('every activity names three RACI roles, and they are not all the same everywhere', () => {
    for (const activity of workflowActivities) {
      expect(activity.raci.responsible.name.length).toBeGreaterThan(0)
      expect(activity.raci.accountable.name.length).toBeGreaterThan(0)
      expect(activity.raci.reviewer.name.length).toBeGreaterThan(0)
    }
    const shapes = workflowActivities.map(
      (a) => `${a.raci.responsible.name}/${a.raci.accountable.name}/${a.raci.reviewer.name}`,
    )
    expect(new Set(shapes).size).toBeGreaterThan(1)
  })

  test('a RACI slot that names a persona points at a role that actually exists', () => {
    const roleIds = new Set(roles.map((role) => role.id))
    for (const activity of workflowActivities) {
      for (const slot of [activity.raci.responsible, activity.raci.accountable, activity.raci.reviewer]) {
        if (slot.roleId !== undefined) expect(roleIds.has(slot.roleId)).toBe(true)
      }
      expect(roleIds.has(activity.performedBy)).toBe(true)
    }
  })

  test('the stated RACI for business requirements and data sourcing matches what the process says', () => {
    const businessRequirements = activityById('business-requirements')
    expect(businessRequirements.raci.responsible.name).toBe('Use Case Owner')
    expect(businessRequirements.raci.accountable.name).toBe('Use Case Owner')
    expect(businessRequirements.raci.reviewer.name).toBe('Data Product Owner')

    const sourcing = activityById('data-sourcing')
    expect(sourcing.raci.responsible.name).toBe('Requirements & Modelling')
    expect(sourcing.raci.accountable.name).toBe('Data Product Owner')
    expect(sourcing.raci.reviewer.name).toBe('Domain Contact')
  })

  test('every context input default points at an option that exists', () => {
    for (const activity of workflowActivities) {
      for (const input of activity.contextInputs) {
        if (input.kind !== 'selection') continue
        const ids = new Set(input.options.map((option) => option.id))
        expect(input.options.length).toBeGreaterThan(0)
        for (const selected of input.defaultSelected) expect(ids.has(selected)).toBe(true)
        if (!input.multiple) expect(input.defaultSelected).toHaveLength(1)
      }
    }
  })

  test('the first activity carries the full scope picker — a list, free text and an import', () => {
    const kinds = activityById('business-needs').contextInputs.map((input) => input.kind)
    expect(kinds).toContain('selection')
    expect(kinds).toContain('free-text')
    expect(kinds).toContain('file-import')
  })

  test('the reporting scope offers the specific template within a regulation, not just the regulation', () => {
    const report = activityById('business-needs').contextInputs.find((input) => input.id === 'report')!
    expect(report.kind).toBe('selection')
    if (report.kind !== 'selection') return
    const labels = report.options.map((option) => option.label)
    expect(labels).toContain('FINREP F 18.00')
    expect(report.options.every((option) => option.detail !== undefined)).toBe(true)
  })

  test('the reference-model picker offers exactly what its step already reads from', () => {
    const input = activityById('frim-mapping').contextInputs.find((i) => i.id === 'reference-models')!
    if (input.kind !== 'selection') throw new Error('expected a selection')
    expect(input.options.map((option) => option.id)).toEqual(platformsForStep(2, 'reads').map((p) => p.id))
  })

  test('every action button is named for the work, and never "Run"', () => {
    for (const activity of workflowActivities) {
      if (activity.agents.length === 0) continue
      expect(activity.actionLabel).toBeTruthy()
      expect(activity.actionLabel!.toLowerCase()).not.toBe('run')
      expect(activity.actionLabel!.split(' ').length).toBeGreaterThanOrEqual(2)
      expect(activity.runningLabel!.length).toBeGreaterThan(20)
    }
  })

  test('eleven activities have agents; the one that does not says plainly why', () => {
    const withAgents = workflowActivities.filter((a) => a.agents.length > 0)
    const without = workflowActivities.filter((a) => a.agents.length === 0)
    expect(withAgents).toHaveLength(11)
    expect(without).toHaveLength(1)
    expect(without[0]!.id).toBe('use-case-delivery')
    expect(without[0]!.noAgentReason!.length).toBeGreaterThan(40)
    expect(without[0]!.rows).toEqual([])
    expect(without[0]!.actionLabel).toBeUndefined()
  })

  test('an activity with agents never carries a no-agent reason', () => {
    for (const activity of workflowActivities) {
      if (activity.agents.length > 0) expect(activity.noAgentReason).toBeUndefined()
    }
  })

  test('every agent carries a build status, and today every one of them is to-build', () => {
    const all = workflowActivities.flatMap((a) => a.agents)
    expect(all.length).toBeGreaterThan(0)
    for (const agent of all) {
      expect(agent.status).toBe('to-build')
      expect(agent.name.length).toBeGreaterThan(0)
    }
  })

  test('every row references one of its own activity\'s agents and carries a valid attention', () => {
    for (const activity of workflowActivities) {
      const agentIds = new Set(activity.agents.map((a) => a.id))
      for (const row of activity.rows) {
        expect(agentIds.has(row.agentId)).toBe(true)
        expect(ROW_ATTENTIONS).toContain(row.attention)
      }
    }
  })

  test('every activity with agents has at least one row carrying an open question', () => {
    for (const activity of workflowActivities) {
      if (activity.agents.length === 0) continue
      expect(activity.rows.filter((r) => r.uncertainty !== undefined).length).toBeGreaterThanOrEqual(1)
    }
  })

  test('every activity ends in a human decision', () => {
    for (const activity of workflowActivities) {
      expect(activity.humanDecision.length).toBeGreaterThan(20)
    }
  })
})

describe('derivations', () => {
  test('the tabs of an activity come from its own rows', () => {
    const mapping = activityById('frim-mapping')
    expect(activityTabs(mapping)).toEqual([...new Set(mapping.rows.map((r) => r.group))])
    expect(mapping.groupLabel).toBe('Datasets')
    expect(activityTabs(activityById('gap-analysis'))).toEqual([])
  })

  test('the attention buckets of an activity come from its own rows, in declared order', () => {
    expect(activityAttentions(activityById('frim-mapping'))).toEqual(['settled', 'new', 'clash'])
    expect(activityAttentions(activityById('gap-analysis'))).toEqual(['gap'])
  })

  test('the handover chain runs through every activity and stops at the end', () => {
    let current = workflowActivities[0]!
    const walked = [current.id]
    let hop = nextActivity(current.id)
    while (hop !== null) {
      walked.push(hop.id)
      current = hop
      hop = nextActivity(current.id)
    }
    expect(walked).toEqual(workflowActivities.map((a) => a.id))
    expect(nextActivity('use-case-delivery')).toBeNull()
  })

  test('the request changes hands at least three times across the chain', () => {
    const desks = workflowActivities.map((a) => a.performedBy)
    const handovers = desks.filter((desk, index) => index > 0 && desks[index - 1] !== desk)
    expect(handovers.length).toBeGreaterThanOrEqual(3)
    expect(new Set(desks).size).toBeGreaterThanOrEqual(4)
  })

  test('an activity knows which step it belongs to', () => {
    expect(stepForActivity('dq-assessment').number).toBe(4)
    expect(() => stepForActivity('not-an-activity')).toThrow()
    expect(() => activityById('not-an-activity')).toThrow()
  })
})

describe('the figures, and what may not be said', () => {
  test('the first activity\'s figures match useCases.ts for AnaCredit', () => {
    const values = activityById('business-needs').stats!.map((s) => s.value)
    expect(values).toContain(anacredit.requirementCount)
    expect(values).toContain(anacredit.datasets.length)
    expect(values).toContain(anacredit.entityCoverage.length)
  })

  test('the FRIM and BLDM activities state the same split as useCases.ts', () => {
    const frim = activityById('frim-mapping')
    const bldm = activityById('bldm-mapping')
    expect(frim.stats!.find((s) => s.label === 'FRIM term exists')!.value).toBe(anacredit.frimExists)
    expect(frim.stats!.find((s) => s.label === 'New term needed')!.value).toBe(anacredit.newTerm)
    expect(bldm.stats!.find((s) => s.label === 'Element expression needed')!.value).toBe(
      anacredit.elementExpressionNeeded,
    )
  })

  test('the DQ requirements activity derives the rule gap rather than stating it', () => {
    const noRuleYet = activityById('dq-requirements').stats!.find((s) => s.label === 'No rule yet')!
    expect(noRuleYet.value).toBe(anacredit.requirementCount - anacredit.dqRuleInPlace)
  })

  test('no activity leaks programme vocabulary in its own content strings', () => {
    const ownerNames = content.initiatives.flatMap((i) => i.owners.map((o) => o.fullName))
    const forbidden = ['initiative', 'lever: ai', ...ownerNames.map((n) => n.toLowerCase())]

    for (const activity of workflowActivities) {
      const haystacks = [
        activity.title,
        activity.oneLine,
        activity.humanDecision,
        activity.noAgentReason ?? '',
        ...activity.contextInputs.flatMap((input) => [input.label, input.help]),
        ...activity.rows.flatMap((r) => [r.label, r.proposal, r.reasoning, r.uncertainty ?? '']),
      ]
      for (const text of haystacks) {
        const lower = text.toLowerCase()
        for (const word of forbidden) {
          expect(lower.includes(word)).toBe(false)
        }
      }
      const combined = haystacks.join(' ')
      for (const size of TSHIRT_SIZES) {
        expect(new RegExp(`\\b${size}\\b`).test(combined)).toBe(false)
      }
    }
  })
})
