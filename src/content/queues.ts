import type { FollowedRequest, QueueItem, RequestTrigger, RequestTriggerId, RoleId } from './types'
import { useCases } from './useCases'
import { changeStep, changeSteps } from './process'

/**
 * The work waiting on each desk. Three requests move through the chain at
 * once — that is the point: nobody here is working on one thing, and the
 * wait on your request is caused by the other two.
 *
 * Everything is positioned against the six-step change process in
 * process.ts. Inside a step, `activity` names the sub-activity, because a
 * step is not one piece of work: at step 2, one desk proposes the FRIM
 * translation while another approves the terms it needs, and that pair is
 * where a fortnight goes.
 *
 * Every request names a use case from useCases.ts rather than inventing a
 * report, and every label is derived from it, so a renamed use case renames
 * itself everywhere.
 */

export const requestTriggers: RequestTrigger[] = [
  {
    id: 'new-use-case',
    label: 'New use case',
    description: 'Greenfield — the full chain, from an informal ask to a use case somebody can actually run.',
  },
  {
    id: 'report-change',
    label: 'Change to an existing report',
    description: 'A delta. The most volume, and the one where most of the answers already exist somewhere.',
  },
  {
    id: 'source-or-entity-change',
    label: 'Source or entity change',
    description: 'The chain in reverse: first the impact backwards, then the repair forwards.',
  },
]

/**
 * Stated on the new-request panel as context, never as a fourth button. A
 * change in regulation does not enter here: horizon scanning and the
 * translation into policy happen before this process starts, and what
 * arrives here is then a change to a report. That is the scope boundary of
 * the tool.
 */
export const triggerScopeNote =
  'A change in regulation is not a starting point here. Horizon scanning and the translation into policy happen before this process; what arrives at this desk is a change to a report.'

/** "Report AnaCredit" — the same phrasing the walkthrough's own context line uses. */
export function requestLabel(useCaseId: string): string {
  const useCase = useCases.find((u) => u.id === useCaseId)
  if (!useCase) throw new Error(`Unknown use case: ${useCaseId}`)
  return `Report ${useCase.name}`
}

/** The change-process step a queue item or request is sitting at, with its real title. */
export function stepFor(stepNumber: number) {
  return changeStep(stepNumber)
}

export const queueItems: QueueItem[] = [
  // ------------------------------------- Requirements & Modelling — step 2
  {
    id: 'q-rm-anacredit-frim',
    roleId: 'requirements-modelling',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 2,
    activity: 'FRIM Lexicon matching',
    waitingDays: 2,
    agentPrepared:
      '44 of the 88 requirements matched to a FRIM term that already exists; 18 drafted as new terms, each with a near-duplicate check against the lexicon.',
    needsYou: 'Three matches came back close but not certain. Those are yours to settle before the rest can move.',
  },
  {
    id: 'q-rm-anacredit-bldm',
    roleId: 'requirements-modelling',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 2,
    activity: 'BLDM attributes and element expressions',
    waitingDays: 5,
    agentPrepared: '26 element expressions proposed for the derived attributes, each tested against dummy data.',
    needsYou: 'Review the expressions before they go to the lexicon expert for approval.',
  },
  {
    id: 'q-rm-cre-frim',
    roleId: 'requirements-modelling',
    useCaseId: 'cre-loantape',
    trigger: 'new-use-case',
    stepNumber: 2,
    activity: 'FRIM Lexicon matching',
    waitingDays: 9,
    agentPrepared: null,
    needsYou:
      'Nothing has run on this one: the requirement list from the grid has no entity scope yet, so there is nothing to match against.',
  },
  {
    id: 'q-rm-riskmi-bldm',
    roleId: 'requirements-modelling',
    useCaseId: 'risk-mi',
    trigger: 'source-or-entity-change',
    stepNumber: 2,
    activity: 'BLDM attributes and element expressions',
    waitingDays: 1,
    agentPrepared: '12 element expressions proposed, of which 9 reuse an expression that already exists elsewhere.',
    needsYou: 'Confirm the three that are genuinely new; the nine reused ones need only a glance.',
  },

  // ------------------------------------------ FRIM Lexicon Expert — step 2
  {
    id: 'q-lex-anacredit-terms',
    roleId: 'lexicon-expert',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 2,
    activity: 'New term approval',
    waitingDays: 3,
    agentPrepared: '18 new terms drafted, each with its definition, its source and the nearest existing term beside it.',
    needsYou: 'Approve, adjust or reject each new term. Two of them sit very close to a term already in the lexicon.',
  },
  {
    id: 'q-lex-anacredit-expressions',
    roleId: 'lexicon-expert',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 2,
    activity: 'Element expression accord',
    waitingDays: 5,
    agentPrepared: '26 element expressions, with the attributes each one reads listed underneath it.',
    needsYou: 'Accord the expressions. Until you do, nothing downstream can rely on the derived attributes.',
  },
  {
    id: 'q-lex-governance-clash',
    roleId: 'lexicon-expert',
    useCaseId: 'finrep-f1800',
    trigger: 'report-change',
    stepNumber: 2,
    activity: 'Governance queue — two requests, one concept',
    waitingDays: 7,
    agentPrepared:
      'Two requests have proposed a term for the same unlikely-to-pay signal, under two definitions and two time windows.',
    needsYou:
      'Governance call: one term with a stated variant, or two terms. Whichever you choose, both reports have to live with it.',
  },
  {
    id: 'q-lex-cre-terms',
    roleId: 'lexicon-expert',
    useCaseId: 'cre-loantape',
    trigger: 'new-use-case',
    stepNumber: 2,
    activity: 'New term approval',
    waitingDays: 12,
    agentPrepared: null,
    needsYou: 'Still waiting on the translation upstream. Nothing to approve yet — it has simply been sitting here.',
  },

  // ------------------------------------------------ Data Sourcing — step 3
  {
    id: 'q-src-anacredit-gaps',
    roleId: 'data-sourcing',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 3,
    activity: 'Gap analysis',
    waitingDays: 3,
    agentPrepared:
      'Three gaps confirmed as genuinely missing rather than merely uncatalogued, cross-checked against the availability scan and this cycle\'s deviations.',
    needsYou: 'Confirm the gap list is complete before sourcing work starts against it.',
  },
  {
    id: 'q-src-anacredit-golden-source',
    roleId: 'data-sourcing',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 3,
    activity: 'Golden source and delivery agreement',
    waitingDays: 8,
    agentPrepared:
      'A golden source proposed per gap, with a draft delivery agreement change and the contradicting candidate named where two sources both claim it.',
    needsYou:
      'Designate the authorised source, then agree scope and timing with the provider. That conversation stays yours.',
  },
  {
    id: 'q-src-cre-golden-source',
    roleId: 'data-sourcing',
    useCaseId: 'cre-loantape',
    trigger: 'new-use-case',
    stepNumber: 3,
    activity: 'Golden source and delivery agreement',
    waitingDays: 15,
    agentPrepared: null,
    needsYou: 'Two gaps have no candidate source at all. The conversation with the provider has not started.',
  },
  {
    id: 'q-src-riskmi-impact',
    roleId: 'data-sourcing',
    useCaseId: 'risk-mi',
    trigger: 'source-or-entity-change',
    stepNumber: 3,
    activity: 'Impact of a source change',
    waitingDays: 2,
    agentPrepared: 'The impact of the source change traced back through the chain: two datasets and one report affected.',
    needsYou: 'Confirm which of the affected deliveries has to be repaired first.',
  },

  // ------------------------------------- Common Data Integration — steps 4 and 5
  {
    id: 'q-cdi-anacredit-integration',
    roleId: 'common-data-integration',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 4,
    activity: 'Transformation and integration',
    waitingDays: 1,
    agentPrepared:
      'The transformation logic drafted from the approved attributes, with the merges and the exceptions each entity needs listed separately.',
    needsYou: 'Review the logic before anything runs against real deliveries. Nothing goes to production unseen.',
  },
  {
    id: 'q-cdi-anacredit-dq',
    roleId: 'common-data-integration',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 4,
    activity: 'DQ execution',
    waitingDays: 2,
    agentPrepared:
      'The validated checks run against all eight delivering entities for this cycle, with the deviations and one flagged anomaly listed per entity.',
    needsYou: 'Decide per deviation: correct it, ask for redelivery, or accept it with an explanation.',
  },
  {
    id: 'q-cdi-anacredit-products',
    roleId: 'common-data-integration',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 5,
    activity: 'Consumer data sets',
    waitingDays: 4,
    agentPrepared: 'The consumer data set assembled per dataset, with the attributes each consuming report reads marked.',
    needsYou: 'Confirm the cut before it is published — three other reports already read from this product.',
  },
  {
    id: 'q-cdi-cre-dq',
    roleId: 'common-data-integration',
    useCaseId: 'cre-loantape',
    trigger: 'new-use-case',
    stepNumber: 4,
    activity: 'DQ execution',
    waitingDays: 6,
    agentPrepared: null,
    needsYou: 'No checks to run yet — the quality requirements for this one were never set at the requirements step.',
  },
]

/**
 * The requester's own three requests — one per trigger, on purpose. She sees
 * where each is hanging and with whom, and nothing else: the work is not
 * hers, only the waiting is.
 */
export const followedRequests: FollowedRequest[] = [
  {
    id: 'req-anacredit',
    useCaseId: 'anacredit',
    trigger: 'report-change',
    stepNumber: 2,
    waitingDays: 5,
    withRoleId: 'lexicon-expert',
    stuckOn:
      '18 new terms are waiting for lexicon approval. Two of them look like terms that already exist, and that has to be settled by a person before the translation can close.',
  },
  {
    id: 'req-cre-loantape',
    useCaseId: 'cre-loantape',
    trigger: 'new-use-case',
    stepNumber: 3,
    waitingDays: 15,
    withRoleId: 'data-sourcing',
    stuckOn:
      'Two of the gaps have no authorised source yet, and the conversation with the provider has not started. This is the one that will decide the date.',
  },
  {
    id: 'req-risk-mi',
    useCaseId: 'risk-mi',
    trigger: 'source-or-entity-change',
    stepNumber: 4,
    waitingDays: 2,
    withRoleId: 'common-data-integration',
    stuckOn:
      'Waiting on the integration run for the new entity — until it has been through, nobody can say whether this becomes a sourcing request too.',
  },
]

/** A role's queue, longest wait first — the order the person would actually work it. */
export function queueForRole(roleId: RoleId): QueueItem[] {
  return queueItems.filter((item) => item.roleId === roleId).sort((a, b) => b.waitingDays - a.waitingDays)
}

/** Every desk a request is currently sitting on, with the longest wait it has accumulated there. */
export function requestsInFlight(): {
  useCaseId: string
  trigger: RequestTriggerId
  waitingDays: number
  roleIds: RoleId[]
  stepNumbers: number[]
}[] {
  const byUseCase = new Map<
    string,
    { useCaseId: string; trigger: RequestTriggerId; waitingDays: number; roleIds: RoleId[]; stepNumbers: number[] }
  >()

  for (const item of queueItems) {
    const found = byUseCase.get(item.useCaseId)
    if (found) {
      found.waitingDays = Math.max(found.waitingDays, item.waitingDays)
      if (!found.roleIds.includes(item.roleId)) found.roleIds.push(item.roleId)
      if (!found.stepNumbers.includes(item.stepNumber)) found.stepNumbers.push(item.stepNumber)
    } else {
      byUseCase.set(item.useCaseId, {
        useCaseId: item.useCaseId,
        trigger: item.trigger,
        waitingDays: item.waitingDays,
        roleIds: [item.roleId],
        stepNumbers: [item.stepNumber],
      })
    }
  }

  for (const request of byUseCase.values()) {
    request.stepNumbers.sort((a, b) => a - b)
  }

  return [...byUseCase.values()].sort((a, b) => b.waitingDays - a.waitingDays)
}

/** How far along the six steps a request has got — used by the screens that show progress. */
export const stepCount = changeSteps.length
