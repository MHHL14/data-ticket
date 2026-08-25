import { useRef, useState, type KeyboardEvent } from 'react'
import {
  STANDINGS,
  STANDING_LABELS,
  STANDING_TABS,
  needsNobody,
  standingOf,
  type AgentAnswer,
  type ResultRow,
  type RowStanding,
} from '../model/actions'
import { DEFAULT_WORDING, type Decision, type DecisionDetail, type ProposalAction } from '../model/proposals'
import { periodLabel, type Period } from '../model/periods'
import { useSession } from './SessionContext'
import { SuggestionRow } from './SuggestionRow'

/**
 * WHAT ONE BLOCK CAME BACK WITH, AT THE SIZE THESE LISTS ACTUALLY REACH.
 *
 * Always a table, never cards. A stack of cards is a good way to show four
 * suggestions and an unusable way to show a thousand, and a thousand is the
 * real number: the requirement register behind one mid-sized return runs to
 * four figures, and nobody settles four figures of anything one card at a time.
 * So the shape here is chosen for the worst case rather than for the demo —
 * **at 1,204 rows nothing about this screen changes** — and everything below
 * follows from that one sentence.
 *
 * Five parts, and each of them is there because of the volume rather than in
 * spite of it:
 *
 * - **Counters above the table**, so a person knows *before they start* how
 *   many of the thousand are actually theirs. Four out of 1,204 is a morning;
 *   the same four discovered by scrolling is a fortnight.
 * - **A sentence at the top that settles the rest**, naming the criterion those
 *   rows meet and taking exactly them. This is the part that makes the volume
 *   affordable; see `AgentAnswer.bulk` for why the criterion is declared where
 *   the rows are made and the count never is.
 * - **The sort**, which puts what costs something to ignore at the top and what
 *   costs nothing at the bottom. See `RowStanding` for the order and the reason
 *   for it.
 * - **The whole judgement per row**, in columns the block declared, so that the
 *   ordinary case is read rather than opened.
 * - **The argument behind a click**, because prose in a table is a card wearing
 *   a table's markup. What opens is the card this environment already has, with
 *   the basis, the uncertainty, the counterfactual and the comparable earlier
 *   decisions on it.
 *
 * **Nothing here knows which action it is drawing**, on the rule the whole
 * action shell is built on. Which tabs are meaningful, what the columns are
 * called, why a set of rows needs nobody and what resolves an exception are all
 * read off the declaration. When a real outcome seems to need a branch in this
 * file, what is wrong is the declaration — see `model/actions.ts`.
 *
 * **It is not virtualised, and that is measured rather than assumed.** Twelve
 * hundred of these rows were rendered against the real `tokens.css` and
 * `app.css` at 1,280 by 860 — the floor this environment states — inside the
 * shell and the scroll port they sit in on the real screen. The document's
 * scroll width came back at 1,280 against a client width of 1,280, with the
 * argument open on the widest row, and no element on the page overflowed
 * horizontally at all; the table itself laid out at 1,000 inside the 1,048 the
 * workspace leaves it.
 *
 * What makes that hold rather than happen to hold is `table-layout: fixed` with
 * a width of 100%: the table is exactly as wide as what contains it, and the
 * columns divide that between them. So the width is a function of *how many
 * columns a block declared* and of nothing a row brings with it — not the
 * length of a cell, not the number of rows, and not the font, which matters
 * because the licensed face is not installed everywhere this is opened. The
 * property is pinned in the tests directly, because a future row carrying a
 * paragraph is exactly what would take it away.
 */

/** How a tab is identified in the address of its own strip. Two blocks on one screen must not collide. */
function tabId(block: string, which: RowStanding | 'all'): string {
  return `outcome-${block}-tab-${which}`
}

export function OutcomeTable({
  id,
  answer,
  saysColumn,
  label,
  period,
}: {
  /** The block this table belongs to — its capability id, or a counted block's own id. */
  id: string
  answer: AgentAnswer
  /**
   * What the single column is called where the block declared none of its own.
   *
   * A prop rather than a constant, because a block with an agent behind it and
   * a block with nobody behind it name that column differently — *what the
   * agent says* against *what is counted here* — and this file must not be the
   * place that learns which of the two it is looking at.
   */
  saysColumn: string
  /** The table's accessible name. An unnamed table beside another is indistinguishable from it. */
  label: string
  period: Period
}) {
  const { estate, decide } = useSession()

  const [chosen, setChosen] = useState<RowStanding | 'all'>('all')
  /**
   * Which row is open, and only ever one.
   *
   * Component state rather than the address, on the rule the rest of this shell
   * follows: what travels is the answer, not the place somebody had scrolled to
   * in it. One at a time because the argument is long — two open rows put a
   * hundred lines between a row and the row under it, which is the table
   * turning back into the stack of cards it replaced.
   */
  const [open, setOpen] = useState<string | null>(null)

  const strip = useRef<HTMLDivElement>(null)

  /**
   * EVERY ROW WITH WHAT IT STILL NEEDS, COUNTED ONCE.
   *
   * Counted here rather than at each of the four places that ask — the tab
   * counters, the sort, the bulk set and the cell at the end of the row — for
   * the reason this environment counts anything once: four walks over the same
   * rows are four chances for the counter above the table to disagree with the
   * table. And the answer depends on what the visitor has decided, so it cannot
   * be memoised on the rows alone.
   */
  const judged = answer.rows.map((row) => {
    const decision: Decision | null = row.proposal === null ? null : estate.decisionFor(row.proposal.id)
    return { row, decision, standing: standingOf(row, decision !== null) }
  })

  /**
   * The tabs this block draws: the ones it declared, plus any its rows actually
   * reached. The union rather than either alone — a declared tab standing at
   * nought says the question was asked and the answer was none, and a standing
   * a declaration forgot to name would otherwise leave its rows countable
   * nowhere. See `AgentAnswer.tabs`.
   */
  const applicable = STANDINGS.filter(
    (standing) => (answer.tabs ?? []).includes(standing) || judged.some((entry) => entry.standing === standing),
  )

  /*
    One tab is not a choice. A block whose rows are all of one kind draws the
    table and nothing above it, because a strip reading "All 40 · Ready 40" is
    two controls that do the same thing.
  */
  const filterable = applicable.length > 1
  const active = filterable ? chosen : 'all'

  const order: (RowStanding | 'all')[] = ['all', ...applicable]

  /* Stable, so that inside one standing the rows keep the order the agent returned them in. */
  const sorted = [...judged].sort(
    (left, right) => STANDINGS.indexOf(left.standing) - STANDINGS.indexOf(right.standing),
  )
  const visible = active === 'all' ? sorted : sorted.filter((entry) => entry.standing === active)

  /**
   * THE ROWS THE SENTENCE AT THE TOP IS ABOUT, WHICH ARE THE ROWS THE BUTTON
   * TAKES.
   *
   * One set, read three ways — the count in the sentence, the count on the
   * button, and what the button acts on. That is the whole defence against the
   * failure this row exists to avoid: it cannot say nineteen and apply to
   * eighteen, because there is only one nineteen.
   *
   * Counted out of what is *visible* rather than out of everything, so the
   * sentence is true about what is in front of the reader. On a tab showing
   * conflicts there are no rows that need nobody, and offering to settle rows
   * that are not on the screen would be asking somebody to take nineteen
   * decisions sight unseen.
   *
   * Which rows those are is `needsNobody` and is not written here, because the
   * guard over the declarations counts the same set: a block may only carry a
   * row that needs nobody and still proposes where it has said what makes them
   * need nobody, and only where nothing after it in the chain comes back. Two
   * expressions of one membership would eventually let the screen sweep a row
   * the guard had cleared on other terms. See `bulkFaults`.
   */
  const bulk = visible.filter((entry) => needsNobody(entry.row, entry.decision !== null))
  /*
    Two, not one. A "bulk" of a single row is a longer way to open that row —
    and the sentence is written as a plural predicate by the declaration, so at
    one it would not even read.
  */
  const offersBulk = answer.bulk !== undefined && bulk.length > 1

  const columns = answer.columns ?? [saysColumn]
  const span = columns.length + 1
  const panelId = `outcome-${id}-panel`

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const at = order.indexOf(active)
    const next =
      event.key === 'ArrowRight' ? (at + 1) % order.length
      : event.key === 'ArrowLeft' ? (at - 1 + order.length) % order.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? order.length - 1
      : -1

    if (next < 0) return
    event.preventDefault()
    setChosen(order[next]!)
    strip.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
  }

  const table = (
    <table className="table outcome__table" aria-label={label}>
      <thead>
        <tr>
          {columns.map((column, at) => (
            <th scope="col" key={`column-${at}`}>
              {column}
            </th>
          ))}
          {/*
            Drawn by the shell rather than declared, because it is the same
            column on every outcome in the environment: either what you settled,
            or what this row is still waiting for. A declaration that had to
            remember to ask for it would be fifteen chances to leave it off.
          */}
          <th scope="col">Decision</th>
        </tr>
      </thead>
      <tbody>
        {offersBulk && (
          <tr className="outcome__bulk" data-testid={`outcome-bulk-${id}`}>
            <td colSpan={span}>
              <p className="outcome__bulk-says">
                <strong>
                  {bulk.length} rows {answer.bulk}.
                </strong>{' '}
                Those rows need nothing from you.
              </p>
              <button
                className="button"
                type="button"
                onClick={() => {
                  /*
                    Down the one road every decision goes down, one at a time.
                    A second path for "settle nineteen at once" would be a second
                    place a decision lives, and the two of them would disagree
                    about what the estate looks like by the end of the session.
                    The session's writer is a function of what is there, so
                    nineteen inside one tick is nineteen.
                  */
                  for (const entry of bulk) {
                    if (entry.row.proposal !== null) decide(entry.row.proposal, 'accept', {}, period)
                  }
                }}
              >
                Accept all {bulk.length}
              </button>
            </td>
          </tr>
        )}

        {visible.length === 0 ? (
          <tr>
            <td className="table__prose" colSpan={span}>
              No row is in this state.
            </td>
          </tr>
        ) : (
          visible.map((entry) => (
            <Row
              key={entry.row.id}
              row={entry.row}
              standing={entry.standing}
              decision={entry.decision}
              columns={columns}
              declared={answer.columns !== undefined}
              period={period}
              open={open === entry.row.id}
              onOpen={() => setOpen((current) => (current === entry.row.id ? null : entry.row.id))}
              onDecide={(taken, detail) =>
                entry.row.proposal !== null && decide(entry.row.proposal, taken, detail, period)
              }
            />
          ))
        )}
      </tbody>
    </table>
  )

  if (!filterable) return <div className="outcome">{table}</div>

  return (
    <div className="outcome">
      <div
        className="tabs outcome__tabs"
        role="tablist"
        aria-label={`${label} — what still needs you`}
        data-testid={`outcome-tabs-${id}`}
        ref={strip}
        onKeyDown={moveTab}
      >
        {order.map((which) => {
          const count = which === 'all' ? judged.length : judged.filter((entry) => entry.standing === which).length

          return (
            <button
              className="tabs__tab"
              type="button"
              role="tab"
              key={which}
              id={tabId(id, which)}
              aria-selected={which === active}
              aria-controls={panelId}
              tabIndex={which === active ? 0 : -1}
              onClick={() => setChosen(which)}
            >
              {which === 'all' ? 'All' : STANDING_TABS[which]} <span className="outcome__count">{count}</span>
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={panelId} aria-labelledby={tabId(id, active)}>
        {table}
      </div>
    </div>
  )
}

/* ========================================================================= */
/*  ONE ROW                                                                  */
/* ========================================================================= */

function Row({
  row,
  standing,
  decision,
  columns,
  declared,
  period,
  open,
  onOpen,
  onDecide,
}: {
  row: ResultRow
  standing: RowStanding
  decision: Decision | null
  columns: readonly string[]
  /** Whether the block declared its own columns, which decides where the row's own line is drawn. */
  declared: boolean
  period: Period
  open: boolean
  onOpen: () => void
  onDecide: (taken: ProposalAction, detail: DecisionDetail) => void
}) {
  const wording = row.proposal?.wording ?? DEFAULT_WORDING
  const reasoningId = `outcome-reasoning-${row.id}`

  /*
    The cells are read against the columns rather than off the row, so a row
    carrying more of them than the block declared cannot add a column of its
    own halfway down a thousand — which is what would put this table over the
    right-hand edge of a 1,280-wide screen and take the page with it.
  */
  const cells = declared ? columns.map((_, at) => row.cells?.[at] ?? '') : [row.says]

  return (
    <>
      <tr data-testid={`outcome-row-${row.id}`} data-row-standing={standing}>
        <td>
          <button
            className="table__name"
            type="button"
            aria-expanded={open}
            /*
              Named only while it is there. A control pointing at an element
              that has not been drawn is a promise the page is not keeping, and
              on a table of a thousand rows it would be a thousand of them.
            */
            aria-controls={open ? reasoningId : undefined}
            onClick={onOpen}
          >
            {cells[0]}
          </button>

          {/*
            THE FINDING IN THE ROW, THE REASONING BEHIND IT.

            A note's own line — *you have just created the fourth definition of
            default status* — is the finding, and a finding that costs a click
            is a finding most of a thousand-row list never delivers. What is
            behind the click is the argument under it: since when, whose reading,
            and which reports stop reconciling.

            Drawn only while the row is shut, because open it is repeated
            verbatim two lines below inside the note itself — and a layout that
            says the same sentence twice, two inches apart, does not read as a
            layout repeating itself. It reads as two findings.
          */}
          {!open &&
            row.notes.map((note, at) => (
              <span className={`outcome__flag outcome__flag--${note.tone}`} key={`${row.id}-flag-${at}`}>
                {note.says}
              </span>
            ))}
        </td>

        {cells.slice(1).map((cell, at) => (
          <td className="table__prose" key={`cell-${at}`}>
            {cell}
          </td>
        ))}

        <td data-testid={`outcome-decision-${row.id}`}>
          {decision !== null ? (
            /*
              A decided row shows what was decided and not the buttons again.
              Left up, a second click would silently overwrite the first, and a
              visitor coming back to a table of a thousand would have no way of
              telling the rows they had settled from the rows they had not.
            */
            <>
              <strong>{wording.decided[decision.action]}</strong>
              <span className="table__sub">
                {periodLabel(decision.period)}
                {decision.adjustment !== undefined && <> — {decision.adjustment}</>}
                {decision.reason !== undefined && <> — {decision.reason}</>}
              </span>
            </>
          ) : row.resolves !== undefined && row.proposal !== null ? (
            /*
              The exception's own buttons. On a conflict the two things somebody
              would do are obvious the moment they have read the finding, and
              making each of them cost a click into the card is how they get
              taken by whoever happens to be patient. Everything else is decided
              on the card, where the argument is. See `RowAlternative`.
            */
            <span className="outcome__alternatives">
              {row.resolves.map((alternative) => (
                <button
                  className="button button--quiet"
                  type="button"
                  key={alternative.label}
                  onClick={() =>
                    onDecide(
                      alternative.takes,
                      alternative.takes === 'adjust'
                        ? { adjustment: alternative.records }
                        : alternative.takes === 'reject'
                          ? { reason: alternative.records }
                          : {},
                    )
                  }
                >
                  {alternative.label}
                </button>
              ))}
            </span>
          ) : (
            /* And an ordinary row says what it is still waiting for, in words rather than in a colour. */
            <span className={`outcome__standing outcome__standing--${standing}`}>{STANDING_LABELS[standing]}</span>
          )}
        </td>
      </tr>

      {open && (
        <tr className="outcome__reasoning" id={reasoningId} data-testid={reasoningId}>
          <td colSpan={columns.length + 1}>
            {/*
              The card this environment already has, unchanged: what is proposed,
              the basis under it, where it is unsure, what would have changed its
              mind, the comparable earlier decisions, and the three things a
              person can do. It was the outcome once and it is the row's argument
              now — the table replaced the *stack* of cards, not the card.
            */}
            <SuggestionRow row={row} period={period} decision={decision} onDecide={onDecide} saidAbove={!declared} />
          </td>
        </tr>
      )}
    </>
  )
}
