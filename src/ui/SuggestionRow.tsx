import type { ResultNote, ResultRow } from '../model/actions'
import type { Decision, DecisionDetail, ProposalAction } from '../model/proposals'
import type { Period } from '../model/periods'
import { ProposalCard } from './ProposalCard'

/**
 * ONE THING AN AGENT HAS TO SAY ABOUT ONE ROW.
 *
 * Three parts, in the order of the argument: what the agent is saying, anything
 * it has to add that the row alone would not carry, and — only where there is
 * genuinely something for a person to settle — the decision, through the one
 * card this environment has.
 *
 * **The note is why this is a component rather than a paragraph.** The payload
 * of the whole Change path is a sentence like *you have just created the fourth
 * definition of default status*, and where that sentence goes decides whether
 * anybody reads it. Underneath the panel it is a footnote. Against the row that
 * caused it, dated, with the readings already in force and the reports that
 * stop reconciling, it is the finding — and it arrives before anything has been
 * built on top of it, which is the entire point of asking at intake rather than
 * in production.
 *
 * **A row without a proposal draws no buttons.** The seven-degree answer for a
 * datum is a fact about the estate; there is nothing to accept about it.
 * Offering three buttons anyway would be the environment asking for a decision
 * it has nowhere to record, which reads as busywork the first time and as
 * dishonesty the second.
 *
 * **And a row whose line is the proposal's line prints it once.** Where the
 * only thing an agent has to say about a row *is* what it proposes — the
 * approval queue is the whole of it: fourteen rows each reading *approve this
 * term into the lexicon* — the sentence came out twice, once as the row and
 * again at the top of the card two lines below. Read cold that does not look
 * like a layout that repeats itself; it looks like two proposals about the same
 * term. Decided here rather than in the declaration because it is a fact about
 * how the two are drawn together, and a declaration that had to remember not to
 * repeat itself would be fifteen chances to forget.
 */
export function SuggestionRow({
  row,
  period,
  decision,
  onDecide,
  saidAbove = false,
}: {
  row: ResultRow
  period: Period
  /** What the visitor already settled about this row, where it carries a decision at all. */
  decision: Decision | null
  onDecide: (action: ProposalAction, detail: DecisionDetail) => void
  /**
   * WHETHER THE ROW'S OWN LINE IS ALREADY ON THE SCREEN ABOVE THIS.
   *
   * The outcome is a table now, and on a block that declared no columns of its
   * own the row's single cell *is* this sentence — so drawing it again at the
   * top of the argument the row opens would print it twice, an inch apart, with
   * nothing between them to explain why. Read cold that does not look like a
   * layout repeating itself; it looks like two findings about one row.
   *
   * A prop rather than something worked out here, for the same reason the
   * repetition below is worked out here: whether the line is already above is a
   * fact about how the two are drawn together, and only the thing drawing both
   * of them knows it.
   */
  saidAbove?: boolean
}) {
  /* The card two lines below says it already; see the note at the top. */
  const alreadySaid = row.proposal !== null && row.proposal.proposes.trim() === row.says.trim()

  return (
    <section className="suggestion" data-testid={`suggestion-${row.id}`}>
      {!alreadySaid && !saidAbove && <p className="suggestion__says">{row.says}</p>}

      {row.notes.map((note, index) => (
        <Note note={note} key={`${row.id}-note-${index}`} />
      ))}

      {row.proposal !== null && (
        <ProposalCard
          proposal={row.proposal}
          decision={decision}
          period={period}
          onDecide={onDecide}
          proposesAlready={saidAbove && alreadySaid}
        />
      )}
    </section>
  )
}

function Note({ note }: { note: ResultNote }) {
  return (
    <div className={`suggestion__note suggestion__note--${note.tone}`} data-testid={`note-${note.tone}`}>
      <p className="suggestion__note-says">
        <strong>{note.says}</strong>
      </p>
      {note.detail !== undefined && <p className="suggestion__note-detail">{note.detail}</p>}

      {note.table !== undefined && (
        <table className="minitable" aria-label={note.table.caption}>
          <thead>
            <tr>
              {note.table.head.map((heading) => (
                <th scope="col" key={heading}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {note.table.rows.map((cells, index) => (
              <tr key={`row-${index}`} className={note.table!.mine === index ? 'table__row--on' : undefined}>
                {cells.map((cell, at) => (
                  <td className="table__prose" key={`cell-${at}`}>
                    {at === 0 && note.table!.mine === index ? <strong>{cell}</strong> : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {note.list !== undefined && note.list.length > 0 && (
        <ul className="change__breaks">
          {note.list.map((entry) => (
            <li key={entry.what}>
              <strong>{entry.what}</strong>
              {entry.flag !== undefined && <span className="tag tag--warn">{entry.flag}</span>}
              <span className="change__basis-where">{entry.says}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
