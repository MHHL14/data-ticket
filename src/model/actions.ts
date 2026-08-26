import type { BlockId, TriggerId } from './types'
import type { Period } from './periods'
import type { Answers, Field } from './fields'
import type { BankProfile } from './bankProfile'
import type { Decision, Proposal, ProposalAction } from './proposals'
import type { RaisedDemand } from './demand'
/*
  Type-only, and it has to stay that way. `derive/withSession` reads half the
  model, so a value imported from it here would close a cycle through every
  screen that resolves an address. What a declaration gets is the estate handed
  to it as an argument — which is also what stops a declaration counting a
  figure of its own behind the session layer's back.
*/
import type { Estate } from '../derive/withSession'
import type { ViewState } from '../routes'
/*
  The declarations themselves. They import their types back from here, and only
  as types — so the cycle exists on paper and not at run time, which is what
  lets the fifteen and what runs them live in one file.
*/
import { deriveDataRequirements } from '../actions/deriveDataRequirements'
import { proposeTheGoldenSource } from '../actions/proposeTheGoldenSource'
import { proposeTheMapping } from '../actions/proposeTheMapping'
import { proposeDqRequirements } from '../actions/proposeDqRequirements'
import {
  checkAvailability,
  explainThisTransformation,
  searchTheRepository,
  showTheRules,
} from '../actions/exploreActions'
import {
  assembleTheEvidencePack,
  showTheBuildChain,
  showTheDefinitionAsItStood,
  traceToSource,
} from '../actions/proveActions'
import { checkTheApprovalQueue, checkTheDeliveries, runTheChecks } from '../actions/runActions'

/**
 * THE FIFTEEN THINGS A PERSON CAN COME HERE TO DO.
 *
 * The blocks are where you are; the triggers are what you came to do. Until
 * now those were two axes of navigation — pick a way in, then pick a block —
 * and a visitor had to choose twice before seeing anything. They are one axis
 * now: an action is a thing you do *inside* a block, and this file is the only
 * place the fifteen are written down.
 *
 * One declaration, read by three screens. The home dashboard lists a block's
 * actions on its tile, the block screen lists them again under its table, and
 * the action shell will run them. Three lists of the same fifteen, written
 * three times, is how two of them come to disagree about what this environment
 * can do — which in a place whose entire argument is that the same figure
 * counted twice must agree is not a tidiness problem.
 *
 * **Fifteen and not sixteen.** Integration & Products has three: no capability
 * in the catalogue answers *was it built properly this month*, and drawing an
 * action with no agent behind it would fill the grid at the cost of hiding the
 * one finding that block exists to make — that it is served entirely by its
 * neighbours' agents and owns none of its own.
 *
 * **The button never says Run.** It says the name of the work, because a
 * person about to hand a question to four agents should be able to read what
 * they are about to set going without having read the paragraph above it.
 */

/* ======================================================================== */
/*  AN ACTION IS DECLARED, NOT WRITTEN                                      */
/* ======================================================================== */

/**
 * THE ANATOMY OF AN ACTION, WRITTEN DOWN ONCE SO IT CAN BE DRAWN ONCE.
 *
 * Seven stages and an export — the question with the agents that will work on
 * it · what you supply · the button with the name of the work · the agents
 * running visibly · one result block per agent, and one per half of the work
 * no agent was selected for · the decision per row · what it did to the
 * environment, counted · and the file you take away. `ui/Action.tsx` draws
 * every one of those and knows nothing about any particular action.
 *
 * **The failure mode this shape exists to prevent is fifteen bespoke screens.**
 * A screen written per action would be fifteen chances to draw the basis
 * differently, fifteen empty states nobody rehearsed, and fifteen places for
 * "the agents ran" to quietly become "the form submitted". So when a cell seems
 * to need something the shell cannot do, the thing to change is what is
 * declared here — a new field kind, a new note tone — and never a special case
 * in the component. Everything below is a vocabulary rather than a hook: adding
 * to it costs every action a little and costs no action anything specific.
 *
 * **The declaration computes; it does not fetch and it does not guess.** There
 * is no language model anywhere in this environment. A `run` is a pure function
 * of the estate as this visitor has left it, the period, and what the person
 * supplied — call it twice and it answers twice the same. The *interaction* is
 * agentic; the intelligence is prepared, which is exactly what you want in a
 * room where a live model proposing nonsense halfway through would cost the
 * conversation.
 */

/** The kinds of thing a person can be asked for. A vocabulary, not a list of screens. */
export type FieldKind =
  /** One line. */
  | 'text'
  /** Several — the box somebody describes what they want in. */
  | 'longtext'
  /** A number typed as text, so an empty box is empty rather than nought. */
  | 'number'
  /** Exactly one of a list. */
  | 'choice'
  /** Any number of a list, drawn as chips so the whole list is visible at once. */
  | 'multi'
  /**
   * A REPORTING MONTH OUT OF THE RECORD'S OWN PERIODS, AND THE ONE FIELD THE
   * SHELL TREATS AS MORE THAN A BOX.
   *
   * The month left the top bar because it framed everything: an attribute, a
   * term, a register and a delivery agreement simply exist, and a control above
   * all of them made the whole environment read as *the state of June 2026*. It
   * comes back here, inside the questions that genuinely have a month in them —
   * Run and Prove — labelled with that action's own words rather than with
   * "reporting period", so that read aloud the control and its value are the
   * sentence: *reading the close of ▾ June 2024*.
   *
   * A declaration that asks for one is asking its whole question at that month,
   * so the shell answers it there: the month the person picked is the period
   * every agent is run at, the period a decision is recorded at, and the period
   * the file is named for. Anything less would leave one action able to show a
   * June answer under a March filename — the same figure expressed twice, which
   * is the failure this whole environment argues against. It rides in the
   * address for the same reason, so that the answer forwards.
   *
   * At most one per declaration. Two months in one question are two questions.
   */
  | 'period'
  /**
   * A FILE THE PERSON HANDS OVER, AND THE ONE KIND THIS ENVIRONMENT READS.
   *
   * §4's mode B — *I have a list* — and it is the only field in this vocabulary
   * that takes something off the visitor's own machine. What it holds is the
   * file's **name and its contents**, in that order, because both are needed
   * and for different things: the contents are what gets matched line by line,
   * and the name is what the citation on every row derived from it says. A
   * field holding only the text would leave every such row citing *your list*
   * with no way of saying which one.
   *
   * The shell reads the file and stores the two; it does not parse either.
   * What a line of the file *means* is the declaration's business — a csv of
   * requirement names and a csv of anything else are the same string here —
   * which is what keeps this a kind rather than a hook for one action.
   *
   * **The accepted types belong on the field**, in `placeholder`, and they are
   * a promise: a control that accepted a workbook this environment cannot open
   * would report a residue that was an artefact of its own reader rather than a
   * fact about the estate, which is worse than saying which files it takes.
   */
  | 'file'

export interface FieldOption {
  value: string
  label: string
  /**
   * The heading this option sits under, where the list has headings. It is what
   * lets a regulation library be offered *down to the article* out of an
   * ordinary multi-select rather than out of a widget written for it — the
   * document is the group, the article is the option, and the shell has never
   * heard of either.
   */
  group?: string
  /** A line under the option, where the option needs one to be choosable. */
  detail?: string
}

export interface ActionField {
  id: string
  label: string
  kind: FieldKind
  /**
   * Where the options come from, computed rather than written out. A catalogue
   * copied into a declaration is a catalogue that will disagree with itself by
   * the end of the quarter.
   */
  options?: () => FieldOption[]
  placeholder?: string
  /** What the sentence under the field says, where it needs one. */
  help?: string
  /** Whether the run is gated on it. */
  required?: boolean
  /**
   * What the box holds on arrival — a constant, or something read out of the
   * address.
   *
   * The second form is what lets a forwarded link land on a question that is
   * already asked rather than on an empty form. `#/quality?do=prove&period=2024-06`
   * arrives with June 2024 in the month box, and a search reached from an old
   * `?q=` arrives with the wording in it, without the shell having heard of
   * either action. It is read once, on arrival: a field is what somebody typed
   * from then on, and an initial value that kept overwriting it would be the
   * form arguing with the person filling it in.
   */
  initial?: string | string[] | ((view: ViewState) => string | string[])
}

/**
 * One thing the person is asked, which may take more than one field to answer.
 *
 * *Which report* is a name, a kind, a cadence and a grain — four boxes and one
 * question. Splitting it into four questions would make a five-question intake
 * read as a fourteen-question form, which is the difference between a short
 * guided sequence and the thing this environment exists to argue against.
 */
export interface SubQuestion {
  id: string
  asks: string
  why: string
  /**
   * WHAT ANSWERING THE QUESTION THIS WAY CAN AND CANNOT PRODUCE — ONE LINE,
   * DRAWN.
   *
   * `why` is not drawn and does not need to be: a reader who skips *what this
   * question is for* still fills the form in correctly, which is the test every
   * sentence on these screens has to pass. This one fails it in the other
   * direction. §4 gives three ways to state a demand and its opening claim is
   * that **they are not equal** — a regulation gives every requirement a
   * citation, a description cannot give one to any — and a visitor who skips
   * that line fills the form in *wrongly*: they type a paragraph, take twenty
   * proposals, and find out in a review that not one of them can be cited.
   *
   * So it is not the explanation `why` is. It is the thing the block is
   * offering, stated at the moment somebody chooses whether to fill it in, and
   * it belongs to the small number of blocks that are genuinely a choice
   * between unequal grounds. See `model/inputModes.ts`, which holds the three
   * sentences so that the form, the row and the exported file cannot come to
   * say three different things about the same mode.
   */
  costs?: string
  fields: readonly ActionField[]
}

/**
 * ONE AGENT, AND THE ONE BLOCK IT COMES BACK WITH.
 *
 * One apiece, deliberately. A block that two agents contributed to could not be
 * attributed to either, and *which agent said this* is the question the whole
 * provenance argument rests on — so the block is identified by the capability
 * that produced it and by nothing else.
 */
export interface ActionAgent {
  /** The capability in the catalogue that would do this. Its name and registers come from there. */
  capabilityId: string
  /** What it reads, in words a visitor can check against the register list. */
  reads: string
  /** What it is doing while it reads, shown in the present tense while it runs. */
  doing: string
  /**
   * WHICH COLUMNS OF THE CHAIN'S TABLE THIS AGENT FILLS.
   *
   * Declared with the agent rather than returned with its answer, and the
   * reason is the third state. An agent that stood down behind its condition
   * computed nothing — so if its columns arrived with its findings, a chain
   * where the expensive agent did not run would draw a table one agent
   * narrower, and the behaviour this environment is proudest of would show up
   * as a missing column rather than as a column saying why.
   *
   * They are its *findings* and never the thing itself: the chain names the
   * thing once, in the first column, because four agents answering about one
   * requirement would otherwise print its name four times across one row.
   *
   * Absent on the fifteen actions that predate the chains, which declare their
   * columns with the answer — a block of theirs is its own table, and a block
   * that came back with nothing does not draw one at all.
   */
  columns?: readonly string[]
  title: string
  lead: string
  /** Why a block came back with nothing. An empty panel is the one thing it may never be. */
  emptyBecause: string
  /**
   * WHICH EARLIER AGENTS THIS ONE TAKES ITS WORK FROM.
   *
   * The wiring of a chain, and it is declared on the *receiver* while what
   * passes is declared on the giver — see `Handover`. A situation's design
   * says, per step, exactly which fields the next agent picks up; naming them
   * again here would be the same list in two places, and the day one of them
   * changed the screen would go on announcing the other.
   *
   * Not always the step immediately before. Availability takes the attribute
   * and the element expression from the mapping agent two steps back, with the
   * quality generator in between working on the same parcel — which is what a
   * chain is, rather than a queue.
   *
   * Absent on the first step of a chain and on every agent of the fifteen
   * actions that predate chains: they are handed the question rather than
   * another agent's answer.
   */
  takesFrom?: readonly string[]
}

/**
 * ONE THING ONE AGENT HANDS THE NEXT.
 *
 * `id` is what the estate calls it — a requirement, an attribute, a deviation —
 * because the agent receiving it has to go and read something with it. `says`
 * is the same thing in the words the design's own handover tables use, keyed by
 * the names in `carries`, so that what passes can be printed without the screen
 * knowing which chain it is drawing.
 */
export interface HandoverItem {
  id: string
  says: Readonly<Record<string, string>>
}

/**
 * WHAT PASSES FROM ONE AGENT TO THE NEXT, NAMED.
 *
 * §6 of the design answers this per situation and in these words: the intake
 * hands each requirement its **verbal description**, its **legal reference
 * chain** and, where the text leaves room, **the question itself with the
 * options it weighed**. That list is the substance of a chain — it is what
 * makes the second agent's answer attributable to the first's — so it is
 * declared with the agent that hands it over and printed by the screen that
 * receives it.
 *
 * **The count is never declared.** How many items pass is read off the items,
 * because it is exactly the figure a decision moves: turn a requirement down
 * between two agents and one fewer thing reaches the second. A declared count
 * would go on saying twelve while eleven passed, on the one screen whose whole
 * argument is that a decision has consequences.
 */
export interface Handover {
  /**
   * What the things being handed over are called, in the plural and in the
   * words of the work: *requirements*, *attributes availability could not
   * answer for*, *deviations*. The screen counts the items and puts this noun
   * after the figure, so a declaration that wrote "items" here would have the
   * environment describing its own data structures to a visitor.
   */
  of: string
  /** What each item carries, in the order the design names them. */
  carries: readonly string[]
  items: readonly HandoverItem[]
}

/**
 * A RESULT BLOCK WITH NO AGENT BEHIND IT.
 *
 * The counterpart of `ActionAgent`, and it exists because an action can have
 * two halves where only one of them was bought. *What arrived this month* is
 * the case that produced it: reading the three documents that describe one
 * delivery arrangement against each other is on the selected list, and reading
 * the month's arrivals against what was signed was modelled as a capability of
 * its own, put in front of the room, and left out of the thirteen.
 *
 * Both halves belong on the screen — somebody reading a close still has to see
 * what landed and on which day — and the tempting move is to draw both under
 * the surviving agent's name, on an argument that reads well: what turned up,
 * read against what was signed, is the agreement one step later in time. That
 * argument is not the owners'. Crediting half of a dropped capability to
 * whichever survivor sits nearest makes the count of declared places, the one
 * figure in this environment that is a fact rather than a judgement, say that
 * dropping the capability cost nothing — which is the single thing that count
 * exists to show.
 *
 * So the rows stay and the attribution goes. A block declared here is drawn
 * beside the agents' blocks, in the same shape, with three differences a reader
 * cannot miss: it names no capability, it does not appear among the agents
 * running, and it says in its own words what used to watch this question and
 * that nothing on the selected list does now. Four screens already make exactly
 * that move in prose — `EntityDrawer`, `IntegrationView`, `SourcingView` and
 * `RunView` — and this is the same move inside an action.
 *
 * **It is a vocabulary rather than a hook.** Any action with a half nobody was
 * selected for may declare one, and nothing in `ui/Action.tsx` knows which
 * action did. That is the rule this whole file is built on: when a cell seems
 * to need something the shell cannot do, what changes is what is declared here.
 */
export interface ActionCounted {
  /**
   * What keys its rows in the outcome, the way a capability id keys an agent's.
   *
   * It may not be a capability's id. A block keyed as a capability is a block
   * that reads as that capability's work in the exported file whatever the
   * screen says above it, and the file is the artefact that leaves the room.
   */
  id: string
  title: string
  /** Where the rows are read from, in words a visitor can check against the estate. */
  reads: string
  lead: string
  /**
   * WHAT WAS WATCHING THIS, AND THE FACT THAT NOTHING ON THE SELECTED LIST IS.
   *
   * The point of the whole block, and it has to be said rather than implied. A
   * panel that merely omitted an agent's name would read as an oversight; this
   * says what the omission means, which is that a question somebody modelled
   * and priced is being answered by whoever happens to open the screen.
   *
   * It may not name a capability. The shell draws *nothing on the selected
   * list* under it, and a name in the sentence above would be a reader's answer
   * to the question the line below says has none.
   */
  unanswered: string
  /** Why the block came back with nothing. An empty panel is the one thing it may never be. */
  emptyBecause: string
}

/* ======================================================================== */
/*  WHAT A ROW STILL NEEDS FROM THE PERSON LOOKING AT IT                    */
/* ======================================================================== */

/**
 * THE FIVE THINGS A ROW CAN STILL WANT, AND THE ONE THING IT CAN WANT NOTHING
 * OF.
 *
 * An outcome is a table now rather than a stack of cards, and the reason is
 * arithmetic: at a thousand requirements nobody reads row by row, so the screen
 * has to be able to say — before anybody starts — how many of the thousand are
 * actually theirs. That sentence is only sayable if every row can be asked one
 * question and answer it in one word.
 *
 * **The order below is the order of the sort, and it is not alphabetical.** It
 * runs from the row that costs the most to leave alone to the row that costs
 * nothing:
 *
 * 1. `conflict` — the same term is already read another way. Nothing built on
 *    top of this row is safe until somebody settles which reading holds, and
 *    everything built on it in the meantime has to be built twice.
 * 2. `sourcing` — the datum is not there. That is the longest lead time in this
 *    whole environment: a delivery agreement is weeks of other people's time,
 *    and starting it late is the one delay nothing downstream can absorb.
 * 3. `uncited` — it rests on somebody's own words rather than on a clause. It
 *    is decidable today and indefensible in a review, which makes it the thing
 *    a person wants to see before they have taken forty decisions under it.
 * 4. `decide` — an ordinary proposal, waiting for accept, adjust or reject.
 * 5. `ready` — nothing. Either the agent found nothing outstanding, or the
 *    person has already settled it.
 *
 * **A standing is not a property of a row on its own**; it is a property of the
 * row *and* what the visitor has done with it, which is why `standingOf` takes
 * both. A decided row needs nothing from anybody, whatever the agent said about
 * it when it arrived — so the counter above the table falls as somebody works,
 * which is the one thing that makes a counter worth putting there.
 */
export type RowStanding = 'conflict' | 'sourcing' | 'uncited' | 'decide' | 'ready'

/** In the order that decides the sort. See `RowStanding` for why it is this order. */
export const STANDINGS: readonly RowStanding[] = ['conflict', 'sourcing', 'uncited', 'decide', 'ready']

/** What one row's standing is called, in the cell that carries it. */
export const STANDING_LABELS: Record<RowStanding, string> = {
  conflict: 'Conflict',
  sourcing: 'Needs sourcing',
  uncited: 'No citation',
  decide: 'Needs a decision',
  ready: 'Ready',
}

/**
 * And what the tab over a set of them is called.
 *
 * Two maps rather than one, because a tab counts rows and a cell describes one:
 * *Conflicts 4* over a column reading *Conflict* is how both of them read
 * correctly, and a single map would have to get one of the two wrong.
 */
export const STANDING_TABS: Record<RowStanding, string> = {
  conflict: 'Conflicts',
  sourcing: 'Needs sourcing',
  uncited: 'No citation',
  decide: 'Needs a decision',
  ready: 'Ready',
}

/**
 * WHAT A ROW STILL NEEDS, COUNTED RATHER THAN REMEMBERED.
 *
 * Declared where a declaration genuinely knows — *needs sourcing* and *no
 * citation* are facts about the derivation that produced the row and nothing in
 * a component could work them out — and derived otherwise, so that the fifteen
 * declarations that predate this file go on working and go on being honest. A
 * row carrying a conflict is a conflict; a row carrying a proposal nobody has
 * settled needs a decision; anything else is ready.
 *
 * The decision comes first and overrides everything, including a declared
 * standing. That is the whole reason the counter above the table means
 * anything: *Needs a decision 19* has to become *Needs a decision 0* by the
 * time somebody has decided nineteen, or it is a label rather than a count.
 */
export function standingOf(row: ResultRow, decided: boolean): RowStanding {
  if (decided) return 'ready'
  if (row.standing !== undefined) return row.standing
  if (row.notes.some((note) => note.tone === 'conflict')) return 'conflict'
  return row.proposal === null ? 'ready' : 'decide'
}

/**
 * A BLOCK'S ROWS TALLIED BY WHAT THEY STILL NEED, WHICH IS WHERE A SUMMARY LINE
 * HAS TO GET ITS NUMBERS FROM.
 *
 * The sentence over a block and the rows inside it are two readings of one set.
 * Written separately they drift, and the drift is not cosmetic: the
 * availability block on *Set up a new use case* once said *5 need a decision*
 * over six rows every one of which read *Ready*, because the sentence came out
 * of the derivation's own three-way tally while the standing on each row was
 * decided beside it. On an environment whose whole argument is that every
 * figure was counted from the model, a screen contradicting itself in the space
 * of two inches is the one thing it cannot survive.
 *
 * So a declaration that wants to say *how many of these need a decision* counts
 * its own rows through here, after it has made them. There is then one set and
 * one count of it, and the sentence cannot claim five where the table shows
 * none — the same discipline the tab strip above the table already follows.
 *
 * Counted as the agent left them, undecided: this is what the block found, and
 * what the visitor has since settled belongs to the counter above the table
 * rather than to the agent's own report of its work.
 */
export function tallyOf(rows: readonly ResultRow[]): Record<RowStanding, number> {
  const tally: Record<RowStanding, number> = { conflict: 0, sourcing: 0, uncited: 0, decide: 0, ready: 0 }
  for (const row of rows) tally[standingOf(row, false)] += 1
  return tally
}

/* ======================================================================== */
/*  THE WHOLE JUDGEMENT ON ONE ROW                                          */
/* ======================================================================== */

/**
 * WHY A CELL IS EMPTY, WHICH IS FOUR DIFFERENT CLAIMS DRAWN THE SAME WAY.
 *
 * §7 asks for the whole judgement per row and gets it by putting four agents'
 * findings in one row's columns. The moment that happens, most of the cells on
 * most interesting rows are empty — and a blank cell is the environment
 * declining to say something it knows.
 *
 * - `turned-down` — **the handover rule, working.** What you turn down does not
 *   reach the agents after this one, so a rejected row's later columns are
 *   empty *because the decision took effect*. That is the single most important
 *   thing this table shows about itself, and drawn as a blank it shows nothing.
 * - `stood-down` — the agent never ran. Its whole column is this, and the
 *   condition it is standing behind is what the column says.
 * - `not-handed-on` — the agent ran, and this row was not among what reached
 *   it. Everything availability could answer at home stops before the expensive
 *   agent, which is the economics of the chain rather than a gap in it.
 * - `nothing-to-say` — the agent ran, was handed this row, and had nothing to
 *   add about it. The only one of the four that is genuinely an absence.
 */
export type Silence = 'turned-down' | 'stood-down' | 'not-handed-on' | 'nothing-to-say'

/** What one block had to say about one thing — or, where it said nothing, which nothing it is. */
export interface Said {
  /** The block, by the key its answer is filed under. */
  key: string
  /** Its row about this thing, where it came back with one. */
  row: ResultRow | null
  /** What the visitor settled on that row, where the row proposes anything. */
  decision: Decision | null
  /** What that row still needs, or null where the block has no row here. */
  standing: RowStanding | null
  /** Why there is no row, where there is none. Null where there is one. */
  silence: Silence | null
}

/** One thing the chain is about, carrying what every block said about it. */
export interface WholeRow {
  /**
   * The thing — a requirement, an attribute, a control — by the id the chain
   * passes from agent to agent. On a block that is not part of a chain it is
   * the row's own id, because a chain of one is about its own rows.
   */
  about: string
  /** One per block, in the order the blocks were declared. */
  said: readonly Said[]
  /** The worst of what any block said about it. See `RowStanding` for the order. */
  standing: RowStanding
}

/** A block as the join needs it: what its answer is filed under, and who it takes from. */
export interface JoinBlock {
  key: string
  takesFrom?: readonly string[]
}

/**
 * EVERY BLOCK'S ANSWER, JOINED INTO ONE ROW PER THING.
 *
 * The join key is not invented here and it is not matched on: a chain already
 * carries a parcel of items from one agent to the next, every item identified
 * by what the estate calls it, and a row says which of those things it is about
 * — see `ResultRow.about`. So joining is identity on an id the chain was
 * already passing, and a chain whose ids do not line up is a chain with a
 * modelling fault rather than a table with a matching problem.
 *
 * **Counted at render, never stored.** The standings, the silences and the
 * decisions all move as somebody works, and the whole value of the counters
 * over this table is that they fall while they are being watched.
 *
 * **One block answers about one thing once.** A second row of the same block
 * about the same thing has nowhere to go — one of the two would fill that
 * agent's columns and the other would vanish — so it is a fault in the
 * declaration rather than something to be reconciled here. It was already one
 * before there was a join: a row's id is its key in the table, and two rows
 * sharing one were two elements sharing a key. The eight are swept for it in
 * `situations/situations.test.ts`.
 *
 * The order is the order the first block came back in, because that is the
 * order the chain made the things in; the sort that puts conflicts at the top
 * is applied over this, above the table, where a person can also turn it off.
 */
export function wholeRows(
  blocks: readonly JoinBlock[],
  outcome: ActionOutcome,
  decisionFor: (proposalId: string) => Decision | null,
): WholeRow[] {
  /* The things, in the order they were first named. A later block cannot lose one it alone knows about. */
  const order: string[] = []
  const seen = new Set<string>()

  for (const block of blocks) {
    for (const row of outcome[block.key]?.rows ?? []) {
      const about = row.about ?? row.id
      if (seen.has(about)) continue
      seen.add(about)
      order.push(about)
    }
  }

  /* What each block came back with, by thing, so the walk below is not quadratic at twelve hundred rows. */
  const byThing = new Map<string, Map<string, ResultRow>>()
  for (const block of blocks) {
    const here = new Map<string, ResultRow>()
    for (const row of outcome[block.key]?.rows ?? []) here.set(row.about ?? row.id, row)
    byThing.set(block.key, here)
  }

  /* And what each block was handed, so that *this never reached it* can be told from *it had nothing to say*. */
  const handedTo = new Map<string, Set<string> | null>()
  for (const block of blocks) {
    const from = block.takesFrom ?? []
    handedTo.set(
      block.key,
      from.length === 0
        ? null
        : new Set(from.flatMap((giver) => (outcome[giver]?.hands?.items ?? []).map((item) => item.id))),
    )
  }

  return order.map((about) => {
    const said: Said[] = []
    /*
      Read as the walk goes, because a rejection only silences the blocks *after*
      the one that proposed it — which is the handover rule and not a property of
      the row.
    */
    let turnedDown = false

    for (const block of blocks) {
      const row = byThing.get(block.key)?.get(about) ?? null
      const decision = row?.proposal == null ? null : decisionFor(row.proposal.id)

      if (row !== null) {
        said.push({ key: block.key, row, decision, standing: standingOf(row, decision !== null), silence: null })
        if (decision?.action === 'reject') turnedDown = true
        continue
      }

      const handed = handedTo.get(block.key) ?? null
      const silence: Silence =
        outcome[block.key]?.waiting !== undefined ? 'stood-down'
        : turnedDown ? 'turned-down'
        : handed !== null && !handed.has(about) ? 'not-handed-on'
        : 'nothing-to-say'

      said.push({ key: block.key, row: null, decision: null, standing: null, silence })
    }

    /*
      The worst of them, which is what puts a row whose conflict was found by the
      fourth agent at the top of a table sorted by what needs somebody. A row
      nobody said anything about needs nothing.
    */
    const standing =
      STANDINGS.find((which) => said.some((entry) => entry.standing === which)) ?? 'ready'

    return { about, said, standing }
  })
}

/**
 * A WHOLE ROW THE SENTENCE AT THE TOP IS ABOUT, WHICH IS A ROW THE BUTTON TAKES.
 *
 * The one reading of *which rows a click settles*, and the reason §7's bulk
 * sentence became possible at all: its criterion conjoins three different
 * agents' findings — *refers to an existing term* · *is covered by a check that
 * already runs* · *is present for every entity* — and on one row per agent
 * block no one block could ever evaluate all three. Here all three are in the
 * row, so the test is that every block is content and something is still there
 * to take.
 *
 * A block that said nothing about this row is not a block that is content with
 * it. What `bulkFaults` refuses is a sentence swept over rows an agent never
 * saw; what this function does is decline to count them, so that the two never
 * disagree about which rows a click settles.
 */
export function needsNobodyOn(whole: WholeRow): boolean {
  const answered = whole.said.filter((said) => said.row !== null)

  return (
    answered.length === whole.said.length &&
    answered.some((said) => said.row?.proposal != null && said.decision === null) &&
    answered.every((said) => said.decision !== null || content(said.row!))
  )
}

/**
 * WHETHER A BLOCK IS CONTENT WITH A ROW, WHICH IS NOT WHETHER THE ROW IS
 * SETTLED.
 *
 * The one distinction the whole bulk sentence turns on. A row carrying an
 * undecided proposal stands at *needs a decision*, and it has to: the counter
 * above the table would be a label rather than a count if it did not. But
 * *needs a decision* is the row asking for the thing the button is about to
 * give it, so reading it as an objection would make the sentence true of
 * nothing, for ever.
 *
 * What counts as an objection is everything else the block could have said: a
 * standing it declared for a reason of its own — a gap, a step nobody wrote
 * down, a conflict — or a note it attached to warn somebody. That is *"the
 * deciding is at the front of the chain and the knowing is at the back"*
 * expressed as a predicate: the agent that proposes does not get to say its own
 * proposal is safe, and any agent after it can say it is not.
 */
function content(row: ResultRow): boolean {
  if (row.notes.some((note) => note.tone === 'conflict' || note.tone === 'warn')) return false
  /* Its standing with the proposal set aside — which is what `standingOf` computes for a row that has none. */
  return standingOf({ ...row, proposal: null }, false) === 'ready'
}

/**
 * What a later agent has come back with that could take a swept row away, in
 * the words the fault is reported in — or nothing at all.
 *
 * Read worst first rather than row by row, so that a block is told about the
 * conflict on its last row rather than about the warning on its first. Which of
 * them is named changes nothing about whether it fails; it changes what somebody
 * reads while working out where the bulk sentence actually belongs.
 */
function raises(answer: AgentAnswer): string | null {
  const standings = answer.rows.map((row) => standingOf(row, false))
  const toned = (tone: NoteTone) => answer.rows.some((row) => row.notes.some((note) => note.tone === tone))

  if (standings.includes('conflict') || toned('conflict')) return 'a conflict'
  if (standings.includes('sourcing')) return 'a gap'
  if (standings.includes('uncited')) return 'a step nobody wrote down'
  if (toned('warn')) return 'something it is warning about'
  return null
}

/**
 * WHAT IS WRONG WITH A CHAIN'S BULK SENTENCES, IN WORDS, OR NOTHING AT ALL.
 *
 * The counterpart of `needsNobodyOn`, and the reason this is a function rather
 * than a paragraph in a test: *"19 rows … Those rows need nothing from you"*
 * with a button that takes exactly those is the single most valuable line on an
 * outcome screen and the single most expensive one to get slightly wrong. The
 * arithmetic is already safe — one derived set is the sentence's subject, the
 * button's count and the button's target — so what is left to get wrong is the
 * **claim**, and a claim is checked by reading it against the chain it sits in.
 *
 * Five faults, and the last is the one a careful author still walks into.
 *
 * §7's own criterion is a conjunction of three different agents' findings —
 * *refers to an existing term* · *is covered by a check that already runs* ·
 * *is present for every entity*. No early block can evaluate all three, because
 * two of them have not happened yet; and an early block that evaluates the part
 * it can will sweep in rows the very next agent calls a conflict. So the
 * sentence belongs where the chain has finished and nowhere else: a block may
 * carry it only where nothing after it comes back with anything, which is the
 * only place *those rows need nothing from you* is still true once the last
 * agent has spoken.
 *
 * That is asserted twice on purpose. Once as *nothing came back after it*,
 * which is the rule; and once as *nothing after it raised a conflict, a gap or
 * a step nobody wrote down*, which is the property the rule exists to
 * guarantee. If the rule is ever relaxed for a block that can genuinely prove
 * its own sweep is clean, the property it was standing in for is still pinned.
 *
 * An agent that stood down is not an agent that came back. A chain falling
 * quiet behind a condition that did not hold is the behaviour this environment
 * is proudest of, and it must not be the thing that stops the block before it
 * from settling the rest.
 */
export function bulkFaults(
  runs: {
    agents: readonly { capabilityId: string; takesFrom?: readonly string[] }[]
    about?: ChainAbout
    bulk?: string
  },
  outcome: ActionOutcome,
): readonly string[] {
  const faults: string[] = []
  const { agents } = runs

  /*
    A CHAIN IS JUDGED ON ITS ROWS AND NOT ON ITS BLOCKS.

    Under one table per chain the sentence is the chain's, so the rule that used
    to carry the whole weight — *only the last block that comes back may carry
    it* — is not relaxed so much as answered: there is no earlier block to carry
    it from. What replaces it is stricter, because it is about the rows rather
    than about the running order. Every row the sentence sweeps has to have been
    seen by every agent, and not one of them may have said anything about it
    beyond the proposal being swept.
  */
  if (runs.about !== undefined) return chainBulkFaults(runs, outcome, faults)

  agents.forEach((agent, at) => {
    const answer = outcome[agent.capabilityId]
    if (answer === undefined) return

    /*
      Read through the same join the screen reads through, over this block
      alone. A block of one of the fifteen is its own table — its rows are about
      themselves, and two blocks of one action may name a row the same thing
      without meaning the same row — so the join is given one block at a time
      and the guard sweeps exactly what the table will sweep.
    */
    const swept = wholeRows([{ key: agent.capabilityId }], outcome, () => null).filter(needsNobodyOn)
    const said = answer.bulk

    if (said === undefined) {
      if (swept.length > 0) {
        faults.push(
          `${agent.capabilityId} — ${swept.length} ${swept.length === 1 ? 'row needs' : 'rows need'} nobody and still ${
            swept.length === 1 ? 'carries' : 'carry'
          } something to accept, and the block has not said what makes them need nobody.`,
        )
      }
      return
    }

    /*
      Two, not one. The shell draws nothing at one — a "bulk" of a single row is
      a longer way to open that row — so a criterion true of one row is a
      sentence nobody will ever read, and a criterion true of none is a caption
      over nothing.
    */
    if (swept.length < 2) {
      faults.push(
        `${agent.capabilityId} — says what makes rows need nobody, and ${swept.length} ${
          swept.length === 1 ? 'row is one of them' : 'rows are'
        }. A bulk of one is a longer way to open that row.`,
      )
    }

    /* "19 rows {bulk}." — a predicate in the middle of the shell's sentence, not a sentence of its own. */
    if (said.trim() === '') {
      faults.push(`${agent.capabilityId} — says what makes rows need nobody in no words at all.`)
    }
    if (said[0] !== said[0]?.toLowerCase()) {
      faults.push(
        `${agent.capabilityId} — the bulk sentence starts with a capital, and it follows “${swept.length} rows”.`,
      )
    }
    if (said.trim().endsWith('.')) {
      faults.push(`${agent.capabilityId} — the bulk sentence ends with a stop, and the shell writes one after it.`)
    }

    for (const later of agents.slice(at + 1)) {
      const after = outcome[later.capabilityId]
      if (after === undefined || after.rows.length === 0) continue

      faults.push(
        `${agent.capabilityId} — carries the bulk sentence, and ${later.capabilityId} comes back with ${after.rows.length} ${
          after.rows.length === 1 ? 'row' : 'rows'
        } after it.`,
      )

      const raised = raises(after)
      if (raised !== null) {
        faults.push(
          `${agent.capabilityId} — carries the bulk sentence, and ${later.capabilityId} raises ${raised} after it.`,
        )
      }
    }
  })

  return faults
}

/**
 * AND THE SAME GUARD OVER A CHAIN, WHERE THE SENTENCE IS THE CHAIN'S.
 *
 * §7's criterion conjoins three agents' findings, and on a whole row all three
 * are present — which is what made the sentence writable at all. So what is
 * left to get wrong changes shape, and every one of these is a way of being
 * *nearly* right:
 *
 * 1. **A block carrying it.** The criterion is about the whole row; a block
 *    claiming it would be one agent speaking for the three after it, which is
 *    the fault this whole table exists to correct.
 * 2. **Rows that need nobody and nothing said about why.** Unchanged in spirit
 *    and moved up a level: the combination of *needs nobody* and *still carries
 *    something to accept* is a claim rather than a state, and a claim has to be
 *    made in words.
 * 3. **A sentence that does not follow "N rows"**, and a sentence true of fewer
 *    than two.
 *
 * **And what happened to the old rule's teeth.** *A block that is not the last
 * to come back may not carry it* was standing in for a property — that nothing
 * downstream takes a swept row away — and under one table that property is
 * enforced a row at a time rather than a block at a time: an agent that raises
 * a conflict, a gap or a step nobody wrote down about a row takes that row out
 * of the sweep, by `needsNobodyOn` and before the count is taken. A criterion
 * whose author did not know that is caught by rule 3, on the count, which is
 * the number the author was wrong about. The property itself is pinned where
 * it now lives, on `needsNobodyOn` in `wholeRows.test.ts`: two expressions of
 * one membership is the failure this table cannot afford, so the guard reads
 * exactly the set the screen sweeps rather than recomputing a second one
 * beside it.
 */
function chainBulkFaults(
  runs: {
    agents: readonly { capabilityId: string; takesFrom?: readonly string[] }[]
    bulk?: string
  },
  outcome: ActionOutcome,
  faults: string[],
): readonly string[] {
  for (const agent of runs.agents) {
    if (outcome[agent.capabilityId]?.bulk !== undefined) {
      faults.push(
        `${agent.capabilityId} — says what makes rows need nobody, and it is the chain that carries that sentence.`,
      )
    }
  }

  /* Counted as the agents left them, undecided — the same reading `tallyOf` takes, and for the same reason. */
  const rows = wholeRows(
    runs.agents.map((agent) => ({ key: agent.capabilityId, takesFrom: agent.takesFrom })),
    outcome,
    () => null,
  )
  const swept = rows.filter(needsNobodyOn)
  const said = runs.bulk

  if (said === undefined) {
    if (swept.length > 1) {
      faults.push(
        `the chain — ${swept.length} rows need nobody and still carry something to accept, and it has not said what makes them need nobody.`,
      )
    }
    return faults
  }

  /*
    AND NO RULE ABOUT THE COUNT, WHICH IS THE ONE THING THAT CHANGED WHEN THE
    SENTENCE MOVED ONTO THE CHAIN.

    A block's criterion was a fixed claim about a fixed set, so a criterion true
    of one row was a sentence nobody would read and one true of none was a
    caption over nothing. A chain's is evaluated against what somebody supplied:
    ask it about two data on a perimeter that includes an entity that went live
    last month and nothing meets it, ask it about seventeen and seven do. The
    screen draws the row only above two or more, so a run where nothing qualifies
    says nothing — and refusing the declaration for that would be refusing it for
    the answer rather than for the claim.

    What is still checked is that the claim is reachable at all, and that is a
    property of the eight rather than of the vocabulary: see the sweep in
    `situations/situations.test.ts`, which runs a chain over a question its
    criterion is true of and reads the criterion back off the cells.
  */

  /* "19 rows {bulk}." — a predicate in the middle of the shell's sentence, not a sentence of its own. */
  if (said.trim() === '') faults.push('the chain — says what makes rows need nobody in no words at all.')
  if (said[0] !== said[0]?.toLowerCase()) {
    faults.push(`the chain — the bulk sentence starts with a capital, and it follows “${swept.length} rows”.`)
  }
  if (said.trim().endsWith('.')) {
    faults.push('the chain — the bulk sentence ends with a stop, and the shell writes one after it.')
  }

  return faults
}

/**
 * THE BUTTON AN EXCEPTION CARRIES IN THE ROW ITSELF.
 *
 * The ordinary three live on the card behind the row, because the argument
 * belongs with them and the argument does not fit in a table. An exception is
 * the case where that costs too much: on a conflict the two things a person
 * would do are *follow the reading already in force* and *keep mine*, and both
 * of them are one click away from obvious once you have seen the conflict. Made
 * to cost a click each, they get taken by whoever happens to be patient.
 *
 * It is a decision like any other and goes down the one road decisions go down
 * — `decide` on the session, against the row's own proposal. What is declared
 * here is the *wording* and what it records, because only the thing that
 * produced the row knows what following the existing reading actually means.
 */
export interface RowAlternative {
  /** The button, in the words of what it resolves rather than in the words of the model. */
  label: string
  /** Which of the three it is, so the trail reads correctly afterwards. */
  takes: ProposalAction
  /**
   * What it records as the adjustment or the reason.
   *
   * Required on an adjustment and a rejection — the model refuses both without
   * one — and ignored on an acceptance, which asks nothing back.
   */
  records?: string
}

/** How a note beside a row is drawn, and how loudly. */
export type NoteTone = 'plain' | 'warn' | 'conflict'

/**
 * Something the agent has to say about a row beyond the row itself.
 *
 * The conflict is why this exists. *You have just created the fourth definition
 * of default status* is not a second row and it is not a footnote at the bottom
 * of a panel — it belongs against the requirement that caused it, with the
 * readings already in force and the reports that stop reconciling, or a visitor
 * reads past it.
 */
export interface ResultNote {
  tone: NoteTone
  says: string
  detail?: string
  table?: {
    caption: string
    /**
     * THE POPULATION THIS TABLE IS ONE OF, WHERE THE FILE SHOULD CARRY IT WHOLE.
     *
     * A note's table is the argument behind one row, and most of them are only
     * that: *readings in force*, drawn when somebody opens the row, meaningless
     * on its own. Three of the eight situations are different. §8 says that at
     * *reconcile*, *validate* and *establish* the export **is** the thing the
     * process exists for — a bridge with its residual, a pack with its issue
     * register, a chain as an ordered list — and every one of those is a
     * per-row table today. Forty-five bridges drawn one row at a time are not a
     * bridge; the same forty-five under each other in one sheet are.
     *
     * So a table may name the population it belongs to, and naming it is what
     * makes the export gather every row's copy into a sheet of that name, with
     * the thing each line is about in front. The caption stays what it is — it
     * names *this row's* table, on screen, where a caption is read.
     *
     * Absent is the ordinary case and means the table is the argument behind
     * one row and nothing more. Two tables sharing a name are one population
     * and must share their columns; the first one's are the sheet's.
     */
    of?: string
    head: readonly string[]
    rows: readonly (readonly string[])[]
    /** The row of the table that is the visitor's own, where one is. */
    mine?: number
  }
  list?: readonly { what: string; says: string; flag?: string }[]
}

export interface ResultRow {
  id: string
  /**
   * WHICH THING IN THE CHAIN THIS ROW IS ABOUT.
   *
   * The join, and the whole of it. §7 wants the term, the basis, the
   * criticality, the quality and the availability of one requirement on one
   * row, and those are five findings of four different agents — so the table is
   * one table per chain and the rows have to line up across it.
   *
   * **It is the id the chain was already passing.** A parcel carries items the
   * estate has names for — a requirement, an attribute, a control, a deviation
   * — and the agent receiving one goes and reads something with it. That id is
   * what a row says it is about, so joining is identity and never a match on a
   * name, a prefix or a resemblance. Where two agents' ids do not line up, the
   * fault is in what one of them hands over.
   *
   * Absent on the fifteen actions that predate the chains, where there is
   * nothing to join to and a row is about itself.
   */
  about?: string
  /** What the agent is saying about this row, in one line. */
  says: string
  /**
   * THE WHOLE JUDGEMENT, ONE CELL PER COLUMN THE BLOCK DECLARED.
   *
   * Term · basis · critical · quality · availability, at a glance and without
   * clicking. Absent on a block that declared no columns, and then the row is
   * its own single cell — which is what every declaration written before there
   * was a table does, and it stays correct.
   *
   * Short strings on purpose. A cell holding a paragraph is a card wearing a
   * table's markup, and the reasoning has somewhere to go: the row opens.
   */
  cells?: readonly string[]
  /**
   * What this row still needs, where the derivation knows something a component
   * could not work out. See `standingOf` for what is derived when it is absent.
   */
  standing?: RowStanding
  /** The exception's own buttons, where this row is an exception. See `RowAlternative`. */
  resolves?: readonly RowAlternative[]
  /**
   * The decision, where this row carries one.
   *
   * Null on a row that reports rather than proposes — the seven-degree answer
   * for a datum is a fact about the estate and there is nothing to accept about
   * it. Drawing three buttons under one anyway would be the environment asking
   * for a decision it cannot record, which is worse than not offering one.
   */
  proposal: Proposal | null
  notes: readonly ResultNote[]
}

/** What one block came back with. */
export interface AgentAnswer {
  /**
   * The one line it reports as it finishes, in the run and above its block.
   *
   * Absent on exactly one kind of block, and it has to be allowed to be: a
   * block with no agent behind it never appears in the run, because nothing
   * read anything and there was no moment of finishing to report. Requiring a
   * line there would be the model asking a declaration to invent the one thing
   * the block exists to say did not happen. Every agent has one, and the
   * declarations' own tests pin that.
   */
  found?: string
  /** A counted sentence above the rows, where the block has one. */
  headline?: string
  /**
   * The column headings, where this block has more to say per row than a
   * sentence. Absent means one column holding the row's own line.
   */
  columns?: readonly string[]
  /**
   * WHICH TABS THIS BLOCK CAN DRAW, WHICH IS NOT THE SAME AS WHICH IT HAS ROWS
   * FOR.
   *
   * *No citation* is a real question about a derived requirement and a
   * meaningless one about a delivery that either turned up or did not. So a tab
   * reading `Conflicts 0` is worth drawing — it says the question was asked and
   * the answer was none — and a tab that could never apply to this block at all
   * is not, because a permanent nought is a reader working out for themselves
   * that a column is not about them.
   *
   * Declared here and derived from the rows as well: whatever a block names, it
   * also draws a tab for any standing its rows actually reached, so a
   * declaration that has not thought about this cannot leave a row with nowhere
   * to be counted.
   */
  tabs?: readonly RowStanding[]
  /**
   * WHY THE ROWS THAT NEED NOBODY NEED NOBODY, IN THE WORDS OF THIS BLOCK.
   *
   * The sentence at the top of the table — *"19 rows refer to an existing term,
   * are covered by a check that already runs, and are present for every entity.
   * Those rows need nothing from you."* — with a button that takes exactly
   * those. It is the single thing that makes a thousand-row outcome workable,
   * and it is worthless, in front of this audience worse than worthless, if it
   * says nineteen and applies to eighteen.
   *
   * So what is declared is the criterion and never the count. The count, the
   * sentence's subject and the button's target are one derived set, read off
   * the rows at render — they cannot disagree because there is only one of
   * them. Written as a plural predicate, to follow *"N rows"*.
   */
  bulk?: string
  rows: readonly ResultRow[]
  /**
   * WHAT THIS AGENT RUNS ONLY FOR, WHERE IT RUNS ONLY FOR SOMETHING.
   *
   * *"Runs only for what availability cannot answer at home."* It is on the
   * answer whether or not the condition held, because it is what the agent is
   * for rather than a report on this particular run — and a reader who sees the
   * expensive agent start needs the same sentence that a reader who sees it
   * stand down does. Absent on an agent that always runs, which is most of
   * them.
   */
  condition?: string
  /**
   * WHY THIS AGENT DID NOT RUN, WHERE IT DID NOT.
   *
   * The third of the three states, and the one that is not decoration: an agent
   * that starts only where the one before it could not answer is the behaviour
   * that makes the expensive capability affordable, and a screen that could not
   * show it would be hiding the argument. The sentence is composed by
   * `runChain` out of the condition and what the chain actually handed over, so
   * it says *and* counts: nothing here is a fixed line of copy.
   *
   * A waiting answer carries no rows and nothing it found. It did not run.
   */
  waiting?: string
  /**
   * WHAT IT HANDED THE AGENTS AFTER IT.
   *
   * Read off its own rows and off what the visitor decided about them — which
   * is what makes a decision between two agents change what the next one
   * receives rather than merely being recorded beside it. Absent on the last
   * step of a chain and on an agent nobody takes from.
   */
  hands?: Handover
}

/**
 * Every block's answer, keyed by the capability that produced it — or, where
 * nothing produced it, by the counted block's own id.
 */
export type ActionOutcome = Record<string, AgentAnswer>

export interface ActionInput {
  answers: Readonly<Record<string, string | string[]>>
  /**
   * THE *WHAT ONLY YOU KNOW* BLOCK AS IT STANDS, WHERE THE DECLARATION HAS ONE.
   *
   * The eight facts no supervisory package contains — the perimeter, the basis
   * the amounts are measured on, the derogations, the lines this bank has
   * drawn. They arrive pre-filled from what the bank registered and they are
   * changeable, so the agents read **these** rather than reading the register
   * behind them: a block a visitor can edit whose edits no agent reads is a
   * form, and this block is the best argument in the whole demonstration.
   *
   * Optional because the fifteen actions predate the block and ask for none of
   * it. See `ActionKnows`.
   */
  known?: Answers
  /** The estate as this visitor has left it. The only door into a derivation. */
  estate: Estate
  period: Period
  /**
   * What the answer is about, once the work has been set going: the report that
   * was raised, or the datum that was chosen.
   *
   * It is the one thing about a run that goes into the address, which is what
   * makes an answer forwardable and what makes a reload land on the answer
   * rather than on an empty form. A declaration that wants to survive being
   * shared therefore puts everything it needs into the subject — the half-typed
   * form does not travel, on the same rule the rest of this environment follows.
   */
  subject: string | null
}

/** What the shell may do to the session on the visitor's behalf when the work starts. */
export interface CommitApi {
  estate: Estate
  raiseDemand: (demand: RaisedDemand) => void
  period: Period
}

/**
 * WHERE AN ANSWER GOES ON TO, WHERE IT GOES ON ANYWHERE.
 *
 * Declared rather than written into a screen, for the reason everything else
 * here is: an action that offered a way onward from inside the shell would be
 * the first branch in the shell that knew which action it was drawing.
 *
 * It exists because the same chain is entered at more than one point. Deriving
 * requirements for a demand nobody has raised before is one of three ways a
 * change arrives — the other two being a change to a report that already exists
 * and a change at a register, traced backwards — and those two are the ones
 * that carry the volume in real life. They were reachable only from a screen
 * this action replaced, so without this they would still run and nobody could
 * get to them.
 */
export interface ActionOnward {
  label: string
  detail: string
  /**
   * What changes in the address. Merged over the open view.
   *
   * A function where the onward move is about the thing this run answered
   * about — the datum that was traced, the wording that was searched for. A
   * "see it drawn" that landed on the lineage tab with nothing selected would
   * be a way onward that made the visitor start again, which is worse than not
   * offering one.
   */
  go: Partial<ViewState> | ((subject: string | null) => Partial<ViewState>)
}

/**
 * THE BLOCK OF FACTS THIS QUESTION DOES NOT ASK FOR, BECAUSE THEY ARE ALREADY
 * REGISTERED.
 *
 * A situation asks for a fact about this bank when one of the agents it runs
 * reads it — which is computed rather than listed, from *a situation names its
 * agents* against *a field names its readers*. What a declaration carries is
 * the answer to that computation and the pre-fill that goes with it, so the
 * shell can draw the block, mark what still has to be supplied and hold the
 * gate without knowing which situation it is drawing.
 *
 * Two field models meet here, and deliberately. `ActionField` above is a
 * question an action asks, with a string for an answer; `Field` is a registered
 * fact, with a typed value, a named reader, a reason and — where answering it
 * wrongly costs something — a warning. They are different things and the second
 * one is the block §5 of the design is about. Whether the eight situations'
 * *own* questions eventually move onto `Field` as well is Tasks 10 to 12's to
 * settle, when those lists are written.
 */
export interface ActionKnows {
  /** The fields, in the order the block draws them: perimeter, then basis, then the lines the bank drew. */
  fields: readonly Field[]
  /** What they arrive answered with, out of what this bank registered. */
  prefill: (profile: BankProfile) => Answers
}

/**
 * WHAT ONE ROW OF A CHAIN'S ANSWER IS ABOUT, IN THE WORDS OF THE WORK.
 *
 * The declaration that turns four blocks into one table. A chain is about
 * something — requirements, attributes, controls, deviations — and every agent
 * in it answers a different question about the *same* things; §7 wants those
 * answers side by side on one row rather than in four tables a reader has to
 * hold in their head.
 *
 * Two fields, because the table needs exactly two things it cannot work out.
 * What the column naming the thing is called, and what one of them is called
 * given the id the chain passes around. Everything else — which columns, which
 * tabs, what is still outstanding — is already declared with the agent or
 * counted off the rows.
 *
 * **Its presence is what makes an action a chain**, and it is the only thing
 * that does. Nothing in `ui/Action.tsx` asks which action it is drawing; it
 * asks whether the thing it is drawing says what its rows are about.
 */
export interface ChainAbout {
  /** The column that names the thing: *Datum*, *Term*, *Control*, *What fell*. */
  column: string
  /** One of them, from the id the chain carries — out of the estate's own registers. */
  name: (id: string) => string
}

export interface ActionRun {
  asks: readonly SubQuestion[]
  /** The registered facts these agents read. See `ActionKnows`. */
  knows?: ActionKnows
  agents: readonly ActionAgent[]
  /**
   * What one row of this answer is about, where the answer is a chain's.
   *
   * Absent on the fifteen actions that predate the chains: their blocks are
   * answers to different questions rather than four readings of one set of
   * things, so each of them is its own table and a row is about itself.
   */
  about?: ChainAbout
  /**
   * WHY THE ROWS THAT NEED NOBODY NEED NOBODY, ACROSS THE WHOLE ROW.
   *
   * §7's sentence — *"19 rows refer to an existing term, are covered by a check
   * that already runs, and are present for every entity. Those rows need
   * nothing from you."* — and it is declared on the chain rather than on an
   * agent because its criterion is a conjunction of three different agents'
   * findings. That is exactly why it did not exist while every block had a
   * table of its own: the deciding is at the front of a chain and the knowing
   * is at the back, so no block could ever evaluate all three clauses.
   *
   * The criterion, never the count. The count, the sentence's subject and the
   * button's target are one derived set read off the rows at render — see
   * `needsNobodyOn` — and what may be claimed with it is guarded by
   * `bulkFaults`. Written as a plural predicate, to follow *"N rows"*.
   */
  bulk?: string
  /**
   * The blocks this answer counts and credits to nobody. Drawn after the
   * agents', never instead of them — see `ActionCounted` for why an action is
   * allowed to have a half with no agent behind it at all.
   */
  counted?: readonly ActionCounted[]
  /** Ways onward from this answer. Drawn under it, never instead of it. */
  seeAlso?: readonly ActionOnward[]
  /**
   * What has to exist before the agents can answer, and what the answer is
   * about. Returns the subject — the demand it raised, or the datum that was
   * chosen — or null where the action needs nothing to exist first.
   */
  commit?: (answers: Readonly<Record<string, string | string[]>>, api: CommitApi) => string | null
  run: (input: ActionInput) => ActionOutcome
  /** What the file a visitor takes away is called. */
  exportAs: string
}

/**
 * WHAT THE SHELL TAKES, WHICH IS LESS THAN AN ACTION AND MORE THAN A CHAIN.
 *
 * `ui/Action.tsx` draws a question, the agents that will work on it, what you
 * supply, the button with the name of the work, the run and the outcome. None
 * of that needs a block or a trigger — those say where an action is *listed*,
 * and one of the two things this shell now draws is not listed in a block at
 * all. So the shell asks for exactly what it draws, and both an action and a
 * situation are one of these.
 */
export interface Runnable {
  id: string
  /** The question somebody arrives with, in their words rather than the model's. */
  question: string
  /** The name of the work. Never "Run". */
  button: string
  /** What comes back. */
  returns: string
  /**
   * THE SITUATION THIS IS, WHERE IT IS ONE OF THE EIGHT.
   *
   * The one thing the shell is told about the kind of thing it is drawing, and
   * it is told rather than deduced for one reason: a situation is marked with a
   * star everywhere its name stands on a screen, without exception, and the
   * heading of its own screen is the most conspicuous place its name stands. A
   * shell that worked it out from the id would be guessing; a shell that never
   * marked it would put the one place a visitor cannot miss outside the rule
   * that holds everywhere else.
   *
   * It says *which kind*, never *which one*. There is no branch anywhere in the
   * shell that knows a set-up from a reconciliation.
   */
  situationId?: string
  runs: ActionRun
}

export interface Action {
  id: string
  block: BlockId
  trigger: TriggerId
  /** The question somebody arrives with, in their words rather than the model's. */
  question: string
  /** The name of the work. Never "Run". */
  button: string
  /** What comes back, so a tile can say what it would produce before it produces it. */
  returns: string
  /**
   * THE SCREEN THAT ALREADY ANSWERS THIS, WHERE ONE DOES.
   *
   * Four of the fifteen have an answer in the environment today — the four
   * screens that used to be the "ways in", each of which turns out to be one
   * block's action of one trigger wearing a navigation group as a hat. They
   * are addressed through the block now: `#/requirements?do=explore` rather
   * than `#/explore`.
   *
   * The other eleven answer null, and the screens listing them say so in
   * words. A declaration that claimed an answer which is not there would put
   * a button on a tile that leads nowhere, and a button that visibly does
   * nothing does not read as candid — it reads as broken.
   */
  answeredBy: TriggerId | null
  /**
   * WHAT THE SHELL NEEDS TO RUN IT, WHERE IT HAS BEEN DECLARED.
   *
   * The point of the whole file. An action with one of these is a working
   * action: `ui/Action.tsx` draws its sub-questions, runs its agents, shows
   * their blocks and records the decisions, and knows nothing about which
   * action it happens to be drawing. An action without one is named on its
   * block and marked as not built yet, which is candid; a button that lights up
   * and does nothing is not.
   */
  runs?: ActionRun
}

export const ACTIONS: readonly Action[] = [
  /* ------------------------------------------- Requirements & Definitions */
  {
    id: 'search-the-repository',
    block: 'requirements',
    trigger: 'explore',
    question: 'I want to search the requirements repository',
    button: 'Search the repository',
    returns: 'whether this concept exists already, in which reports, under which definition — and the near misses',
    answeredBy: 'explore',
    runs: searchTheRepository,
  },
  {
    id: 'derive-data-requirements',
    block: 'requirements',
    trigger: 'change',
    question: 'A new reporting demand is arriving. What do I need?',
    button: 'Derive data requirements',
    returns: 'requirements in stacks, each with its term, attribute, critical status, quality demands and availability',
    answeredBy: 'change',
    runs: deriveDataRequirements,
  },
  {
    id: 'check-the-approval-queue',
    block: 'requirements',
    trigger: 'run',
    question: 'What is waiting for approval, and on whose desk?',
    button: 'Check the approval queue',
    returns: 'the new terms that are stuck, how long they have waited, and who is holding each one',
    answeredBy: null,
    runs: checkTheApprovalQueue,
  },
  {
    id: 'show-the-definition-as-it-stood',
    block: 'requirements',
    trigger: 'prove',
    question: 'Which definition held in June 2024?',
    button: 'Show the definition as it stood',
    returns: 'the wording of the time, the change that replaced it, and the reason it was replaced',
    answeredBy: null,
    runs: showTheDefinitionAsItStood,
  },

  /* ------------------------------------------------------------- Sourcing */
  {
    id: 'check-availability',
    block: 'sourcing',
    trigger: 'explore',
    question: 'Do we have this already, and for which entities?',
    button: 'Check availability',
    returns: 'the seven-degree answer per entity, with how far back the history goes',
    answeredBy: null,
    runs: checkAvailability,
  },
  {
    id: 'propose-the-golden-source',
    block: 'sourcing',
    trigger: 'change',
    question: 'Where should this come from?',
    button: 'Propose the golden source',
    returns: 'the authoritative register with its reasoning, the candidates that contradict it, and a draft amendment',
    answeredBy: null,
    runs: proposeTheGoldenSource,
  },
  {
    id: 'check-this-periods-deliveries',
    block: 'sourcing',
    trigger: 'run',
    question: 'What arrived this month?',
    button: 'Check the deliveries',
    /*
      Both halves, because only one of them has an agent behind it. This said
      "per entity: on time, complete, and where it departs from what was
      signed", which describes the arrivals and nothing else — and the line
      above it on screen names the one agent that will work on this. A reader
      taking the second sentence as the provenance of the first would credit
      the agreement agent with exactly the work the owners did not buy, out of
      the layout rather than out of any claim.
    */
    returns:
      'per entity: on time and complete against what was signed — and the places where the three documents describing that arrangement disagree with each other',
    answeredBy: null,
    runs: checkTheDeliveries,
  },
  {
    id: 'trace-to-source',
    block: 'sourcing',
    trigger: 'prove',
    question: 'Where did this figure come from?',
    button: 'Trace to source',
    returns: 'the path back to the register it originated in, with the breaks in it marked',
    answeredBy: null,
    runs: traceToSource,
  },

  /* --------------------------------------------- Integration & Products */
  {
    id: 'explain-this-transformation',
    block: 'integration',
    trigger: 'explore',
    question: 'What does this step actually do?',
    button: 'Explain this transformation',
    returns: 'the logic in plain language, tied back to the lexicon term and the attribute',
    answeredBy: null,
    runs: explainThisTransformation,
  },
  {
    id: 'propose-the-mapping',
    block: 'integration',
    trigger: 'change',
    question: 'How does this get from source to data product?',
    button: 'Propose the mapping',
    returns: 'the proposed step and where it would land',
    answeredBy: null,
    runs: proposeTheMapping,
  },
  {
    id: 'show-the-build-chain',
    block: 'integration',
    trigger: 'prove',
    question: 'Show me the chain from source to reported line',
    button: 'Show the build chain',
    returns: 'the whole chain, with the undocumented steps marked as undocumented',
    answeredBy: null,
    runs: showTheBuildChain,
  },

  /* --------------------------------------- Quality, Controls & Lineage */
  {
    id: 'show-the-rules',
    block: 'quality',
    trigger: 'explore',
    question: 'Which rules watch this, and what do they check?',
    button: 'Show the rules',
    returns: 'the rules standing over this attribute, or the fact that there are none',
    answeredBy: null,
    runs: showTheRules,
  },
  {
    id: 'propose-dq-requirements',
    block: 'quality',
    trigger: 'change',
    question: 'Which quality demands follow from this?',
    button: 'Propose DQ requirements',
    returns: 'draft checks derived from the definition and the critical status',
    answeredBy: null,
    runs: proposeDqRequirements,
  },
  {
    id: 'run-the-checks',
    block: 'quality',
    trigger: 'run',
    question: 'Run the checks on a month and show me what broke',
    button: 'Run the checks',
    returns: 'outcomes per entity, with the deviations and how large each one is',
    answeredBy: 'run',
    runs: runTheChecks,
  },
  {
    id: 'assemble-the-evidence-pack',
    block: 'quality',
    trigger: 'prove',
    question: 'Somebody is asking what stands behind this control',
    button: 'Assemble the evidence pack',
    returns: 'what ran, what came out, and who signs — as something you can hand over',
    answeredBy: 'prove',
    runs: assembleTheEvidencePack,
  },
]

export function actionsForBlock(blockId: BlockId): Action[] {
  return ACTIONS.filter((action) => action.block === blockId)
}

export function actionsForTrigger(trigger: TriggerId): Action[] {
  return ACTIONS.filter((action) => action.trigger === trigger)
}

/**
 * Null rather than a throw, for the reason every other lookup reached from a
 * URL answers null: an address is typed, truncated and forwarded, and a blank
 * screen with a stack trace is the one failure this environment cannot afford
 * in front of the people it is being shown to.
 */
export function actionById(id: string): Action | null {
  return ACTIONS.find((action) => action.id === id) ?? null
}

/**
 * EVERY DECLARED ACTION THAT WOULD PUT THIS AGENT TO WORK.
 *
 * Read off the declarations rather than listed anywhere, because a second list
 * of which agent runs where is a second thing to keep in step with the
 * fifteen — and the day an agent joins an action, a hand-written list goes on
 * saying it does not.
 */
export function actionsRunning(capabilityId: string): Action[] {
  return ACTIONS.filter((action) => action.runs?.agents.some((agent) => agent.capabilityId === capabilityId) === true)
}

/**
 * THE ACTIONS THAT RUN THIS AGENT AND NOTHING ELSE — WHICH IS WHAT "RUN IT ON
 * ITS OWN" HAS TO MEAN, AND WHY IT IS A LIST RATHER THAN AN ANSWER.
 *
 * The agent list is a door for somebody who has decided which single piece of
 * work they want doing, so the thing it should open is an action in which that
 * agent is the whole of the work. An action that runs four agents is a
 * perfectly good destination for a *situation*; offered from a row that names
 * one agent it would set three others going that nobody asked for, and the
 * screen would have quietly answered a wider question than it was asked.
 *
 * **It returns however many there are, and that is the point.** Of the twelve,
 * three have exactly one such action, one has two, seven appear only in
 * actions that run other agents beside them, and one appears in no action at
 * all. Collapsing that spread into a single nullable answer would mean picking
 * for the agent with two — and `model/agents.ts` has already set out at length
 * what a tie-break costs: a destination chosen by whichever action happens to
 * be declared first is a destination chosen by nobody. So the caller is handed
 * the truth and draws it.
 *
 * There is deliberately no invented action here for the seven and the one.
 * A row with nowhere to go says so on the screen; a row pointed at an action
 * written to fill it would be the environment claiming a capability it has
 * not been given.
 */
export function soloActionsFor(capabilityId: string): Action[] {
  return actionsRunning(capabilityId).filter((action) => action.runs?.agents.length === 1)
}

/** The action a block answers with a given trigger, where it has one. */
export function actionFor(blockId: BlockId, trigger: TriggerId): Action | null {
  return ACTIONS.find((action) => action.block === blockId && action.trigger === trigger) ?? null
}
