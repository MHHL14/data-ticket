import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TransformationDrawer, touchpoints } from './TransformationDrawer'
import { declaredTouchpoints } from './touchpointDeclarations'
import { capabilityById } from '../model/capabilities'
import { transformationById } from '../model/transformations'
import { dataProductById } from '../model/dataProducts'
import { assuranceOf } from '../derive/quality'
import { DRAWER_QUESTIONS } from '../ui/ObjectDrawer'

function section(name: string) {
  return screen.getByRole('heading', { name, level: 3 }).parentElement as HTMLElement
}

const UNDOCUMENTED = 'align-legacy-collateral-keys'
const DOCUMENTED = 'ingest-group-links'

describe('TransformationDrawer', () => {
  test('asks the same four questions in the same order as every other object', () => {
    render(<TransformationDrawer transformationId={DOCUMENTED} period="2026-06" onClose={() => {}} />)
    const asked = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

    expect(asked).toEqual(DRAWER_QUESTIONS.map((entry) => entry.question))
  })

  test('an id that names nothing says so rather than throwing', () => {
    render(<TransformationDrawer transformationId="nothing-of-the-sort" period="2026-06" onClose={() => {}} />)
    expect(screen.getByRole('complementary', { name: /Unknown transformation/i })).toBeInTheDocument()
  })

  test('a documented step describes itself', () => {
    render(<TransformationDrawer transformationId={DOCUMENTED} period="2026-06" onClose={() => {}} />)

    expect(section('What it means')).toHaveTextContent(transformationById(DOCUMENTED).what)
  })

  /**
   * THE POINT OF THE WHOLE BLOCK.
   *
   * A step nobody wrote down cannot answer what it means, and the drawer must
   * say exactly that rather than being blank — a blank section makes the same
   * statement while looking like a bug — and rather than inventing a
   * description, which would be the easiest lie in the environment to tell
   * because nobody reading it could check it.
   */
  test('an undocumented step states the absence rather than being blank or invented', () => {
    render(<TransformationDrawer transformationId={UNDOCUMENTED} period="2026-06" onClose={() => {}} />)
    const meaning = section('What it means')

    expect(meaning).toHaveTextContent(/nobody has written down what this does/i)
    expect(meaning).toHaveTextContent(/only as code/i)
    expect(meaning).toHaveTextContent(/specialist/i)

    // Not the drawer's generic "nothing is modelled that would answer it" —
    // this is an answer, and a true one.
    expect(screen.queryByTestId('not-known-meaning')).not.toBeInTheDocument()
  })

  test('the undocumented step names the agent that would read it out, with its status', () => {
    render(<TransformationDrawer transformationId={UNDOCUMENTED} period="2026-06" onClose={() => {}} />)
    const bridge = capabilityById('lineage-qa')

    expect(bridge.status).toBe('to-build')
    expect(screen.getByTestId('produced-by-meaning')).toHaveTextContent(bridge.name)
    expect(screen.getByTestId('produced-by-meaning')).toHaveTextContent(/to build/i)
  })

  test('the agent that would read it out can be walked to from here', async () => {
    const user = userEvent.setup()
    const onOpenCapability = vi.fn()
    render(
      <TransformationDrawer
        transformationId={UNDOCUMENTED}
        period="2026-06"
        onClose={() => {}}
        onOpenCapability={onOpenCapability}
      />,
    )

/*
      The robot sits inside the button, so the control is named for the mark and
      then for the agent — see `ui/icons.tsx`. A register in the same position
      carries no mark and is named by its name alone, which is the distinction
      being made rather than an inconsistency.
    */
    await user.click(screen.getByRole('button', { name: `Agent ${capabilityById('lineage-qa').name}` }))
    expect(onOpenCapability).toHaveBeenCalledWith('lineage-qa')
  })

  /**
   * A capability marker under an answer that does not need it is the failure
   * the provenance footers were rebuilt to avoid: it claims a need the screen
   * has not demonstrated, and every one of those makes the count of places
   * worth a little less.
   */
  test('a documented step does not claim it needs the bridge', () => {
    render(<TransformationDrawer transformationId={DOCUMENTED} period="2026-06" onClose={() => {}} />)

    expect(screen.queryByTestId('produced-by-meaning')).not.toBeInTheDocument()
    expect(section('What it means')).not.toHaveTextContent(new RegExp(capabilityById('lineage-qa').name, 'i'))
  })

  test('where it comes from names the inputs, as at the period', () => {
    const { rerender } = render(
      <TransformationDrawer transformationId="assemble-ecl-set" period="2026-06" onClose={() => {}} />,
    )
    expect(section('Where it comes from')).toHaveTextContent('the lifetime loss parameter product')

    rerender(<TransformationDrawer transformationId="assemble-ecl-set" period="2024-06" onClose={() => {}} />)
    expect(section('Where it comes from')).not.toHaveTextContent('the lifetime loss parameter product')
  })

  /**
   * The step reads a register the estate retired in May 2024 and has done ever
   * since. Unmarked it read as this panel disagreeing with the Sourcing list,
   * which stopped showing that register the month it went.
   */
  test('an input the estate has retired says so rather than being listed as though it still stood', () => {
    render(<TransformationDrawer transformationId={UNDOCUMENTED} period="2026-06" onClose={() => {}} />)

    expect(screen.getByTestId('inputs')).toHaveTextContent('the legacy collateral register')
    expect(screen.getByTestId('input-retired')).toHaveTextContent(/retired in May 2024, and still read here/i)
    expect(screen.getByTestId('input-standing')).toHaveTextContent('register of record')
  })

  test('how it gets built says where it runs, since when, and for whom', () => {
    render(<TransformationDrawer transformationId={UNDOCUMENTED} period="2026-06" onClose={() => {}} />)
    const build = section('How it gets built')

    expect(build).toHaveTextContent(/outside the platform/i)
    expect(build).toHaveTextContent(/May 2024/)
    expect(build).toHaveTextContent(/Mainbank/)
    expect(build).toHaveTextContent(/New10/)
  })

  test('a step inside the platform says so, and is not called manual', () => {
    render(<TransformationDrawer transformationId="apply-downturn-calibration" period="2026-06" onClose={() => {}} />)
    const build = section('How it gets built')

    expect(build).toHaveTextContent(/inside the platform/i)
    expect(build).not.toHaveTextContent(/by hand/i)
  })

  test('what it publishes into can be opened', async () => {
    const user = userEvent.setup()
    const onOpenProduct = vi.fn()
    render(
      <TransformationDrawer
        transformationId={DOCUMENTED}
        period="2026-06"
        onClose={() => {}}
        onOpenProduct={onOpenProduct}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'the group and connections product' }))
    expect(onOpenProduct).toHaveBeenCalledWith('group-and-connections')
  })

  /**
   * The last of the three sections that pinned "no quality rule is modelled in
   * this environment yet". It was true, it is not, and a test holding it in
   * place would have kept a screen contradicting the block one click away. The
   * two properties it stood for are both kept: the chain around the step still
   * has to say whether it can be read, and the section still has to count what
   * it knows rather than point at another block.
   */
  test('can we trust it says whether the chain around it can be read, and counts what comes out of it', () => {
    render(<TransformationDrawer transformationId={UNDOCUMENTED} period="2026-06" onClose={() => {}} />)
    const assurance = section('Can we trust it, and can we prove it')
    const output = transformationById(UNDOCUMENTED).output.id
    const summary = assuranceOf(dataProductById(output).attributeIds, '2026-06')

    expect(assurance).toHaveTextContent(/cannot be read end to end/i)
    expect(assurance).toHaveTextContent(String(summary.guarded))
    expect(assurance).not.toHaveTextContent(/no quality rule is modelled/i)
  })

  test('what this drawer cannot answer on its own is declared and collected', () => {
    expect(touchpoints).toHaveLength(1)

    for (const touchpoint of touchpoints) {
      expect(capabilityById(touchpoint.capabilityId).status).toBe('to-build')
      expect(touchpoint.blockId).toBe('integration')
      expect(declaredTouchpoints).toContainEqual(touchpoint)
    }
  })
})
