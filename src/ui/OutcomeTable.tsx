import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  STANDINGS,
  STANDING_LABELS,
  STANDING_TABS,
  needsNobodyOn,
  wholeRows,
  type ActionOutcome,
  type ChainAbout,
  type ResultNote,
  type RowStanding,
  type Said,
  type Silence,
  type WholeRow,
} from '../model/actions'
import { DEFAULT_WORDING, type DecisionDetail, type ProposalAction } from '../model/proposals'
import { periodLabel, type Period } from '../model/periods'
import { useSession } from './SessionContext'
import { SuggestionRow } from './SuggestionRow'

/**
 * THE WHOLE JUDGEMENT ON ONE ROW, AT THE SIZE THESE LISTS ACTUALLY REACH.
 *
 * Always a table, never cards. A stack of cards is a good way to show four
 * suggestions and an unusable way to show a thousand, and a thousand is the
 * real number: the requirement register behind one mid-sized return runs to
 * four figures, and nobody settles four figures of anything one card at a time.
 * So the shape here is chosen for the worst case rather than for the demo —
 * **at 1,204 rows nothing about this screen changes** — and everything below
 * follows from that one sentence.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * ONE TABLE PER CHAIN, NOT ONE PER AGENT
 * ─────────────────────────────────────────────────────────────────────────
 *
 * §7 asks for *term · basis · critical · quality · availability · decision* per
 * row, at a glance and without clicking. Those five dimensions are the findings
 * of four different agents — so a table per agent answers a different question
 * from the one asked: it shows one agent's reading of everything instead of
 * everything about one requirement, and a reader has to hold four tables in
 * their head to judge a single row.
 *
 * The cost of getting that wrong was the sentence at the top. **The deciding is
 * at the front of a chain and the knowing is at the back**: the intake proposes
 * six requirements, and two agents later two of them turn out to create a
 * fourth reading of a term already in force. A bulk accept on the first block
 * sweeps those in; on the last block, where everything is known, there is
 * nothing left to accept, because an availability answer is a fact about the
 * estate rather than a proposal. One table per chain dissolves that — the
 * criterion can name all three of §7's clauses because all three are in the
 * row, and the accept is on the row rather than on a block.
 *
 * So this draws **one table over as many blocks as it is given**. One block is
 * the ordinary case for the fifteen actions that predate the chains, and it is
 * not a second shape: a solo run is a chain of one, and its table is this table
 * with a single group of columns.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND THE PARTS THAT ARE THERE BECAUSE OF THE VOLUME
 * ─────────────────────────────────────────────────────────────────────────
 *
 * - **Counters above the table**, so a person knows *before they start* how
 *   many of the thousand are actually theirs. Four out of 1,204 is a morning;
 *   the same four discovered by scrolling is a fortnight.
 * - **A sentence at the top that settles the rest**, naming the criterion those
 *   rows meet and taking exactly them. See `ActionRun.bulk` for why the
 *   criterion is declared on the chain and the count never is.
 * - **The sort**, which puts what costs something to ignore at the top and what
 *   costs nothing at the bottom, on the *worst* thing any agent said about a
 *   row. See `RowStanding` for the order and the reason for it.
 * - **The argument behind a click**, because prose in a table is a card wearing
 *   a table's markup. What opens is one card per agent that had something to
 *   say, with the basis, the uncertainty, the counterfactual and the comparable
 *   earlier decisions on each.
 *
 * **Nothing here knows which action it is drawing**, on the rule the whole
 * action shell is built on. Which tabs are meaningful, what the columns are
 * called, what a row is about, why a set of rows needs nobody and what resolves
 * an exception are all read off the declaration. When a real outcome seems to
 * need a branch in this file, what is wrong is the declaration — see
 * `model/actions.ts`.
 *
 * **It is not virtualised, and that is measured rather than assumed.** Twelve
 * hundred of these rows were rendered against the real `tokens.css` and
 * `app.css` at 1,280 by 860 — the floor this environment states — inside the
 * shell and the scroll port they sit in on the real screen. The document's
 * scroll width came back equal to its client width, with the argument open on
 * the widest row, and no element on the page overflowed horizontally at all.
 *
 * What makes that hold rather than happen to hold is `table-layout: fixed` with
 * a width of 100%: the table is exactly as wide as what contains it, and the
 * columns divide that between them. So the width is a function of *how many
 * columns the blocks declared* and of nothing a row brings with it — not the
 * length of a cell, not the number of rows, and not the font, which matters
 * because the licensed face is not installed everywhere this is opened. The
 * property is pinned in the tests directly, because a future row carrying a
 * paragraph is exactly what would take it away.
 */

/** How a tab is identified in the address of its own strip. Two tables on one screen must not collide. */
function tabId(table: string, which: RowStanding | 'all'): string {
  return `outcome-${table}-tab-${which}`
}

/**
 * WHY A COLUMN IS EMPTY ON A ROW, IN THE FEWEST WORDS THAT ARE STILL A CLAIM.
 *
 * Four different things happened, and drawn as a blank cell they read as one:
 * the environment had nothing. The most important of the four is the first —
 * *what you turn down does not reach the agents after this one* is the whole of
 * what deciding between agents means, and a rejected row whose later columns
 * merely go blank shows the decision being filed rather than taking effect.
 *
 * Said in the second person where a person did it and in the third where the
 * chain did, because that distinction is the finding: you turned this down, and
 * the agent never ran.
 *
 * Exported so the file can say the same thing the cell says. A workbook has no
 * cell that spans four columns, so the export writes this into each of the
 * block's columns instead — but it writes *this*, out of one map, because a
 * second wording of *you turned this down* is a second claim about what
 * happened to a row.
 */
export const SILENCE: Record<Silence, string> = {
  'turned-down': 'You turned this down',
  'stood-down': 'It did not run',
  'not-handed-on': 'Not handed to it',
  'nothing-to-say': 'Nothing about this one',
}

/** One block of columns in the table: whose it is, what they are called, and where its answer is filed. */
export interface OutcomeBlock {
  /** The key its answer is filed under — a capability id, or a counted block's own id. */
  key: string
  /** Whose columns these are, as the screen names them. Drawn over the group where there is more than one. */
  by: ReactNode
  /** What its single column is called where it declared none of its own. */
  says: string
  /** Which earlier blocks it takes its work from. See `ActionAgent.takesFrom`; it is what tells one silence from another. */
  takesFrom?: readonly string[]
  /** The columns it fills in a chain's table, where it declared them with the agent rather than with the answer. */
  columns?: readonly string[]
}

export function OutcomeTable({
  id,
  blocks,
  outcome,
  about,
  bulk,
  label,
  period,
}: {
  /** The table, for the ids inside it. The chain's own id, or the single block's. */
  id: string
  /**
   * The blocks whose columns this table draws, in the order they are declared.
   *
   * More than one is a chain; exactly one is one of the fifteen. Nothing here
   * asks which — the difference between them is how many groups of columns
   * there are, and both are drawn the same way.
   */
  blocks: readonly OutcomeBlock[]
  outcome: ActionOutcome
  /**
   * What one row is about, where the answer is a chain's: the column that names
   * the thing, and what one of them is called.
   *
   * Absent on the fifteen, and then the first column the block declared is the
   * one that names its rows — which is what every declaration written before
   * there was a chain already does.
   */
  about?: ChainAbout
  /** The criterion the rows that need nobody meet, in the chain's own words. See `ActionRun.bulk`. */
  bulk?: string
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
   * in it. One at a time because the argument is long — and longer now that a
   * row opens every agent's reasoning about it, which is exactly why two open
   * rows would put the table back into the stack of cards it replaced.
   */
  const [open, setOpen] = useState<string | null>(null)

  const strip = useRef<HTMLDivElement>(null)

  /**
   * EVERY THING THE CHAIN IS ABOUT, WITH EVERY AGENT'S FINDING ON IT, COUNTED
   * ONCE.
   *
   * Counted here rather than at each of the four places that ask — the tab
   * counters, the sort, the bulk set and the cell at the end of the row — for
   * the reason this environment counts anything once: four walks over the same
   * rows are four chances for the counter above the table to disagree with the
   * table. And the answer depends on what the visitor has decided, so it cannot
   * be memoised on the rows alone.
   */
  const judged = wholeRows(blocks, outcome, (proposalId) => estate.decisionFor(proposalId))

  /**
   * The columns each block fills, and whether they are its own.
   *
   * A chain declares them with the agent, so an agent that stood down still has
   * its column; one of the fifteen declares them with the answer, so a block
   * with nothing to say draws its single column holding the line it would have
   * said. Where a block declared none at all, its one column is what the agent
   * says — and on a table with no chain over it, that column is also the one
   * that names the row.
   */
  const groups = blocks.map((block) => {
    const declared = block.columns ?? outcome[block.key]?.columns
    const columns = declared ?? [block.says]

    return {
      block,
      /* Where the chain names the thing itself, every declared column is a finding. Where it does not, the first one is the name. */
      columns: about === undefined ? columns.slice(1) : columns,
      /* What the row's own name is drawn from, on a table with no chain over it. */
      named: about === undefined ? columns[0]! : null,
      declared: declared !== undefined,
      answer: outcome[block.key],
    }
  })

  /**
   * The tabs this table draws: the ones its blocks declared, plus any its rows
   * actually reached. The union rather than either alone — a declared tab
   * standing at nought says the question was asked and the answer was none, and
   * a standing a declaration forgot to name would otherwise leave its rows
   * countable nowhere. See `AgentAnswer.tabs`.
   */
  const applicable = STANDINGS.filter(
    (standing) =>
      blocks.some((block) => (outcome[block.key]?.tabs ?? []).includes(standing)) ||
      judged.some((entry) => entry.standing === standing),
  )

  /*
    One tab is not a choice. A table whose rows are all of one kind draws itself
    and nothing above it, because a strip reading "All 40 · Ready 40" is two
    controls that do the same thing.
  */
  const filterable = applicable.length > 1
  const active = filterable ? chosen : 'all'

  const order: (RowStanding | 'all')[] = ['all', ...applicable]

  /* Stable, so that inside one standing the rows keep the order the chain made them in. */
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
   * Which rows those are is `needsNobodyOn` and is not written here, because
   * the guard over the declarations counts the same set: a chain may only claim
   * a criterion over rows every one of its agents saw and none of them objected
   * to. Two expressions of one membership would eventually let the screen sweep
   * a row the guard had cleared on other terms. See `bulkFaults`.
   */
  const swept = visible.filter(needsNobodyOn)
  /*
    Two, not one. A "bulk" of a single row is a longer way to open that row —
    and the sentence is written as a plural predicate by the declaration, so at
    one it would not even read.
  */
  const offersBulk = bulk !== undefined && swept.length > 1

  /* The name of the thing, then every group's findings, then what you decided. */
  const span = 1 + groups.reduce((total, group) => total + group.columns.length, 0) + 1
  const panelId = `outcome-${id}-panel`
  /* Two header rows only where there is more than one agent to attribute a column to. */
  const attributed = groups.length > 1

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
    <table className={`table outcome__table${attributed ? ' outcome__table--joined' : ''}`} aria-label={label}>
      <thead>
        {attributed && (
          /*
            WHOSE COLUMNS THESE ARE, OVER THE COLUMNS THEMSELVES.

            Four agents produced four different kinds of finding about one
            requirement, and a table that ran them together without saying which
            said what would throw away the one property that makes any of it
            checkable. The blocks each carried their own heading when they were
            four tables; joined into one, the heading becomes the group.

            What each of them *found* is not here. It was, and a counted
            sentence inside a header cell two columns wide came out one word to
            a line and four inches deep, pushing the table it was describing off
            the bottom of the screen. It is over the table instead, at the width
            a sentence needs.
          */
          <tr className="outcome__by">
            <th scope="col" rowSpan={2}>
              {about?.column ?? groups[0]?.named}
            </th>
            {groups.map((group) => (
              <th scope="colgroup" colSpan={group.columns.length} key={`by-${group.block.key}`}>
                <span className="outcome__by-name">{group.block.by}</span>
              </th>
            ))}
            <th scope="col" rowSpan={2}>
              Decision
            </th>
          </tr>
        )}
        <tr>
          {!attributed && <th scope="col">{about?.column ?? groups[0]?.named}</th>}
          {groups.flatMap((group) =>
            group.columns.map((column, at) => (
              <th scope="col" key={`column-${group.block.key}-${at}`}>
                {column}
              </th>
            )),
          )}
          {/*
            Drawn by the shell rather than declared, because it is the same
            column on every outcome in the environment: either what you settled,
            or what this row is still waiting for. A declaration that had to
            remember to ask for it would be fifteen chances to leave it off.
          */}
          {!attributed && <th scope="col">Decision</th>}
        </tr>
      </thead>
      <tbody>
        {offersBulk && (
          <tr className="outcome__bulk" data-testid={`outcome-bulk-${id}`}>
            <td colSpan={span}>
              <p className="outcome__bulk-says">
                <strong>
                  {swept.length} rows {bulk}.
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
                  for (const entry of swept) {
                    for (const said of entry.said) {
                      if (said.row?.proposal != null && said.decision === null) {
                        decide(said.row.proposal, 'accept', {}, period)
                      }
                    }
                  }
                }}
              >
                Accept all {swept.length}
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
              key={entry.about}
              whole={entry}
              groups={groups}
              names={about}
              span={span}
              period={period}
              open={open === entry.about}
              onOpen={() => setOpen((current) => (current === entry.about ? null : entry.about))}
              onDecide={(said, taken, detail) =>
                said.row?.proposal != null && decide(said.row.proposal, taken, detail, period)
              }
            />
          ))
        )}
      </tbody>
    </table>
  )

  /**
   * WHAT EACH AGENT FOUND, OVER THE TABLE ITS FINDINGS ARE IN.
   *
   * The counted sentence each block used to carry over its own rows — *3 are
   * usable tomorrow, 2 need a decision and 1 needs a delivery agreement,
   * counted over Mainbank and ICS on the prudential perimeter*. Joining four
   * tables into one does not make those four sentences untrue, and the tally
   * they are counted from is the one figure this project has got wrong before.
   * So they survive the join, attributed, at the width a sentence needs rather
   * than inside a header cell two columns wide.
   *
   * And an agent that stood down says that here instead, in the same place, for
   * the same reason: it is what that agent has to report about this run.
   */
  const found = groups.filter(
    (group) => group.answer?.waiting !== undefined || group.answer?.headline !== undefined,
  )

  const summary = groups.length > 1 && found.length > 0 && (
    <dl className="outcome__found">
      {found.map((group) => (
        <div className="outcome__found-line" key={`found-${group.block.key}`}>
          <dt>{group.block.by}</dt>
          <dd
            data-testid={
              group.answer?.waiting === undefined ? undefined : `outcome-waiting-${group.block.key}`
            }
          >
            {group.answer?.waiting ?? group.answer?.headline}
          </dd>
        </div>
      ))}
    </dl>
  )

  if (!filterable) {
    return (
      <div className="outcome">
        {summary}
        {table}
      </div>
    )
  }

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
        {summary}
        {table}
      </div>
    </div>
  )
}

/* ========================================================================= */
/*  ONE ROW                                                                  */
/* ========================================================================= */

/** One block's columns in the table, resolved once above rather than per row. */
interface Group {
  block: OutcomeBlock
  columns: readonly string[]
  named: string | null
  declared: boolean
  answer: { rows: readonly unknown[] } | undefined
}

function Row({
  whole,
  groups,
  names,
  span,
  period,
  open,
  onOpen,
  onDecide,
}: {
  whole: WholeRow
  groups: readonly Group[]
  /** How the thing this row is about is named, where a chain names it. */
  names: ChainAbout | undefined
  span: number
  period: Period
  open: boolean
  onOpen: () => void
  onDecide: (said: Said, taken: ProposalAction, detail: DecisionDetail) => void
}) {
  const reasoningId = `outcome-reasoning-${whole.about}`

  /**
   * WHAT THE ROW IS CALLED, WHICH THE CHAIN KNOWS AND A BLOCK ON ITS OWN DOES
   * NOT.
   *
   * A chain names the thing out of the estate's own registers, once, because
   * four agents answering about one requirement would otherwise print its name
   * four times across one row. One of the fifteen has no chain over it, so the
   * first column its block declared is the name — which is what every
   * declaration written before there was a chain already does.
   */
  const first = whole.said.find((said) => said.row !== null)
  const name =
    names !== undefined ? names.name(whole.about)
    : groups[0]?.declared === true ? (first?.row?.cells?.[0] ?? '')
    : (first?.row?.says ?? '')

  /* Every finding any agent attached to this row, because a note is the thing a reader must not scroll past. */
  const notes: readonly { note: ResultNote; key: string }[] = whole.said.flatMap((said) =>
    (said.row?.notes ?? []).map((note, at) => ({ note, key: `${said.key}-${at}` })),
  )

  const decided = whole.said.filter((said) => said.decision !== null)
  const exceptions = whole.said.filter(
    (said) => said.decision === null && said.row?.resolves !== undefined && said.row.proposal !== null,
  )

  return (
    <>
      <tr data-testid={`outcome-row-${whole.about}`} data-row-standing={whole.standing}>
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
            {name}
          </button>

          {/*
            THE FINDING IN THE ROW, THE REASONING BEHIND IT.

            A note's own line — *you have just created the fourth definition of
            default status* — is the finding, and a finding that costs a click
            is a finding most of a thousand-row list never delivers. What is
            behind the click is the argument under it: since when, whose reading,
            and which reports stop reconciling.

            Drawn only while the row is shut, because open it is repeated
            verbatim below inside the note itself — and a layout that says the
            same sentence twice, two inches apart, does not read as a layout
            repeating itself. It reads as two findings.
          */}
          {!open &&
            notes.map(({ note, key }) => (
              <span className={`outcome__flag outcome__flag--${note.tone}`} key={`${whole.about}-flag-${key}`}>
                {note.says}
              </span>
            ))}
        </td>

        {whole.said.map((said, at) => {
          const group = groups[at]!

          /*
            AND WHERE THERE IS NOTHING, WHY THERE IS NOTHING.

            One cell across the agent's columns rather than its cells left
            blank. A rejected row's later columns are the handover rule taking
            effect — see `Silence` — and three blanks in a row say that the
            environment had nothing, which is the opposite of what happened.
          */
          if (group.columns.length === 0) return null

          if (said.row === null) {
            return (
              <td
                className="outcome__silent"
                colSpan={group.columns.length}
                data-silence={said.silence}
                key={`silent-${said.key}`}
              >
                {SILENCE[said.silence ?? 'nothing-to-say']}
              </td>
            )
          }

          /*
            The cells are read against the columns rather than off the row, so a
            row carrying more of them than the block declared cannot add a
            column of its own halfway down a thousand — which is what would put
            this table over the right-hand edge of a 1,280-wide screen and take
            the page with it.

            Offset by one where the block's own first column is the name of the
            row rather than a finding, which is every declaration written before
            there was a chain to name it.
          */
          return group.columns.map((_, index) => (
            <td className="table__prose" key={`cell-${said.key}-${index}`}>
              {said.row!.cells?.[names === undefined ? index + 1 : index] ?? ''}
            </td>
          ))
        })}

        <td data-testid={`outcome-decision-${whole.about}`}>
          {/*
            WHAT YOU SETTLED, WHAT IS STILL YOURS TO SETTLE, OR WHAT THE ROW IS
            WAITING FOR — AND MORE THAN ONE OF THEM WHERE MORE THAN ONE IS TRUE.

            One decision column, fed by the whole row, and a joined row can
            carry a proposal from more than one agent: a term to approve and an
            amendment to put on a desk are two things about one datum. So each
            of them shows what it is, rather than the first of them standing for
            the rest.

            A decided proposal shows what was decided and not the buttons again.
            Left up, a second click would silently overwrite the first, and a
            visitor coming back to a table of a thousand would have no way of
            telling the rows they had settled from the rows they had not.
          */}
          {decided.map((said) => (
            <span className="outcome__decided" key={`decided-${said.key}`}>
              <strong>{(said.row?.proposal?.wording ?? DEFAULT_WORDING).decided[said.decision!.action]}</strong>
              <span className="table__sub">
                {periodLabel(said.decision!.period)}
                {said.decision!.adjustment !== undefined && <> — {said.decision!.adjustment}</>}
                {said.decision!.reason !== undefined && <> — {said.decision!.reason}</>}
              </span>
            </span>
          ))}

          {/*
            The exception's own buttons. On a conflict the two things somebody
            would do are obvious the moment they have read the finding, and
            making each of them cost a click into the card is how they get taken
            by whoever happens to be patient. Everything else is decided on the
            card, where the argument is. See `RowAlternative`.
          */}
          {exceptions.length > 0 && (
            <span className="outcome__alternatives">
              {exceptions.flatMap((said) =>
                (said.row?.resolves ?? []).map((alternative) => (
                  <button
                    className="button button--quiet"
                    type="button"
                    key={`${said.key}-${alternative.label}`}
                    onClick={() =>
                      onDecide(
                        said,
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
                )),
              )}
            </span>
          )}

          {/* And an ordinary row says what it is still waiting for, in words rather than in a colour. */}
          {decided.length === 0 && exceptions.length === 0 && (
            <span className={`outcome__standing outcome__standing--${whole.standing}`}>
              {STANDING_LABELS[whole.standing]}
            </span>
          )}
        </td>
      </tr>

      {open && (
        <tr className="outcome__reasoning" id={reasoningId} data-testid={reasoningId}>
          <td colSpan={span}>
            {/*
              The card this environment already has, unchanged, once per agent
              that had something to say about this row: what is proposed, the
              basis under it, where it is unsure, what would have changed its
              mind, the comparable earlier decisions, and the three things a
              person can do. It was the outcome once and it is the row's
              argument now — the table replaced the *stack* of cards, not the
              card.
            */}
            {whole.said.map((said, at) =>
              said.row === null ? null : (
                <div className="outcome__argument" key={`argument-${said.key}`}>
                  {groups.length > 1 && <p className="outcome__argument-by">{groups[at]!.block.by}</p>}
                  <SuggestionRow
                    row={said.row}
                    period={period}
                    decision={said.decision}
                    onDecide={(taken, detail) => onDecide(said, taken, detail)}
                    /*
                      The row's own line is above only where it is the cell that
                      names the row, which is the block-on-its-own case. In a
                      chain the first column is the thing's name out of the
                      estate, so every agent's sentence is still worth printing.
                    */
                    saidAbove={names === undefined && groups[at]!.declared === false}
                  />
                </div>
              ),
            )}
          </td>
        </tr>
      )}
    </>
  )
}
