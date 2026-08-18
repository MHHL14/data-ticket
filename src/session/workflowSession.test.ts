import { describe, expect, test } from 'vitest'
import { activityById } from '../content'
import { emptySession } from './store'
import {
  addRow,
  answerRow,
  approveReview,
  activityState,
  displayRows,
  editRow,
  filterRows,
  initialActivityState,
  markRow,
  requestReview,
  runActivity,
  setImport,
  setSelection,
  setText,
  summarySegments,
  toCsv,
  withActivityState,
} from './workflowSession'

const mapping = activityById('frim-mapping')
const needs = activityById('business-needs')

describe('an activity starts from what the content declares', () => {
  test('selection inputs open on their declared defaults', () => {
    const state = initialActivityState(needs)
    const report = needs.contextInputs.find((input) => input.id === 'report')!
    if (report.kind !== 'selection') throw new Error('expected a selection')
    expect(state.selections['report']).toEqual(report.defaultSelected)
  })

  test('nothing has run, nothing is reviewed, nothing has been touched', () => {
    const state = initialActivityState(needs)
    expect(state.hasRun).toBe(false)
    expect(state.review).toBe('not-submitted')
    expect(state.marks).toEqual({})
    expect(state.added).toEqual([])
    expect(state.imports).toEqual({})
  })

  test('an untouched session hands back the initial state rather than undefined', () => {
    expect(activityState(emptySession(), needs)).toEqual(initialActivityState(needs))
  })
})

describe('what the human supplies', () => {
  test('a multi-select toggles an option off and on again', () => {
    const state = initialActivityState(needs)
    const off = setSelection(state, 'entities', 'Mainbank', true)
    expect(off.selections['entities']).not.toContain('Mainbank')
    const on = setSelection(off, 'entities', 'Mainbank', true)
    expect(on.selections['entities']).toContain('Mainbank')
  })

  test('a single-select replaces the choice rather than adding to it', () => {
    const state = setSelection(initialActivityState(needs), 'report', 'finrep-f1800', false)
    expect(state.selections['report']).toEqual(['finrep-f1800'])
  })

  test('free text and an imported file name are kept', () => {
    let state = setText(initialActivityState(needs), 'need', 'We need group-level size classification.')
    state = setImport(state, 'requirements-list', 'requirements.xlsx')
    expect(state.text['need']).toBe('We need group-level size classification.')
    expect(state.imports['requirements-list']).toBe('requirements.xlsx')
  })

  test('writing to one activity leaves the rest of the session alone', () => {
    const session = withActivityState(emptySession(), needs, (state) => setText(state, 'need', 'typed'))
    expect(session.activities['business-needs']!.text['need']).toBe('typed')
    expect(session.activities['frim-mapping']).toBeUndefined()
    expect(session.commitments).toEqual({})
  })
})

describe('every row can be accepted, adjusted or rejected — and it shows', () => {
  const firstRow = mapping.rows[0]!

  test('a row starts as agent output with no decision on it', () => {
    const row = displayRows(mapping, initialActivityState(mapping))[0]!
    expect(row.origin).toBe('agent')
    expect(row.action).toBeNull()
    expect(row.proposal).toBe(firstRow.proposal)
  })

  test('pressing the same action twice takes the decision back', () => {
    let state = markRow(initialActivityState(mapping), firstRow.id, 'accept')
    expect(state.marks[firstRow.id]!.action).toBe('accept')
    state = markRow(state, firstRow.id, 'accept')
    expect(state.marks[firstRow.id]!.action).toBeNull()
  })

  test('an adjusted row shows the new text and is no longer presented as agent output', () => {
    const state = editRow(initialActivityState(mapping), firstRow.id, 'What a person actually wrote')
    const row = displayRows(mapping, state).find((r) => r.id === firstRow.id)!
    expect(row.proposal).toBe('What a person actually wrote')
    expect(row.origin).toBe('adjusted')
    expect(row.action).toBe('adjust')
  })

  test('a hand-added row is marked as such and claims no agent behind it', () => {
    const state = addRow(initialActivityState(mapping), {
      id: 'by-hand-1',
      label: 'The one the agent missed',
      proposal: 'Sourced from the register nobody catalogued.',
    })
    const rows = displayRows(mapping, state)
    const added = rows[rows.length - 1]!
    expect(added.origin).toBe('by-hand')
    expect(added.agentId).toBe('')
    expect(added.reasoning).toContain('No agent proposed this')
    expect(rows).toHaveLength(mapping.rows.length + 1)
  })

  test('an answer to an open question is kept against its row', () => {
    const state = answerRow(initialActivityState(mapping), firstRow.id, 'Twelve months, per the regulation.')
    const row = displayRows(mapping, state).find((r) => r.id === firstRow.id)!
    expect(row.answer).toBe('Twelve months, per the regulation.')
  })
})

describe('filters and the summary line', () => {
  test('filtering by attention keeps only the rows of that kind', () => {
    const rows = displayRows(mapping, initialActivityState(mapping))
    const settled = filterRows(rows, 'settled', null)
    expect(settled.length).toBeGreaterThan(0)
    expect(settled.every((row) => row.attention === 'settled')).toBe(true)
    expect(filterRows(rows, null, null)).toHaveLength(rows.length)
  })

  test('filtering by tab keeps only the rows in that group', () => {
    const rows = displayRows(mapping, initialActivityState(mapping))
    const group = rows[0]!.group!
    expect(filterRows(rows, null, group).every((row) => row.group === group)).toBe(true)
  })

  test('the summary counts the rows on screen, and names the group dimension', () => {
    const rows = displayRows(mapping, initialActivityState(mapping))
    const segments = summarySegments(mapping, rows)
    expect(segments.find((s) => s.label === 'Datasets')).toBeDefined()
    expect(segments.find((s) => s.label === 'Rows')!.value).toBe(String(rows.length))
    expect(segments.find((s) => s.label === 'Settled')!.value).toMatch(/^\d+ \(\d+%\)$/)
  })

  test('the summary never claims an agent produced a row a person wrote', () => {
    let state = editRow(initialActivityState(mapping), mapping.rows[0]!.id, 'Rewritten')
    state = addRow(state, { id: 'by-hand-1', label: 'Mine', proposal: 'Also mine' })
    const segments = summarySegments(mapping, displayRows(mapping, state))
    expect(segments.find((s) => s.label === 'Adjusted by you')!.value).toBe('1')
    expect(segments.find((s) => s.label === 'Added by hand')!.value).toBe('1')
  })

  test('an untouched activity shows neither of those two counters', () => {
    const segments = summarySegments(mapping, displayRows(mapping, initialActivityState(mapping)))
    expect(segments.find((s) => s.label === 'Adjusted by you')).toBeUndefined()
    expect(segments.find((s) => s.label === 'Added by hand')).toBeUndefined()
  })

  test('the summary follows the filter rather than the whole set', () => {
    const rows = displayRows(mapping, initialActivityState(mapping))
    const settled = filterRows(rows, 'settled', null)
    expect(summarySegments(mapping, settled).find((s) => s.label === 'Rows')!.value).toBe(String(settled.length))
  })
})

describe('review as a workflow', () => {
  test('it moves from not submitted, to pending, to approved', () => {
    let state = initialActivityState(mapping)
    expect(state.review).toBe('not-submitted')
    state = requestReview(state)
    expect(state.review).toBe('pending')
    state = approveReview(state)
    expect(state.review).toBe('approved')
  })

  test('running an activity is what reveals its output', () => {
    expect(runActivity(initialActivityState(mapping)).hasRun).toBe(true)
  })
})

describe('export', () => {
  test('the csv carries a header and one line per row on screen', () => {
    const rows = displayRows(mapping, initialActivityState(mapping))
    const lines = toCsv(rows).split('\n')
    expect(lines).toHaveLength(rows.length + 1)
    expect(lines[0]).toContain('"Proposal"')
    expect(lines[0]).toContain('"Based on"')
  })

  test('the csv says where each row came from', () => {
    const state = editRow(initialActivityState(mapping), mapping.rows[0]!.id, 'Rewritten by hand')
    const csv = toCsv(displayRows(mapping, state))
    expect(csv).toContain('Adjusted by hand')
    expect(csv).toContain('Proposed by an agent')
  })

  test('a quotation mark inside a proposal does not break the file', () => {
    const state = editRow(initialActivityState(mapping), mapping.rows[0]!.id, 'She said "no" to it')
    expect(toCsv(displayRows(mapping, state))).toContain('She said ""no"" to it')
  })
})
