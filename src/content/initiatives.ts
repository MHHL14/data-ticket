import type { Initiative } from './types'

export const initiatives: Initiative[] = [
  {
    id: 'translation',
    number: 1,
    title: 'AI-driven translation from regulation to data requirements',
    objective: 'Accelerate the definition of data requirements and modelling.',
    owners: [{ fullName: 'Willem Klomp', initials: 'WK' }],
    stepNumbers: [1, 2],
    fteBaseline: 16,
    laneColor: 'var(--lane-translation)',
  },
  {
    id: 'sourcing',
    number: 2,
    title: 'AI-driven data availability & sourcing',
    objective: 'Turn data requirements into sourcing inputs, and keep the sourcing agreements consistent.',
    owners: [{ fullName: 'Christel Rademan', initials: 'CR' }],
    stepNumbers: [3],
    fteBaseline: 22,
    laneColor: 'var(--lane-sourcing)',
  },
  {
    id: 'control',
    number: 3,
    title: 'AI-powered control framework & data quality monitoring',
    objective: 'Automate control evidence, validation and continuous data quality monitoring.',
    owners: [
      { fullName: 'Martijn Blaak', initials: 'MB' },
      { fullName: 'Cynthia Moussa', initials: 'CM' },
    ],
    stepNumbers: [4, 5, 6],
    fteBaseline: null,
    laneColor: 'var(--lane-control)',
  },
  {
    id: 'lineage',
    number: 4,
    title: 'AI-powered data lineage & impact analysis',
    objective: 'Enable self-service lineage, dependency and impact analysis across the data chain.',
    owners: [{ fullName: 'Cynthia Moussa', initials: 'CM' }],
    stepNumbers: [3, 4, 5, 6, 7],
    fteBaseline: null,
    laneColor: 'var(--lane-lineage)',
  },
]
