import { describe, expect, test } from 'vitest'
import {
  followedRequests,
  queueForRole,
  queueItems,
  requestLabel,
  requestTriggers,
  requestsInFlight,
  stepFor,
  triggerScopeNote,
} from './queues'
import { roleById, roles } from './roles'
import { useCases } from './useCases'
import { GOVERNANCE_STEP_NUMBER, changeSteps } from './process'

describe('the three request triggers', () => {
  test('there are exactly three, and a regulatory change is not one of them', () => {
    expect(requestTriggers.map((t) => t.id)).toEqual(['new-use-case', 'report-change', 'source-or-entity-change'])
    for (const trigger of requestTriggers) {
      expect(trigger.label.toLowerCase()).not.toContain('regulat')
    }
  })

  test('the scope boundary is stated as context instead', () => {
    expect(triggerScopeNote.toLowerCase()).toContain('regulation')
    expect(triggerScopeNote.toLowerCase()).toContain('before this process')
  })

  test('the requester has one request per trigger, so all three are demonstrable', () => {
    expect(new Set(followedRequests.map((r) => r.trigger))).toEqual(new Set(requestTriggers.map((t) => t.id)))
  })
})

describe('the queues', () => {
  const queueRoles = roles.filter((r) => r.screen === 'queue')

  test('every queue role has between three and five items waiting', () => {
    for (const role of queueRoles) {
      const items = queueForRole(role.id)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(5)
    }
  })

  test('no item lands on a role that does not own that step', () => {
    for (const item of queueItems) {
      expect(roleById(item.roleId).stepNumbers).toContain(item.stepNumber)
    }
  })

  test('no item lands on a role whose screen is not a queue', () => {
    for (const item of queueItems) {
      expect(roleById(item.roleId).screen).toBe('queue')
    }
  })

  test('every item names a use case that exists, and its label is derived from it', () => {
    const known = new Set(useCases.map((u) => u.id))
    for (const item of queueItems) {
      expect(known.has(item.useCaseId)).toBe(true)
      const useCase = useCases.find((u) => u.id === item.useCaseId)!
      expect(requestLabel(item.useCaseId)).toContain(useCase.name)
    }
  })

  test('every item is at one of the six process steps and can name it', () => {
    const known = new Set(changeSteps.map((s) => s.number))
    for (const item of queueItems) {
      expect(known.has(item.stepNumber)).toBe(true)
      expect(stepFor(item.stepNumber).title.length).toBeGreaterThan(0)
    }
  })

  test('no item is parked on the governance flow — it is a lane, not a step', () => {
    for (const item of queueItems) {
      expect(item.stepNumber).not.toBe(GOVERNANCE_STEP_NUMBER)
    }
    for (const request of followedRequests) {
      expect(request.stepNumber).not.toBe(GOVERNANCE_STEP_NUMBER)
    }
  })

  test('every item names the sub-activity inside its step, since a step is not one piece of work', () => {
    for (const item of queueItems) {
      expect(item.activity.length).toBeGreaterThan(0)
    }
    // Two desks are busy inside the translation step at once, on different
    // activities — that pair is where the demo's fortnight goes.
    const translation = queueItems.filter((i) => i.stepNumber === 2)
    expect(new Set(translation.map((i) => i.roleId)).size).toBeGreaterThan(1)
    expect(new Set(translation.map((i) => i.activity)).size).toBeGreaterThan(1)
  })

  test('every item states a wait and what it needs from this person', () => {
    for (const item of queueItems) {
      expect(item.waitingDays).toBeGreaterThan(0)
      expect(item.needsYou.length).toBeGreaterThan(20)
    }
  })

  test('some items have agent preparation and some deliberately have none', () => {
    expect(queueItems.some((i) => i.agentPrepared !== null)).toBe(true)
    expect(queueItems.some((i) => i.agentPrepared === null)).toBe(true)
  })

  test('the longest-waiting items are the ones nothing has been prepared for', () => {
    // The point the demo makes: the queue is not slow because the work is
    // hard, it is slow because nothing has started on it.
    for (const role of queueRoles) {
      const oldest = queueForRole(role.id)[0]!
      const prepared = queueForRole(role.id).filter((i) => i.agentPrepared !== null)
      for (const item of prepared) {
        expect(oldest.waitingDays).toBeGreaterThanOrEqual(item.waitingDays)
      }
    }
  })

  test('a queue comes back longest wait first', () => {
    for (const role of queueRoles) {
      const days = queueForRole(role.id).map((i) => i.waitingDays)
      expect([...days].sort((a, b) => b - a)).toEqual(days)
    }
  })

  test('queueForRole returns nothing for a role that has no queue', () => {
    expect(queueForRole('grid-user')).toEqual([])
    expect(queueForRole('data-product-owner')).toEqual([])
  })

  test('every item id is unique', () => {
    expect(new Set(queueItems.map((i) => i.id)).size).toBe(queueItems.length)
  })
})

describe("the requester's own requests", () => {
  test('there are two or three, each stuck with a role that exists', () => {
    expect(followedRequests.length).toBeGreaterThanOrEqual(2)
    expect(followedRequests.length).toBeLessThanOrEqual(3)
    for (const request of followedRequests) {
      expect(() => roleById(request.withRoleId)).not.toThrow()
      expect(request.stuckOn.length).toBeGreaterThan(20)
    }
  })

  test('none of them is stuck with the requester herself', () => {
    for (const request of followedRequests) {
      expect(request.withRoleId).not.toBe('grid-user')
    }
  })

  test('each one hangs at a step the role holding it actually owns', () => {
    for (const request of followedRequests) {
      expect(roleById(request.withRoleId).stepNumbers).toContain(request.stepNumber)
    }
  })

  test('each one names a use case that exists and is at one of the six steps', () => {
    const known = new Set(useCases.map((u) => u.id))
    for (const request of followedRequests) {
      expect(known.has(request.useCaseId)).toBe(true)
      expect(changeSteps.map((s) => s.number)).toContain(request.stepNumber)
    }
  })

  test('every request is stuck somewhere in the FRDD middle, never at a GRID end', () => {
    // The requester's own two steps are 1 and 6. Nothing waits there: the
    // wait is entirely in the four steps she cannot see into.
    const middle = changeSteps.filter((s) => s.responsible === 'FRDD').map((s) => s.number)
    for (const request of followedRequests) {
      expect(middle).toContain(request.stepNumber)
    }
  })
})

describe('requests in flight', () => {
  test('rolls the queues up per request, longest wait first', () => {
    const inFlight = requestsInFlight()
    expect(inFlight.length).toBe(new Set(queueItems.map((i) => i.useCaseId)).size)
    const days = inFlight.map((r) => r.waitingDays)
    expect([...days].sort((a, b) => b - a)).toEqual(days)
  })

  test('a request reports the longest wait it has accumulated anywhere', () => {
    for (const request of requestsInFlight()) {
      const own = queueItems.filter((i) => i.useCaseId === request.useCaseId)
      expect(request.waitingDays).toBe(Math.max(...own.map((i) => i.waitingDays)))
    }
  })

  test('a request names every desk it is sitting on', () => {
    for (const request of requestsInFlight()) {
      const expected = new Set(queueItems.filter((i) => i.useCaseId === request.useCaseId).map((i) => i.roleId))
      expect(new Set(request.roleIds)).toEqual(expected)
    }
  })

  test('more than one request is in flight at once — that is where the waiting comes from', () => {
    expect(requestsInFlight().length).toBeGreaterThan(1)
  })
})

describe('the demo vocabulary', () => {
  test('no queue item or request leaks programme vocabulary', () => {
    // Whole words only: "after" contains "fte", and rejecting that would be
    // the test policing English rather than the programme's vocabulary.
    const forbidden = [/\binitiatives?\b/i, /\blevers?\b/i, /\bftes?\b/i, /\bt-shirt\b/i]
    const texts = [
      ...queueItems.flatMap((i) => [i.needsYou, i.agentPrepared ?? '']),
      ...followedRequests.map((r) => r.stuckOn),
      ...requestTriggers.flatMap((t) => [t.label, t.description]),
      triggerScopeNote,
    ]
    for (const text of texts) {
      for (const pattern of forbidden) {
        expect(pattern.test(text)).toBe(false)
      }
    }
  })

  test('requestLabel and stepFor throw rather than silently producing nonsense', () => {
    expect(() => requestLabel('basel-iv')).toThrow(/basel-iv/)
    expect(() => stepFor(99)).toThrow(/99/)
  })
})
