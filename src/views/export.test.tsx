import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { strFromU8, unzipSync } from 'fflate'
import { App } from '../App'
import { clearUnlock } from '../gate/PasswordGate'
import { VERSION_CONTEXT_LINES } from '../model/versionContext'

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

/**
 * THE ARGUMENT BEHIND A ROW, WHICH IS WHERE A DECISION IS TAKEN NOW.
 *
 * An outcome is a table rather than a stack of cards — at a thousand
 * requirements nobody decides row by row — so the three buttons are not printed
 * a thousand times over. They are on the card the row opens, and reaching them
 * is one click on the row, which is the sequence a visitor performs.
 */
async function openTheRowWaitingOnYou(user: UserEvent, inside?: HTMLElement) {
  const row = await waitFor(
    () => {
      const found = (inside === undefined ? screen : within(inside)).getAllByRole('row').find((candidate) => {
        const standing = candidate.getAttribute('data-row-standing')
        return standing !== null && standing !== 'ready'
      })
      if (found === undefined) throw new Error('no row in this outcome is waiting on anybody')
      return found
    },
    { timeout: 8_000 },
  )

  await user.click(within(row).getAllByRole('button')[0]!)
  return row
}

describe('taking it away', () => {
  beforeEach(() => {
    clearUnlock()
    window.location.hash = ''
    window.localStorage.clear()
  })

  test.each(TABLES)('%s offers its table as a file, both ways', async (_name, hash, label) => {
    await open(hash)

    expect(screen.getByRole('table', { name: label })).toBeInTheDocument()
    expect(screen.getByTestId('export-csv')).toBeInTheDocument()
    expect(screen.getByTestId('export-xlsx')).toBeInTheDocument()
  })

  /**
   * THE END PRODUCTS THAT ARE NOT TABLES.
   *
   * Spec §8 names eight kinds of thing a person takes away, and three of them
   * have no table to read an export off: the register list behind the
   * architecture drawing, the differences reproduce-and-compare found, and the
   * trail of what somebody decided in this session. Those are precisely the
   * three most likely to be forwarded to a person who was not in the room,
   * which is why the absence of an export on them was worth finding.
   */
  const ARTEFACTS: readonly [name: string, hash: string, prepare?: (user: UserEvent) => Promise<void>][] = [
    ['the register list behind the architecture', '#/architecture'],
    [
      'the differences reproduce-and-compare found',
      '#/quality?do=prove&path=reproduce&sel=corep-credit&period=2024-06',
    ],
  ]

  test.each(ARTEFACTS)('%s leaves both ways', async (_name, hash) => {
    await open(hash)

    expect(screen.getAllByTestId('export-csv').length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('export-xlsx').length).toBeGreaterThan(0)
  })

  /**
   * And the session trail, which needs a session: before anything is decided
   * the screen is four doors rather than a trail, and there is nothing to take
   * away — which is right, and is why this one is walked rather than opened.
   */
  test('the session trail leaves both ways, once there is a trail', async () => {
    const user = await open('#/requirements?do=run&period=2026-06')

    await user.click(screen.getByRole('button', { name: 'Check the approval queue' }))
    await openTheRowWaitingOnYou(user)
    await user.click(screen.getByRole('button', { name: 'Accept' }))

    window.location.hash = '#/decided'
    await screen.findByTestId('decided-view')

    expect(screen.getAllByTestId('export-csv').length).toBeGreaterThan(0)
    expect(screen.getAllByTestId('export-xlsx').length).toBeGreaterThan(0)
  })

  /**
   * THE WORKBOOK OPENS, AND IT HOLDS WHAT §8 SAYS IT HOLDS.
   *
   * Read through the zip rather than through the writer, because the writer's
   * own test already covers the writer. What this covers is the thing between
   * them: that a real screen hands over a real cover, a data sheet, the
   * decisions and what changed — in that order, on a file somebody could open
   * in front of a room.
   */
  test('the workbook a screen produces holds the cover, the rows, the decisions and what changed', async () => {
    const user = await open('#/requirements')

    const link = screen.getByTestId('export-xlsx')
    await user.hover(link)

    const encoded = (link.getAttribute('href') ?? '').split(',')[1] ?? ''
    const parts = unzipSync(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)))
    const book = strFromU8(parts['xl/workbook.xml']!)

    expect([...book.matchAll(/name="([^"]*)"/g)].map((match) => match[1])).toEqual([
      'Cover',
      'Attributes in the estate',
      'Decisions',
      'What changed',
    ])

    /* The cover states the question and the synthetic nature, which is what a CSV can never do. */
    const cover = strFromU8(parts['xl/worksheets/sheet1.xml']!)
    expect(cover).toContain('The question asked')
    expect(cover).toContain('Attributes in the estate')
    expect(cover).toContain('synthetic')

    /* And the figures in the rows are figures rather than strings of digits. */
    const rows = strFromU8(parts['xl/worksheets/sheet2.xml']!)
    expect(rows).toMatch(/<c r="[A-Z]+\d+"><v>\d+<\/v><\/c>/)
  })

  /**
   * AND THE COVER CARRIES THE VERSION CONTEXT, WHICH IS THE HALF NOBODY WOULD
   * MISS UNTIL THEY NEEDED IT.
   *
   * §8's six lines — module, module version, reference date, filing date,
   * taxonomy version, rule state — and then the sentence they exist to make
   * sayable: an export of an earlier month is old figures under today's rules,
   * and that is written down nowhere else. Read off a real screen at a real
   * earlier close, because the failure this prevents is a cover that carries
   * the lines and never notices the period switch above it.
   */
  test('the cover carries the version context, and says an earlier month is a hybrid', async () => {
    const user = await open('#/quality?tab=period&period=2023-06')

    const link = screen.getByTestId('export-xlsx')
    await user.hover(link)

    const encoded = (link.getAttribute('href') ?? '').split(',')[1] ?? ''
    const parts = unzipSync(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)))
    const cover = strFromU8(parts['xl/worksheets/sheet1.xml']!)

    for (const line of VERSION_CONTEXT_LINES) expect(cover).toContain(line)
    expect(cover).toContain('hybrid')

    /*
      And the reference date is a date on its own row. A cover whose one sortable
      line arrived as six characters of text is the whole argument for a workbook
      over a comma file, lost on the row that carries the meaning of every other
      row — so the assertion is on that row rather than on the file holding a
      date somewhere.
    */
    const referenceRow = [...cover.matchAll(/<row[^>]*>(.*?)<\/row>/g)]
      .map((match) => match[1]!)
      .find((row) => row.includes('Reference date'))!

    expect(referenceRow).toMatch(/<c r="B\d+" s="\d+"><v>\d+<\/v><\/c>/)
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
    /*
      One line per row drawn, headers included, and none of the two hundred that
      were filtered out — plus the line that declares the separator, without
      which this file opens as a single column on the machines this audience
      actually uses. See `csv.ts`.
    */
    expect(file.split('\r\n')).toHaveLength(
      screen.getByRole('table', { name: 'Attributes in the estate' }).querySelectorAll('tr').length + 1,
    )
    /* Behind the byte-order mark, which is the other half of opening correctly on a Windows machine. */
    expect(file.split('\r\n')[0]).toBe('﻿sep=;')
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
