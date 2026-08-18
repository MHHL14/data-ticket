import type { LandscapeBand, ProcessStep } from './types'

export const bands: LandscapeBand[] = [
  {
    id: 'sources',
    label: 'Source systems',
    description: 'Central and local source systems per subject, plus entities delivering through the standard feed.',
  },
  {
    id: 'domains',
    label: 'Data domains',
    description: 'Domains that own and deliver data products.',
  },
  {
    id: 'platform',
    label: 'F&R platform',
    description: 'Integration layers that fill the FRIM-based model and produce data products and use-case datasets.',
  },
  {
    id: 'delivery',
    label: 'Use case delivery',
    description: 'BI layer and calculation engines feeding the reporting use cases.',
  },
]

/**
 * The change process is **six** steps, with GRID at both ends and FRDD in
 * the middle. The seventh entry in `steps` below is the governance flow that
 * runs *underneath* those six — its own description says so — and it is not a
 * seventh step of the chain. Anything that presents the process to a person
 * therefore reads `changeSteps`, never `steps`, so a governance lane can
 * never turn into "step 7" on a screen.
 */
export const GOVERNANCE_STEP_NUMBER = 7

export const steps: ProcessStep[] = [
  {
    number: 1,
    id: 'requirements',
    title: 'Facilitate business and data requirements',
    currentWork:
      'A request for data arrives — for a new report or a new use case. GRID translates it with the requester into business and data requirements. Two of the seven intake questions sit here; the other five need answers from FRDD, which today follow only after handover.',
    responsible: 'GRID',
    accountable: 'Use Case Owner',
    reviewer: 'Grid Lead',
    consulted: ['FRDD'],
    bands: [
      { band: 'domains', relation: 'consults' },
      { band: 'platform', relation: 'consults' },
      { band: 'delivery', relation: 'consults' },
    ],
    timeSplit: { waiting: 45, reexplaining: 35, checking: 20 },
  },
  {
    number: 2,
    id: 'frim-bldm',
    title: 'Translate into FRIM (Lexicon & BLDM)',
    currentWork:
      'FRDD maps the requirement onto FRIM terms and BLDM attributes. Roughly half of the terms already exist, a third needs an element expression, and the remainder are new terms requiring approval from several user groups.',
    responsible: 'FRDD',
    accountable: 'Data Product Owner',
    reviewer: 'FRIM Lexicon Expert',
    consulted: ['GRID'],
    bands: [
      { band: 'domains', relation: 'consults' },
      { band: 'platform', relation: 'produces' },
    ],
    timeSplit: { waiting: 30, reexplaining: 25, checking: 45 },
  },
  {
    number: 3,
    id: 'provider-inputs',
    title: 'Define data provider inputs',
    currentWork:
      'For every gap: find the authorised golden source, establish where the data originates, and update the sourcing artefacts — the data sharing agreement, the authorised source list and the standard feed definition. Scope and timing are agreed with the provider.',
    responsible: 'FRDD',
    accountable: 'Data Product Owner',
    reviewer: 'Data Owner',
    consulted: ['GRID'],
    bands: [
      { band: 'sources', relation: 'produces' },
      { band: 'domains', relation: 'produces' },
    ],
    timeSplit: { waiting: 40, reexplaining: 30, checking: 30 },
  },
  {
    number: 4,
    id: 'transformation',
    title: 'Apply common transformation logic and integration',
    currentWork:
      'FRDD applies the agreed transformation logic and integrates the sourced data according to the requirements. GRID is consulted on whether that logic still matches what was expressed during the requirements phase.',
    responsible: 'FRDD',
    accountable: 'Data Product Owner',
    reviewer: 'Requirements & Modelling Team',
    consulted: ['GRID'],
    bands: [{ band: 'platform', relation: 'produces' }],
    timeSplit: { waiting: 25, reexplaining: 25, checking: 50 },
  },
  {
    number: 5,
    id: 'data-products',
    title: 'Create data products and consumer data sets',
    currentWork:
      'FRDD manages distribution through the authoritative data platforms and carries out the data management activities for the consumer data products. GRID is consulted on what the consuming use case needs, as expressed during the requirements phase.',
    responsible: 'FRDD',
    accountable: 'Data Product Owner',
    reviewer: 'Report Owner',
    consulted: ['GRID'],
    bands: [{ band: 'platform', relation: 'produces' }],
    timeSplit: { waiting: 25, reexplaining: 20, checking: 55 },
  },
  {
    number: 6,
    id: 'use-case',
    title: 'Create use case',
    currentWork:
      'GRID takes the consumer data sets, filters them into use-case specific data sets, and delivers them to end users or builds the final use case. End-to-end testing sits here. This is where it becomes clear whether the answer actually answers the original question — and when it does not, the chain starts again at step 1.',
    responsible: 'GRID',
    accountable: 'Use Case Owner',
    reviewer: 'Data Product Owner',
    consulted: ['FRDD'],
    bands: [{ band: 'delivery', relation: 'produces' }],
    timeSplit: { waiting: 35, reexplaining: 30, checking: 35 },
  },
  {
    number: 7,
    id: 'governance',
    title: 'Governance flow',
    currentWork:
      'The governance flow running underneath the six steps: who owns which artefact, which approvals are required, and whether the chain from regulation to reported figure can be demonstrated. It produces no data of its own, but it needs sight of all four landscape bands.',
    responsible: 'DPO',
    accountable: 'Data Product Owner',
    reviewer: 'Grid Lead',
    consulted: ['GRID', 'FRDD'],
    bands: [
      { band: 'sources', relation: 'consults' },
      { band: 'domains', relation: 'consults' },
      { band: 'platform', relation: 'consults' },
      { band: 'delivery', relation: 'consults' },
    ],
    timeSplit: { waiting: 20, reexplaining: 30, checking: 50 },
  },
]

/** The six steps of the change process, in order. GRID owns 1 and 6; FRDD owns 2 to 5. */
export const changeSteps: ProcessStep[] = steps.filter((step) => step.number !== GOVERNANCE_STEP_NUMBER)

/** The governance flow that runs underneath the six — a lane, not a step. */
export const governanceLane: ProcessStep = steps.find((step) => step.number === GOVERNANCE_STEP_NUMBER)!

/** The step a role, queue item or request sits at. Throws rather than silently pointing at nothing. */
export function changeStep(number: number): ProcessStep {
  const step = changeSteps.find((s) => s.number === number)
  if (!step) throw new Error(`Not a step of the change process: ${number}`)
  return step
}
