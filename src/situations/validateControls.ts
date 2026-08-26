import type { AgentAnswer, FieldOption, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import {
  controlsAsAt,
  controlsForAttribute,
  missingChecks,
  regimeLabel,
  rulesRequiredBy,
  type Control,
} from '../model/controls'
import { runsForRule, runsIn, type DQRun } from '../model/dqRuns'
import { deliversIn, entityById } from '../model/entities'
import { lineageNodeId } from '../model/nodeIds'
import { packFor } from '../model/evidence'
import { periodIndex, periodLabel, periods, type Period } from '../model/periods'
import { requirementsForUseCase } from '../model/requirements'
import { useCases } from '../model/useCases'
import {
  AUDIENCES,
  audienceLabel,
  isAudience,
  layersFor,
  readsFrameworks,
  saysTo,
  scopeFor,
  signOffSays,
  type Audience,
} from '../model/evidencePack'
import {
  TESTING,
  concludesDesign,
  concludesOperation,
  deviationsCounted,
  isTesting,
  type EvidenceKind,
  type Testing,
} from '../model/controlTesting'
import {
  ISSUE_REGISTER_FIELDS,
  entryFor,
  registerCells,
  type CriticalityRating,
  type RegisterEntry,
  type Shortcoming,
} from '../model/issueRegister'
import { LAST_PERIOD, listOf, one, reportOptions } from '../actions/shared'
import { carrying, chainNote, knownBy, population, registeredAmount, registeredRating } from './shared'

/**
 * VALIDATE CONTROLS AND COLLECT EVIDENCE — THE ONE THAT ENDS UP IN FRONT OF
 * SOMEBODY OUTSIDE THE DEPARTMENT.
 *
 * `control framework → DQ monitoring → lineage`. What stands over each figure,
 * what the checks under it actually did over the range, and the chain beneath
 * the ones that cannot be shown — which is the order somebody outside asks the
 * questions in.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT A ROW IS ABOUT, AND WHY IT CHANGED
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A row was one control over one element, and the table had one row in it. That
 * is not a pack; it is a control's detail page. A pack is assembled about a
 * **figure somebody outside is asking about**, and a figure is in a report — so
 * the question asks which report, the scope is every element that report rests
 * on, and a row is one of those elements.
 *
 * §6.7's own field says *which control or report*. This asks only for the
 * report, and the reason is the layering below: an audience is a statement
 * about how far into the estate the pack reaches, and one control is one
 * element with nothing to reach into. Asked about a single control the whole
 * argument of this screen collapses to a caption, so the field is answered at
 * the level where it is real. That is a narrowing of the design and it is
 * recorded as one.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * IT IS ONE LAYERED PACK, NOT FOUR — AND FOR ONE AUDIENCE IT IS THE WRONG
 * MODEL ENTIRELY
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A supervisor's pack contains the other three, because supervisors draw on
 * internal and external audit reports. And an inspection team accepts no
 * assembled pack at all: it is entitled to read-only access to all relevant
 * systems, databases and files and derives the figure again itself. For that
 * audience *assemble a pack* is not a slow way of doing the right thing, it is
 * the wrong thing, and the screen says so where the audience is chosen. The
 * layering itself — and the two layers nothing here can produce — is in
 * `model/evidencePack.ts`, with the reasoning.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * DESIGN AGAINST OPERATION, AND THE ITEM NOBODY COULD TEST
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The two questions are separate and neither may be answered from the other's
 * evidence — the rule, and the reason it is expressed as two functions that are
 * never handed each other's inputs, is in `model/controlTesting.ts`. Here it
 * shows up as two columns that disagree with each other on real rows, which is
 * the whole point: a control whose checks all passed can be asking for a check
 * nobody ever wrote.
 *
 * An operation is never concluded from a single close, so the question carries
 * a range rather than a month. And an item nobody could test counts as a
 * **deviation** rather than as a gap — which is why an element nothing stands
 * over comes back needing a decision rather than needing sourcing.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHERE THE REGISTER IS WRITTEN, AND WHY IT IS NOT THE FIRST AGENT'S
 * ─────────────────────────────────────────────────────────────────────────
 *
 * The issue register belongs to the pack, and the pack is the first agent's.
 * But half of what goes in it — what deviated, what could not be tested — is
 * not known until the second agent has run, and a register written before the
 * evidence is a register of one column. So it is written where the row is
 * complete: the design finding travels in the parcel, the runs are added, and
 * the six fields are filled once. That is the chain's own argument about itself
 * — the deciding is at the front and the knowing is at the back.
 */

const CLAIMED = ['the element', 'what stands over it', 'what the design says'] as const
const CANNOT_SHOW = ['the element', 'what could not be shown'] as const

/** How many closes the sample is drawn over when nobody says otherwise. */
const CLOSES_SAMPLED = '3'

export const validateControls: Runnable = {
  id: 'validate-controls',
  situationId: 'validate-controls',
  question: 'Somebody outside is asking what stands behind this figure. What can we actually show?',
  button: 'Validate controls and collect evidence',
  returns:
    'every element the report rests on, with the design of what stands over it and the operation of what ran, its issue register, and the chain beneath the ones nothing can show',

  runs: chainRun({
    exportAs: 'evidence-pack',
    knows: knownBy('validate-controls'),

    asks: [
      {
        id: 'which-figure',
        asks: 'Which figure, and over which closes',
        why: 'A pack is assembled about a report rather than about a control, because that is what somebody outside is asking about. Everything below is read as it stood then rather than as it stands today.',
        fields: [
          {
            id: 'report',
            label: 'The report',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the report…',
            options: reportOptions,
          },
          { id: 'period', label: 'Ending at the close of', kind: 'period', initial: LAST_PERIOD },
          {
            id: 'closes',
            label: 'Closes in the sample',
            kind: 'number',
            initial: CLOSES_SAMPLED,
            help: 'A design can be settled by a single walk-through. An operation never can — one close is a walk-through wearing a date — so this is the range, ending at the month above.',
          },
        ],
      },
      {
        id: 'for-whom',
        asks: 'Who is asking, and what you are testing',
        why: 'The audience decides what is in the pack, not only what is written over it. And the two questions asked of a control are different questions: neither answer may be read off the other’s evidence.',
        fields: [
          {
            id: 'audience',
            label: 'Who is asking',
            kind: 'choice',
            required: true,
            placeholder: 'Choose who is asking…',
            options: (): FieldOption[] =>
              AUDIENCES.map((audience) => ({ value: audience.id, label: audience.label })),
            help: 'A supervisor’s pack contains the other two — and a supervisor will derive the figure from the systems rather than read what you assembled.',
          },
          {
            id: 'testing',
            label: 'What you are testing',
            kind: 'choice',
            required: true,
            placeholder: 'Choose the question…',
            options: (): FieldOption[] => TESTING.map((entry) => ({ value: entry.id, label: entry.label })),
            help: 'Both are answered below. This is the one the pack concludes on, and the other is shown beside it so that neither can be mistaken for it.',
          },
        ],
      },
    ],

    /*
      WHAT ONE ROW OF THIS ANSWER IS ABOUT.

      An element the report rests on. The control framework says what stands
      over it and whether that framework asks for the right things, monitoring
      says what actually ran over the range, and lineage walks beneath the ones
      nothing could show — three readings of one element.

      How many elements there are is the audience's answer rather than the
      report's, which is what makes *for whom decides the contents* a fact about
      the table rather than a sentence above it.
    */
    about: { column: 'Element', name: (id) => attributeById(id).name },

    agents: [
      {
        capabilityId: 'smart-control-framework',
        reads: 'the control framework standing over the report’s elements at that close, and what was assembled behind it',
        doing: 'reading what stands behind the figure',
        /*
          WHAT STANDS OVER IT, AND WHETHER THAT IS THE RIGHT THING TO STAND
          OVER IT.

          Two different findings and the second is the one nobody looks for. A
          framework that insists on three kinds of check and gets two has a
          design deficiency whatever its runs did, and the column reads down: a
          reader assembling a pack for forty elements finds them by scanning a
          strip rather than by opening forty rows.
        */
        columns: ['What stands over it', 'Design'],
        title: 'What stands behind the figure',
        lead: 'A design is settled by reading the framework against what is written. Nothing in the month’s runs could settle it, and nothing here settles whether anything ran.',
        emptyBecause: 'That report rests on nothing this record holds at that close, so there is no pack to assemble.',

        answers: ({ answers, period }): AgentAnswer => {
          const reportId = one(answers, 'report')
          const audience = audienceOf(answers)
          const inScope = elementsOf(reportId, period)
          const scope = scopeFor(audience, inScope, period)

          /*
            Judged once per element rather than in the rows and again in the
            parcel. Two calls of one pure function cannot disagree, but a
            reader has to prove that to themselves before they can trust the
            handover — and the next thing anybody adds to a parcel will not be
            a pure function.
          */
          const judged = scope.map((attributeId) => {
            const seen = designSeen(attributeId, period, audience)
            return { attributeId, seen, design: concludesDesign(seen) }
          })

          const rows: ResultRow[] = judged.map(({ attributeId, seen, design }): ResultRow => {
            return {
              id: `design:${attributeId}`,
              about: attributeId,
              says: `${attributeById(attributeId).name} — ${frameworksNamed(attributeId, period, audience)} ${
                seen.frameworks > 1 ? 'stand' : 'stands'
              } over it. ${design.detail}`,
              cells: [standsOver(attributeId, period, audience), design.verdict],
              /*
                AN ITEM YOU CANNOT TEST COUNTS AS A DEVIATION AND NOT AS A GAP,
                so an element nothing stands over needs a decision rather than
                needing sourcing. The two standings are a hair apart on screen
                and a mile apart in meaning: *needs sourcing* says the datum is
                not there, and the datum is there — what is not there is anybody
                watching it.
              */
              standing: design.reached && seen.missing.length === 0 ? undefined : 'decide',
              proposal: null,
              /*
                AND NO NOTE, EVEN ON THE ROWS WITH THE WORST FINDING ON THEM.

                *Nothing stands over this element, and that counts as a
                deviation* was drawn here, one flag above the register's own
                flag saying the same thing in the row below — two findings' worth
                of ink for one finding. The rule it stated is in the monitoring
                agent's own line above the table, the register entry carries it
                as a limitation, and the standing on this row is `decide` rather
                than `sourcing`, which is the rule expressed as behaviour. Three
                places is already two more than it needs.
              */
              notes: [],
            }
          })

          const layers = layersFor(audience)
          const missing = layers.filter((layer) => !layer.producible)

          return {
            found:
              scope.length === 0
                ? `nothing this record holds stands behind that report at ${periodLabel(period)}`
                : `${scope.length} ${scope.length === 1 ? 'element' : 'elements'} in ${audienceLabel(audience).toLowerCase()}’s pack, out of the ${inScope.length} this report rests on`,
            /*
              WHAT IS IN THE PACK, COUNTED, AND WHAT IS IN IT THAT NOBODY HERE
              CAN HAND OVER.

              The layer list is the argument that this is one pack rather than
              four, and the two unproducible layers are the argument that for a
              supervisor it is the wrong artefact altogether. Both are facts
              about the pack rather than about any element, so they are said
              over the table rather than made into rows no agent could answer
              about.
            */
            headline: `${saysTo(audience)} ${layers.length} ${layers.length === 1 ? 'layer' : 'layers'} — ${layers
              .map((layer) => layer.name.toLowerCase())
              .join(' · ')}${
              missing.length === 0
                ? '.'
                : `, of which ${missing.length} cannot be produced here at all.`
            }`,
            rows,
            hands: handedOn(
              'elements the pack is about',
              [...CLAIMED],
              judged.map(({ attributeId, design }) =>
                carrying(attributeId, {
                  [CLAIMED[0]]: attributeById(attributeId).name,
                  [CLAIMED[1]]: frameworksNamed(attributeId, period, audience),
                  [CLAIMED[2]]: design.verdict,
                }),
              ),
            ),
          }
        },
      },

      {
        capabilityId: 'dq-monitoring',
        takesFrom: ['smart-control-framework'],
        reads: 'every run of every required check, at every book, over the closes you sampled',
        doing: 'testing what actually ran',
        /*
          HOW MUCH WAS TESTED, AND WHAT IT CONCLUDES.

          The items are the sample the conclusion rests on, and they are a cell
          rather than a sentence because the first thing anybody asks of an
          operating conclusion is how much it was drawn over. The register
          itself is not a cell — six fields across a row that already has six
          columns is a second table wearing the first one's markup — so it is
          the note the row opens to, in the six fields' own order.
        */
        columns: ['Items tested', 'Operation'],
        title: 'What actually ran, and what it concludes',
        lead: `An item nobody could test counts as a deviation rather than as a gap. The register beside each row carries all six fields, including the one nobody keeps — the date it was effectively remediated, with the evidence — and the management report over it is ${signOffSays().says}, which is weaker than it sounds.`,
        emptyBecause: 'Nothing reached this agent, so there is nothing to test.',

        answers: (given): AgentAnswer => {
          const { answers, known, period } = given
          const audience = audienceOf(answers)
          const closes = closesSampled(answers, period)
          const testing = testingOf(answers)
          const rating = registeredRating(known)
          const materiality = registeredAmount(known, 'materiality')
          /*
            THE BOOKS THIS BANK CONSOLIDATES, WHICH IS THE POPULATION THE SAMPLE
            IS DRAWN OVER.

            §5's own field, asked for by this chain and — until the sample was
            enumerated rather than counted off the run records — read by nothing
            in it. A block a visitor can edit whose edits no agent reads is a
            form.
          */
          const perimeter = population(known)
          const runs = runsOver(closes)

          const judged = handedElements(given).map((attributeId) => {
            const tested = operationSeen({ attributeId, period, closes, audience, perimeter, runs })
            const design = designSeen(attributeId, period, audience)

            return {
              attributeId,
              tested,
              design,
              operation: concludesOperation({ ...tested, closes: closes.length }),
              designed: concludesDesign(design),
            }
          })

          const rows: ResultRow[] = judged.map((judgement): ResultRow => {
            const { attributeId, tested, design, operation } = judgement
            const entries = registerFor({ attributeId, period, audience, design, tested, rating, materiality })
            const failed = deviationsCounted(tested)

            return {
              id: `tested:${attributeId}`,
              about: attributeId,
              says: `${attributeById(attributeId).name} — ${operation.verdict}. ${operation.detail}`,
              cells: [
                /*
                  An element the sample reached for and found nothing testable
                  in read *1 over 3 closes*, which describes a sample that was
                  drawn rather than one that came back empty-handed. The item
                  is still counted — it is a deviation — and what changes is
                  that the cell says so.
                */
                tested.items === 0
                  ? 'nothing to test'
                  : tested.untestable === tested.items
                    ? `${tested.items} ${tested.items === 1 ? 'item' : 'items'}, none testable`
                    : `${tested.items} over ${closes.length} ${closes.length === 1 ? 'close' : 'closes'}`,
                operation.verdict,
              ],
              standing: operation.reached && failed === 0 ? undefined : 'decide',
              proposal: null,
              notes: notesFor({ attributeId, period, entries }),
            }
          })

          const outstanding = rows.filter((row) => row.standing === 'decide').length

          /*
            THE CONCLUSION THE PACK ACTUALLY REACHES, WHICH IS THE ONE THAT WAS
            ASKED FOR.

            Both columns are on every row and only one of them is the answer to
            the question. Counted here rather than left to a reader to add up,
            because *seventeen of eighty-eight* is what somebody carries out of
            the room and a table of eighty-eight rows is not.
          */
          const effective = judged.filter((judgement) =>
            testing === 'design'
              ? judgement.designed.reached && judgement.design.missing.length === 0
              : judgement.operation.reached && deviationsCounted(judgement.tested) === 0,
          ).length

          return {
            found:
              rows.length === 0
                ? 'nothing reached this agent, so there was nothing to test'
                : `${rows.length} ${rows.length === 1 ? 'element' : 'elements'} tested over ${closes.length} ${closes.length === 1 ? 'close' : 'closes'}, ${
                    outstanding === 0
                      ? 'and every one of them concludes'
                      : `${outstanding} of them with something the pack cannot show`
                  }`,
            headline:
              rows.length === 0
                ? undefined
                : `You asked whether ${testing === 'design' ? 'these are the right controls, and on design' : 'they actually ran, and on operation'} ${
                    /* Nought is the finding here rather than a count, and *0 of 22* buries it. */
                    effective === 0
                      ? `not one of the ${rows.length} concludes`
                      : `${effective} of the ${rows.length} ${effective === 1 ? 'concludes' : 'conclude'}`
                  } effective. ${
                    testing === 'design'
                      ? 'The operating column beside it settles nothing about that question, however clean it reads.'
                      : closes.length < 2
                        ? 'One close is a walk-through wearing a date, so on this range nothing concludes on operation at all.'
                        : `The sample runs from ${periodLabel(closes[0]!)} to ${periodLabel(closes[closes.length - 1]!)}, and the design column beside it settles nothing about that question.`
                  }`,
            rows,
            hands: handedOn(
              'elements the pack cannot show on its own',
              [...CANNOT_SHOW],
              rows
                .filter((row) => row.standing === 'decide')
                .map((row) =>
                  carrying(row.about!, {
                    [CANNOT_SHOW[0]]: attributeById(row.about!).name,
                    [CANNOT_SHOW[1]]: row.cells![1]!,
                  }),
                ),
            ),
          }
        },
      },

      {
        capabilityId: 'lineage-qa',
        takesFrom: ['dq-monitoring'],
        reads: 'the chain beneath the elements the pack could not show',
        doing: 'walking back beneath what could not be shown',
        /*
          One column, because a pack asks one question of the chain: can it be
          read through. How many steps back it goes is the answer's argument
          rather than its finding, so it rides in the same cell rather than
          taking a column of its own — the table already carries six.
        */
        columns: ['The chain beneath it'],
        title: 'The chain beneath what could not be shown',
        lead: 'A pack without the chain under it says what was checked and not what was checked *about*. The steps nobody wrote down are marked rather than left out.',
        emptyBecause: 'Nothing was handed to this agent, so there is no chain to walk.',

        runsWhen: {
          only: 'Runs only for the elements the pack could not show on its own',
          needed: (given) => cannotShow(given).length > 0,
          otherwise: (given) => {
            const tested = given.handed('smart-control-framework').items.length
            return tested === 0
              ? 'nothing was tested, so there is nothing to walk beneath.'
              : `all ${tested} ${tested === 1 ? 'element' : 'elements'} in the pack concluded on their own evidence.`
          },
        },

        answers: (given): AgentAnswer => {
          const { estate, period } = given

          const rows: ResultRow[] = cannotShow(given).map((attributeId): ResultRow => {
            const walk = estate.walk(lineageNodeId('attribute', attributeId), 'upstream', period)

            return {
              id: `beneath:${attributeId}`,
              about: attributeId,
              says: `${attributeById(attributeId).name} — ${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back${
                walk.breaks.length === 0 ? ', and the path reads all the way.' : `, and ${walk.breaks.length} of them cannot be read through.`
              }`,
              cells: [
                walk.breaks.length === 0
                  ? `${walk.steps.length} ${walk.steps.length === 1 ? 'step' : 'steps'} back, reads all the way`
                  : `${walk.steps.length} back, ${walk.breaks.length} cannot be read through`,
              ],
              standing: walk.breaks.length === 0 ? undefined : 'uncited',
              proposal: null,
              /*
                §8 asks for the chain as an **appendix** to the pack, and an
                appendix is the path rather than a count of it. The breaks are
                marked at the step they happen at instead of listed under a row
                that has already counted them.
              */
              notes: chainNote({
                walk,
                of: 'Appendix — the chain',
                beneath: attributeById(attributeId).name,
                listGaps: true,
              }),
            }
          })

          const broken = rows.filter((row) => row.standing === 'uncited').length

          return {
            found: `${rows.length} ${rows.length === 1 ? 'chain' : 'chains'} walked, ${
              broken === 0 ? 'and every step of them is written down' : `${broken} with a step nobody wrote down`
            }`,
            rows,
          }
        },
      },
    ],
  }),
}

/* ===================================================== what the question gave */

function audienceOf(answers: Readonly<Record<string, string | string[]>>): Audience {
  const chosenAudience = one(answers, 'audience')
  return isAudience(chosenAudience) ? chosenAudience : 'supervisor'
}

function testingOf(answers: Readonly<Record<string, string | string[]>>): Testing {
  const asked = one(answers, 'testing')
  return isTesting(asked) ? asked : 'operating'
}

/**
 * THE CLOSES THE SAMPLE IS DRAWN OVER, ENDING AT THE MONTH THE QUESTION WAS
 * ASKED AT.
 *
 * A figure that is not a whole number, is nought or is negative falls back to
 * the figure the box arrived holding rather than to nothing — a sample of no
 * closes is not a stricter test, it is a run with nothing in it, and a person
 * who cleared the field would get a screen saying every element was untestable.
 * One close is a different matter and is taken exactly as typed: it is a real
 * answer with a real consequence, which is that nothing concludes on operation
 * at all, and that is the rule this field exists to show.
 */
function closesSampled(answers: Readonly<Record<string, string | string[]>>, period: Period): Period[] {
  const asked = Number(one(answers, 'closes'))
  const wanted = Number.isFinite(asked) && asked >= 1 ? Math.floor(asked) : Number(CLOSES_SAMPLED)
  const last = periodIndex(period)
  return periods.filter((candidate) => {
    const at = periodIndex(candidate)
    return at <= last && at > last - wanted
  })
}

/** The elements the report rests on, as the register of demand stood at that close. */
function elementsOf(useCaseId: string, period: Period): string[] {
  if (!useCases.some((useCase) => useCase.id === useCaseId)) return []
  return [...new Set(requirementsForUseCase(useCaseId, period).map((requirement) => requirement.attributeId))]
}

/* ============================================================== the framework */

/**
 * THE CONTROLS THIS AUDIENCE IS READING, STANDING AT THAT CLOSE.
 *
 * Two filters and each is load-bearing. A control not yet in force at the close
 * is not standing over anything, and claiming it would be the pack evidencing a
 * framework that did not exist. And a framework this audience does not read is
 * somebody else's evidence: a validator handed the supervisory return's
 * completeness deficiency has been given a finding they cannot act on, on a
 * framework they are not reviewing.
 */
function standingControls(attributeId: string, period: Period, audience: Audience): Control[] {
  const reads = readsFrameworks(audience)
  const standing = new Set(controlsAsAt(period).map((control) => control.id))
  return controlsForAttribute(attributeId).filter(
    (control) => standing.has(control.id) && reads.includes(control.regime),
  )
}

/**
 * The cell, which is a count above one and a name at one.
 *
 * Three framework names in one cell is a paragraph wearing a table's markup —
 * *the supervisory and statistical returns · the accounts · the model
 * framework* is sixty characters of a six-column row. Which frameworks they are
 * is on the row's own line, which is what a row opens to.
 */
function standsOver(attributeId: string, period: Period, audience: Audience): string {
  const claims = standingControls(attributeId, period, audience)
  if (claims.length === 0) return 'nothing stands over it'
  if (claims.length === 1) return regimeLabel(claims[0]!.regime)
  return `${claims.length} frameworks`
}

/** And the same, named, for the line the row opens to. */
function frameworksNamed(attributeId: string, period: Period, audience: Audience): string {
  const claims = standingControls(attributeId, period, audience)
  return claims.length === 0 ? 'nothing' : claims.map((control) => regimeLabel(control.regime)).join(' · ')
}

/**
 * WHAT THE DESIGN CONCLUSION IS ALLOWED TO SEE, GATHERED.
 *
 * The frameworks, the kinds of check they insist on between them, and the ones
 * nothing on the element provides. No run is read here and none may be — see
 * `model/controlTesting.ts` for why that rule is kept in the signature rather
 * than in a comment.
 */
function designSeen(
  attributeId: string,
  period: Period,
  audience: Audience,
): { frameworks: number; required: number; missing: string[] } {
  const claims = standingControls(attributeId, period, audience)
  const required = new Set(claims.flatMap((control) => control.requires))
  const missing = new Set(claims.flatMap((control) => missingChecks(control)))

  return { frameworks: claims.length, required: required.size, missing: [...missing] }
}

/* ================================================================= the runs */

interface Tested {
  /** Items the sample set out to test: one required check, at one book, at one close. */
  items: number
  deviated: number
  /** Items that could not be tested. Counted as deviations, never as a smaller population. */
  untestable: number
  evidence: EvidenceKind[]
  /** The runs that deviated, kept so the register can name where and how much. */
  deviations: DQRun[]
}

/**
 * WHAT THE SAMPLE SET OUT TO TEST, WHAT IT FOUND, AND WHAT KIND OF EVIDENCE IT
 * IS.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE POPULATION IS ENUMERATED RATHER THAN READ OFF WHAT HAPPENED
 * ─────────────────────────────────────────────────────────────────────────
 *
 * This is the whole of §6.7's hard rule and it is the easiest thing in the file
 * to get wrong. An item is *one required check, at one book, at one close* —
 * and the items are counted by walking that product, not by counting the run
 * records that happen to exist. A check that was not yet in force at the first
 * close of the range leaves no run record, and reading the population off the
 * records would make that item disappear: the sample would quietly shrink to
 * what turned out to be testable, and the conclusion would be drawn over the
 * survivors. That is precisely the move the rule forbids. Enumerated, the same
 * item comes back as **untestable**, which counts as a deviation.
 *
 * The books are this bank's registered perimeter — §5's own field, which no
 * supervisory package can contain — narrowed to the ones that were actually
 * delivering at that close. A check against a book that had not onboarded is
 * not an item somebody failed to test; there was nothing there to read, and
 * counting it would manufacture deviations out of an entity's start date.
 *
 * An element with no framework over it contributes one untestable item rather
 * than nothing: the pack set out to test it, and *there was nothing to test* is
 * a deviation rather than a smaller population. That single item is the whole
 * difference between a supervisor's pack and an internal one showing the same
 * clean table.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * AND THE RUNG IS READ OFF WHAT IS ACTUALLY REACHABLE
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Somebody's account of the control is always available and never sufficient.
 * Where a run record is held, the check can be **reperformed** from the record
 * rather than taken on anybody's word — the top of the hierarchy, and better
 * than a real bank usually manages. Where a pack was assembled in the range
 * there are documents to inspect as well. What cannot be reperformed anywhere
 * is the figure itself: no snapshot of a close is held in this bank at all.
 */
function operationSeen(input: {
  attributeId: string
  period: Period
  closes: readonly Period[]
  audience: Audience
  perimeter: readonly string[]
  runs: ReadonlyMap<string, DQRun>
}): Tested {
  /*
    The controls are read at the close the question was asked about, which is
    the same close the design conclusion is read at. It used to be read off the
    last entry of the sample — the same month by construction, and a coupling
    nobody would have noticed breaking the day a sample stopped ending there.
  */
  const claims = standingControls(input.attributeId, input.period, input.audience)

  if (claims.length === 0) {
    return { items: 1, deviated: 0, untestable: 1, evidence: ['enquiry'], deviations: [] }
  }

  /*
    The checks the frameworks over this element actually insist on, by id. The
    control framework already answers this — a second reading of *which rules
    are this control's* is exactly the kind of quiet second definition this
    project has found five times.
  */
  const required = [...new Set(claims.flatMap((control) => rulesRequiredBy(control).map((rule) => rule.id)))]

  let items = 0
  let untestable = 0
  const deviations: DQRun[] = []

  for (const close of input.closes) {
    const books = input.perimeter.filter((entityId) => deliversIn(entityById(entityId), close))

    for (const ruleId of required) {
      for (const entityId of books) {
        items += 1
        const run = input.runs.get(runKey(close, ruleId, entityId))

        if (run === undefined || run.outcome === 'not-run') untestable += 1
        else if (run.outcome === 'deviated') deviations.push(run)
      }
    }
  }

  /*
    THE LADDER IS ABOUT THE ITEMS THAT WERE DRAWN, AND NOTHING ELSE.

    A sample of no items at all — a perimeter of no books, or none of them
    delivering at any close in the range — has no evidence of any kind, and
    every rung has to be gated on that. Enquiry would credit the pack with a
    conversation nobody had; an assembled pack from some other close would be
    worse, because it is a real document about a population this sample does
    not contain, and a reader would have no way to tell the two apart.
  */
  const evidence: EvidenceKind[] = []

  if (items > 0) {
    evidence.push('enquiry')
    /*
      And the two rungs that need a record are gated on something having come
      back. This is not a defensive line: an element whose framework asks for
      checks that were all written after the close in the sample draws a full
      population and finds not one of it testable, and without the gate the
      pack would report that it had reperformed nothing.
    */
    if (items - untestable > 0) evidence.push('observation', 'reperformance')
    if (claims.some((control) => input.closes.some((close) => packFor(control.id, close) !== null))) {
      evidence.push('inspection of documents')
    }
  }

  return { items, deviated: deviations.length, untestable, evidence, deviations }
}

/**
 * The sample's runs, looked up once instead of scanned per item.
 *
 * The population is a product of checks, books and closes, and at eighty-eight
 * elements over three closes that is tens of thousands of lookups. Built from
 * the periods the sample covers and thrown away with the answer — counted,
 * never stored.
 */
function runsOver(closes: readonly Period[]): Map<string, DQRun> {
  const index = new Map<string, DQRun>()
  for (const close of closes) {
    for (const run of runsIn(close)) index.set(runKey(close, run.ruleId, run.entityId), run)
  }
  return index
}

function runKey(close: Period, ruleId: string, entityId: string): string {
  return `${close}|${ruleId}|${entityId}`
}

/* ============================================================== the register */

interface RegisterInput {
  attributeId: string
  period: Period
  audience: Audience
  design: { frameworks: number; required: number; missing: string[] }
  tested: Tested
  rating: CriticalityRating
  materiality: number | null
}

/**
 * THE SIX FIELDS, FILLED ONCE THE ROW IS COMPLETE.
 *
 * Three shortcomings can appear against one element and each becomes its own
 * entry, because they are remediated differently and by different people: a
 * framework asking for a check nobody wrote is fixed by writing one, a
 * deviation is fixed at the source, and an item nobody could test at a close
 * that has passed is not fixed at all.
 *
 * That last one is a **limitation** rather than an issue, and it is the
 * distinction §6.7 makes and every register in this trade loses. See
 * `model/issueRegister.ts`.
 */
function registerFor(input: RegisterInput): RegisterEntry[] {
  const claims = standingControls(input.attributeId, input.period, input.audience)
  /*
    The role that signs, or the honest absence of one. An element no framework
    stands over has nobody to remediate it, and naming a plausible role here
    would put a person's job title against work nobody has been given.
  */
  const signatory = claims[0]?.signedBy ?? null
  const attestation = claims[0]?.attestation ?? 'annual'

  const context = {
    signatory,
    rating: input.rating,
    materiality: input.materiality,
    unit: 'EUR',
    attestation,
  }

  const shortcomings: Shortcoming[] = []

  if (input.design.missing.length > 0) {
    shortcomings.push({
      kind: 'design',
      what: `${input.design.frameworks === 1 ? 'The framework insists' : `The ${input.design.frameworks} frameworks between them insist`} on ${input.design.required} kinds of check, and nothing on this element provides ${input.design.missing.join(', ')}.`,
      records: null,
      untestable: 0,
      remediatedIn: null,
    })
  }

  if (input.tested.deviations.length > 0) {
    shortcomings.push({
      kind: 'deviation',
      what: `${input.tested.deviations.length} of the ${input.tested.items} items tested deviated, at ${
        new Set(input.tested.deviations.map((run) => run.entityId)).size
      } books.`,
      records: {
        failing: input.tested.deviations.reduce((total, run) => total + run.recordsDeviating, 0),
        read: input.tested.deviations.reduce((total, run) => total + run.recordsChecked, 0),
      },
      untestable: 0,
      remediatedIn: evidencedRemediation(input.tested.deviations),
    })
  }

  if (input.design.frameworks === 0 || input.tested.untestable > 0) {
    shortcomings.push({
      kind: 'untestable',
      what:
        input.design.frameworks === 0
          ? 'Nothing stands over this element, so nothing about it could be tested at all.'
          : `${input.tested.untestable} of the items sampled could not be tested — the check was not in force, or the book was not there.`,
      records: null,
      untestable: input.design.frameworks === 0 ? 1 : input.tested.untestable,
      remediatedIn: null,
    })
  }

  return shortcomings.map((shortcoming) => entryFor(shortcoming, context))
}

/**
 * THE ONE FIELD NOBODY KEEPS, ANSWERED FROM THE RECORD RATHER THAN FROM A
 * PROMISE.
 *
 * A deviation is effectively remediated when the same check passed at the same
 * book at a later close — which the record holds, and which is evidence rather
 * than an assertion. Where no later close shows it, the field says *not
 * evidenced*, because a remediation nobody can point at is a remediation that
 * did not happen as far as anybody outside is concerned.
 */
function evidencedRemediation(deviations: readonly DQRun[]): { period: string; evidence: string } | null {
  for (const run of deviations) {
    const later = runsForRule(run.ruleId)
      .filter((candidate) => candidate.entityId === run.entityId && periodIndex(candidate.period) > periodIndex(run.period))
      .sort((left, right) => periodIndex(left.period) - periodIndex(right.period))[0]

    if (later?.outcome === 'passed') {
      return {
        period: periodLabel(later.period),
        evidence: `the same check passed at ${entityById(run.entityId).name}`,
      }
    }
  }

  return null
}

/* ================================================================== the notes */

function notesFor(input: {
  attributeId: string
  period: Period
  entries: readonly RegisterEntry[]
}): ResultNote[] {
  const notes: ResultNote[] = []

  if (input.entries.length > 0) {
    notes.push({
      tone: 'warn',
      says: `${input.entries.length} ${input.entries.length === 1 ? 'entry' : 'entries'} in the issue register — ${listOf([
        counted(input.entries, 'issue'),
        counted(input.entries, 'limitation'),
      ])}.`,
      /*
        The limitation sentence only where there is one. A register of two
        issues carrying a paragraph about limitations is a claim about nothing,
        and on a table this size a reader meets it forty times before they meet
        a limitation.
      */
      detail: `${
        input.entries.some((entry) => entry.kind === 'limitation')
          ? 'A limitation is permanent and is never resolved: an item nobody could test at a close that has already passed cannot be tested now, however the process changes from here. '
          : ''
      }${signOffSays().detail}`,
      table: {
        caption: `The register for ${attributeById(input.attributeId).name}, at ${periodLabel(input.period)}`,
        /*
          §8 puts the issue register inside the pack rather than beside it, and
          this is what puts it there: one sheet holding every element's entries
          instead of a panel an auditor would have to open once per element to
          find the entries that are the first thing they look for.
        */
        of: 'The issue register',
        head: [...ISSUE_REGISTER_FIELDS],
        rows: input.entries.map((entry) => [...registerCells(entry)]),
      },
    })
  }

  return notes
}

function counted(entries: readonly RegisterEntry[], kind: 'issue' | 'limitation'): string | null {
  const many = entries.filter((entry) => entry.kind === kind).length
  if (many === 0) return null
  return `${many} ${many === 1 ? kind : `${kind}s`}`
}

/* ================================================================ the parcels */

function handedElements(given: ChainInput): string[] {
  return given.handed('smart-control-framework').items.map((item) => item.id)
}

function cannotShow(given: ChainInput): string[] {
  return given.handed('dq-monitoring').items.map((item) => item.id)
}
