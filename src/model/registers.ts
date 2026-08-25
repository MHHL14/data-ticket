/**
 * The registers a capability reads from or writes back to — the bank's own
 * stores of policy, definition, model, agreement and evidence, each marked as
 * something that exists today or something this plan proposes building.
 *
 * A demo in which everything already exists is believed by nobody in the
 * room; it reads as a system nobody has actually looked at yet. Naming
 * plainly which registers are not there — that the lexicon lives in
 * documents today and has no structured index, that nothing yet records
 * which agent decided what — is what earns the rest of the catalogue its
 * credibility. The minority still to build is the point, not a gap to hide.
 *
 * **Placement, and why a register may refuse one.** Most registers have no
 * honest home on the bank's existing architecture drawing, and saying so is
 * the finding rather than a modelling problem. That drawing is a *pipeline*
 * drawing: it depicts transport, what moves from a source system to a report.
 * It has no place to put the meaning travelling through that transport —
 * lexicon, policy, requirements, the models — nor the assurance that any of
 * it can be trusted — quality rules, controls, evidence, lineage. Those two
 * layers carry nearly every opportunity in this programme, and forcing their
 * registers onto a band would hide exactly what the architecture view exists
 * to show.
 *
 * So a register carries **either** a `bandId`, meaning it is depicted on the
 * existing drawing, **or** a `layer`, meaning it belongs to the meaning or
 * the assurance layer and the drawing does not depict it at all. Never both.
 * Neither only for infrastructure that sits under the whole picture rather
 * than in any part of it, and that exception is enumerated in
 * `infrastructureRegisterIds` so it cannot be reached by accident.
 *
 * The consequence is the point, and the selection sharpened it: thirteen
 * registers sit off the drawing against six on it. The upstream band lost one
 * when *machine-readable sourcing agreements* was not selected — the delivery
 * arrangement, the register of authorised sources and the feed definition stay
 * three hand-kept documents, and a register nobody is building is not a
 * register — while the meaning layer gained the structured policy and
 * regulation index, which three agents read and nobody owns. Two of the four
 * bands hold no register at all, recorded in `bandsHoldingNoRegister` with the
 * reason — an absence stated is an argument, an absence unstated is a bug.
 */

import type { BandId } from './bands'

/**
 * Where a register belongs when the existing drawing does not depict it.
 * `meaning` is the layer above the bands — what the data means. `assurance`
 * is the layer running underneath all four — whether it can be trusted.
 */
export type RegisterLayer = 'meaning' | 'assurance'

export interface Register {
  id: string
  name: string
  /** One plain sentence: what a person would actually find in it. */
  holds: string
  /** The band of the existing drawing it sits on, or null when the drawing does not depict it. */
  bandId: BandId | null
  /** The layer it belongs to when it is not on the drawing; null when it is on a band. */
  layer: RegisterLayer | null
  status: 'exists' | 'to-build'
}

/**
 * The registers that are neither on a band nor in a layer. Infrastructure
 * under the whole picture: it does not carry meaning, it does not establish
 * assurance, and it moves nothing. Enumerating the exception keeps it from
 * becoming a shrug that swallows anything hard to place.
 */
export const infrastructureRegisterIds: readonly string[] = ['agent-orchestration']

/**
 * A band the existing drawing shows but no register describes. Stated rather
 * than left to be inferred from an empty list, because the reason differs per
 * band and both reasons are worth reading.
 */
export const bandsHoldingNoRegister: readonly { bandId: BandId; why: string }[] = [
  {
    bandId: 'delivery',
    why: 'This band is a handoff between domains rather than a place where anything is written down. Data products move across it; no register describes it.',
  },
  {
    bandId: 'consumption',
    why: 'This band is where you land, not a block of the ecosystem. The engines and dashboards on it consume registers held elsewhere and keep none of their own.',
  },
]

export const registers: readonly Register[] = [
  // ── On the existing drawing ──────────────────────────────────────────────
  // Upstream: the source systems, the feed and the arrangements that govern
  // what arrives. The drawing shows the delivering entities and the standard
  // source feed, so what they deliver under is depicted with them.
  {
    id: 'source-registrations',
    name: 'source registrations',
    holds: 'Every source system registered as a golden source for F&R data, and which attributes it is trusted to deliver.',
    bandId: 'upstream',
    layer: null,
    status: 'exists',
  },
  {
    id: 'data-sharing-agreement',
    name: 'the Data Sharing Agreement',
    holds: 'The formal agreement with each delivering entity about what it sends, on what cadence, and to what standard of quality.',
    bandId: 'upstream',
    layer: null,
    status: 'exists',
  },
  {
    id: 'standard-feed-definition',
    name: 'the standard feed definition',
    holds: 'The format the standard source feed is delivered in, attribute by attribute, for every entity that feeds it.',
    bandId: 'upstream',
    layer: null,
    status: 'exists',
  },
  // Creation: the drawing shows the FRIM-based data model inside the
  // integration layer, and the data products and data sets it carries. The
  // models and the store are therefore genuinely depicted. The vocabulary
  // those models are named from is not — see the lexicon, below.
  {
    id: 'bldm',
    name: 'the business logical data model (BLDM)',
    holds: 'The business logical data model: how the bank’s concepts relate to one another, independent of any one system.',
    bandId: 'creation',
    layer: null,
    status: 'exists',
  },
  {
    id: 'pdm',
    name: 'the physical data model (PDM)',
    holds: 'The physical data model: the tables, fields and keys the F&R platform is actually built from.',
    bandId: 'creation',
    layer: null,
    status: 'exists',
  },
  {
    id: 'store',
    name: 'the store (DDS)',
    holds: 'The database the F&R data products and consumer data sets actually live in, table by table.',
    bandId: 'creation',
    layer: null,
    status: 'exists',
  },

  // ── Off the drawing · the meaning layer ──────────────────────────────────
  // What the data means. Feeds every band and appears on none of them.
  {
    id: 'policy-library',
    name: 'the policy and regulation library',
    holds: 'Every regulation, policy and internal standard a data requirement can be traced back to, in the wording currently in force.',
    bandId: null,
    layer: 'meaning',
    status: 'exists',
  },
  {
    id: 'dur',
    name: 'the data request register (DUR)',
    holds: 'Every formal data request raised against F&R — from a regulator, a consumer or an internal programme — with its status and its owner.',
    bandId: null,
    layer: 'meaning',
    status: 'exists',
  },
  {
    id: 'lexicon',
    name: 'the lexicon (FRIM)',
    holds: 'The approved definition of every term the bank reports on, and the policy or regulation each definition rests on.',
    bandId: null,
    layer: 'meaning',
    status: 'exists',
  },
  {
    id: 'structured-lexicon-index',
    name: 'the structured lexicon index',
    holds: 'A searchable, structured version of the lexicon, so a term and its status can be found without opening a document.',
    bandId: null,
    layer: 'meaning',
    status: 'to-build',
  },
  {
    id: 'structured-policy-index',
    name: 'the structured policy and regulation index',
    holds: 'The policy library parsed, cut on its clauses and indexed, so a requirement can be set against the passage it rests on with a reference somebody can look up.',
    bandId: null,
    layer: 'meaning',
    status: 'to-build',
  },

  // ── Off the drawing · the assurance layer ────────────────────────────────
  // Whether the data can be trusted. Runs underneath all four bands and
  // appears on none of them.
  {
    id: 'cde-registration',
    name: 'CDE registration',
    holds: 'Every attribute the bank has designated a critical data element, and the reporting or regulatory reason it earned that status.',
    bandId: null,
    layer: 'assurance',
    status: 'exists',
  },
  {
    id: 'control-framework',
    name: 'the control framework',
    holds: 'Every control the bank runs over F&R data, what it checks, how often, and who is accountable for it.',
    bandId: null,
    layer: 'assurance',
    status: 'exists',
  },
  {
    id: 'dq-rule-catalogue',
    name: 'the DQ rule catalogue',
    holds: 'Every data quality rule defined for F&R data, written in the form it is actually checked against.',
    bandId: null,
    layer: 'assurance',
    status: 'exists',
  },
  {
    id: 'lineage-graph',
    name: 'the lineage graph',
    holds: 'How data actually moved from a source system to a reported figure. Technical lineage — which job read which table — is largely mapped; the business half — which definition and which decision sat behind each step — is thin.',
    bandId: null,
    layer: 'assurance',
    status: 'exists',
  },
  {
    id: 'provenance-log',
    name: 'the provenance log',
    holds: 'Which agent proposed an answer, what it read to produce it, and what the person reviewing it decided.',
    bandId: null,
    layer: 'assurance',
    status: 'to-build',
  },
  {
    id: 'control-evidence-store',
    name: 'the control evidence store',
    holds: 'The evidence pack behind a control’s sign-off, kept where it can be produced again rather than assembled by hand each time.',
    bandId: null,
    layer: 'assurance',
    status: 'to-build',
  },
  {
    id: 'snapshot-store',
    name: 'the point-in-time snapshot store',
    holds: 'A frozen copy of a past period’s data, so a figure reported two years ago can be reproduced exactly as it stood then.',
    bandId: null,
    layer: 'assurance',
    status: 'to-build',
  },

  // ── Off the drawing · neither layer ──────────────────────────────────────
  {
    id: 'agent-orchestration',
    name: 'agent orchestration',
    holds: 'Which agent ran, in what order, against which data, and what it handed on to the next one.',
    bandId: null,
    layer: null,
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

/** The registers the bank's existing architecture drawing actually depicts. */
export function registersOnTheDrawing(): Register[] {
  return registers.filter((register) => register.bandId !== null)
}

/** The registers it does not — the larger group, and the reason the architecture view exists. */
export function registersOffTheDrawing(): Register[] {
  return registers.filter((register) => register.bandId === null)
}

/** The registers of one layer above or below the bands. */
export function registersInLayer(layer: RegisterLayer): Register[] {
  return registers.filter((register) => register.layer === layer)
}
