import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'

/**
 * EVERY TABLE LEAVES, AND SO DOES EVERY ARTEFACT SOMEBODY WOULD SEND ON.
 *
 * The unit tests hold the file format and the filename. This holds the thing
 * that actually matters to somebody in the room: that the table in front of
 * them can be taken away, from wherever they are standing, without them having
 * to find a menu.
 *
 * It is checked route by route rather than trusted to the shared shape,
 * because the failure this prevents is a screen that grows its own table — and
 * that is exactly how an export ends up on eleven screens out of twelve, with
 * the twelfth being the one somebody wanted.
 */

async function open(hash: string) {
  const user = userEvent.setup()
  window.location.hash = hash
  render(<App />)
  await user.type(screen.getByLabelText('Password'), 'abn')
  await user.click(screen.getByRole('button', { name: 'Enter' }))
  return user
}

/** Every screen whose main content is a table of the estate. */
const TABLES: readonly [name: string, hash: string, label: string][] = [
  ['requirements', '#/requirements', 'Attributes in the estate'],
  ['sourcing — registers', '#/sourcing', 'Registers of record'],
  ['sourcing — delivering entities', '#/sourcing?tab=entities', 'Entities delivering into the estate'],
  ['integration — products', '#/integration', 'Data products and the sets drawn from them'],
  ['quality — rules', '#/quality', 'Quality rules in force'],
  ['quality — this period', '#/quality?tab=period', 'What the checks found'],
  ['quality — coverage', '#/quality?tab=coverage', 'Critical data elements and what stands over them'],
  ['to be built', '#/to-be-built', 'Capabilities still to be built'],
  ['initiatives', '#/initiatives', 'Initiatives and what each one carries'],
]

describe('taking it away', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  test.each(TABLES)('%s offers its table as a file', async (_name, hash, label) => {
    await open(hash)

    expect(screen.getByRole('table', { name: label })).toBeInTheDocument()
    expect(screen.getByTestId('export-csv')).toBeInTheDocument()
  })

  /**
   * THE FILE IS THE FILTER, WHICH IS THE HALF THAT MATTERS.
   *
   * An export that quietly returns the unfiltered set hands somebody two
   * hundred rows when they had narrowed to a handful. They will not notice
   * until a number in their own model is wrong, and by then the environment
   * has been believed and has been wrong — which is worse than never having
   * been believed.
   */
  test('the file carries what the filter left, and says so in its name', async () => {
    const user = await open('#/requirements?q=collateral')

    const onScreen = screen.getAllByRole('row').length
    const link = screen.getByTestId('export-csv')
    expect(link.getAttribute('download')).toContain('matching-collateral')

    await user.hover(link)
    const file = decodeURIComponent((link.getAttribute('href') ?? '').replace(/^data:text\/csv;charset=utf-8,/, ''))

    expect(file).toContain('Collateral value at reporting date')
    expect(file).not.toContain('Days past due')
    /* One line per row drawn, headers included, and none of the two hundred that were filtered out. */
    expect(file.split('\r\n')).toHaveLength(screen.getByRole('table', { name: 'Attributes in the estate' }).querySelectorAll('tr').length)
    expect(onScreen).toBeLessThan(50)
  })

  /**
   * And the period, because the same table at two months is two different
   * tables — which matters more now than it did, not less: a screen that asks
   * no month puts the close it *did* count at into the filename, so a file in
   * somebody's downloads folder is still dated even though the screen it came
   * from offered no switch.
   */
  test('the file says which month it was counted at', async () => {
    await open('#/requirements')
    expect(screen.getByTestId('export-csv').getAttribute('download')).toBe(
      'attributes-in-the-estate-as-at-2026-06.csv',
    )
  })

  test('and on a screen that asks a month, the file carries the month that was asked', async () => {
    await open('#/quality?tab=period&period=2023-06')
    expect(screen.getByTestId('export-csv').getAttribute('download')).toContain('as-at-2023-06')
  })

  /**
   * The chain, which is the artefact most likely to be forwarded: "where did
   * this figure come from" is what an examiner asks, and the answer is a dozen
   * steps across four blocks that nobody can retype.
   */
  test('the lineage chain leaves as a file, named for the datum and the month', async () => {
    /*
      The lineage tab asks no month — a chain is walked over the estate as it
      stands — so the file is dated at the close the chain was drawn at rather
      than at one a URL named.
    */
    await open('#/quality?tab=lineage&node=attribute:gross-carrying-amount')

    const link = screen.getByTestId('export-csv')
    expect(link.getAttribute('download')).toMatch(/^chain-for-.*-as-at-2026-06\.csv$/)
  })

  /**
   * And the evidence pack, which leaves as plain text rather than as a table —
   * it is a document somebody files, not columns somebody sorts — under the
   * same naming rule, because a download folder holding two conventions is two
   * products' worth of habits.
   */
  test('the evidence pack leaves as a filed document, named the same way', async () => {
    await open('#/prove?path=pack&sel=days-past-due:financial-reporting')

    const link = screen.getAllByRole('link', { name: 'Export it' })[0]!
    expect(link.getAttribute('download')).toMatch(/-as-at-\d{4}-\d{2}\.txt$/)
  })

  test('the origin artefact does too', async () => {
    await open('#/prove?path=origin&sel=attribute:gross-carrying-amount')

    const link = screen.getAllByRole('link', { name: 'Export it' })[0]!
    expect(link.getAttribute('download')).toMatch(/^origin-of-.*-as-at-\d{4}-\d{2}\.txt$/)
  })
})
