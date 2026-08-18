import type { Platform, PlatformLink, PlatformRelation } from './types'
import { changeSteps } from './process'
import { opportunities } from './opportunities'

/**
 * What sits underneath this tool. The tool itself is the interface layer: it
 * automates the walk through the process, and at every step it reads from
 * and writes back to something below it. Some of those things are there
 * today; some would have to be built before the step above them can work at
 * all. Carrying that status here is what makes the architecture roll out of
 * the process rather than sit beside it as a separate drawing.
 *
 * Every name below already appears somewhere in this content model or in the
 * design spec, and every one is functional — an artefact or a register, never
 * an internal application name.
 */
export const platforms: Platform[] = [
  {
    id: 'policy-and-regulation',
    name: 'Policy & regulation library',
    purpose: 'The rules and internal policy this reporting has to satisfy, and the definitions they carry.',
    status: 'existing',
  },
  {
    id: 'dur',
    name: 'DUR',
    purpose: 'The data requirements document a request produces — one template per request, filled in by hand today.',
    status: 'existing',
  },
  {
    id: 'frim-lexicon',
    name: 'FRIM Lexicon',
    purpose: 'The agreed vocabulary: one definition per business term, with the source it came from.',
    status: 'existing',
  },
  {
    id: 'bldm',
    name: 'BLDM',
    purpose: 'The business logical data model: which attribute carries a term, and how a derived one is expressed.',
    status: 'existing',
  },
  {
    id: 'pdm',
    name: 'PDM',
    purpose: 'The physical data model: where a modelled attribute actually lives.',
    status: 'existing',
  },
  {
    id: 'dds',
    name: 'DDS',
    purpose: 'The lakehouse the delivering entities land data in — per entity, with history and a data profile.',
    status: 'existing',
  },
  {
    id: 'cde-registration',
    name: 'CDE registration',
    purpose: 'Which data elements are critical, and therefore which control regime applies to them.',
    status: 'existing',
  },
  {
    id: 'control-framework',
    name: 'Control framework',
    purpose: 'Which controls have to run against a critical data element, and what counts as evidence that they did.',
    status: 'existing',
  },
  {
    id: 'dq-rule-catalogue',
    name: 'DQ rule catalogue',
    purpose: 'The quality rules already in force somewhere in the estate, and what each one checks.',
    status: 'existing',
  },
  {
    id: 'source-registrations',
    name: 'Source registrations',
    purpose: 'Which source is registered as authoritative for which data.',
    status: 'existing',
  },
  {
    id: 'data-sharing-agreement',
    name: 'Data Sharing Agreement',
    purpose: 'What each supplier delivers, at what frequency, and to what standard.',
    status: 'existing',
  },
  {
    id: 'standard-feed',
    name: 'Standard feed definition',
    purpose: 'The shape of the delivery every entity sends through the standard source feed.',
    status: 'existing',
  },
  {
    id: 'lineage-graph',
    name: 'Lineage graph',
    purpose:
      'Where a figure came from and what happened to it on the way. Technical lineage is largely there; the business half is thin.',
    status: 'existing',
  },

  // ---------------------------------------------------------------------
  // Not there yet. Each of these is a precondition for a step above it, and
  // saying so here is cheaper than discovering it during the build.
  // ---------------------------------------------------------------------
  {
    id: 'agent-orchestration',
    name: 'Agent orchestration',
    purpose: 'Runs the agents on a step, holds the state of the dossier, and hands it on to whoever is next.',
    status: 'to-build',
  },
  {
    id: 'provenance-log',
    name: 'Provenance log',
    purpose:
      'Records what every agent output was based on, where it was uncertain, and what the person did with it — accepted, adjusted or rejected.',
    status: 'to-build',
  },
  {
    id: 'structured-agreements',
    name: 'Structured delivery agreements',
    purpose:
      'The delivery agreements held as fields rather than prose, so a change can be applied and checked without re-reading a document.',
    status: 'to-build',
  },
  {
    id: 'evidence-store',
    name: 'Control evidence store',
    purpose: 'The assembled proof that a control ran and what came out of it — put together by hand today.',
    status: 'to-build',
  },
]

/**
 * The stated reads and writes per step, against the six steps of the change
 * process. Two links are deliberately *not* listed here and are derived
 * below instead: every step that has agent support reads the orchestration
 * state and writes to the provenance log. Repeating those twelve lines by
 * hand is exactly how a content model starts disagreeing with itself.
 *
 * The governance flow is not in this table. It runs underneath all six
 * rather than beside them, and giving it its own row here would be the first
 * step towards it appearing on a screen as "step 7".
 */
const statedLinks: PlatformLink[] = [
  // 1 — Facilitate business and data requirements. GRID writes the request
  // down; the quality requirements and the criticality are set here too,
  // which is why the control artefacts are written at the very first step.
  { stepNumber: 1, platformId: 'policy-and-regulation', relation: 'reads' },
  { stepNumber: 1, platformId: 'frim-lexicon', relation: 'reads' },
  { stepNumber: 1, platformId: 'dur', relation: 'reads' },
  { stepNumber: 1, platformId: 'control-framework', relation: 'reads' },
  { stepNumber: 1, platformId: 'cde-registration', relation: 'reads' },
  { stepNumber: 1, platformId: 'dur', relation: 'writes' },
  { stepNumber: 1, platformId: 'cde-registration', relation: 'writes' },
  { stepNumber: 1, platformId: 'dq-rule-catalogue', relation: 'writes' },

  // 2 — Translate into FRIM (Lexicon & BLDM)
  { stepNumber: 2, platformId: 'dur', relation: 'reads' },
  { stepNumber: 2, platformId: 'frim-lexicon', relation: 'reads' },
  { stepNumber: 2, platformId: 'bldm', relation: 'reads' },
  { stepNumber: 2, platformId: 'frim-lexicon', relation: 'writes' },
  { stepNumber: 2, platformId: 'bldm', relation: 'writes' },

  // 3 — Define data provider inputs
  { stepNumber: 3, platformId: 'dds', relation: 'reads' },
  { stepNumber: 3, platformId: 'pdm', relation: 'reads' },
  { stepNumber: 3, platformId: 'source-registrations', relation: 'reads' },
  { stepNumber: 3, platformId: 'data-sharing-agreement', relation: 'reads' },
  { stepNumber: 3, platformId: 'lineage-graph', relation: 'reads' },
  { stepNumber: 3, platformId: 'data-sharing-agreement', relation: 'writes' },
  { stepNumber: 3, platformId: 'standard-feed', relation: 'writes' },
  { stepNumber: 3, platformId: 'structured-agreements', relation: 'writes' },
  { stepNumber: 3, platformId: 'dur', relation: 'writes' },

  // 4 — Apply common transformation logic and integration. The quality
  // checks are executed here, against the rules written at step 1.
  { stepNumber: 4, platformId: 'dds', relation: 'reads' },
  { stepNumber: 4, platformId: 'bldm', relation: 'reads' },
  { stepNumber: 4, platformId: 'pdm', relation: 'reads' },
  { stepNumber: 4, platformId: 'dq-rule-catalogue', relation: 'reads' },
  { stepNumber: 4, platformId: 'dds', relation: 'writes' },
  { stepNumber: 4, platformId: 'evidence-store', relation: 'writes' },

  // 5 — Create data products and consumer data sets
  { stepNumber: 5, platformId: 'dds', relation: 'reads' },
  { stepNumber: 5, platformId: 'bldm', relation: 'reads' },
  { stepNumber: 5, platformId: 'dds', relation: 'writes' },
  { stepNumber: 5, platformId: 'lineage-graph', relation: 'writes' },

  // 6 — Create use case. Where it becomes clear whether the answer answers
  // the original question, and where the established chain lands as lineage.
  { stepNumber: 6, platformId: 'dds', relation: 'reads' },
  { stepNumber: 6, platformId: 'dur', relation: 'reads' },
  { stepNumber: 6, platformId: 'evidence-store', relation: 'reads' },
  { stepNumber: 6, platformId: 'provenance-log', relation: 'reads' },
  { stepNumber: 6, platformId: 'dur', relation: 'writes' },
  { stepNumber: 6, platformId: 'lineage-graph', relation: 'writes' },
]

/**
 * Which steps have agent support is not a second list to keep in step with
 * the opportunities — it *is* the opportunities. A step with something for an
 * agent to do is a step that reads the orchestration state and leaves a
 * provenance trail behind it.
 */
const agentSupportedSteps = changeSteps
  .filter((step) => opportunities.some((opportunity) => opportunity.stepNumber === step.number))
  .map((step) => step.number)

const derivedLinks: PlatformLink[] = agentSupportedSteps.flatMap((stepNumber) => [
  { stepNumber, platformId: 'agent-orchestration', relation: 'reads' as const },
  { stepNumber, platformId: 'provenance-log', relation: 'writes' as const },
])

export const platformLinks: PlatformLink[] = [...statedLinks, ...derivedLinks]

export function platformById(id: string): Platform {
  const platform = platforms.find((p) => p.id === id)
  if (!platform) throw new Error(`Unknown platform: ${id}`)
  return platform
}

/** What a step reads from, or writes back to — in the order the platforms are declared. */
export function platformsForStep(stepNumber: number, relation: PlatformRelation): Platform[] {
  const ids = new Set(
    platformLinks.filter((l) => l.stepNumber === stepNumber && l.relation === relation).map((l) => l.platformId),
  )
  return platforms.filter((p) => ids.has(p.id))
}

/** Which steps touch a platform, in process order. Used by the oversight screens. */
export function stepsForPlatform(platformId: string, relation?: PlatformRelation): number[] {
  const numbers = platformLinks
    .filter((l) => l.platformId === platformId && (relation === undefined || l.relation === relation))
    .map((l) => l.stepNumber)
  return [...new Set(numbers)].sort((a, b) => a - b)
}

/** The steps that have something for an agent to do — derived, never listed. */
export { agentSupportedSteps }
