import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type {
  ActionField,
  ActionKnows,
  ActionOutcome,
  ActionRun,
  AgentAnswer,
  Runnable,
  SubQuestion,
} from '../model/actions'
import { STANDING_LABELS, wholeRows, type WholeRow } from '../model/actions'
import { DEFAULT_WORDING } from '../model/proposals'
import {
  labelOf,
  missingRequired,
  mustBeSupplied,
  optionsFor as choicesFor,
  type Answers,
  type Field,
  type FieldValue,
} from '../model/fields'
import { capabilityById } from '../model/capabilities'
import { AgentName, SituationName } from './icons'
import { WithinASituation } from './AgentInfo'
import { isPeriod, periodLabel, periods, type Period } from '../model/periods'
import { asksAPeriod, periodAsked, type ViewState } from '../routes'
import { useSession } from './SessionContext'
import { AgentRun } from './AgentRun'
import { OutcomeTable, SILENCE } from './OutcomeTable'
import { Export } from './Export'
import { typed, type Cell, type Sheet } from './workbook'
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
  /**
   * One of the fifteen actions, one of the eight situations, or — in a test —
   * one this environment has never shipped. What the shell takes is what it
   * draws: a question, a name for the work, the agents, and what comes back.
   */
  action: Runnable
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
   * THE BLOCK THAT ARRIVES ANSWERED, AND WHICH THE AGENTS ACTUALLY READ.
   *
   * *What only you know* — the perimeter, the framework the amounts are
   * measured on, the derogations, the lines this bank has drawn. Registered
   * once and pre-filled everywhere they recur, which is the whole argument for
   * having registered them: an environment that asked for the consolidation
   * basis again in the second situation would have made the first registration
   * worthless.
   *
   * Held here rather than written back to the register as somebody types, and
   * that is the honest boundary rather than a shortcut. What the bank
   * registered is data; what a visitor corrects for one run is an answer to
   * this question. `Session.bankProfile` is where a correction that should
   * outlive the run belongs, and the screen that registers it is not this one.
   */
  const [known, setKnown] = useState<Answers>(() => declaration.knows?.prefill(estate.bankProfile()) ?? {})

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
  /*
    Both halves of the gate, in the order they are asked. The questions this
    action puts are checked against what was typed; the registered facts are
    checked through the field model, which knows that an empty perimeter and a
    perimeter nobody filled in are the same unanswered question.
  */
  const missing: { id: string; label: string }[] = [
    ...fields.filter((field) => field.required === true && isEmpty(answers[field.id])),
    ...missingRequired(declaration.knows?.fields ?? [], known),
  ]

  const outcome: ActionOutcome =
    run === null ? {} : declaration.run({ answers, known, estate, period, subject: run.subject })

  /*
    Only the agents that have taken their turn have a block — and an agent that
    stood down has none at all, whatever turn it is. A panel under an agent
    that did not run would be an answer attributed to something that never
    read anything, which is the one attribution this environment cannot afford.
  */
  const reported =
    run === null
      ? []
      : declaration.agents
          .slice(0, run.done)
          .filter((agent) => outcome[agent.capabilityId]?.waiting === undefined)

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
      /* What a chain's table needs to draw this agent's columns and to tell one kind of silence from another. */
      columns: agent.columns,
      takesFrom: agent.takesFrom,
      /*
        AND AN AGENT THAT STOOD DOWN SAYS THAT, RATHER THAN SAYING IT FOUND
        NOTHING.

        The two are different claims and the file is where the difference gets
        lost: *nothing came back* reads as an agent that looked, and an agent
        that never ran because the one before it answered everything at home is
        the finding this chain exists to make. The screen leaves it out of the
        results entirely; the export cannot, because a tab missing from a
        workbook reads as something somebody took out.
      */
      emptyBecause: outcome[agent.capabilityId]?.waiting ?? agent.emptyBecause,
    })),
    ...counted.map((block) => ({
      key: block.id,
      columns: undefined,
      takesFrom: undefined,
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

  /**
   * EVERY THING THIS CHAIN IS ABOUT, WITH EVERY AGENT'S FINDING ON IT — OR
   * NOTHING, WHERE THE ANSWER IS NOT ONE TABLE.
   *
   * The same join `OutcomeTable` performs, over the same blocks, and it is here
   * because two things outside that table need its answer: the count on the
   * export control, and the file behind it. Those two were counting the outcome
   * instead — three data through three agents came back as *Export 9 rows*
   * over a screen showing three — and a control that misstates what it is about
   * to hand somebody is the same defect as a tile that disagrees with the queue
   * beneath it.
   *
   * Counted at render like everything else here, and empty before the run,
   * because the outcome is empty before the run.
   */
  const joined =
    declaration.about === undefined
      ? []
      : wholeRows(
          declaration.agents.map((agent) => blockOf(agent.capabilityId)),
          outcome,
          (proposalId) => estate.decisionFor(proposalId),
        )

  function start() {
    const subject =
      declaration.commit === undefined ? null : declaration.commit(answers, { estate, raiseDemand, period })

    setRun({ subject, done: pace <= 0 ? declaration.agents.length : 0 })
    /*
      The subject and the month, both into the view, so that the answer forwards
      rather than being left behind on a door out of this run. The month only
      where the declaration asked for one — writing it otherwise would put a
      `period=` on a question with no month in it, which is the ambient switch
      back under another name.

      **Into the view, and only sometimes into the address.** This said *into
      the address, so that … a reload lands on it rather than on an empty
      form*, and outside Run and Prove that is not true: `asksAPeriod` in
      `routes.ts` decides what gets serialised, and it answers false for a
      situation and for a solo run, so `period=` is never written for either.
      The month survives a click through a door, because the view object is
      carried; it does not survive a reload or a pasted link. Making it survive
      those means teaching `routes.ts` which declarations ask a month, which it
      cannot see today — named in `docs/WHAT-A-STRANGER-NOTICED.md` rather than
      half-done here.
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
    /* Back to what the bank registered, which is where the block started. */
    setKnown(declaration.knows?.prefill(estate.bankProfile()) ?? {})
    onChange({ ...view, demand: undefined })
  }

  /**
   * THE TABLE THE CHAIN DRAWS, AS COLUMNS — AND NULL WHERE THERE IS NO SUCH
   * TABLE TO DRAW.
   *
   * The outcome became one table per chain: a row is a requirement, and four
   * agents fill four groups of columns across it. The export did not follow. It
   * went on writing one block per agent, which was right when a block *was* a
   * table and is now the one shape on the screen the file cannot reproduce —
   * somebody exports the joined table they have spent twenty minutes reading
   * and gets the same requirement three times over under three agents' names.
   *
   * So this is the table, read the same way `OutcomeTable` reads it: the same
   * join, off the same `wholeRows`, over the same blocks in the same order,
   * with the same columns and the same rule about whose columns they are. Not a
   * second reading of the rows — a second reading is how the file and the
   * screen come to hold different numbers of rows, which is the failure `csv.ts`
   * refuses by reading the DOM.
   *
   * **The agents, and not the blocks nobody is behind.** A block with no agent
   * behind it draws its own table under the chain's rather than columns inside
   * it, because it has no columns in the chain's declaration — so it is not in
   * this table on the screen and it is not in this table in the file. Its rows
   * are not lost: they keep a sheet of their own in the workbook, under the
   * name of the block and attributed to nobody. `situations.test.ts` holds the
   * other half of that, which is that no chain may declare one until the table
   * can draw it.
   */
  function joinedTable(): { columns: string[]; rows: string[][] } | null {
    const about = declaration.about
    if (about === undefined) return null

    const blocks = declaration.agents.map((agent) => blockOf(agent.capabilityId))
    const groups = blocks.map((block) => ({
      block,
      columns: block.columns ?? outcome[block.key]?.columns ?? [block.says],
    }))

    return {
      columns: [
        about.column,
        ...groups.flatMap((group) =>
          /*
            Attributed, and only where there is somebody to distinguish. A sheet
            has no second header row to put the agent's name over a group of
            columns, so the name goes into the column heading itself — a column
            nobody can attribute is a finding nobody can check. At one agent
            there is nothing to attribute and the prefix would be its name in
            front of every heading.
          */
          group.columns.map((column) => (groups.length > 1 ? `${group.block.by} · ${column}` : column)),
        ),
        'Decision',
      ],
      rows: joined.map((whole) => [
        about.name(whole.about),
        ...whole.said.flatMap((said, at) => {
          const group = groups[at]!

          /*
            AND WHERE A BLOCK SAID NOTHING, WHY IT SAID NOTHING — IN EVERY ONE OF
            ITS COLUMNS.

            On screen this is one cell across the group. A sheet has no such
            cell, and the alternative is blanks: a reader filtering the design
            column for what it found would silently lose every row a rejection
            stood the agent down on, which is the opposite of what happened. The
            repetition is the honest reading of a colspan in a spreadsheet.
          */
          if (said.row === null) return group.columns.map(() => SILENCE[said.silence ?? 'nothing-to-say'])

          return group.columns.map((_column, index) => said.row!.cells?.[index] ?? '')
        }),
        decidedOn(whole),
      ]),
    }
  }

  /**
   * What the last column says: what was settled, or what the row is still
   * waiting for. The same two readings the screen draws in that cell, off the
   * same wording the proposal carries, because a file that called an acceptance
   * something else from what the screen called it would be two vocabularies for
   * one act.
   */
  function decidedOn(whole: WholeRow): string {
    const decided = whole.said.filter((said) => said.decision !== null)
    if (decided.length === 0) return STANDING_LABELS[whole.standing]

    return decided
      .map((said) =>
        [
          (said.row?.proposal?.wording ?? DEFAULT_WORDING).decided[said.decision!.action],
          periodLabel(said.decision!.period),
          said.decision!.adjustment,
          said.decision!.reason,
        ]
          .filter((part): part is string => part !== undefined && part !== '')
          .join(' — '),
      )
      .join(' · ')
  }

  /**
   * THE TABLES THE ROWS NAMED, EACH GATHERED INTO A SHEET OF ITS OWN.
   *
   * §8 divides the eight in two: at five the export is a copy of the screen, and
   * at *reconcile*, *validate* and *establish* **the export is the thing the
   * process exists for**. What those three produce is a bridge with a residual,
   * a pack with an issue register in it, and a chain as an ordered list of steps
   * — and every one of them lives today as a table inside a row, drawn when
   * somebody opens that row. Forty-five bridges opened one at a time are not a
   * bridge. The same forty-five under each other, with the term in front of each
   * line, are.
   *
   * One rule and no branch that knows which action it is drawing: a table that
   * names its population is carried out whole. A table that does not is the
   * argument behind one row and stays there — which is every other table in the
   * environment, and is why this does not turn every readings-in-force panel
   * into a tab nobody asked for. See `ResultNote`.
   */
  function namedTables(): Sheet[] {
    const naming = declaration.about?.column ?? 'Row'
    const gathered = new Map<string, { columns: string[]; rows: Cell[][] }>()

    for (const block of resultBlocks) {
      for (const row of outcome[block.key]?.rows ?? []) {
        for (const note of row.notes) {
          const table = note.table
          if (table?.of === undefined) continue

          const sheet = gathered.get(table.of) ?? { columns: [naming, ...table.head], rows: [] }
          const about = row.about ?? row.id
          /*
            The thing each line is about, in front of every line of it. Without
            it a sheet of forty-five bridges is forty-five bridges run together
            into one, and nothing in the file says where one ends.
          */
          const named = declaration.about === undefined ? about : declaration.about.name(about)

          sheet.rows.push(...table.rows.map((line): Cell[] => [named, ...line.map(typed)]))
          gathered.set(table.of, sheet)
        }
      }
    }

    return [...gathered].map(([name, sheet]) => ({
      name,
      columns: sheet.columns,
      rows: sheet.rows,
      /*
        Unreachable as the declarations stand — a table with no lines in it is
        not declared at all — and it is here because a tab with a header and
        nothing under it is the one thing a workbook may never hold, and the
        next declaration to name a population will not remember that.
      */
      emptyBecause: 'Every row that would be here came back with nothing to put in it.',
    }))
  }

  /**
   * Everything the run produced, as a file.
   *
   * Built from the outcome rather than read off the table, because a run is not
   * one table — it is one block per agent, and a file that flattened them
   * without saying which agent said what would throw away the only property
   * that makes any of this checkable.
   *
   * **Unless it genuinely is one table**, which is what a chain's answer is. Then
   * the file is that table, because a paste into somebody's own model is a paste
   * of the thing they were reading. The grounds, the uncertainty and the
   * counterfactual a joined row has no room for are in the workbook, one sheet
   * per agent, where §8 puts them.
   */
  function file(): string {
    const table = joinedTable()
    if (table !== null) return toCsv([table.columns, ...table.rows])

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
   * THE WORKBOOK, IN THE ORDER SOMEBODY READS IT.
   *
   * The table as it is drawn, then the tables the rows named, then each block's
   * own working — which is the order the argument goes in. On a chain the first
   * of those is the answer and the rest is how it was reached; on the fifteen
   * there is no such table and the file opens on the first block, exactly as it
   * always has. The cover, the decisions and what changed are wrapped round all
   * of it by `Export`, because they are on every workbook this environment
   * produces rather than on the ones that came out of an action.
   */
  function sheets(): Sheet[] {
    const table = joinedTable()

    return [
      /*
        The table as it is drawn first, because on a chain that is the answer —
        the sheets after it are how one agent argued and how one row was argued
        about. On the fifteen there is no such table and the file opens on the
        first agent, exactly as it always has.
      */
      ...(table === null
        ? []
        : [
            {
              /*
                Named for what it holds rather than for the column that names its
                rows. `Every ${'{'}about.column{'}'}` read well at *Every Term* and
                came out *Every The check* on the chain whose rows are checks — a
                tab name that depends on the grammar of a column heading is a tab
                name that will eventually be wrong. What a row is about is the
                first column's own heading, which is where it belongs.
              */
              name: 'Every row',
              columns: table.columns,
              rows: table.rows.map((row) => row.map(typed)),
              emptyBecause: 'Nothing came back, so there is no table to draw.',
            },
          ]),
      ...namedTables(),
      ...perAgentSheets(),
    ]
  }

  /**
   * THE SAME ANSWER, ONE TAB PER AGENT.
   *
   * The comma file has to flatten four agents into one table, because that is
   * all a comma file can be. The workbook does not: each block gets its own tab
   * under its own name, with its reasoning, its uncertainty and its
   * counterfactual in their own columns — which is the shape the answer
   * actually has, the shape §8 asks for, and the shape somebody reads it back
   * in a fortnight. The joined table above cannot carry any of those three; a
   * row that spans four agents has no room for four counterfactuals.
   *
   * A block that came back with nothing still gets its tab, saying why. That is
   * the same rule the result blocks follow on screen: an agent silently missing
   * from a file reads as an agent that was never run, and a half of the work
   * nobody was selected for silently missing from it reads as a half nobody has
   * to account for.
   */
  function perAgentSheets(): Sheet[] {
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
        blocks={[{ key: block.key, by: block.tab, says: block.says }]}
        outcome={outcome}
        bulk={answer.bulk}
        label={block.tab}
        period={period}
      />
    )
  }

  /* Counted only once there is something to count it against. It is the second heaviest reading here. */
  const finished = run !== null && run.done >= declaration.agents.length
  const decided = finished ? estate.whatYouDecided(period) : null
  /*
    What the file will carry, which is what the control says it will carry. On a
    chain that is whole rows — the things the table is about — and on the fifteen
    it is every block's rows, because there the file is every block's rows.
  */
  const rowCount =
    declaration.about === undefined
      ? resultBlocks.reduce((total, block) => total + (outcome[block.key]?.rows.length ?? 0), 0)
      : joined.length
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

  /**
   * THE NAME OF THE WORK, AND WHERE THE WORK IS A SITUATION, ITS STAR.
   *
   * Drawn twice — once as the heading, once on the button that sets it going —
   * because §2 gives both of them the same words: the name of the work, never
   * *Run*. And where those words are a situation's title they are a situation
   * standing on the screen, so they carry the mark on the rule that holds
   * everywhere else without exception. `SituationName` is the only way a title
   * reaches a screen as a thing, which is what stops this being a rule somebody
   * has to remember; `icons.test.tsx` walks all eight of these screens and
   * would fail for the button alone.
   */
  const nameOfTheWork =
    action.situationId === undefined ? action.button : <SituationName situationId={action.situationId} />

  return (
    /*
      THE SITUATION THIS IS, PUBLISHED ONCE — AND STILL NOT WHICH SITUATION.

      Every agent named on this screen carries an ⓘ, and one of the six headings
      behind it differs by chain: what an agent hands on, which is whichever
      agents in *this* chain declare that they take from it. The panel therefore
      has to know which situation it was opened inside, and the alternative to
      publishing it here is threading it from this component through the lead
      list, the progress rows and every result block into `AgentName` — putting
      a situation into the signature of the one component every catalogue name
      in this environment comes through.

      `action.situationId` is what this shell has always been told: it exists so
      that a situation's title carries its star, and it says *which kind of thing
      is being drawn*, never which one. Handing it on adds no branch. There is
      still nothing in here that knows a set-up from a reconciliation, and on the
      fifteen actions that are not situations it publishes nothing, which is the
      honest answer for them.
    */
    <WithinASituation situationId={action.situationId}>
      <section className="action" data-testid={`action-${action.id}`}>
        {/* ------------------------------------------- 1 · the question and who answers it */}
        <header className="action__head" data-testid="action-stage-question">
          {/*
            THE NAME OF THE WORK, AND WHERE THE WORK IS A SITUATION, ITS STAR.

            A situation's title is a situation standing on a screen wherever it
            occurs, and the heading of its own screen is the most conspicuous
            place it occurs — so it carries the mark, on the rule that holds
            everywhere else without exception. `SituationName` is the only way a
            title reaches a screen as a thing, which is what stops this from
            being a rule somebody has to remember.
          */}
          <h1 className="list__title">{nameOfTheWork}</h1>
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
          {/*
            AND NOTHING UNDER THAT HEADING SAYING WHAT SUPPLYING IS.

            A lead stood here explaining that only what the agents need is asked
            for and that everything below the button was derived from exactly
            this. Both halves are true and neither is legible from a paragraph a
            reader meets before they have seen a single field — the first is shown
            by the form being short, the second by every derived row naming what
            put it there. See `Action.test.tsx` on cutting elements rather than
            words: this screen carried eleven hundred of them before its own
            button, and the six hundred that were the screen describing itself are
            the six hundred that went.
          */}

          {/*
            THE FORTY PER CENT NO SUPERVISORY PACKAGE CONTAINS, ASKED FIRST.

            It used to be asked last, which put the strongest argument in the
            whole demonstration two and a half screens below the question it
            belongs to — under five sub-questions and twenty-two policy chips, in
            a place no single frame could hold together with the chain. Asking it
            first is also the truer order: this is the block that arrives
            answered, so a reader meets what the bank has already registered about
            itself and only then says what they want. Nothing else about the two
            halves changes; what a person supplies still comes before any agent
            runs, which is the rule that actually matters.
          */}
          {declaration.knows !== undefined && (
            <Known
              knows={declaration.knows}
              answers={known}
              settled={run !== null}
              onSet={(fieldId, value) => setKnown((current) => ({ ...current, [fieldId]: value }))}
            />
          )}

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
                {nameOfTheWork}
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

        {/* ------------------------------- 5 and 6 · the answer as a table, decided per row */}
        {(reported.length > 0 || (finished && counted.length > 0)) && (
          <section className="action__results" data-testid="action-stage-results">
            {/*
              ONE TABLE FOR THE CHAIN, NOT ONE PER AGENT.

              §7 asks for the whole judgement per row — term · basis · critical ·
              quality · availability · decision, at a glance and without clicking
              — and those are the findings of four different agents about one
              requirement. Four tables answer a different question: each shows one
              agent's reading of everything, and a person judging a single row has
              to hold all four in their head.

              The branch is on what the declaration *says*, never on which action
              this is. A run that names what its rows are about is a chain and
              draws one table; one that does not is a set of blocks and draws one
              each. Nothing here knows which of the two it is looking at beyond
              that, which is the rule this whole component is built on.

              Drawn when the chain has finished rather than as each agent reports.
              A table whose columns arrived one group at a time would be a layout
              moving under a reader's hands, and what a person watches while the
              agents work is the run above — which is where the sequence, the
              handovers and the conditions already are.
            */}
            {declaration.about !== undefined && finished && (
              <section
                className="action__block"
                data-testid={`result-chain-${action.id}`}
                aria-labelledby={`result-chain-title-${action.id}`}
              >
                <h2 className="action__block-title" id={`result-chain-title-${action.id}`}>
                  What came back
                </h2>

                {rowCount === 0 ? (
                  <>
                    <p className="action__empty" data-testid={`result-empty-${action.id}`}>
                      <strong>Nothing came back. </strong>
                      {declaration.agents[0]?.emptyBecause}
                    </p>
                    {/*
                      AND WHAT THE FIRST AGENT COUNTED, WHERE COMING BACK WITH
                      NOTHING IS ITSELF THE FINDING.

                      *Both sides name the same report, so every term ties by
                      construction.* That is the one comparison the reconciliation
                      chain cannot make, and it is the answer rather than a
                      failure to produce one — counted, and about this run rather
                      than about the chain in general, which is what the line
                      above it is. It used to be drawn over the empty block; with
                      the blocks joined into one table it would have gone with
                      them, which would be the environment losing its own refusal.
                    */}
                    {outcome[declaration.agents[0]?.capabilityId ?? '']?.headline !== undefined && (
                      <p className="action__headline">
                        {outcome[declaration.agents[0]!.capabilityId]!.headline}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    {/*
                      AND THE ONE AGENT'S COUNTED SENTENCE, WHERE THERE IS ONLY
                      ONE AGENT.

                      A chain of several says what each of its agents found in
                      the table itself, above the rows, with the name of the
                      agent in front of each line — see `OutcomeTable`, which
                      draws that list only where there is more than one name to
                      attribute anything to. At one agent it draws nothing, and
                      the reasoning is sound about the *name*: an attribution
                      over the only agent on the screen repeats the only name
                      there is.

                      It is not sound about the sentence. That line is the
                      summary of the whole answer, counted off the same rows the
                      table draws, and on a run of one agent it is the only
                      sentence between the question and a table of rows. So it
                      is drawn here instead, in the same place and the same
                      shape the fifteen actions draw theirs, and the count
                      decides it — nothing here knows which run it is drawing.
                    */}
                    {declaration.agents.length === 1 &&
                      outcome[declaration.agents[0]!.capabilityId]?.headline !== undefined && (
                        <p className="action__headline" data-testid={`result-says-${action.id}`}>
                          {outcome[declaration.agents[0]!.capabilityId]!.headline}
                        </p>
                      )}
                    <OutcomeTable
                    id={action.id}
                    /*
                      The same list the file and the workbook walk, with the name
                      over each group of columns marked — because a column nobody
                      can attribute is a finding nobody can check, and the group
                      heading is the one place in a joined table where the
                      attribution can be said. A second list assembled here would
                      be the first place the screen and the file quietly came to
                      hold a different number of blocks.
                    */
                    blocks={declaration.agents.map((agent) => ({
                      ...blockOf(agent.capabilityId),
                      by: <AgentName capabilityId={agent.capabilityId} />,
                    }))}
                    outcome={outcome}
                    about={declaration.about}
                    bulk={declaration.bulk}
                    label={action.button}
                    period={period}
                    />
                  </>
                )}
              </section>
            )}

            {declaration.about === undefined &&
              reported.map((agent) => {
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
                      ATTRIBUTION ON THE BLOCK RATHER THAN UNDER THE WHOLE ANSWER.

                      Four agents produced four different kinds of suggestion about
                      one requirement, and a page that credited "the agents" for all
                      of it would have thrown away the one property that makes any
                      of it checkable.

                      THE NAME AND THE MARK, AND NOT THE REGISTERS AGAIN.

                      This line used to name every register the capability reads and
                      then count how many of them are still to be built — three
                      dense lines, once per block, four times down one page, over
                      lists that mostly repeat because agents in one chain read
                      overlapping records. A reader learns to skip a paragraph that
                      looks the same each time, and that paragraph held the only
                      admission on the screen. It is said once now, under the agents
                      doing the reading; see `AgentRun`. What each agent read in its
                      own words is on its own row of the run, which is where a
                      reader watching it work is already looking.
                    */}
                    <p className="action__block-by">
                      <AgentName capabilityId={agent.capabilityId} />
                      {capability.status === 'to-build' && <ToBuild />}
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
            {/*
              AND NOT A PARAGRAPH SAYING HOW THE TABLE UNDER IT IS COUNTED.

              Sixty-eight words stood here explaining that the figures are counted
              twice over the same period rather than remembered, and that they
              count every decision taken anywhere in the session. The first half
              is a property of the code that a reader cannot check from a sentence
              claiming it; the second is visible the moment somebody decides
              something on one screen and sees it here on another. Both are still
              said where they can be checked — the workbook's cover carries the
              first, because a file leaves the room without the screen beside it,
              and the empty state below carries the second.
            */}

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
            {/* Every door under this heading already says where it goes. */}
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
            {/*
              AND NOT AN INVENTORY OF THE COLUMNS BEFORE THE TWO BUTTONS.

              Seventy words described what is in the file — every row, every
              agent, what it read, where it was unsure, what would have changed
              its mind — to a reader standing in front of the two controls that
              produce it, one of which counts the rows in its own label. The file
              is the description of the file.

              What survives is the two things a reader cannot see from the
              buttons. The file is not what the open tab is showing — it is every
              row, and a reader who filtered to three and exported twenty-four
              would find that out from the file rather than from the screen. And a
              block nobody is behind is in there too, under a name that is not an
              agent's: the same gap the screen admits, in the artefact that leaves
              the room without the screen beside it.
            */}
            <p className="action__lead">
              Every row, whichever tab you are looking at.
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
    </WithinASituation>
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
 *
 * Exported so that the one answer nobody can read off the screen can still be
 * pinned. Everything else this produces is visible in the form it came from; a
 * file's cover line is composed here and appears only inside a workbook a test
 * would have to download to open.
 */
export function said(value: string | string[] | undefined, field: ActionField): string {
  const chosen = value === undefined ? [] : Array.isArray(value) ? value : [value]
  if (chosen.length === 0 || chosen.every((entry) => entry.trim() === '')) return 'Nothing supplied.'

  /*
    A file says what it was called and how much of it there was. The contents
    are the one answer on these forms that is somebody else's document, and
    pasting a spreadsheet into the cover of an export would bury the question,
    the basis and the perimeter under it.
  */
  if (field.kind === 'file') {
    const [fileName = '', contents = ''] = chosen
    const lines = contents.split(/\r?\n/).filter((line) => line.trim() !== '').length
    return `${fileName} — ${lines} ${lines === 1 ? 'line' : 'lines'}`
  }

  const options = field.options?.() ?? []

  return chosen
    .map((entry) => {
      const option = options.find((candidate) => candidate.value === entry)
      return option === undefined ? entry : `${option.group === undefined ? '' : `${option.group} · `}${option.label}`
    })
    .join(' · ')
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
        initial ??
        (field.kind === 'period' ? periodAsked(view) : field.kind === 'multi' || field.kind === 'file' ? [] : '')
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
      {/*
        AND NOT A PARAGRAPH UNDER IT SAYING WHAT THE QUESTION IS FOR.

        `ask.why` is still declared, and it still earns its keep: it is what a
        panel describing the form would say, and it is what somebody writing a
        new declaration reads to work out whether their sub-question is one
        question or two. What it is not is something a person filling the form
        in needs between the legend and the first box. Six of them stood on the
        longest of these screens and they were a fifth of everything a reader
        had to get past before the button.
      */}

      {/*
        AND ONE LINE THAT IS NOT THAT.

        `ask.costs` is the exception the rule above proves. It is on three of
        the blocks in this environment — the three ways §4 gives of stating a
        demand — and what it says is that they are not equal: this one gives
        every requirement a clause, this one matches your list and invents
        nothing, this one produces candidates with no citation at all. A reader
        who skips it fills the form in wrongly rather than slowly, which is the
        only thing that earns a sentence a place between a legend and a box.
      */}
      {ask.costs !== undefined && <p className="action__ask-costs">{ask.costs}</p>}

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

/* ------------------------------------------------------- what only you know */

/**
 * THE EIGHT FACTS NO SUPERVISORY PACKAGE CONTAINS, PRE-FILLED AND CHANGEABLE.
 *
 * A technical reporting package fills about sixty per cent of a requirement
 * dossier and can never contain a fact about *this* bank. This block is the
 * other forty per cent, and the design calls it the best argument in the whole
 * demonstration: the machine does the part nobody enjoys and puts the part that
 * needs judgement squarely on the table, with the reason it is being asked
 * printed beside it.
 *
 * **Which fields appear is computed, never listed.** A situation names its
 * agents; a field names its readers; the block is the intersection. Setting up
 * a new use case asks all eight, establishing lineage asks two, and nothing in
 * this component or in any declaration keeps a table of which is which.
 *
 * **The asterisk is not `required`.** §2.1 gives it one meaning — *required
 * before the agents can start* — against *everything else is pre-filled from
 * what this bank already registered, and changeable*. A field that arrives
 * answered is in the second half of that sentence whatever the gate says about
 * it, and marking it would print six asterisks on the one block the design
 * describes as the part you do not have to fill in. So the mark is asked of the
 * field **and the answers together**, through `mustBeSupplied`: clear the
 * perimeter and the asterisk comes back with the gate, which is the moment it
 * means something.
 */
function Known({
  knows,
  answers,
  settled,
  onSet,
}: {
  knows: ActionKnows
  answers: Answers
  settled: boolean
  onSet: (fieldId: string, value: FieldValue) => void
}) {
  return (
    <fieldset className="action__ask action__ask--known" data-testid="action-known" disabled={settled}>
      <legend className="action__ask-title">What only you know</legend>
      {/*
        §2.1'S OWN LINE, AND NOTHING ELSE.

        A sentence saying what the block is stood here first — *facts about this
        bank that no supervisory package contains* — and the heading above it
        says that by being there. What survives is the one line the design asks
        for, because it is the only thing on this block a reader cannot work out
        by looking: what the mark means, and that everything without one arrived
        answered.
      */}
      <p className="action__ask-why">
        Registered once, pre-filled here, and changeable. A <span className="action__star">*</span> marks what still
        has to be supplied before the agents can start.
      </p>

      <div className="action__fields">
        {knows.fields.map((field) => (
          <KnownField
            field={field}
            value={answers[field.id]}
            key={field.id}
            asterisk={mustBeSupplied(field, answers)}
            onSet={(value) => onSet(field.id, value)}
          />
        ))}
      </div>
    </fieldset>
  )
}

/**
 * One registered fact, drawn by its kind.
 *
 * Seven of the nine kinds the field model declares are drawn here, which is
 * every kind the eight facts and the chains that read them actually use. The
 * two that are not — a cascading framework picker and an upload — belong to the
 * three ways of stating a demand and to the eight situations' own field lists,
 * which are Task 6's and Tasks 10 to 12's. A control drawn for them now would
 * have to be guessed at and then rewritten, and a stub that accepted a value
 * nothing read would be worse than the honest absence.
 */
function KnownField({
  field,
  value,
  asterisk,
  onSet,
}: {
  field: Field
  value: FieldValue | undefined
  asterisk: boolean
  onSet: (value: FieldValue) => void
}) {
  const id = `known-${field.id}`
  const options = choicesFor(field)
  const chosen = value !== undefined && value.kind === 'choices' ? value.options : []

  const label = (
    <>
      {field.label}
      {asterisk && (
        <span className="action__star" data-testid={`must-supply-${field.id}`}>
          {' '}
          *
        </span>
      )}
    </>
  )

  /**
   * WHAT ANSWERING IT WRONGLY COSTS — AND ON SIX OF THE EIGHT, NOTHING AT ALL.
   *
   * Every registered fact used to carry the reason an agent could not work
   * without it, which put eight paragraphs on the one block the design
   * describes as the part you do **not** have to fill in. The reason is still
   * declared and still held to a standard — `problemsWith` fails a fact with no
   * reason on it, or with a reason that runs to two sentences — and that is the
   * right place for it: a fact about the field, wherever fields are described.
   *
   * The warning is a different kind of sentence and it stays. Declaring more
   * precision than you hold manufactures failures; a criticality rating no
   * formula produces is a judgement somebody has to defend. Those are prices,
   * not commentary, and a reader who skips one uses the screen wrongly — which
   * is exactly the test everything else here failed.
   */
  const cost =
    field.warning === undefined ? null : (
      <p className="action__field-warning" id={`${id}-help`} data-testid={`warning-${field.id}`}>
        {field.warning}
      </p>
    )

  /* Nothing is described by a paragraph that is not drawn. */
  const describedBy = field.warning === undefined ? undefined : `${id}-help`

  if (field.kind === 'multi') {
    return (
      <div className="action__field action__field--wide" role="group" aria-label={field.label}>
        <span className="action__field-label">{label}</span>
        <div className="action__chips">
          {options.map((option) => (
            <button
              className={chosen.includes(option.id) ? 'button' : 'button button--quiet'}
              type="button"
              key={option.id}
              aria-pressed={chosen.includes(option.id)}
              onClick={() =>
                onSet({
                  kind: 'choices',
                  options: chosen.includes(option.id)
                    ? chosen.filter((entry) => entry !== option.id)
                    : [...chosen, option.id],
                })
              }
            >
              {option.label}
            </button>
          ))}
          {/*
            A CHOSEN VALUE WITH NO LIST BEHIND IT IS STILL A CHOSEN VALUE.

            The derogations that apply to this bank are selected out of a
            structured index of policy and regulation, which is one of the six
            preconditions nobody has built — so what a visitor has is the
            sentence somebody wrote, and it is its own label. Drawing only the
            options would draw nothing at all and lose the one field whose
            emptiness this block is being honest about.
          */}
          {chosen
            .filter((entry) => !options.some((option) => option.id === entry))
            .map((entry) => (
              <button
                className="button"
                type="button"
                key={entry}
                aria-pressed={true}
                onClick={() => onSet({ kind: 'choices', options: chosen.filter((other) => other !== entry) })}
              >
                {labelOf(field, entry)}
              </button>
            ))}
        </div>
        {cost}
      </div>
    )
  }

  return (
    <div
      className="action__field"
      /* The same rule as the asked fields: a registered answer is shown back whole or it is not shown back. */
      style={
        {
          '--field-ch': `${field.kind === 'dropdown' || field.kind === 'measure' ? roomFor(options.map((option) => option.label), ARROW) : NARROWEST}ch`,
        } as CSSProperties
      }
    >
      {/*
        THE PRICE UNDER THE CONTROL, NOT BETWEEN THE LABEL AND IT.

        It used to sit where the reason it was being asked used to sit, which
        was above the box. With the reason gone that reads as the field's
        description — and it laid the row out badly besides, because a
        four-line warning above one select pushed that select four lines below
        the two beside it. A warning is about the answer somebody is giving, so
        it belongs after the thing they give it in.
      */}
      <label className="action__field-label" htmlFor={id}>
        {label}
      </label>
      {field.kind === 'dropdown' ? (
        <select
          className="arch__select"
          id={id}
          value={value !== undefined && value.kind === 'choice' ? value.option : ''}
          aria-describedby={describedBy}
          onChange={(event) => onSet({ kind: 'choice', option: event.target.value })}
        >
          <option value="">—</option>
          {options.map((option) => (
            <option value={option.id} key={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.kind === 'measure' ? (
        /*
          A figure and the level it is read at, because both halves are this
          bank's to decide. Twenty-five thousand euro per debtor and the same
          figure per instrument count two different populations, and which one
          this bank means is a judgement somebody made rather than a caption.
        */
        <span className="action__measure">
          <input
            className="action__input"
            id={id}
            inputMode="numeric"
            aria-describedby={describedBy}
            value={value !== undefined && value.kind === 'measure' ? String(value.amount) : ''}
            onChange={(event) =>
              onSet({
                kind: 'measure',
                amount: Number(event.target.value),
                unit: field.unit ?? '',
                basis: value !== undefined && value.kind === 'measure' ? value.basis : '',
              })
            }
          />
          <span className="action__unit">{field.unit}</span>
          <select
            className="arch__select"
            aria-label={`${field.label} — read at`}
            value={value !== undefined && value.kind === 'measure' ? value.basis : ''}
            onChange={(event) =>
              onSet({
                kind: 'measure',
                amount: value !== undefined && value.kind === 'measure' ? value.amount : 0,
                unit: field.unit ?? '',
                basis: event.target.value,
              })
            }
          >
            <option value="">—</option>
            {options.map((option) => (
              <option value={option.id} key={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </span>
      ) : field.kind === 'number' ? (
        <span className="action__measure">
          <input
            className="action__input"
            id={id}
            inputMode="numeric"
            aria-describedby={describedBy}
            value={value !== undefined && value.kind === 'amount' ? String(value.amount) : ''}
            onChange={(event) => onSet({ kind: 'amount', amount: Number(event.target.value), unit: field.unit ?? '' })}
          />
          <span className="action__unit">{field.unit}</span>
        </span>
      ) : (
        <input
          className="action__input"
          id={id}
          aria-describedby={describedBy}
          value={value !== undefined && value.kind === 'text' ? value.text : ''}
          onChange={(event) => onSet({ kind: 'text', text: event.target.value })}
        />
      )}
      {cost}
    </div>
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
    NO HELP SENTENCE, WHICH IS ALSO WHY THERE IS NOTHING TO BE DESCRIBED BY.

    This used to point the control at a paragraph under its label through
    `aria-describedby`, so that the accessible name stayed three words while the
    explanation was still announced. The explanation itself is what went: eleven
    of them stood on the longest of these forms, and a box that describes itself
    at the moment somebody is trying to fill it in is the screen explaining
    itself rather than being used. `field.help` is still declared and still
    reaches the panel that describes the form; it does not reach the gap between
    a label and its box.
  */

  /**
   * A FILE, READ HERE AND UNDERSTOOD NOWHERE IN THIS COMPONENT.
   *
   * The one control that takes something off the visitor's own machine, and it
   * does exactly two things with it: reads the text and remembers the name. It
   * does not know what a line of that text means, which is what keeps this a
   * kind in the vocabulary rather than mode B's control — the declaration that
   * asked for the file is the thing that matches it against the estate.
   *
   * Which types it takes is the declaration's too: the label says it in words
   * and `placeholder` carries it as the `accept` list, which is what that field
   * is for on a control with nothing to place a hint inside. A shell that
   * hard-coded the extensions would be the first branch in this file that knew
   * which action it was drawing.
   */
  if (field.kind === 'file') {
    return (
      <div className="action__field">
        <label className="action__field-label" htmlFor={id}>
          {field.label}
        </label>
        <input
          className="action__file"
          id={id}
          type="file"
          accept={field.placeholder}
          onChange={(event) => {
            const file = event.target.files?.[0]
            /*
              A cleared control is left as it was rather than emptied. Some
              browsers fire this with no file when a person opens the picker and
              cancels, and throwing away a list they had already handed over
              because they changed their mind about replacing it is the form
              arguing with the person filling it in.
            */
            if (file === undefined) return
            void file.text().then((text) => onSet([file.name, text]))
          }}
        />
      </div>
    )
  }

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
    <Labelled field={field} id={id} room={roomOf(field)}>
      {field.kind === 'longtext' ? (
        <textarea
          className="proposal__field"
          id={id}
          rows={3}
          value={text}
          placeholder={field.placeholder}
          onChange={(event) => onSet(event.target.value)}
        />
      ) : field.kind === 'choice' || field.kind === 'period' ? (
        <select
          className="arch__select"
          id={id}
          value={text}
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
          placeholder={field.placeholder}
          onChange={(event) => onSet(event.target.value)}
        />
      )}
    </Labelled>
  )
}

/**
 * The room one asked field needs: a box holds its placeholder, a list holds its
 * longest option, and a paragraph wraps rather than cutting so it keeps the
 * width every field had before.
 */
function roomOf(field: ActionField): number {
  if (field.kind === 'longtext') return NARROWEST
  if (field.kind === 'choice' || field.kind === 'period') {
    return roomFor([field.placeholder, ...optionsFor(field).map((option) => option.label)], ARROW)
  }
  return roomFor([field.placeholder])
}

/** The record's own months, where a field asks for one. Never a free-text date. */
function optionsFor(field: ActionField): { value: string; label: string }[] {
  if (field.kind === 'period') {
    return periods.map((candidate: Period) => ({ value: candidate, label: periodLabel(candidate) }))
  }
  return field.options?.() ?? []
}

/**
 * HOW MUCH ROOM A CONTROL NEEDS, WHICH IS A PROPERTY OF WHAT IT HAS TO SHOW.
 *
 * The form arrived with three of its own controls cutting their own contents
 * mid-word — *Internal management reportin*, *Internal credit risk MI —
 * concentratio*, *…the concentration limits, monthl*. Every one of them was a
 * box laid out at one fixed width with the text put in afterwards, which works
 * for four of the five fields in a row and fails for the one carrying a
 * sentence. On a form arguing that everything below the button came from
 * exactly what is above it, a question you cannot read is the worst place in
 * the environment to save a hundred pixels.
 *
 * So the width is counted from the content instead: the longest thing this
 * control has to display — its placeholder, or the longest option in its list —
 * and the stylesheet lays the row out from that. The two bounds are what keep
 * it a layout rather than a free-for-all. Nothing goes below the width every
 * other field already had, so a row of short fields is unchanged; nothing goes
 * above a width the form still has room for at the narrowest screen this
 * environment states, so one long placeholder cannot push the page off its own
 * right-hand edge. A placeholder longer than the upper bound fails the test
 * that pins this rather than quietly going back to being cut: a question nobody
 * can read whole is a question to shorten, and that is a decision for whoever
 * wrote it.
 */
const NARROWEST = 28
const WIDEST = 64

function roomFor(shows: readonly (string | undefined)[], chrome = 0): number {
  const longest = shows.reduce((most, text) => Math.max(most, text?.length ?? 0), 0)
  if (longest === 0) return NARROWEST
  return Math.min(Math.max(NARROWEST, longest + 1 + chrome), WIDEST)
}

/** A select carries its own arrow, and the text has to clear it. */
const ARROW = 4

function Labelled({
  field,
  id,
  room,
  children,
}: {
  field: ActionField
  id: string
  room: number
  children: ReactNode
}) {
  return (
    <div className="action__field" style={{ '--field-ch': `${room}ch` } as CSSProperties}>
      <label className="action__field-label" htmlFor={id}>
        {field.label}
      </label>
      {children}
    </div>
  )
}
