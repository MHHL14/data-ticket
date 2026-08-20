import { useEffect, useState, type ReactNode } from 'react'
import type {
  Action as ActionRecord,
  ActionField,
  ActionOutcome,
  ActionRun,
  SubQuestion,
} from '../model/actions'
import { capabilityById } from '../model/capabilities'
import { registerById } from '../model/registers'
import { isPeriod, periodLabel, periods, type Period } from '../model/periods'
import { periodAsked, type ViewState } from '../routes'
import { useSession } from './SessionContext'
import { AgentRun } from './AgentRun'
import { SuggestionRow } from './SuggestionRow'
import { Export } from './Export'
import type { Cell, Sheet } from './workbook'
import { toCsv } from './csv'
import { ToBuild } from './ObjectDrawer'

/**
 * THE ANATOMY OF AN ACTION, DRAWN ONCE FOR ALL FIFTEEN.
 *
 * Seven stages and an export, and nothing in this file knows which action it is
 * drawing. The question with the agents that will work on it · what you supply,
 * and only what those agents need · the button with the name of the work · the
 * agents running visibly · one result block per agent · accept, adjust or
 * reject per row · what it did to the environment, counted · and the file you
 * take away.
 *
 * **Fifteen bespoke screens is the failure mode of this component**, and the
 * defence against it is that a declaration is a vocabulary rather than a set of
 * hooks. When a cell seems to need something this cannot do, what changes is
 * `model/actions.ts` — a field kind, a note tone, a second agent — and never a
 * branch in here that knows what *derive data requirements* is. There is no
 * such branch, which is what the last test in `Action.test.tsx` exists to keep
 * true: a declaration this shell has never seen renders completely.
 *
 * **What the person supplies comes first, always.** Turned round — an agent
 * proposing and a person confirming — this would be the magical version and it
 * would be indefensible in the room it is shown in. An agent working inside
 * what somebody gave it can be argued with; one producing a list from nowhere
 * can only be believed or not.
 *
 * **The half-filled form does not travel and the answer does.** Only the
 * subject — the report that was raised, the datum that was chosen — goes into
 * the address, on the rule the rest of this environment follows: a partly typed
 * question is not a finding anybody forwards, and the answer to it is the one
 * thing they will.
 */

/** How long each agent is given to read before it reports. */
const PACE = 650

export function Action({
  action,
  view,
  onChange,
  pace = PACE,
}: {
  /** One of the fifteen, or — in a test — one this environment has never shipped. */
  action: ActionRecord & { runs: ActionRun }
  view: ViewState
  onChange: (next: ViewState) => void
  /**
   * Milliseconds between one agent reporting and the next.
   *
   * Nought means all of them at once, which is what a test wants: the sequence
   * is what a person is meant to watch, and a test waiting on it would be a
   * test measuring an animation. It is a prop rather than a constant because
   * the alternative is fake timers in nine tests to assert something that is
   * not about time at all.
   */
  pace?: number
}) {
  const { estate, raiseDemand, decide } = useSession()
  const declaration = action.runs

  const [answers, setAnswers] = useState<Record<string, string | string[]>>(() =>
    initialAnswers(declaration, view),
  )

  /**
   * THE MONTH THE WHOLE QUESTION IS ASKED AT.
   *
   * Where a declaration asks for one — Run and Prove do, Explore and Change do
   * not — it is the person's answer that decides it, and it decides it for
   * everything: the period the agents are run at, the period a decision is
   * recorded at, and the month the exported file is named for. A shell that
   * ran the agents at the month somebody picked and named the file after the
   * latest close would be one quantity expressed twice, which is the thing this
   * environment exists to argue against.
   *
   * This is a rule about a *kind of field*, not about any action: nothing here
   * knows which declaration asked. See `FieldKind` for why the kind carries it.
   */
  const asksAMonth = declaration.asks.flatMap((ask) => ask.fields).find((field) => field.kind === 'period')
  const answered = asksAMonth === undefined ? undefined : answers[asksAMonth.id]
  const period: Period =
    typeof answered === 'string' && isPeriod(answered) ? answered : periodAsked(view)

  /**
   * The run, once it has been set going.
   *
   * Resumed from the address where there is one, so that a forwarded answer is
   * an answer rather than an empty form. What cannot be resumed is what was
   * typed — see the note at the top — so a declaration puts everything its
   * agents need into the subject.
   */
  const [run, setRun] = useState<{ subject: string | null; done: number } | null>(() =>
    view.demand === undefined ? null : { subject: view.demand, done: declaration.agents.length },
  )

  /* One agent reports, then the next. Cleared on unmount, so nothing fires into a screen that has gone. */
  useEffect(() => {
    if (run === null || run.done >= declaration.agents.length) return
    const timer = setTimeout(
      () => setRun((current) => (current === null ? null : { ...current, done: current.done + 1 })),
      pace,
    )
    return () => clearTimeout(timer)
  }, [run, pace, declaration.agents.length])

  const fields = declaration.asks.flatMap((ask) => ask.fields)
  const missing = fields.filter((field) => field.required === true && isEmpty(answers[field.id]))

  const outcome: ActionOutcome =
    run === null ? {} : declaration.run({ answers, estate, period, subject: run.subject })

  /* Only the agents that have reported have a block. The rest are still reading. */
  const reported = run === null ? [] : declaration.agents.slice(0, run.done)

  function start() {
    const subject =
      declaration.commit === undefined ? null : declaration.commit(answers, { estate, raiseDemand, period })

    setRun({ subject, done: pace <= 0 ? declaration.agents.length : 0 })
    /*
      The subject and the month, both into the address, so that the answer
      forwards and a reload lands on it rather than on an empty form. The month
      only where the declaration asked for one — writing it otherwise would put
      a `period=` on a question with no month in it, which is the ambient switch
      back under another name.
    */
    onChange({
      ...view,
      demand: subject !== null && subject !== '' ? subject : view.demand,
      askedPeriod: asksAMonth === undefined ? view.askedPeriod : period,
    })
  }

  function again() {
    setRun(null)
    setAnswers(initialAnswers(declaration, view))
    onChange({ ...view, demand: undefined })
  }

  /**
   * Everything the run produced, as a file.
   *
   * Built from the outcome rather than read off the table, because a run is not
   * one table — it is one block per agent, and a file that flattened them
   * without saying which agent said what would throw away the only property
   * that makes any of this checkable.
   */
  function file(): string {
    const rows: string[][] = [
      [
        'Agent',
        'What it read',
        'Row',
        'What the agent says',
        'Confidence',
        'Where it is unsure',
        'What would have changed its mind',
        'Your decision',
      ],
    ]

    for (const agent of declaration.agents) {
      const name = capabilityById(agent.capabilityId).name
      const answer = outcome[agent.capabilityId]

      if (answer === undefined || answer.rows.length === 0) {
        rows.push([name, agent.reads, '', agent.emptyBecause, '', '', '', ''])
        continue
      }

      for (const row of answer.rows) {
        const decision = row.proposal === null ? null : estate.decisionFor(row.proposal.id)
        rows.push([
          name,
          agent.reads,
          row.id,
          [row.says, ...row.notes.map((note) => note.says)].join(' — '),
          row.proposal?.confidence.level ?? '',
          row.proposal?.openQuestion ?? '',
          row.proposal === null
            ? ''
            : `${row.proposal.wouldChange.hinges} ${row.proposal.wouldChange.otherwise}`,
          decision === null
            ? ''
            : [decision.action, decision.adjustment, decision.reason].filter((part) => part !== undefined).join(' — '),
        ])
      }
    }

    return toCsv(rows)
  }

  /**
   * THE SAME ANSWER, ONE TAB PER AGENT.
   *
   * The comma file has to flatten four agents into one table with a column
   * saying which said what, because that is all a comma file can be. The
   * workbook does not: each agent gets its own tab under its own name, with its
   * reasoning, its uncertainty and its counterfactual in their own columns —
   * which is the shape the answer actually has, and the shape somebody reads it
   * back in a fortnight.
   *
   * An agent that came back with nothing still gets its tab, saying why. That
   * is the same rule the result blocks follow on screen: an agent silently
   * missing from a file reads as an agent that was never run.
   */
  function sheets(): Sheet[] {
    return declaration.agents.map((agent) => {
      const answer = outcome[agent.capabilityId]
      const capability = capabilityById(agent.capabilityId)

      return {
        name: capability.name,
        columns: [
          'Row',
          'What the agent says',
          'What it read',
          'What it proposes',
          'Confidence',
          'On what grounds',
          'Where it is unsure',
          'What would have changed its mind',
          'Your decision',
          'On what grounds you decided',
        ],
        rows: (answer?.rows ?? []).map((row): Cell[] => {
          const decision = row.proposal === null ? null : estate.decisionFor(row.proposal.id)

          return [
            row.id,
            [row.says, ...row.notes.map((note) => note.says)].join(' — '),
            agent.reads,
            row.proposal?.proposes ?? null,
            row.proposal?.confidence.level ?? null,
            row.proposal?.confidence.because ?? null,
            row.proposal?.openQuestion ?? null,
            row.proposal === null
              ? null
              : `${row.proposal.wouldChange.hinges} ${row.proposal.wouldChange.otherwise}`,
            decision?.action ?? null,
            decision?.adjustment ?? decision?.reason ?? null,
          ]
        }),
        emptyBecause: agent.emptyBecause,
      }
    })
  }

  /* Counted only once there is something to count it against. It is the second heaviest reading here. */
  const finished = run !== null && run.done >= declaration.agents.length
  const decided = finished ? estate.whatYouDecided(period) : null
  const rowCount = declaration.agents.reduce(
    (total, agent) => total + (outcome[agent.capabilityId]?.rows.length ?? 0),
    0,
  )

  return (
    <section className="action" data-testid={`action-${action.id}`}>
      {/* ------------------------------------------- 1 · the question and who answers it */}
      <header className="action__head" data-testid="action-stage-question">
        <h1 className="list__title">{action.button}</h1>
        <hr className="list__rule" />
        <p className="action__question">“{action.question}”</p>
        <p className="list__caption">
          {declaration.agents.length} {declaration.agents.length === 1 ? 'agent' : 'agents'} will work on this —{' '}
          {declaration.agents.map((agent) => capabilityById(agent.capabilityId).name).join(' · ')}. What comes back is{' '}
          {action.returns}.
        </p>
      </header>

      {/* -------------------------------------------------------- 2 · what you supply */}
      <section className="action__supply" data-testid="action-stage-supply">
        <h2 className="action__section-title">What you supply</h2>
        <p className="action__lead">
          Only what those agents need, and all of it before any of them runs. Everything below the button was derived
          from exactly this and nothing else — which is what makes it something you can argue with rather than something
          you have to believe.
        </p>

        {declaration.asks.map((ask) => (
          <Ask
            ask={ask}
            answers={answers}
            key={ask.id}
            onSet={(fieldId, value) => setAnswers((current) => ({ ...current, [fieldId]: value }))}
            /*
              EVERY TOGGLE IS A FUNCTION OF WHAT IS THERE, NOT OF WHAT WAS RENDERED.

              A chip cannot compute its own next list from the render it was
              drawn in: two chips pressed inside one tick both start from the
              same list, so the second silently discards the first. Not a
              theoretical race — the basis offers twenty articles side by side
              and picking two quickly is the ordinary way to use it, and a
              selection that vanished would be the environment losing what
              somebody supplied on the one screen whose whole claim is that the
              answer was derived from exactly what they supplied. The session
              layer already learned this once; see `SessionContext`.
            */
            onToggle={(fieldId, option) =>
              setAnswers((current) => {
                const chosen = Array.isArray(current[fieldId]) ? (current[fieldId] as string[]) : []
                return {
                  ...current,
                  [fieldId]: chosen.includes(option) ? chosen.filter((entry) => entry !== option) : [...chosen, option],
                }
              })
            }
            /* Once the agents have run, what was supplied is shown back rather than edited under the answer. */
            settled={run !== null}
          />
        ))}
      </section>

      {/* ------------------------------------------------ 3 · the name of the work */}
      <div className="action__go" data-testid="action-stage-button">
        {run === null ? (
          <>
            <button className="button" type="button" disabled={missing.length > 0} onClick={start}>
              {action.button}
            </button>
            {missing.length > 0 && (
              <p className="action__gate" data-testid="action-gate">
                Nothing runs until the agents have what they need: {missing.map((field) => field.label).join(' · ')}.
              </p>
            )}
          </>
        ) : (
          <button className="button button--quiet" type="button" onClick={again}>
            Start again
          </button>
        )}
      </div>

      {/* ----------------------------------------------- 4 · the agents, running */}
      {run !== null && <AgentRun agents={declaration.agents} outcome={outcome} done={run.done} />}

      {/* ------------------------------- 5 and 6 · one block per agent, decided per row */}
      {reported.length > 0 && (
        <section className="action__results" data-testid="action-stage-results">
          {reported.map((agent) => {
            const capability = capabilityById(agent.capabilityId)
            const answer = outcome[agent.capabilityId]
            const rows = answer?.rows ?? []

            return (
              <section
                className="action__block"
                key={agent.capabilityId}
                data-testid={`result-block-${agent.capabilityId}`}
                aria-labelledby={`result-${agent.capabilityId}`}
              >
                <h2 className="action__block-title" id={`result-${agent.capabilityId}`}>
                  {agent.title}
                </h2>
                {/*
                  Attribution on the block rather than under the whole answer.
                  Four agents produced four different kinds of suggestion about
                  one requirement, and a page that credited "the agents" for all
                  of it would have thrown away the one property that makes any of
                  it checkable.
                */}
                <p className="action__block-by">
                  {capability.name}
                  {capability.status === 'to-build' && <ToBuild />}
                  <span className="action__block-reads">
                    Read {agent.reads} — {capability.reads.map((id) => registerById(id).name).join(' · ')}.{' '}
                    {/*
                      Said as a sentence rather than as a count with a nought in
                      it. "of which 0 do not exist today" is a double negative
                      over an empty set, and a reader has to stop and work out
                      that it means everything is there.
                    */}
                    {missingRegisters(capability.reads) === 0
                      ? 'All of those exist today.'
                      : `${missingRegisters(capability.reads)} of those ${missingRegisters(capability.reads) === 1 ? 'does' : 'do'} not exist today.`}
                  </span>
                </p>
                <p className="action__lead">{agent.lead}</p>

                {answer?.headline !== undefined && <p className="action__headline">{answer.headline}</p>}

                {rows.length === 0 ? (
                  <p className="action__empty" data-testid={`result-empty-${agent.capabilityId}`}>
                    <strong>Nothing from this one. </strong>
                    {agent.emptyBecause}
                  </p>
                ) : (
                  rows.map((row) => (
                    <SuggestionRow
                      row={row}
                      key={row.id}
                      period={period}
                      decision={row.proposal === null ? null : estate.decisionFor(row.proposal.id)}
                      onDecide={(taken, detail) => row.proposal !== null && decide(row.proposal, taken, detail, period)}
                    />
                  ))
                )}
              </section>
            )
          })}
        </section>
      )}

      {/* --------------------------------------- 7 · what it did to the environment */}
      {decided !== null && (
        <section className="action__changed" data-testid="action-stage-changed">
          <h2 className="action__section-title">What this did to the environment</h2>
          <p className="action__lead">
            Counted twice over the same period — once from the record as it shipped, once through what you decided —
            rather than remembered. A figure that moved on one screen and not on the one beside it would be the single
            contradiction this environment cannot survive.
          </p>

          {decided.moved.length === 0 ? (
            <p className="action__empty" data-testid="nothing-moved">
              <strong>Nothing has moved yet. </strong>
              The agents have answered and you have settled none of it, so every figure in the estate is where it was.
              Take a row above and this fills in.
            </p>
          ) : (
            <table className="minitable" aria-label="The figures your decisions moved">
              <thead>
                <tr>
                  <th scope="col">Figure</th>
                  <th scope="col" className="table__num">
                    Was
                  </th>
                  <th scope="col" className="table__num">
                    Now
                  </th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                {decided.moved.map((row) => (
                  <tr key={row.what}>
                    <td>{row.what}</td>
                    <td className="table__num">{row.from}</td>
                    <td className="table__num">{row.to}</td>
                    <td className="table__prose">{row.because}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* ------------------------------------- where this answer goes on to */}
      {finished && declaration.seeAlso !== undefined && (
        <section className="action__onward" data-testid="action-stage-onward">
          <h2 className="action__section-title">Where this goes on to</h2>
          <p className="action__lead">
            The same chain, entered somewhere else. Each of these is a different question about the same estate rather
            than a longer version of this one.
          </p>
          <div className="action__onward-list">
            {declaration.seeAlso.map((onward) => (
              <section className="action__onward-door" key={onward.label}>
                <h3 className="action__onward-title">{onward.label}</h3>
                <p className="action__lead">{onward.detail}</p>
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={() =>
                    onChange({
                      ...view,
                      ...(typeof onward.go === 'function' ? onward.go(run?.subject ?? null) : onward.go),
                    })
                  }
                >
                  {onward.label}
                </button>
              </section>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- 8 · export */}
      {finished && (
        <section className="action__export" data-testid="action-stage-export">
          <h2 className="action__section-title">Take it away</h2>
          <p className="action__lead">
            Every row every agent returned, with the agent that returned it, what it read, where it was unsure, what
            would have changed its mind and what you decided. As columns, or as a workbook with a tab per agent, a
            cover saying what you asked and on what grounds, and what your decisions moved. Synthetic throughout, which
            both files say.
          </p>
          <Export
            build={file}
            sheets={sheets}
            what={declaration.exportAs}
            question={action.question}
            /*
              Exactly what the person supplied, read back off the answers rather
              than described — which is what makes the cover checkable against
              the form somebody filled in rather than a summary of it.
            */
            supplied={() =>
              declaration.asks.flatMap((ask) =>
                ask.fields.map((field) => ({
                  what: `${ask.asks} · ${field.label}`,
                  detail: said(answers[field.id], field),
                })),
              )
            }
            period={period}
            rows={rowCount}
            label={`Export ${rowCount} ${rowCount === 1 ? 'row' : 'rows'} as CSV`}
          />
        </section>
      )}
    </section>
  )
}

/**
 * What was supplied, in the words the form offered rather than as its ids.
 *
 * A cover line reading `credit-risk-definitions-policy:cl-5-1` is the grounds
 * expressed as a key, which is exactly what somebody reading the file in a
 * fortnight cannot check anything against. The label the person chose from is
 * what they saw, so it is what the file says — and where the field offered no
 * list, what they typed is already the words.
 */
function said(value: string | string[] | undefined, field: ActionField): string {
  const chosen = value === undefined ? [] : Array.isArray(value) ? value : [value]
  if (chosen.length === 0 || chosen.every((entry) => entry.trim() === '')) return 'Nothing supplied.'

  const options = field.options?.() ?? []

  return chosen
    .map((entry) => {
      const option = options.find((candidate) => candidate.value === entry)
      return option === undefined ? entry : `${option.group === undefined ? '' : `${option.group} · `}${option.label}`
    })
    .join(' · ')
}

/** How many of the registers a capability reads are still to be built. */
function missingRegisters(reads: readonly string[]): number {
  return reads.filter((id) => registerById(id).status === 'to-build').length
}

/* ------------------------------------------------------------ what you supply */

function initialAnswers(declaration: ActionRun, view: ViewState): Record<string, string | string[]> {
  const answers: Record<string, string | string[]> = {}

  for (const ask of declaration.asks) {
    for (const field of ask.fields) {
      /*
        Read out of the address where the field says to. That is what makes a
        forwarded question arrive already asked — a month, a wording — without
        the shell knowing which action wanted which part of the URL.
      */
      const initial = typeof field.initial === 'function' ? field.initial(view) : field.initial
      /*
        A month box is never empty. Every other period control in this
        environment falls back to the latest close through `periodAsked`, and
        this one goes through the same function rather than composing a default
        of its own — "no month was asked for means the latest close" is settled
        in exactly one place, and a second expression of it is how a screen
        comes to date its figures a month apart from the block behind it.
      */
      answers[field.id] =
        initial ?? (field.kind === 'period' ? periodAsked(view) : field.kind === 'multi' ? [] : '')
    }
  }

  return answers
}

function isEmpty(value: string | string[] | undefined): boolean {
  if (value === undefined) return true
  return Array.isArray(value) ? value.length === 0 : value.trim() === ''
}

function Ask({
  ask,
  answers,
  onSet,
  onToggle,
  settled,
}: {
  ask: SubQuestion
  answers: Record<string, string | string[]>
  onSet: (fieldId: string, value: string | string[]) => void
  onToggle: (fieldId: string, option: string) => void
  settled: boolean
}) {
  return (
    <fieldset className="action__ask" data-testid={`action-ask-${ask.id}`} disabled={settled}>
      <legend className="action__ask-title">{ask.asks}</legend>
      <p className="action__ask-why">{ask.why}</p>

      <div className="action__fields">
        {ask.fields.map((field) => (
          <Field
            field={field}
            value={answers[field.id] ?? ''}
            key={field.id}
            onSet={(value) => onSet(field.id, value)}
            onToggle={(option) => onToggle(field.id, option)}
          />
        ))}
      </div>
    </fieldset>
  )
}

function Field({
  field,
  value,
  onSet,
  onToggle,
}: {
  field: ActionField
  value: string | string[]
  onSet: (value: string | string[]) => void
  /** Named apart from `onSet` because it must not be computed from this render's list. */
  onToggle: (option: string) => void
}) {
  const id = `field-${field.id}`
  const text = Array.isArray(value) ? '' : value
  const chosen = Array.isArray(value) ? value : []
  /*
    The help sentence is described-by rather than inside the label, and that is
    not a nicety: a label carrying its own explanation makes the accessible name
    of the box the label *and* the paragraph, so a screen reader announces forty
    words where the visible label is three.
  */
  const describedBy = field.help === undefined ? undefined : `${id}-help`

  /**
   * A multi-choice is chips rather than a list box, and the reason is the
   * regulation library: down to the article, grouped by the document it sits
   * in, all of it visible at once. A native multiple select hides everything
   * past the fourth row and needs a modifier key nobody uses — which would make
   * *selected out of a structured library* into *typed into a box* in practice.
   */
  if (field.kind === 'multi') {
    const options = field.options?.() ?? []
    const groups = [...new Set(options.map((option) => option.group ?? ''))]

    return (
      <div className="action__field action__field--wide" role="group" aria-label={field.label}>
        <span className="action__field-label">{field.label}</span>
        {field.help !== undefined && <p className="action__field-help">{field.help}</p>}

        {groups.map((group) => (
          <div className="action__group" key={group || 'ungrouped'}>
            {group !== '' && <h3 className="action__group-title">{group}</h3>}
            <div className="action__chips">
              {options
                .filter((option) => (option.group ?? '') === group)
                .map((option) => (
                  <button
                    className={chosen.includes(option.value) ? 'button' : 'button button--quiet'}
                    type="button"
                    key={option.value}
                    aria-pressed={chosen.includes(option.value)}
                    onClick={() => onToggle(option.value)}
                  >
                    {option.label}
                    {option.detail !== undefined && <span className="action__chip-detail">{option.detail}</span>}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <Labelled field={field} id={id}>
      {field.kind === 'longtext' ? (
        <textarea
          className="proposal__field"
          id={id}
          rows={3}
          value={text}
          aria-describedby={describedBy}
          placeholder={field.placeholder}
          onChange={(event) => onSet(event.target.value)}
        />
      ) : field.kind === 'choice' || field.kind === 'period' ? (
        <select
          className="arch__select"
          id={id}
          value={text}
          aria-describedby={describedBy}
          onChange={(event) => onSet(event.target.value)}
        >
          {/*
            An empty first option on anything not yet answered, so that a
            required question reads as unanswered rather than as answered with
            whatever happened to be first. A select that arrives pre-filled is
            how somebody comes to run four agents over a choice they never made.
          */}
          <option value="">{field.placeholder ?? '—'}</option>
          {optionsFor(field).map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          className="action__input"
          id={id}
          inputMode={field.kind === 'number' ? 'numeric' : undefined}
          value={text}
          aria-describedby={describedBy}
          placeholder={field.placeholder}
          onChange={(event) => onSet(event.target.value)}
        />
      )}
    </Labelled>
  )
}

/** The record's own months, where a field asks for one. Never a free-text date. */
function optionsFor(field: ActionField): { value: string; label: string }[] {
  if (field.kind === 'period') {
    return periods.map((candidate: Period) => ({ value: candidate, label: periodLabel(candidate) }))
  }
  return field.options?.() ?? []
}

function Labelled({ field, id, children }: { field: ActionField; id: string; children: ReactNode }) {
  return (
    <div className="action__field">
      <label className="action__field-label" htmlFor={id}>
        {field.label}
      </label>
      {field.help !== undefined && (
        <p className="action__field-help" id={`${id}-help`}>
          {field.help}
        </p>
      )}
      {children}
    </div>
  )
}
