import type { Role, RoleId } from './types'
import { changeSteps } from './process'

/**
 * Seven people, three screens. The demo opens by asking which of them you
 * are today and then drops you straight into that person's work — there is
 * no explainer screen in between, because the point being made is precisely
 * that a request does not travel through one faster analyst but through
 * seven different desks, each with its own queue and its own idea of what
 * "done" means.
 *
 * Step ownership is stated as numbers against the **six-step change
 * process** in process.ts — GRID at both ends, FRDD in the middle — and
 * every title shown on a screen is read back out of that file. The finer
 * activities people actually talk about (the intake scan, FRIM matching,
 * BLDM attributes, gap analysis, DQ execution, consumer data sets,
 * end-to-end testing) are sub-activities inside those six, not steps of
 * their own, and appear on the queue rows as such.
 *
 * The governance flow is a lane running underneath the six. It is never
 * given to a role as "step 7"; DCGS watches it across the whole chain, which
 * is a different thing and is carried in `watches`.
 */
export const roles: Role[] = [
  {
    id: 'grid-user',
    name: 'Grid user',
    persona: {
      name: 'Sanne de V.',
      initials: 'SV',
      jobTitle: 'Use Case Owner',
      department: 'Financial Risk Grid',
      accentColor: 'var(--blue)',
    },
    // GRID at both ends: she raises it at step 1 and only sees it again at
    // step 6, when the use case is built. Everything in between happens to
    // her request without her, which is exactly what the follow screen has
    // to show.
    stepNumbers: [1, 6],
    accountableFor:
      'Getting the business question answered — raises the request and confirms the definition, then takes delivery when the use case is finally built.',
    screen: 'follow',
  },
  {
    id: 'requirements-modelling',
    name: 'Requirements & Modelling',
    persona: {
      name: 'Joost B.',
      initials: 'JB',
      jobTitle: 'Data Requirements Analyst',
      department: 'Finance & Risk Data Domain',
      accentColor: 'var(--green)',
    },
    stepNumbers: [2],
    accountableFor:
      'Translating a confirmed requirement into FRIM Lexicon terms and BLDM attributes, including the element expression a derived one needs.',
    screen: 'queue',
  },
  {
    id: 'lexicon-expert',
    name: 'FRIM Lexicon Expert',
    persona: {
      name: 'Annelies K.',
      initials: 'AK',
      jobTitle: 'FRIM Lexicon Expert',
      department: 'Finance & Risk Data Domain',
      accentColor: 'var(--petrol)',
    },
    // Same step as Requirements & Modelling, different job inside it: they
    // propose the translation, she approves the new terms it needs. Two
    // desks on one step is where a fortnight goes.
    stepNumbers: [2],
    accountableFor:
      'Approving what enters the lexicon: one meaning per term, and no near-duplicate slipping in beside a term that already exists.',
    screen: 'queue',
  },
  {
    id: 'data-sourcing',
    name: 'Data Sourcing',
    persona: {
      name: 'Fenna D.',
      initials: 'FD',
      jobTitle: 'Sourcing Specialist',
      department: 'Finance & Risk Data Domain',
      accentColor: 'var(--olive-green)',
    },
    stepNumbers: [3],
    accountableFor:
      'Defining the provider inputs: confirming what is genuinely missing, designating a golden source for it, and agreeing with a supplier what will actually be delivered.',
    screen: 'queue',
  },
  {
    id: 'common-data-integration',
    name: 'Common Data Integration',
    persona: {
      name: 'Ruben M.',
      initials: 'RM',
      jobTitle: 'Integration Lead',
      department: 'Finance & Risk Data Domain',
      accentColor: 'var(--green-mid)',
    },
    // Transformation and integration, the running of the quality checks, and
    // the data products and consumer data sets that come out of it. The
    // checks are executed here — the requirements behind them are set at
    // step 1 by someone else, and that split is deliberate.
    stepNumbers: [4, 5],
    accountableFor:
      'Transforming and integrating the sourced data, running the quality checks against every delivering entity, and turning the result into data products and consumer data sets.',
    screen: 'queue',
  },
  {
    id: 'dcgs',
    name: 'DCGS',
    persona: {
      name: 'Hester V.',
      initials: 'HV',
      jobTitle: 'Data Governance Lead',
      department: 'Data Control & Governance Services',
      accentColor: 'var(--yellow)',
    },
    // Sets the quality requirements inside step 1, alongside the business
    // requirements. Does not run a single check — that is Common Data
    // Integration at step 4. Blurring the two would make this role look like
    // a second quality team, which it is not.
    stepNumbers: [1],
    accountableFor:
      'Setting the quality requirements and the criticality the chain has to work to, at the moment the requirements are written.',
    screen: 'oversight',
    watches:
      'Whether the quality requirements set at the start are actually being met downstream, and where the lineage trail breaks across all six steps. Sets the standard; never runs the checks.',
  },
  {
    id: 'data-product-owner',
    name: 'Data Product Owner',
    persona: {
      name: 'Pieter S.',
      initials: 'PS',
      jobTitle: 'Data Product Owner',
      department: 'Finance & Risk Data Domain',
      accentColor: 'var(--dark-grey)',
    },
    // Accountable across every step FRDD owns, and the one who orchestrates
    // the chain between them. Not accountable at either GRID end — those are
    // the Use Case Owner's.
    stepNumbers: changeSteps.filter((step) => step.responsible === 'FRDD').map((step) => step.number),
    accountableFor:
      'Everything FRDD owns between the two GRID ends — whether each request is moving, where it has stopped, and who is holding it.',
    screen: 'oversight',
    watches:
      'Throughput end to end: how long each request has been in the chain, which desk it is sitting on, and where the queue is building up.',
  },
]

export function roleById(id: RoleId): Role {
  const role = roles.find((r) => r.id === id)
  if (!role) throw new Error(`Unknown role: ${id}`)
  return role
}

/** The change-process steps a role owns, in process order, with their real titles. */
export function stepsForRole(id: RoleId) {
  const role = roleById(id)
  return changeSteps.filter((step) => role.stepNumbers.includes(step.number))
}
