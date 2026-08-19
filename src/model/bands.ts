/**
 * The four bands of the F&R architecture drawing the bank already has, left
 * to right in the order that drawing runs. This is not a model invented for
 * the prototype — it is the existing pipeline plate, transcribed.
 *
 * A system name is permitted here (decision recorded in the design spec §3),
 * but a system identifier of the form AAB.SYS.nnnnnn never is. Where a
 * system carries a recognisable internal application name, `systemName`
 * holds it and `name` stays the functional name on its own; the two are
 * shown together as "functional name (system name)" wherever this is
 * rendered, never the system name by itself. That reads for a visitor who
 * does not know the estate, and is recognisable to one who does.
 *
 * Two of the four blocks this environment models — meaning and assurance —
 * do not appear on this drawing at all, and that absence is not repaired
 * here. A pipeline drawing depicts transport: what moves from a source
 * system to a report. It has no place to put the definitions travelling
 * through that transport, or the proof that any of it can be trusted. The
 * absence is a finding, and the architecture view built later on top of
 * these bands exists to show it; this file only transcribes what the bank
 * already drew.
 */

export type BandId = 'upstream' | 'delivery' | 'creation' | 'consumption'

export interface BandSystem {
  /** The functional name. Reads on its own, for a visitor who does not know the estate. */
  name: string
  /** The internal application name, recognisable to someone who does — or null where there isn't one worth naming. */
  systemName: string | null
}

export interface Band {
  id: BandId
  label: string
  systems: BandSystem[]
}

export const bands: readonly Band[] = [
  {
    id: 'upstream',
    label: 'Upstream golden source data',
    systems: [
      {
        name: 'Central and local source systems (lending, deposits, collateral, payments, ratings, counterparty)',
        systemName: null,
      },
      { name: 'Legacy source systems', systemName: null },
      { name: 'the standard source feed', systemName: null },
    ],
  },
  {
    id: 'delivery',
    label: 'Data product delivery',
    systems: [
      { name: 'the customer data domain and its data products', systemName: null },
      { name: 'the credits data domain and its data products', systemName: null },
      { name: 'the F&R domain data products', systemName: null },
    ],
  },
  {
    id: 'creation',
    label: 'Finance & Risk data product creation',
    systems: [
      { name: 'F&R data integration layer', systemName: 'DUFR' },
      { name: 'the FRIM-based data model', systemName: null },
      { name: 'reporting integration layer', systemName: 'DUIER' },
      { name: 'consumer data sets', systemName: null },
      { name: 'reporting data marts', systemName: null },
      { name: 'the standard-feed broker and converter', systemName: null },
    ],
  },
  {
    id: 'consumption',
    label: 'Finance & Risk use case delivery',
    systems: [
      { name: 'BI layer', systemName: 'PowerBI' },
      { name: 'regulatory reporting engine', systemName: 'AXIOM' },
      { name: 'risk calculation and reporting engine', systemName: 'GREAT' },
    ],
  },
]

export function bandById(id: BandId): Band {
  const band = bands.find((candidate) => candidate.id === id)
  if (!band) throw new Error(`Unknown band: ${id}`)
  return band
}

/**
 * Which band a register sits in. A minimal mapping for now, covering only
 * what the tests in this task need — Task 2 gives every register its own
 * `bandId` and rewires this function to read from that list, so placement is
 * declared once instead of living here as a second, driftable source.
 */
const REGISTER_BAND: Record<string, BandId> = {
  lexicon: 'creation',
}

export function bandFor(registerId: string): BandId {
  const bandId = REGISTER_BAND[registerId]
  if (!bandId) throw new Error(`Unknown register: ${registerId}`)
  return bandId
}
