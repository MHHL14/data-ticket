import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { BusinessCaseSliders } from './BusinessCaseSliders'

const input = {
  fte: 22,
  timeSplit: { waiting: 40, reexplaining: 30, checking: 30 },
  reductions: { reexplaining: 50, checking: 50 },
}

test('shows the fte baseline marked as an assumption', () => {
  render(<BusinessCaseSliders input={input} onChange={() => {}} />)
  expect(screen.getByText(/assumption/i)).toBeInTheDocument()
})

test('says the number is missing rather than showing zero', () => {
  render(<BusinessCaseSliders input={{ ...input, fte: null }} onChange={() => {}} />)
  expect(screen.getByText(/do not have this number yet/i)).toBeInTheDocument()
  expect(screen.queryByText(/^0\.0 FTE/)).not.toBeInTheDocument()
})

test('explains that waiting cannot be reduced by AI', () => {
  render(<BusinessCaseSliders input={input} onChange={() => {}} />)
  expect(screen.getByText(/waiting on someone else/i)).toBeInTheDocument()
  expect(screen.getByText(/process, not AI/i)).toBeInTheDocument()
})

test('reports the residual review effort separately', () => {
  render(<BusinessCaseSliders input={input} onChange={() => {}} />)
  expect(screen.getByText(/review effort that always remains/i)).toBeInTheDocument()
})

test('shows what happens if the owner is ten points less optimistic', () => {
  render(<BusinessCaseSliders input={input} onChange={() => {}} />)
  expect(screen.getByText(/less optimistic/i)).toBeInTheDocument()
})

test('neither slider can be pushed past the cap', () => {
  render(<BusinessCaseSliders input={input} onChange={() => {}} />)
  for (const label of [/re-explaining/i, /checking/i]) {
    expect(screen.getByLabelText(label)).toHaveAttribute('max', '85')
  }
})

test('reports a changed reduction', () => {
  const onChange = vi.fn()
  render(<BusinessCaseSliders input={input} onChange={onChange} />)
  const slider = screen.getByLabelText(/re-explaining/i)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!
  setter.call(slider, '70')
  slider.dispatchEvent(new Event('input', { bubbles: true }))
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ reductions: expect.objectContaining({ reexplaining: 70 }) }))
})

test('lets the owner correct the fte baseline', () => {
  const onChange = vi.fn()
  render(<BusinessCaseSliders input={input} onChange={onChange} />)
  const field = screen.getByLabelText(/fte in this step/i)
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!
  setter.call(field, '18')
  field.dispatchEvent(new Event('input', { bubbles: true }))
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ fte: 18 }))
})
