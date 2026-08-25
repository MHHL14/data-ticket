import { useEffect, useState, type ReactNode } from 'react'
import type {
  Action as ActionRecord,
  ActionField,
  ActionOutcome,
  ActionRun,
  AgentAnswer,
  SubQuestion,
} from '../model/actions'
import { capabilityById } from '../model/capabilities'
import { AgentName } from './icons'
import { registerById } from '../model/registers'
import { isPeriod, periodLabel, periods, type Period } from '../model/periods'
import { asksAPeriod, periodAsked, type ViewState } from '../routes'
import { useSession } from './SessionContext'
import { AgentRun } from './AgentRun'
import { OutcomeTable } from './OutcomeTable'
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
 * agents running visibly · one result block per agent, and one per half of the
 * work no agent was selected for · accept, adjust or reject per row · what it
 * did to the environment, counted · and the file you take away.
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

/**
 * WHAT A BLOCK WITH NO AGENT BEHIND IT IS ATTRIBUTED TO, ON THE SCREEN AND IN
 * THE FILE.
 *
 * One phrase in one place, because it is said everywhere the answer is
 * expressed: in the sentence naming who will work on the question, under the
 * block itself, in the *Agent* column of the comma file, and in the basis
 * column of the workbook. Four expressions of it would be four chances for one
 * of them to soften into something a reader could mistake for an agent — and
 * the whole reason this block exists is that the count of what the owners
 * selected has to feel a capability being dropped.
 *
 * It is the shell's own words rather than a declaration's, deliberately. What a
 * declaration supplies is *why* nobody is behind its block; that nobody is
 * behind it is true of every such block by construction, and a claim true by
 * construction should not be retyped fifteen times.
 */
const NOBODY = 'nothing on the selected list'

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
   * Where a declaration asks for one, it is the person's answer that decides
   * it, and it decides it for everything: the period the agents are run at, the
   * period a decision is recorded at, and the month the exported file is named
   * for. A shell that ran the agents at the month somebody picked and named the
   * file after the latest close would be one quantity expressed twice, which is
   * the thing this environment exists to argue against.
   *
   * This is a rule about a *kind of field*, not about any action: nothing here
   * knows which declaration asked. See `FieldKind` for why the kind carries it.
   *
   * The comment here used to say that Run and Prove ask a month and Explore and
   * Change do not, which is the spec's rule and not what the declarations do:
   * *Propose the golden source* asks one, because an amendment runs from a
   * month and the record has to be read at the month the amendment would start.
   * The rule the spec was reaching for holds — no screen carries an ambient
   * month — and a Change action that genuinely has a month in its question may
   * ask for it. What it may not do is ask for it silently, so that field says
   * in its own words that it decides both.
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

  /**
   * EVERY BLOCK THIS ANSWER DRAWS, AND WHAT EACH ONE IS ATTRIBUTED TO.
   *
   * The agents first, in the order they were declared, and then the halves of
   * the work no agent was selected for — see `ActionCounted` for why an action
   * is allowed to have one at all. Assembled once rather than at each of the
   * four places that walk it: the screen, the comma file, the workbook, and the
   * count of rows on the export button. Four walks over two lists is four
   * chances for the file to contain one block fewer than the screen, and a
   * block that is drawn and then missing from the export does not read as an
   * oversight — it reads as something somebody took out.
   */
  const counted = declaration.counted ?? []
  const resultBlocks = [
    ...declaration.agents.map((agent) => ({
      key: agent.capabilityId,
      tab: capabilityById(agent.capabilityId).name,
      by: capabilityById(agent.capabilityId).name,
      says: 'What the agent says',
      reads: agent.reads,
      emptyBecause: agent.emptyBecause,
    })),
    ...counted.map((block) => ({
      key: block.id,
      /*
        Named for the block rather than for whoever produced it, because nobody
        did. A workbook has no line under a tab to carry the attribution the
        screen puts under the heading, so the basis column carries it instead —
        a tab that looked like an agent's is the contradiction this whole split
        exists to remove, and the workbook is the artefact that leaves the room.
      */
      tab: block.title,
      by: NOBODY,
      says: 'What is counted here',
      reads: `${block.reads} — read by ${NOBODY}`,
      emptyBecause: block.emptyBecause,
    })),
  ]

  /**
   * The assembled description of one block, by the key its answer is filed
   * under. The two lists above already hold it — this only saves the two places
   * that draw a table from rebuilding half of it, and keeps *what the single
   * column is called* one decision rather than three.
   */
  function blockOf(key: string) {
    return resultBlocks.find((block) => block.key === key)!
  }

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

    for (const block of resultBlocks) {
      const answer = outcome[block.key]

      if (answer === undefined || answer.rows.length === 0) {
        rows.push([block.by, block.reads, '', block.emptyBecause, '', '', '', ''])
        continue
      }

      for (const row of answer.rows) {
        const decision = row.proposal === null ? null : estate.decisionFor(row.proposal.id)
        rows.push([
          block.by,
          block.reads,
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
   * workbook does not: each block gets its own tab under its own name, with its
   * reasoning, its uncertainty and its counterfactual in their own columns —
   * which is the shape the answer actually has, and the shape somebody reads it
   * back in a fortnight.
   *
   * A block that came back with nothing still gets its tab, saying why. That is
   * the same rule the result blocks follow on screen: an agent silently missing
   * from a file reads as an agent that was never run, and a half of the work
   * nobody was selected for silently missing from it reads as a half nobody has
   * to account for.
   */
  function sheets(): Sheet[] {
    return resultBlocks.map((block) => {
      const answer = outcome[block.key]

      return {
        name: block.tab,
        columns: [
          'Row',
          block.says,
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
            block.reads,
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
        emptyBecause: block.emptyBecause,
      }
    })
  }

  /**
   * The rows of one block, whoever produced them — as a table, always.
   *
   * One expression of it, because a block with no agent behind it draws rows in
   * exactly the same way one with an agent does — the difference between them
   * is the attribution above the rows and nothing about the rows themselves. A
   * second copy here would be the first place the two quietly diverged.
   *
   * A table and never a stack of cards, at any size. The temptation is to draw
   * four suggestions as four cards and reach for the table only when the list
   * gets long, and it is the wrong instinct twice over: the shape somebody
   * learns on the demo is the shape they have to use on the real register, and
   * a screen with two layouts has one of them nobody has rehearsed. See
   * `OutcomeTable`, which is where everything about the volume lives.
   */
  function drawRows(block: { key: string; tab: string; says: string }, answer: AgentAnswer) {
    return (
      <OutcomeTable
        id={block.key}
        answer={answer}
        saysColumn={block.says}
        label={block.tab}
        period={period}
      />
    )
  }

  /* Counted only once there is something to count it against. It is the second heaviest reading here. */
  const finished = run !== null && run.done >= declaration.agents.length
  const decided = finished ? estate.whatYouDecided(period) : null
  const rowCount = resultBlocks.reduce((total, block) => total + (outcome[block.key]?.rows.length ?? 0), 0)
  /**
   * Whether anything this answer came back with is the visitor's to settle.
   *
   * Nine of the fifteen return nothing but readings — a seven-degree answer, a
   * step in a chain, a draft amendment the estate holds no proposal for — and
   * on those there is no row to accept, adjust or reject. What that changes is
   * one sentence, below: an environment that says *take a row above* where
   * there is no takeable row has told somebody to do something it has given
   * them no way to do.
   *
   * Asked of every block rather than of the agents' alone, so that the sentence
   * is a fact about what is drawn rather than about who drew it. A block with
   * nobody behind it will not carry a proposal — nothing proposed it — and this
   * reads it out of the rows instead of resting on that.
   */
  const decidable = resultBlocks.some((block) =>
    (outcome[block.key]?.rows ?? []).some((row) => row.proposal !== null),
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
          {/*
            THE NAMES ONE BY ONE RATHER THAN JOINED INTO A STRING.

            This was a `.join(' · ')`, and on the two actions that run a single
            agent the joined string was that agent's name — marked or unmarked
            depending on how many agents the action happened to have, which is
            the one thing a mark may never depend on. Each name is its own now,
            and each carries the robot, so this line and the run below it name
            the same things the same way.
          */}
          {declaration.agents.map((agent, index) => (
            <span key={agent.capabilityId}>
              {index > 0 && <span aria-hidden="true"> · </span>}
              <AgentName capabilityId={agent.capabilityId} />
            </span>
          ))}
          . What comes back is {action.returns}
          {/*
            AND WHERE THE QUESTION HAS NO MONTH IN IT, THE ANSWER SAYS WHICH
            CLOSE IT WAS COUNTED AT.

            Run and Prove ask a month and draw the control that asks it, so the
            month is on the screen and in the sentence a reader hears when they
            read the control aloud. Explore and Change ask none — what *is* is
            not a question about a month — and every figure they come back with
            is still counted at the latest close. Until now those screens named
            it nowhere: the only month on them came from the first-visit note
            above, which is to say a reader who had dismissed it once, or who
            came back tomorrow, was left to work out which close a figure
            belonged to from a control that is not there. The rule in
            `routes.ts` has always said such a screen names the close in its own
            sentence; this is that sentence.
          */}
          {asksAPeriod(view) ? '.' : `, as at ${periodLabel(periodAsked(view))}.`}
          {/*
            AND WHERE PART OF IT HAS NOBODY BEHIND IT, THAT IS SAID HERE RATHER
            THAN DISCOVERED HALFWAY DOWN.

            This line names the agents and then says what comes back, and on an
            action with an unattributed half those two sentences quietly
            disagree: one agent is named and both halves of the answer arrive.
            A reader who takes the first sentence as the provenance of the
            second has been misled by the layout rather than by any claim, which
            is the harder kind to correct further down the page.
          */}
          {counted.length > 0 &&
            ` ${counted.length === 1 ? 'Part of that is' : `${counted.length} parts of that are`} counted here and answered by ${NOBODY}.`}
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
      {(reported.length > 0 || (finished && counted.length > 0)) && (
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
                  <AgentName capabilityId={agent.capabilityId} />
                  {capability.status === 'to-build' && <ToBuild />}
                  <span className="action__block-reads">
                    {/*
                      EACH REGISTER SAYS FOR ITSELF WHETHER IT IS THERE.

                      The list was seven names and the sentence under it said
                      "1 of those does not exist today", which is a count a
                      reader cannot check against the thing it is counting —
                      seven names, one of them missing, and nothing to say
                      which. On the screen whose entire claim is that the
                      working is shown, an unattributable count is the worst
                      possible shape for it. The mark is words rather than
                      colour, on the rule `TO BUILD` follows everywhere else.
                    */}
                    Read {agent.reads} —{' '}
                    {capability.reads
                      .map((id) => {
                        const register = registerById(id)
                        return register.status === 'to-build' ? `${register.name} (to build)` : register.name
                      })
                      .join(' · ')}
                    .{' '}
                    {/*
                      And then said as a sentence rather than as a count with a
                      nought in it. "of which 0 do not exist today" is a double
                      negative over an empty set, and a reader has to stop and
                      work out that it means everything is there.
                    */}
                    {missingRegisters(capability.reads) === 0
                      ? 'All of those exist today.'
                      : `${missingRegisters(capability.reads)} of those ${missingRegisters(capability.reads) === 1 ? 'does' : 'do'} not exist today.`}
                  </span>
                </p>
                <p className="action__lead">{agent.lead}</p>

                {answer?.headline !== undefined && <p className="action__headline">{answer.headline}</p>}

                {rows.length === 0 || answer === undefined ? (
                  <p className="action__empty" data-testid={`result-empty-${agent.capabilityId}`}>
                    <strong>Nothing from this one. </strong>
                    {agent.emptyBecause}
                  </p>
                ) : (
                  drawRows(blockOf(agent.capabilityId), answer)
                )}
              </section>
            )
          })}

          {/*
            AND THE HALVES OF THE WORK NO AGENT WAS SELECTED FOR.

            Same shape, same rows, same file — and no name on them. An action
            can have two halves where only one was bought, and the tempting move
            is to draw both under the surviving agent's name on an argument that
            reads well. `ActionCounted` sets out why that argument loses: a
            question handed to whichever survivor sits nearest makes the count
            of declared places say that dropping a capability cost nothing,
            which is the one thing that count exists to show.

            Drawn after every agent has reported rather than beside them,
            because none of this was produced by anybody. There is no moment at
            which it arrives, so it arrives when the answer is whole — and it is
            absent from the run above for the same reason. A block sliding into
            a sequence about who read what would be attribution by layout.
          */}
          {finished &&
            counted.map((block) => {
              const answer = outcome[block.id]
              const rows = answer?.rows ?? []

              return (
                <section
                  className="action__block"
                  key={block.id}
                  data-testid={`result-counted-${block.id}`}
                  aria-labelledby={`result-${block.id}`}
                >
                  <h2 className="action__block-title" id={`result-${block.id}`}>
                    {block.title}
                  </h2>
                  <p className="action__block-by action__block-by--nobody">
                    No agent
                    <span className="action__block-reads">
                      Read {block.reads}. No register is listed under that, because no capability in the catalogue is
                      reading one for it.
                    </span>
                  </p>
                  <p className="action__lead">{block.lead}</p>
                  <p className="action__lead">{block.unanswered}</p>
                  {/*
                    The claim itself, in the words the four screens outside the
                    actions already use, and drawn by the shell rather than
                    supplied by the declaration — it is true of every block here
                    by construction, and a claim true by construction should not
                    be retyped once per action to be got slightly wrong once.
                  */}
                  <p className="callout__requires" data-testid={`result-unanswered-${block.id}`}>
                    Requires · {NOBODY}
                  </p>

                  {answer?.headline !== undefined && <p className="action__headline">{answer.headline}</p>}

                  {rows.length === 0 || answer === undefined ? (
                    <p className="action__empty" data-testid={`result-empty-${block.id}`}>
                      <strong>Nothing counted here. </strong>
                      {block.emptyBecause}
                    </p>
                  ) : (
                    drawRows(blockOf(block.id), answer)
                  )}
                </section>
              )
            })}
        </section>
      )}

      {/* --------------------------------------- 7 · what your decisions have moved */}
      {decided !== null && (
        <section className="action__changed" data-testid="action-stage-changed">
          {/*
            NAMED FOR WHAT IT COUNTS, WHICH IS THE SESSION AND NOT THIS ANSWER.

            It read "What this did to the environment", and `whatYouDecided`
            counts every decision taken anywhere in the session — so an action
            that decided nothing still printed a table of movement under a
            heading claiming it had caused it. Read cold on the build chain,
            which has no decision on it at all, it says the chain moved a figure
            it never touched. The panel is worth keeping and its heading was the
            part that was wrong: the whole argument here is that one quantity is
            expressed once, and a heading that mis-attributes it is that
            argument being lost on its own screen.
          */}
          <h2 className="action__section-title">What your decisions have moved</h2>
          <p className="action__lead">
            Counted twice over the same period — once from the record as it shipped, once through what you decided —
            rather than remembered. A figure that moved on one screen and not on the one beside it would be the single
            contradiction this environment cannot survive. It counts every decision you have taken in this session,
            whichever action you took it in, because the estate does not have one arithmetic per screen.
          </p>

          {decided.moved.length === 0 ? (
            /*
              AND IT MAY NOT ASK FOR A DECISION THIS ANSWER HAS NOWHERE TO PUT.

              This said "take a row above and this fills in" on every action.
              Nine of the fifteen return rows that report rather than propose —
              a seven-degree answer, a step in a chain, a draft amendment the
              estate holds no proposal for — and on those there is no row above
              to take. An environment that tells somebody to do a thing it has
              not given them any way to do reads as broken the first time and as
              careless the second, and it is the one instruction on the screen
              that a reader will actually try to follow.
            */
            <p className="action__empty" data-testid="nothing-moved">
              {decidable ? (
                <>
                  <strong>Nothing has moved yet. </strong>
                  The agents have answered and you have settled none of it, so every figure in the estate is where it
                  was. Take a row above and this fills in.
                </>
              ) : (
                <>
                  <strong>There is nothing here to settle. </strong>
                  Every row this answer came back with is a reading of the record rather than a proposal, so none of
                  them carries a decision and this answer moves no figure. It fills in from decisions taken anywhere
                  else in this session.
                </>
              )}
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
            Every row every agent returned — whichever tab you are looking at — with the agent that returned it, what
            it read, where it was unsure, what would have changed its mind and what you decided. As columns, or as a
            workbook with a tab per agent, a cover saying what you asked and on what grounds, and what your decisions
            moved. Synthetic throughout, which both files say.
            {/*
              The file has to admit the same gap the screen does. A block drawn
              here and missing from the export reads as something somebody took
              out; a block in the export under a tab that looks like an agent's
              is worse, because the file is the thing that leaves the room and
              gets quoted without the screen beside it.
            */}
            {counted.length > 0 &&
              ` The rows nobody is behind are in both files as well, attributed to ${NOBODY} rather than to an agent.`}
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
