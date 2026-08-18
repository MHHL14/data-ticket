import type { Grid } from './types'

/**
 * At the process-plate level, "GRID" names a single party facing FRDD in the RACI.
 * In reality it is four grids, each with its own use cases. This content makes that
 * distinction available without re-attributing the existing RACI entries to a
 * specific grid — the source material does not say which grid owns which entry,
 * and guessing would be worse than the current coarseness.
 */
export const grids: Grid[] = [
  {
    id: 'financial-risk',
    name: 'Financial Risk Grid',
    description: 'Owns use cases reporting financial risk exposures, such as credit and market risk, to regulators and internal committees.',
  },
  {
    id: 'reporting',
    name: 'Reporting Grid',
    description: 'Owns the regulatory and management reports that consume data products from across the other grids.',
  },
  {
    id: 'non-financial-risk',
    name: 'Non-Financial Risk Grid',
    description: 'Owns use cases reporting non-financial risk, such as operational and compliance risk, to regulators and internal committees.',
  },
  {
    id: 'modelling',
    name: 'Modelling',
    description: 'Owns the models that turn sourced and transformed data into the risk parameters and indicators the other grids report on.',
  },
]
