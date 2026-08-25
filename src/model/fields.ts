import type { UnbuiltDependency } from './types'
import { entities } from './entities'
import { isPeriod, type Period } from './periods'

/**
 * WHAT A SITUATION ASKS A PERSON FOR, AND WHY IT IS A MODEL RATHER THAN A FORM.
 *
 * Eight situations each open with a block of questions, and every one of those
 * blocks was going to be written out as markup: a label, a control, a hint
 * underneath. That is how a form is built and it is the wrong shape here,
 * because this environment makes three claims about its own questions that no
 * amount of markup can be held to.
 *
 * **It claims every question is read by something.** Not asked for the record,
 * not asked because the old form asked it — read, by a named agent, which is
 * why `readBy` is required and why the test checks the ids against the
 * catalogue. A field naming an agent that does not exist is a question nobody
 * will ever use the answer to, and it is exactly the kind of thing that
 * survives a rename in silence.
 *
 * **It claims it can say why.** The info panel's third heading is *what it
 * needs from you, and why*, and the design is explicit that the line under
 * each field says not *that* it is asked but **why the agent cannot work
 * without it**. That sentence is a property of the field, so it lives on the
 * field; written into a component it would exist for one screen and be
 * retyped, differently, for the next.
 *
 * **It claims nothing is asked twice.** Eight of these questions are facts
 * about this bank that recur across situations, registered once and pre-filled
 * everywhere — see `bankProfile.ts`. Pre-filling is a lookup from a field id
 * to a registered value, and a field id only exists because a field is data.
 *
 * WHAT THIS FILE IS NOT.
 *
 * It holds no fields. The eight that only this bank knows are in
 * `bankProfile.ts`; the rest arrive with the situations that ask them. What is
 * here is the vocabulary and the behaviour every one of them is held to: the
 * eight input kinds, where options may come from, what counts as an answer,
 * and the gate that decides whether the agents may start. Screens are built on
 * top of this and none of them is built yet, which is deliberate — the shape
 * has to be settled before eight screens are written against it, not after.
 */

/**
 * THE NINE INPUT KINDS, WHICH ARE THE DESIGN'S OWN AND NOT A SUPERSET.
 *
 * `cascading` is the one worth naming: framework → module → templates →
 * version is a single choice made in stages, and flattening it to a dropdown
 * would put several hundred combinations in one list. `period` is a month in
 * this record rather than a free date, and `upload` is the only kind that
 * holds no value here at all — see `valueKindOf`.
 *
 * `measure` is the ninth and it arrived late, out of a field that was asking
 * its question and answering half of it itself. The design's threshold is not
 * twenty-five thousand euro; it is twenty-five thousand euro **read at debtor
 * level rather than per instrument**, and it says in as many words that the
 * level is the part no supervisory package can contain. Held as a `number`
 * with *EUR per debtor* written into its unit, the level was a caption: a
 * visitor who reads the boundary the other way had their answer refused by
 * the unit check and handed back the bank's, with nothing on screen to say
 * why. So a measure is a figure **and** the basis it is counted on, and the
 * basis is chosen from the field's own options like any other choice.
 *
 * It is a kind rather than a fix for one field on purpose. Every limit, floor
 * and tolerance in this domain is read at some level — per debtor, per
 * instrument, per entity, per portfolio — and the next field that asks for one
 * gets the same shape instead of the same caption.
 */
export const INPUT_KINDS = [
  'text',
  'textarea',
  'dropdown',
  'cascading',
  'multi',
  'period',
  'number',
  'measure',
  'upload',
] as const

export type InputKind = (typeof INPUT_KINDS)[number]

export interface Option {
  id: string
  label: string
}

/**
 * A register in this estate that a field may offer as its options.
 *
 * One today, and a union rather than a string on purpose: a field naming a
 * register that does not exist should not compile, because the alternative is
 * a dropdown that renders empty and reads as *there are none of these* rather
 * than as *this was wired to nothing*.
 */
export type RegisterName = 'entities'

/**
 * WHERE THE OPTIONS COME FROM, AND WHY THE FOURTH CASE HAD TO EXIST.
 *
 * Three of these are ordinary: a literal list where the choices are named by
 * the rules themselves, a register where the estate already holds them, and
 * nothing at all where the person types or uploads.
 *
 * The fourth is the honest one. Some fields — the derogations and national
 * options that apply to *this* bank, above all — can only be chosen from a
 * structured index of policy and regulation, and that index is one of the six
 * preconditions nobody has built. A list typed out here would be this
 * environment quietly inventing the very register it argues has to be funded,
 * and a visitor would have no way to tell the invented list from a real one.
 * So the field carries what is missing and what its absence costs, in the same
 * shape `capabilities.ts` uses for exactly this, and the screen says so where
 * four screens already say that nothing on the selected list answers a
 * question.
 */
export type OptionSource =
  | { from: 'typed' }
  | { from: 'list'; options: readonly Option[] }
  | { from: 'register'; register: RegisterName }
  | { from: 'unbuilt'; dependency: UnbuiltDependency }

export interface Field {
  id: string
  label: string
  kind: InputKind
  /**
   * WHETHER THE AGENTS MAY START WITHOUT AN ANSWER — THE GATE, AND NOT THE
   * ASTERISK.
   *
   * The two were one thing here and they are not the same claim. This one is
   * about the agents: the availability agent cannot answer coverage over a
   * perimeter of no entities, so a run without one is a run whose every figure
   * is an artefact. It is a property of the field rather than of the screen so
   * that no two screens can disagree about it, and `missingRequired` is where
   * it bites.
   *
   * The asterisk is about the *visitor*: §2.1 gives it one meaning — *required
   * before the agents can start*, against *everything else is pre-filled from
   * what this bank already registered, and changeable*. A field that arrives
   * answered is in the second half of that sentence, whatever the gate says
   * about it, and marking it would print six asterisks on the one block the
   * design describes as the part you do not have to fill in. See
   * `mustBeSupplied`, which is the question a label should ask.
   */
  required: boolean
  /**
   * The capabilities that read the answer, by id, at least one. Several is
   * ordinary rather than exceptional — the design's own tables answer *who
   * reads it* with "all three" as often as with one name — and a single
   * reader would force every such field to be written out twice or to name one
   * agent and lie about the others.
   */
  readBy: readonly string[]
  /**
   * One sentence: why the agent cannot work without it. Not what the field is,
   * and not that it is required.
   */
  why: string
  options: OptionSource
  /** The unit a figure is counted in. Required on the two counted kinds, forbidden elsewhere. */
  unit?: string
  /**
   * THE LINE THAT SAYS WHAT ANSWERING THIS WRONG COSTS, MARKED YELLOW.
   *
   * Two of the eight need it and neither is optional. Declaring more precision
   * than you hold manufactures failures; criticality is not computable and an
   * environment that let it look computed would be making the claim the design
   * forbids. It is separate from `why` because they are read at different
   * moments — `why` while deciding whether to answer, this while deciding
   * *what* to answer — and because a warning folded into a reason stops
   * looking like a warning.
   */
  warning?: string
}

/**
 * WHAT AN ANSWER IS, AND WHY IT IS A UNION RATHER THAN A STRING.
 *
 * Everything a person supplies could be held as text, and every screen that
 * wanted to do anything with it would parse it back out. A threshold is the
 * case that settles it: *counted, never stored* is the rule this whole
 * environment is built on, and a figure typed into a string is a figure that
 * has to be read back with whatever decimal separator the visitor's keyboard
 * produced before anything can be compared with it. So an amount is a number
 * with its unit beside it, a month is a month this record holds, and a
 * selection is the option's id rather than its label — because a label is what
 * a screen prints, and printing changes.
 */
export type FieldValue =
  | { kind: 'text'; text: string }
  | { kind: 'choice'; option: string }
  | { kind: 'choices'; options: readonly string[] }
  | { kind: 'amount'; amount: number; unit: string }
  | { kind: 'measure'; amount: number; unit: string; basis: string }
  | { kind: 'period'; period: Period }

/** What has been supplied so far, by field id. Absent means unanswered. */
export type Answers = Readonly<Record<string, FieldValue>>

/**
 * The kinds that offer something to choose from — a measure among them,
 * because the basis its figure is read on is chosen exactly like a dropdown's
 * option and is checked against the field's list in the same way.
 */
export function takesOptions(kind: InputKind): boolean {
  return kind === 'dropdown' || kind === 'cascading' || kind === 'multi' || kind === 'measure'
}

/** The kinds that carry a figure, and so must say what it is counted in. */
export function isCounted(kind: InputKind): boolean {
  return kind === 'number' || kind === 'measure'
}

/**
 * The shape of value this kind of input produces, or null where it produces
 * none. Only `upload` produces none: a file is handed over and read by
 * whatever reads it, and it is not something this model pre-fills, compares or
 * carries into the next situation.
 */
export function valueKindOf(kind: InputKind): FieldValue['kind'] | null {
  switch (kind) {
    case 'text':
    case 'textarea':
      return 'text'
    case 'dropdown':
    case 'cascading':
      return 'choice'
    case 'multi':
      return 'choices'
    case 'number':
      return 'amount'
    case 'measure':
      return 'measure'
    case 'period':
      return 'period'
    case 'upload':
      return null
  }
}

/** The options this field offers, resolved. Empty where there is nothing to offer. */
export function optionsFor(field: Field): readonly Option[] {
  switch (field.options.from) {
    case 'list':
      return field.options.options
    case 'register':
      return registerOptions(field.options.register)
    /* An unbuilt register offers nothing, which is the whole of its content. */
    case 'unbuilt':
    case 'typed':
      return []
  }
}

function registerOptions(register: RegisterName): readonly Option[] {
  switch (register) {
    case 'entities':
      return entities.map((entity) => ({ id: entity.id, label: entity.name }))
  }
}

/**
 * WHAT A SCREEN PRINTS FOR ONE CHOSEN VALUE, WHICH IS NOT ALWAYS A LOOKUP.
 *
 * A stored value is an option's id, because a label is what a screen prints
 * and printing changes. Every component that draws a chosen value therefore
 * has to turn the id back into a label — and for one field in this
 * environment there is no list to turn it back in. The derogations that apply
 * to this bank are chosen from a register nobody has built, so what a visitor
 * has is the sentence they wrote: **the value is its own label**, which used
 * to be a rule living in a comment. A component reading `label` off an option
 * that does not exist draws a blank chip where a sentence should be, and the
 * environment loses the one field whose emptiness it was trying to be honest
 * about.
 *
 * So the rule is a function rather than a note. Anything that prints a chosen
 * value comes through here and cannot get it wrong, whether or not the field
 * behind it has options at all.
 */
export function labelOf(field: Field, chosen: string): string {
  const option = optionsFor(field).find((candidate) => candidate.id === chosen)
  return option ? option.label : chosen
}

/** What is missing behind this field's options, where anything is. */
export function unbuiltBehind(field: Field): UnbuiltDependency | null {
  return field.options.from === 'unbuilt' ? field.options.dependency : null
}

/**
 * WHETHER THIS FIELD CAN BE CHECKED AGAINST ANYTHING.
 *
 * A choice out of a list or a register can be held to it. A choice out of a
 * register nobody has built cannot be held to anything, and pretending
 * otherwise would reject every answer a person gave. That the environment
 * cannot check these is a consequence of the missing precondition rather than
 * a hole in this model, and it is the sort of thing worth being able to say
 * out loud on a screen.
 */
function checkable(field: Field): boolean {
  return field.options.from === 'list' || field.options.from === 'register'
}

/**
 * EVERYTHING WRONG WITH THIS FIELD, AND EMPTY WHERE THERE IS NOTHING.
 *
 * A validator rather than a set of types, because the fields it guards are
 * data: they arrive as literals in `bankProfile.ts` today and in eight
 * situations' own lists later, and each of those lists gets a test that runs
 * every one of its fields through here. A rule pinned once and enforced over
 * every list that ever arrives is the only version of this that keeps working
 * after the person who wrote the rule has stopped reading the diffs.
 */
export function problemsWith(field: Field): string[] {
  const problems: string[] = []

  if (field.id.trim() === '') problems.push('a field needs an id')
  if (field.label.trim() === '') problems.push(`${field.id}: a field needs a label`)
  if (field.readBy.length === 0) problems.push(`${field.id}: no capability reads this field`)
  if (new Set(field.readBy).size !== field.readBy.length) problems.push(`${field.id}: a reader is named twice`)

  if (field.why.trim() === '') problems.push(`${field.id}: no reason the agent cannot work without it`)
  /* A terminator with more text after it is a second sentence. */
  if (/[.!?]\s+\S/.test(field.why.trim())) problems.push(`${field.id}: the reason runs to more than one sentence`)

  if (takesOptions(field.kind)) {
    if (field.options.from === 'typed') problems.push(`${field.id}: a chooser with nothing to choose from`)
    if (checkable(field) && optionsFor(field).length === 0) problems.push(`${field.id}: an empty list of options`)
  } else if (field.options.from !== 'typed') {
    problems.push(`${field.id}: options on a field nobody chooses from`)
  }

  if (isCounted(field.kind) && (field.unit === undefined || field.unit.trim() === '')) {
    problems.push(`${field.id}: a figure with no unit`)
  }
  if (!isCounted(field.kind) && field.unit !== undefined) {
    problems.push(`${field.id}: a unit on something that is not counted`)
  }

  /*
    Which fields need a warning is a judgement about the question they ask, and
    a list of them here would be one file's knowledge written into another's
    rules. That an existing one says something is not a judgement: the line is
    drawn in yellow beside the field, and an empty one is a marked, coloured,
    entirely blank paragraph.
  */
  if (field.warning !== undefined && field.warning.trim() === '') {
    problems.push(`${field.id}: a warning that says nothing`)
  }

  return problems
}

/** Whether this value is the kind of thing this field takes, and one it allows. */
export function matches(field: Field, value: FieldValue): boolean {
  if (value.kind !== valueKindOf(field.kind)) return false

  switch (value.kind) {
    case 'text':
      return typeof value.text === 'string'
    case 'choice':
      return !checkable(field) || optionsFor(field).some((option) => option.id === value.option)
    case 'choices':
      return (
        !checkable(field) ||
        value.options.every((chosen) => optionsFor(field).some((option) => option.id === chosen))
      )
    case 'amount':
      return Number.isFinite(value.amount) && value.unit === field.unit
    case 'measure':
      return (
        Number.isFinite(value.amount) &&
        value.unit === field.unit &&
        (!checkable(field) || optionsFor(field).some((option) => option.id === value.basis))
      )
    case 'period':
      return isPeriod(value.period)
  }
}

/**
 * Whether this field has an answer: present, of the right shape, and not
 * empty. Empty and absent are one thing here on purpose — a perimeter cleared
 * of every entity and a perimeter never filled in are the same unanswered
 * question, and on screen they look identical.
 *
 * A figure of zero is an answer. Somebody who sets a threshold to nothing has
 * said something about their population, and refusing it would be this model
 * deciding which figures a bank is allowed to hold.
 */
export function isAnswered(field: Field, value: FieldValue | undefined): boolean {
  if (value === undefined) return false
  if (!matches(field, value)) return false

  switch (value.kind) {
    case 'text':
      return value.text.trim() !== ''
    case 'choice':
      return value.option.trim() !== ''
    case 'choices':
      return value.options.length > 0
    case 'measure':
      /*
        A figure with no basis under it is half an answer, and the half that is
        missing is the one only this bank can supply. It reaches here from a
        field whose bases nobody has listed, where `matches` has nothing to
        check the basis against.
      */
      return value.basis.trim() !== ''
    case 'amount':
    case 'period':
      return true
  }
}

/**
 * THE GATE. Which required fields are still unanswered, in the order they are
 * asked.
 *
 * In their own order because this is what the screen prints when somebody
 * presses the button with the name of the work on it, and a list that named
 * the last field first would send them scrolling past the one above it.
 */
export function missingRequired(fields: readonly Field[], answers: Answers): Field[] {
  return fields.filter((field) => field.required && !isAnswered(field, answers[field.id]))
}

/** Whether the agents may start. */
export function canStart(fields: readonly Field[], answers: Answers): boolean {
  return missingRequired(fields, answers).length === 0
}

/**
 * WHETHER THIS IS ONE THE VISITOR HAS TO SUPPLY — WHICH IS WHAT AN ASTERISK
 * SAYS, AND IS NOT WHAT `required` SAYS.
 *
 * §2.1 is one sentence with two halves: a **\*** marks what must be answered
 * before the agents can start, and *everything else is pre-filled from what
 * this bank already registered, and changeable*. The eight facts only this
 * bank knows are the second half — §6.1 lists them as one row and puts no
 * asterisk on it — and six of them hold the gate all the same, because the
 * agents genuinely cannot run on a perimeter of nothing. Both statements are
 * true and they are about different things.
 *
 * So the mark is not read off the field alone. A required field arrives with
 * an answer: nothing is being asked of the visitor, and an asterisk beside a
 * filled control is an instruction to do what has already been done. Clear it
 * and the mark comes back with the gate, which is the moment it means
 * something.
 *
 * It takes the answers as they stand rather than a flag, so that a screen
 * cannot hold a stale one. Everything the block draws goes through here, and
 * a component that reads `required` straight off the field is the only way to
 * get this wrong.
 */
export function mustBeSupplied(field: Field, answers: Answers): boolean {
  return field.required && !isAnswered(field, answers[field.id])
}

/**
 * ONE STORED ANSWER, CHECKED AGAINST ITS OWN FIELD, OR NOTHING.
 *
 * The session already holds itself to this rule and the argument is the same:
 * a stored answer outlives the code that wrote it, so a file somebody
 * hand-edited and a browser two versions old are the same input and both meet
 * the same bar. What is different here is that the check needs the *field* —
 * only the field knows that a cadence has two options and that a threshold is
 * counted in euro per debtor — which is why this lives beside the field model
 * rather than in the reader that calls it.
 */
export function readFieldValue(field: Field, raw: unknown): FieldValue | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const value = raw as Record<string, unknown>

  const expected = valueKindOf(field.kind)
  if (expected === null || value.kind !== expected) return null

  if (expected === 'text') {
    if (typeof value.text !== 'string') return null
    return matched(field, { kind: 'text', text: value.text })
  }

  if (expected === 'choice') {
    if (typeof value.option !== 'string') return null
    return matched(field, { kind: 'choice', option: value.option })
  }

  if (expected === 'choices') {
    if (!Array.isArray(value.options) || value.options.some((option) => typeof option !== 'string')) return null
    return matched(field, { kind: 'choices', options: value.options as string[] })
  }

  if (expected === 'measure') {
    if (typeof value.amount !== 'number' || typeof value.unit !== 'string' || typeof value.basis !== 'string') {
      return null
    }
    return matched(field, { kind: 'measure', amount: value.amount, unit: value.unit, basis: value.basis })
  }

  if (expected === 'amount') {
    /*
      A figure that arrives as a string is refused rather than parsed. Parsing
      it here would be the one place in this environment where a number came
      out of text, and it would come out differently depending on which
      separator the machine that wrote the file was using.
    */
    if (typeof value.amount !== 'number' || typeof value.unit !== 'string') return null
    return matched(field, { kind: 'amount', amount: value.amount, unit: value.unit })
  }

  if (typeof value.period !== 'string' || !isPeriod(value.period)) return null
  return matched(field, { kind: 'period', period: value.period })
}

function matched(field: Field, value: FieldValue): FieldValue | null {
  return matches(field, value) ? value : null
}
