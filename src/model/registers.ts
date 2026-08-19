/**
 * The registers a capability reads from or writes back to — the bank's own
 * stores of policy, definition, model, agreement and evidence, each placed
 * on the band of `bands.ts` it actually sits on, each marked as something
 * that exists today or something this plan proposes building.
 *
 * A demo in which everything already exists is believed by nobody in the
 * room; it reads as a system nobody has actually looked at yet. Naming
 * plainly which registers are not there — that the lexicon lives in
 * documents today and has no structured index, that nothing yet records
 * which agent decided what — is what earns the rest of the catalogue its
 * credibility. The minority still to build is the point, not a gap to hide.
 */

import type { BandId } from './bands'

export interface Register {
  id: string
  name: string
  /** One plain sentence: what a person would actually find in it. */
  holds: string
  bandId: BandId
  status: 'exists' | 'to-build'
}

export const registers: readonly Register[] = [
  // Existing — the bank's registers as they stand today.
  {
    id: 'policy-library',
    name: 'the policy and regulation library',
    holds: 'Every regulation, policy and internal standard a data requirement can be traced back to, in the wording currently in force.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'dur',
    name: 'DUR',
    holds: 'Every formal data request raised against F&R — from a regulator, a consumer or an internal programme — with its status and its owner.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'lexicon',
    name: 'FRIM Lexicon',
    holds: 'The approved definition of every term the bank reports on, and the policy or regulation each definition rests on.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'bldm',
    name: 'BLDM',
    holds: 'The business logical data model: how the bank’s concepts relate to one another, independent of any one system.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'pdm',
    name: 'PDM',
    holds: 'The physical data model: the tables, fields and keys the F&R platform is actually built from.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'store',
    name: 'the store (DDS)',
    holds: 'The database the F&R data products and consumer data sets actually live in, table by table.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'cde-registration',
    name: 'CDE registration',
    holds: 'Every attribute the bank has designated a critical data element, and the reporting or regulatory reason it earned that status.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'control-framework',
    name: 'the control framework',
    holds: 'Every control the bank runs over F&R data, what it checks, how often, and who is accountable for it.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'dq-rule-catalogue',
    name: 'the DQ rule catalogue',
    holds: 'Every data quality rule defined for F&R data, written in the form it is actually checked against.',
    bandId: 'creation',
    status: 'exists',
  },
  {
    id: 'source-registrations',
    name: 'source registrations',
    holds: 'Every source system registered as a golden source for F&R data, and which attributes it is trusted to deliver.',
    bandId: 'upstream',
    status: 'exists',
  },
  {
    id: 'data-sharing-agreement',
    name: 'the Data Sharing Agreement',
    holds: 'The formal agreement with each delivering entity about what it sends, on what cadence, and to what standard of quality.',
    bandId: 'upstream',
    status: 'exists',
  },
  {
    id: 'standard-feed-definition',
    name: 'the standard feed definition',
    holds: 'The format the standard source feed is delivered in, attribute by attribute, for every entity that feeds it.',
    bandId: 'upstream',
    status: 'exists',
  },
  {
    id: 'lineage-graph',
    name: 'the lineage graph',
    holds: 'How data actually moved from a source system to a reported figure. Technical lineage — which job read which table — is largely mapped; the business half — which definition and which decision sat behind each step — is thin.',
    bandId: 'creation',
    status: 'exists',
  },

  // To build — what this plan proposes adding.
  {
    id: 'structured-lexicon-index',
    name: 'the structured lexicon index',
    holds: 'A searchable, structured version of the lexicon, so a term and its status can be found without opening a document.',
    bandId: 'creation',
    status: 'to-build',
  },
  {
    id: 'structured-delivery-agreements',
    name: 'structured delivery agreements',
    holds: 'Delivery agreements captured as structured data rather than a signed document, so what arrived can be checked against what was promised.',
    bandId: 'upstream',
    status: 'to-build',
  },
  {
    id: 'provenance-log',
    name: 'the provenance log',
    holds: 'Which agent proposed an answer, what it read to produce it, and what the person reviewing it decided.',
    bandId: 'creation',
    status: 'to-build',
  },
  {
    id: 'control-evidence-store',
    name: 'the control evidence store',
    holds: 'The evidence pack behind a control’s sign-off, kept where it can be produced again rather than assembled by hand each time.',
    bandId: 'consumption',
    status: 'to-build',
  },
  {
    id: 'snapshot-store',
    name: 'the point-in-time snapshot store',
    holds: 'A frozen copy of a past period’s data, so a figure reported two years ago can be reproduced exactly as it stood then.',
    bandId: 'creation',
    status: 'to-build',
  },
  {
    id: 'agent-orchestration',
    name: 'agent orchestration',
    holds: 'Which agent ran, in what order, against which data, and what it handed on to the next one.',
    bandId: 'creation',
    status: 'to-build',
  },
]

export function registerById(id: string): Register {
  const register = registers.find((candidate) => candidate.id === id)
  if (!register) throw new Error(`Unknown register: ${id}`)
  return register
}

export function existingRegisters(): Register[] {
  return registers.filter((register) => register.status === 'exists')
}

export function registersToBuild(): Register[] {
  return registers.filter((register) => register.status === 'to-build')
}
