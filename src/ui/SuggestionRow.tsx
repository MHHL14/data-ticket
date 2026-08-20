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
 */
export function SuggestionRow({
  row,
  period,
  decision,
  onDecide,
}: {
  row: ResultRow
  period: Period
  /** What the visitor already settled about this row, where it carries a decision at all. */
  decision: Decision | null
  onDecide: (action: ProposalAction, detail: DecisionDetail) => void
}) {
  return (
    <section className="suggestion" data-testid={`suggestion-${row.id}`}>
      <p className="suggestion__says">{row.says}</p>

      {row.notes.map((note, index) => (
        <Note note={note} key={`${row.id}-note-${index}`} />
      ))}

      {row.proposal !== null && (
        <ProposalCard proposal={row.proposal} decision={decision} period={period} onDecide={onDecide} />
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
