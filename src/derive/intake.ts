import type { AvailabilityDegree, DefinitionDifference } from '../model/types'
import type { Confidence, Counterfactual, Proposal } from '../model/proposals'
import { DESKS, SETTLES } from '../model/proposals'
import { lineageNodeId } from '../model/nodeIds'
import type { RaisedDemand, RequirementOrigin, RequirementPile } from '../model/demand'
import { ORIGIN_LABELS, PILE_LABELS, PILE_ORDER, ordinalWord } from '../model/demand'
import type { Citation } from '../model/policyLibrary'
import { articleById, citationFor, termsUnder } from '../model/policyLibrary'
import { matchAList } from '../model/inputModes'
import { listOf } from '../actions/shared'
import { attributeById, attributes, findAttribute } from '../model/attributes'
import { approvedAsAt, definitionAt, existsAsAt, termById, type TermOverlay } from '../model/terms'
import type { AssumedCoverage } from '../model/session'
import { requirementsForUseCase, useCasesForAttribute } from '../model/requirements'
import { definitionVariants } from '../model/definitionVariants'
import { useCaseById, useCases } from '../model/useCases'
import { controlsForAttribute, regimeLabel } from '../model/controls'
import { rulesForAttribute } from '../model/dqRules'
import { periodIndex, periodLabel, type Period } from '../model/periods'
import { availabilityBasis, availabilityLabel, whatItWouldTake, type AvailabilityBasis } from './availability'
import { goldenSourceAsAt, type SourceClaim } from './sourcing'
import { productHolding } from './build'
import { reconciliationsFor } from './reconciliation'

/**
 * WHAT THE AGENT DOES INSIDE WHAT THE PERSON GAVE IT.
 *
 * Every function here takes a demand somebody raised and answers one question
 * about it against the estate as at a period. Not one of them stores anything:
 * the requirements, the piles, the conflicts, the seven-degree answer, the
 * gaps, the control regime and the handover are all counted at the moment they
 * are shown, from the demand and the record, exactly like every other figure in
 * this environment.
 *
 * **The order of this file is the order of the intake**, and the order is the
 * argument. The person supplies first — the request in their own words, the
 * basis selected down to the article, the report whose definitions they are
 * following, the scope. Only then does anything derive, and everything that
 * derives shows which of those inputs put it there. An intake that ran the
 * other way round — an agent proposing and a person confirming — would be the
 * magical version of this, and the screens would have no honest way to say
 * where a requirement came from.
 *
 * **The conflict is the payload.** `demandConflicts` is why this path exists:
 * the moment a demand asks for a term that already carries readings, it can be
 * told which reading of it this would be and which reports stop reconciling
 * because of it. It does not compute that a second time — the readings come
 * from the same variants `conflicts.ts` counts, and which reports already part
 * company comes from `reconciliation.ts`. Two expressions of one quantity is
 * the failure this environment cannot survive, and it would not become
 * acceptable because the second one was written for a new screen.
 */

export interface DerivedRequirement {
  /** The proposal id too, so a decision names one row of one demand and no other. */
  id: string
  demandId: string
  attributeId: string
  attributeName: string
  termId: string | null
  termName: string | null
  pile: RequirementPile
  from: RequirementOrigin
  /** Where it came from, in a form a reader can go and check. */
  citations: Citation[]
  because: string
  openQuestion: string | null
  confidence: Confidence
  /** The one thing this row turned on, and what it would have been without it. */
  wouldChange: Counterfactual
}

export function requirementId(demandId: string, attributeId: string): string {
  return `requirement:${demandId}:${attributeId}`
}

/** The demand and attribute a requirement proposal id names, or null. */
export function parseRequirementId(id: string): { demandId: string; attributeId: string } | null {
  const [kind = '', demandId = '', attributeId = ''] = id.split(':')
  if (kind !== 'requirement' || demandId === '' || attributeId === '') return null
  return { demandId, attributeId }
}

/**
 * The pile, as at the period.
 *
 * A term the bank approved in September 2022 was not in the lexicon in March
 * 2022, and a row that said it was would be the intake telling a visitor
 * standing in the history something the rest of the screen contradicts.
 */
function pileFor(attributeId: string, period: Period, overlay?: TermOverlay): RequirementPile {
  const attribute = attributeById(attributeId)
  if (attribute.orphan) return 'new-term'

  const term = termById(attribute.termId)
  if (!existsAsAt(term, period) || !approvedAsAt(term, period, overlay)) return 'new-term'
  return term.status === 'needs-derivation' || attribute.derived ? 'needs-derivation' : 'term-exists'
}

/**
 * WHAT THE FREE TEXT ACTUALLY REACHES.
 *
 * The box says *describe your data need in your own words*, and it is not a
 * formality — but nor is there a language model behind it, and pretending
 * otherwise would be the one thing this environment says it does not do. What
 * happens is a match against the names the estate already holds: a term is
 * reached when every substantial word of its name is in what the person wrote.
 *
 * Two words at minimum, and that floor is deliberate. A single-word match on
 * "value" or "rating" would pull a dozen unrelated rows into somebody's
 * requirement list under the claim that they had asked for them, which is a
 * worse failure than reaching nothing — the person would have to argue the
 * agent back out of work it invented.
 */
function wordsOf(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4)
}

function namedInWording(name: string, wording: string): boolean {
  const words = wordsOf(name)
  if (words.length < 2) return false
  return words.every((word) => wording.includes(word))
}

/** The confidence on a derived row, counted from how much of the estate already leans on it. */
function confidenceOf(row: {
  attributeId: string
  from: RequirementOrigin
  citable: boolean
  period: Period
}): Confidence {
  const consumers = useCasesForAttribute(row.attributeId, row.period).length

  if (row.from === 'added-by-hand') {
    return {
      level: 'high',
      because: 'You wrote this row, so there is nothing for the environment to be uncertain about — and nothing for it to take credit for either.',
    }
  }

  /**
   * TWO DIFFERENT REASONS A ROW CANNOT BE CITED, AND THEY ARE NOT THE SAME
   * ANSWER.
   *
   * A row read out of somebody's own description has no article behind it
   * because no article was selected for it — which is what free text is, not a
   * failure of it. Where the estate is already full of the datum, that is
   * corroboration of a different kind, and reporting it as low confidence
   * beside a column saying nine reports ask for it would have the card
   * disagreeing with its own basis in the space of two lines.
   *
   * A row derived under a basis the person supplied *as* a basis, which the
   * library does not hold, is the weaker case in a way the first is not: there
   * is a stated grounds, and the environment cannot read it.
   */
  if (!row.citable && (row.from === 'wording' || row.from === 'import')) {
    return {
      level: consumers >= 3 ? 'medium' : 'low',
      because:
        consumers >= 3
          ? `No article was selected for this, so it rests on your own words and nothing can be cited for it — but ${consumers} reports already ask for the datum, which corroborates that it exists and is used, if not that this is the shape you want it in.`
          : `No article was selected for this and ${consumers === 0 ? 'no report asks' : `only ${consumers} ${consumers === 1 ? 'report asks' : 'reports ask'}`} for the datum as at ${periodLabel(row.period)}, so your own words are the only thing standing behind it.`,
    }
  }

  if (!row.citable) {
    return {
      level: 'low',
      because: 'The basis this was derived under is outside the library, so nothing can be cited for it and the environment cannot check its own proposal.',
    }
  }

  if (consumers >= 3) {
    return {
      level: 'high',
      because: `${consumers} reports already ask for this datum as at ${periodLabel(row.period)}, so proposing it is a description of what the estate does rather than a guess about what you want.`,
    }
  }

  if (consumers >= 1) {
    return {
      level: 'medium',
      because: `${consumers} ${consumers === 1 ? 'report asks' : 'reports ask'} for it today — enough for the datum to exist and not enough to say the shape of it is settled.`,
    }
  }

  return {
    level: 'low',
    because: `No report asks for this datum as at ${periodLabel(row.period)}, so nothing in the estate corroborates the proposal beyond the basis it was read out of.`,
  }
}

/**
 * The question this proposal cannot answer about itself.
 *
 * A term this lexicon calls new is only new here. Whether another domain
 * already defines the same concept under a different name is what decides
 * whether this is a new term or a duplication, and reading another domain's
 * model is a capability the bank does not have — which is why the cross-domain
 * check is marked to build wherever it appears. Saying so on the row is the
 * difference between an agent that is uncertain and one that is confidently
 * wrong.
 */
function openQuestionOf(pile: RequirementPile, citable: boolean): string | null {
  if (!citable) {
    return 'What this rests on. The basis it was derived under is outside the library, so the environment cannot cite an article for it and cannot check whether the wording it assumed is the one you meant.'
  }
  if (pile === 'new-term') {
    return 'Whether another domain already defines this concept under a different name. The models of the other domains cannot be read from here, so this row cannot rule out that the bank is about to hold the same definition twice.'
  }
  return null
}

/**
 * WHAT THIS ROW TURNED ON.
 *
 * The pile decides everything a reader cares about on a derived requirement:
 * whether it is a reading to apply, a derivation to write down, or a meaning
 * nobody has agreed — and with that, whose desk it lands on and how long it
 * takes. So the counterfactual is the pile said the other way round, built from
 * the same branch rather than written beside it.
 *
 * The one that matters is the third. *Had that approval been in place, this
 * would have been a reading to apply rather than a meaning to agree* points at
 * a term a visitor can settle two clicks away, in another action — and settling
 * it changes this row. That is the difference between a counterfactual and a
 * caveat.
 */
function counterfactualFor(
  attribute: { id: string; name: string; derived: boolean; orphan: boolean },
  term: { id: string; name: string } | null,
  pile: RequirementPile,
  period: Period,
): Counterfactual {
  if (term === null) {
    return {
      hinges: `No lexicon term names ${attribute.name}. It is data in the store and nothing settles what it means.`,
      otherwise: `Had a term named ${attribute.name}, this would have come back with a wording to check the values against instead of a definition to write from nothing — and the quality agent would have a validity rule to propose rather than only the shape of the data over time.`,
      turnsOn: lineageNodeId('attribute', attribute.id),
    }
  }

  if (pile === 'new-term') {
    return {
      hinges: `${term.name} is in the lexicon as a request and nobody had approved it as at ${periodLabel(period)}.`,
      otherwise: `Had that approval been in place, this row would have come back as a reading to apply rather than a meaning to agree. It would sit on nobody's desk, and everything downstream of it could be settled this afternoon instead of after the lexicon queue has been through.`,
      turnsOn: lineageNodeId('term', term.id),
    }
  }

  if (pile === 'needs-derivation') {
    return {
      hinges: `${attribute.name} is computed rather than delivered, and ${term.name} settles what it means without settling how it is worked out.`,
      otherwise: `Had it arrived from a register as it stands, this would have been a sourcing question with a delivery agreement behind it. Because it is derived, the calculation has to be written down before anybody can check a figure against anything — and a change at the source moves the inputs without moving the derivation.`,
      turnsOn: lineageNodeId('attribute', attribute.id),
    }
  }

  return {
    hinges: `${term.name} was approved into the lexicon and its wording is in force as at ${periodLabel(period)}.`,
    otherwise: `Had that approval not been there, this would have come back as a new term to agree — on the lexicon owner's desk, ahead of anything downstream of it, and carrying the open question of whether another domain already defines the same concept under another name.`,
    turnsOn: lineageNodeId('term', term.id),
  }
}

interface Candidate {
  attributeId: string
  from: RequirementOrigin
  citations: Citation[]
  because: string
}

/**
 * The attributes carrying a term. Every term in this estate carries one, and
 * nothing here depends on that staying true.
 */
function attributesOfTerm(termId: string): string[] {
  return attributes.filter((attribute) => attribute.termId === termId).map((attribute) => attribute.id)
}

/**
 * THE ORDER OF THE INPUTS IS THE ORDER OF THE ARGUMENT.
 *
 * A row a person added by hand takes precedence over every derivation of the
 * same datum, because the alternative is a screen that credits an agent with a
 * line somebody typed. After that the strongest attribution wins: a selected
 * article beats an inherited report beats a phrase in free text beats a row in
 * a spreadsheet, because that is the order in which a reader can check the
 * claim.
 */
function candidatesFor(demand: RaisedDemand, period: Period): Candidate[] {
  const found = new Map<string, Candidate>()
  const wording = demand.wording.toLowerCase()

  const offer = (candidate: Candidate) => {
    if (findAttribute(candidate.attributeId) === null) return
    if (found.has(candidate.attributeId)) return
    found.set(candidate.attributeId, candidate)
  }

  /* What a person wrote themselves, first and unconditionally. */
  for (const attributeId of demand.added) {
    offer({
      attributeId,
      from: 'added-by-hand',
      citations: [
        {
          label: 'Added by you',
          where: 'No article, no inherited report and no derivation — this row is on the list because you put it there.',
          citable: false,
        },
      ],
      because: 'You added this row yourself. The environment has proposed nothing about it and does not claim to have.',
    })
  }

  /* The basis, down to the article, carrying its citation onto every row. */
  for (const selection of demand.basis) {
    const citation = citationFor(selection)
    const termIds = termsUnder(selection)

    /*
      A basis the library cannot resolve settles no terms, so on its own it
      would put nothing on the list at all — and a person who supplied a real
      basis in free text would watch the agent ignore it. What it does instead
      is read the free text under it, and say on every row that it cannot cite
      the grounds.
    */
    const reached =
      termIds.length > 0
        ? termIds
        : [...new Set(attributes.filter((attribute) => !attribute.orphan).map((attribute) => attribute.termId))].filter(
            (termId) => namedInWording(termById(termId).name, wording),
          )

    for (const termId of reached) {
      for (const attributeId of attributesOfTerm(termId)) {
        offer({
          attributeId,
          from: 'basis',
          citations: [citation],
          because: citation.citable
            ? `${citation.label} settles the meaning of ${termById(termId).name}, so a report raised under it is asking for it.`
            : `You gave this basis in your own words. The environment has read your description under it and cannot cite an article for the row.`,
        })
      }
    }
  }

  /**
   * THE REPORT WHOSE DEFINITIONS THIS ONE FOLLOWS.
   *
   * It contributes the elements that report treats as critical, and not its
   * whole demand. Inheriting all sixty-four requirements of a capital return
   * into an internal steering report would be the agent deciding what somebody
   * wants rather than reading what they said — and a list of sixty-four rows
   * nobody can walk is a list nobody decides. The critical elements are the
   * ones the inherited report's own control regime stands over, which is the
   * defensible half of "the same definitions".
   */
  if (demand.inheritsFrom !== null && useCases.some((useCase) => useCase.id === demand.inheritsFrom)) {
    const inherited = useCaseById(demand.inheritsFrom)
    const citation = citationFor({ kind: 'inheritance', id: inherited.id })

    for (const requirement of requirementsForUseCase(inherited.id, period)) {
      if (!attributeById(requirement.attributeId).cde) continue
      offer({
        attributeId: requirement.attributeId,
        from: 'inherited',
        citations: [citation],
        because: `${inherited.name} treats this as a critical element and you are following its definitions, so it comes across with the reading it already applies.`,
      })
    }
  }

  /* What the person wrote, read against the names the estate holds. */
  for (const attribute of attributes) {
    if (attribute.orphan) continue
    const term = termById(attribute.termId)
    if (!namedInWording(term.name, wording) && !namedInWording(attribute.name, wording)) continue

    offer({
      attributeId: attribute.id,
      from: 'wording',
      citations: [
        {
          label: 'What you wrote',
          where: `“${demand.wording}” names ${term.name}, which the estate already holds.`,
          citable: false,
        },
      ],
      because: `Your description names ${term.name}. No article was selected for it, so the row carries your words as its grounds and nothing else.`,
    })
  }

  /**
   * THE LIST SOMEBODY ALREADY HAD — §4'S MODE B.
   *
   * These people keep their requirements in a spreadsheet, and the honest thing
   * to do with one is resolve what can be resolved and say plainly what could
   * not. **Line by line against the lexicon and the model, inventing nothing.**
   *
   * It used to resolve three quarters of however many rows somebody said their
   * file had, and credit them to the estate's most-asked-for attributes. Every
   * part of that was made up: the person's own lines were never read, the rows
   * it produced were not theirs, and the residue it reported was a fraction
   * rather than a finding. What is here now reads their lines and comes back
   * with the ones nothing here names — see `matchAList`.
   */
  if (demand.imported !== null) {
    for (const row of matchAList(demand.imported.lines).recognised) {
      for (const attributeId of row.attributeIds) {
        offer({
          attributeId,
          from: 'import',
          citations: [
            {
              label: `A row in ${demand.imported.fileName}`,
              where: `“${row.line}” names something this estate holds. The environment matched your line to it; it cannot cite an article for it.`,
              citable: false,
            },
          ],
          because: `“${row.line}”, in the list you brought, names ${findAttribute(attributeId)?.name ?? attributeId}.`,
        })
      }
    }
  }

  return [...found.values()]
}

/**
 * THE LINES OF SOMEBODY'S LIST THAT NAME NOTHING HERE.
 *
 * The output of mode B rather than its error state, which is why this is a list
 * of lines and not a count of them. It is one of the two kinds of *we do not
 * have it* this environment exists to keep apart: not that the datum is
 * missing, but that nobody can tell whether it is, because the row is a phrase
 * in a column with no definition behind it. A count says how big the problem
 * is; the lines say which problem it is.
 */
export function unrecognisedImportLines(demand: RaisedDemand): readonly string[] {
  return demand.imported === null ? [] : matchAList(demand.imported.lines).unrecognised
}


export function deriveRequirements(demand: RaisedDemand, period: Period, overlay?: TermOverlay): DerivedRequirement[] {
  return candidatesFor(demand, period)
    .map((candidate): DerivedRequirement => {
      const attribute = attributeById(candidate.attributeId)
      const term = attribute.orphan ? null : termById(attribute.termId)
      const pile = pileFor(attribute.id, period, overlay)
      const citable = candidate.citations.some((citation) => citation.citable)

      return {
        id: requirementId(demand.id, attribute.id),
        demandId: demand.id,
        attributeId: attribute.id,
        attributeName: attribute.name,
        termId: term?.id ?? null,
        termName: term?.name ?? null,
        pile,
        from: candidate.from,
        citations: candidate.citations,
        because: candidate.because,
        openQuestion: openQuestionOf(pile, citable),
        confidence: confidenceOf({ attributeId: attribute.id, from: candidate.from, citable, period }),
        wouldChange: counterfactualFor(attribute, term, pile, period),
      }
    })
    .sort((left, right) => PILE_ORDER[left.pile] - PILE_ORDER[right.pile] || left.attributeName.localeCompare(right.attributeName))
}

export function pilesOf(rows: DerivedRequirement[]): Record<RequirementPile, DerivedRequirement[]> {
  return {
    'term-exists': rows.filter((row) => row.pile === 'term-exists'),
    'needs-derivation': rows.filter((row) => row.pile === 'needs-derivation'),
    'new-term': rows.filter((row) => row.pile === 'new-term'),
  }
}

/** One derived row as a proposal, so the intake decides through the same card as everything else. */
export function proposalFor(row: DerivedRequirement, period: Period): Proposal {
  const consumers = useCasesForAttribute(row.attributeId, period)

  return {
    id: row.id,
    proposes: `Take ${row.attributeName} into this report — ${PILE_LABELS[row.pile].toLowerCase()}.`,
    basis: [
      { what: ORIGIN_LABELS[row.from], detail: row.because },
      ...row.citations.map((citation) => ({
        what: citation.citable ? `Cited · ${citation.label}` : `Cannot be cited · ${citation.label}`,
        detail: citation.where,
      })),
      {
        what: 'Already asked for by',
        detail:
          consumers.length === 0
            ? `No other report, as at ${periodLabel(period)}.`
            : consumers.map((useCaseId) => useCaseById(useCaseId).name).join(' · '),
      },
    ],
    confidence: row.confidence,
    openQuestion: row.openQuestion,
    /*
      A row whose term nobody has agreed settles the same question the lexicon
      queue settles — *what does this datum mean* — and it is deliberately not
      keyed on the kind of effect. Two acts on two screens answering one
      question have to end up in one drawer, or the record is as un-citable as
      the one this environment is arguing about.
    */
    settles:
      row.pile === 'new-term'
        ? { question: SETTLES.meaning, desk: DESKS.lexicon }
        : { question: SETTLES.demand, desk: DESKS.report },
    wouldChange: row.wouldChange,
    effect: { kind: 'take-requirement', demandId: row.demandId, attributeId: row.attributeId },
  }
}

export function requirementProposals(demand: RaisedDemand, period: Period, overlay?: TermOverlay): Proposal[] {
  return deriveRequirements(demand, period, overlay).map((row) => proposalFor(row, period))
}

export function requirementProposalById(
  id: string,
  demand: RaisedDemand,
  period: Period,
  overlay?: TermOverlay,
): Proposal | null {
  const row = deriveRequirements(demand, period, overlay).find((candidate) => candidate.id === id)
  return row === undefined ? null : proposalFor(row, period)
}

/* ------------------------------------------------------- step 5 · conflict */

/** One reading of a term already in force at the period. */
export interface ExistingReading {
  /** Whose reading it is: the lexicon, or a named report. */
  holder: string
  useCaseId: string | null
  definition: string
  /** When it took effect, or null for the lexicon's own wording. */
  since: Period | null
}

export interface ReconciliationBreak {
  useCaseId: string
  useCaseName: string
  /** When their reading took effect, or null where they apply the lexicon's. */
  theirsSince: Period | null
  /** Whether this report already fails to reconcile with another one on this term. */
  alreadyDiverging: boolean
  says: string
}

export interface DemandConflict {
  termId: string
  termName: string
  attributeId: string
  /** Which reading of the term this demand would be. Four is the one worth seeing. */
  ordinal: number
  existing: ExistingReading[]
  /** The reading this demand applies, and the clause it comes out of. */
  applies: string
  appliesFrom: string
  differsIn: DefinitionDifference
  /** From when the new divergence holds: the first period this report is asked to serve. */
  since: Period
  breaks: ReconciliationBreak[]
  /**
   * THE READING WITH THE WIDEST FOLLOWING, WHICH IS THE ONE WORTH OFFERING.
   *
   * §7's exception carries two buttons — *Follow COREP C 08* beside *Keep
   * mine* — and the first of them has to name something. Which reading is not
   * a matter of taste: it is the one the most reports asking for this term
   * already apply, counted, with the lexicon's own winning a tie because a
   * report that has never departed is applying it by default.
   *
   * There is no scoring model here and none is wanted. Following the widest
   * reading is not a claim that it is the right one; it is a claim about how
   * much reconciliation each answer costs, which is a fact, and the person
   * still decides.
   */
  follow: { holder: string; definition: string; followedBy: number }
  /**
   * The resolution, as a proposal like every other decision in this
   * environment: apply the reading already in force, or decline and keep this
   * report's own. Produced here rather than in a screen, because only the thing
   * that found the conflict knows what following the existing reading means.
   */
  proposal: Proposal
  /** The sentence a visitor reads. */
  says: string
}

/** What the two actions on a conflict are called, which is not accept and reject. */
const READING_WORDING = {
  accept: 'Follow the reading in force',
  adjust: 'Word it differently',
  reject: 'Keep this report’s own reading',
  askAdjust: 'What should this report’s reading of the term say instead?',
  askReject: 'Why does this report need a reading of its own?',
  decided: {
    accept: 'You followed the reading already in force',
    adjust: 'You settled the reading on your own wording',
    reject: 'You kept this report’s own reading',
  },
}

/**
 * The reading this demand applies to a term, or null where it applies the one
 * that is already there.
 *
 * A demand that inherits a report's definitions, or that rests on an article
 * restating the lexicon, creates nothing new — and that is the argument for
 * inheriting rather than a technicality. What creates a reading is an article
 * whose own wording departs, selected deliberately, which is the reasonable
 * thing an internal report does and the exact moment the fourth definition
 * comes into being.
 */
function departureFor(demand: RaisedDemand, termId: string): { article: string; says: string; differsIn: DefinitionDifference } | null {
  for (const selection of demand.basis) {
    if (selection.articleId === undefined) continue
    const article = articleById(selection.articleId)
    if (article === null || article.departs === null) continue
    if (!article.settles.includes(termId)) continue

    return {
      article: `${citationFor(selection).label}`,
      says: article.departs.says,
      differsIn: article.departs.differsIn,
    }
  }

  return null
}

/** Every reading of a term in force at the period: the lexicon's, then each report that departs from it. */
export function readingsInForce(termId: string, period: Period, overlay?: TermOverlay): ExistingReading[] {
  const term = termById(termId)
  const readings: ExistingReading[] = [
    {
      holder: 'The lexicon',
      useCaseId: null,
      definition: definitionAt(term, period, overlay) ?? '',
      since: null,
    },
  ]

  const seen = new Set(readings.map((reading) => reading.definition))

  for (const variant of definitionVariants) {
    if (variant.termId !== termId || variant.deviation === '') continue
    if (periodIndex(variant.since) > periodIndex(period)) continue
    if (seen.has(variant.definition)) continue

    seen.add(variant.definition)
    readings.push({
      holder: useCaseById(variant.useCaseId).name,
      useCaseId: variant.useCaseId,
      definition: variant.definition,
      since: variant.since,
    })
  }

  return readings
}

export function demandConflicts(
  demand: RaisedDemand,
  period: Period,
  taken: readonly string[],
  overlay?: TermOverlay,
): DemandConflict[] {
  const result: DemandConflict[] = []

  for (const attributeId of taken) {
    const attribute = findAttribute(attributeId)
    if (attribute === null || attribute.orphan) continue

    const departure = departureFor(demand, attribute.termId)
    if (departure === null) continue

    const term = termById(attribute.termId)
    const existing = readingsInForce(term.id, period, overlay)

    /*
      WHO IS ALREADY IN A BREAK OVER THIS TERM, WHICH IS NOT THE SAME AS WHO HAS
      DEPARTED.

      Read from the derivation that answers that question rather than worked out
      again here. A reconciliation break is a pair, and both members of it are
      in it — including the one applying the lexicon's own wording, which has
      departed from nothing. That is why what this marks is *already in a break*
      and not *already diverging*: the second reads as an accusation about a
      report that is doing the right thing, and it put that word on six reports
      that share one wording.
    */
    const already = new Set(
      reconciliationsFor(term.id, period, overlay).flatMap((row) => [row.left.useCaseId, row.right.useCaseId]),
    )

    const asking = [...new Set(attributesOfTerm(term.id).flatMap((id) => useCasesForAttribute(id, period)))]

    const ordinal = existing.length + 1

    const breaks: ReconciliationBreak[] = asking.map((useCaseId) => {
      const theirs = existing.find((reading) => reading.useCaseId === useCaseId) ?? null
      const useCase = useCaseById(useCaseId)

      return {
        useCaseId,
        useCaseName: useCase.name,
        theirsSince: theirs?.since ?? null,
        alreadyDiverging: already.has(useCaseId),
        says:
          theirs === null
            ? `${useCase.name} applies the lexicon reading, which it has done for as long as this record runs. From ${periodLabel(
                demand.scope.fromPeriod,
              )} the two figures stop tying.`
            : `${useCase.name} has applied its own reading since ${periodLabel(
                theirs.since!,
              )}. From ${periodLabel(demand.scope.fromPeriod)} there are ${ordinal} figures for one word rather than ${existing.length}.`,
      }
    })

    /*
      WHICH READING THE MOST REPORTS ALREADY APPLY, COUNTED ON THE WORDING.

      Matched on the definition rather than on whose reading it is, because
      `readingsInForce` folds two reports applying identical wording into one
      reading — and matching on the holder then credited that reading with one
      follower and lost the other. A non-lexicon reading could score at most
      one, which made the lexicon the widest following by construction rather
      than by counting, and §7's own example of the resolving button — *Follow
      COREP C 08* — unreachable whatever the data said.

      What a report applies is its own variant where it has one in force, and
      the lexicon's wording where it does not. On this estate that still leaves
      the lexicon widest for every term the demo reaches, which is the true
      answer here rather than a property of the code.
    */
    const lexiconWording = definitionAt(term, period, overlay) ?? ''

    const applied = asking.map((useCaseId) => {
      const variant = definitionVariants.find(
        (candidate) =>
          candidate.termId === term.id &&
          candidate.useCaseId === useCaseId &&
          candidate.deviation !== '' &&
          periodIndex(candidate.since) <= periodIndex(period),
      )
      return variant?.definition ?? lexiconWording
    })

    const following = existing.map((reading) => ({
      reading,
      followedBy: applied.filter((wording) => wording === reading.definition).length,
    }))

    /* The lexicon is first in `existing`, so a tie is settled in its favour by the strict comparison. */
    const widest = following.reduce(
      (best, candidate) => (candidate.followedBy > best.followedBy ? candidate : best),
      following[0]!,
    )

    const follow = {
      holder: widest.reading.holder,
      definition: widest.reading.definition,
      followedBy: widest.followedBy,
    }

    result.push({
      termId: term.id,
      termName: term.name,
      attributeId,
      ordinal,
      existing,
      applies: departure.says,
      appliesFrom: departure.article,
      differsIn: departure.differsIn,
      since: demand.scope.fromPeriod,
      breaks,
      follow,
      proposal: readingProposalFor(demand, term.id, attributeId, {
        ordinal,
        existing,
        follow,
        applies: departure.says,
        appliesFrom: departure.article,
        differsIn: departure.differsIn,
        breaks,
        since: demand.scope.fromPeriod,
        period,
      }),
      says: `You have just created the ${ordinalWord(ordinal)} definition of ${term.name.toLowerCase()}.`,
    })
  }

  return result
}

/**
 * THE CONFLICT AS SOMETHING A PERSON CAN SETTLE.
 *
 * A finding a visitor can only read is a finding they read and pass over, and
 * this is the finding this whole situation exists to produce. So it is a
 * proposal, decided through the same card as everything else, with the three
 * actions renamed to what they actually are here: follow the reading in force,
 * word it differently, or keep this report's own.
 *
 * **Rejecting it is a perfectly ordinary answer.** An internal steering report
 * genuinely may need its own reading of default, and an environment that made
 * *keep mine* feel like a refusal would be arguing for consistency at the
 * expense of the thing the report is for. What the environment is entitled to
 * insist on is that the choice is made once, on the record, with the cost of it
 * named — which is what the basis below carries.
 */
function readingProposalFor(
  demand: RaisedDemand,
  termId: string,
  attributeId: string,
  found: {
    ordinal: number
    existing: ExistingReading[]
    follow: { holder: string; definition: string; followedBy: number }
    applies: string
    appliesFrom: string
    differsIn: DefinitionDifference
    breaks: ReconciliationBreak[]
    since: Period
    period: Period
  },
): Proposal {
  const term = termById(termId)
  const alreadyDiverging = found.breaks.filter((row) => row.alreadyDiverging).length

  return {
    id: `reading:${demand.id}:${attributeId}`,
    proposes: `Apply the reading ${found.follow.holder.toLowerCase() === 'the lexicon' ? 'the lexicon already holds' : `${found.follow.holder} applies`} for ${term.name.toLowerCase()}, rather than the ${ordinalWord(found.ordinal)} reading this report would bring into being.`,
    basis: [
      {
        what: `The reading with the widest following`,
        detail: `${found.follow.holder} — ${found.follow.definition}${
          found.breaks.length === 0
            ? ` No other report asks for this term at ${periodLabel(found.period)}.`
            : ` Applied by ${found.follow.followedBy} of the ${found.breaks.length} ${found.breaks.length === 1 ? 'report' : 'reports'} asking for this term at ${periodLabel(found.period)}.`
        }`,
      },
      {
        what: `What this report would apply instead · ${found.appliesFrom}`,
        detail: `${found.applies} The two differ in the ${found.differsIn.replace('-', ' ')}, from ${periodLabel(found.since)}.`,
      },
      {
        what: 'What stops reconciling',
        detail:
          found.breaks.length === 0
            ? `No other report asks for this term at ${periodLabel(found.period)}.`
            : `${found.breaks.map((row) => row.useCaseName).join(' · ')}${
                alreadyDiverging === 0
                  ? ''
                  : ` — ${alreadyDiverging} of ${found.breaks.length} ${alreadyDiverging === 1 ? 'is' : 'are'} already in a reconciliation break over this term, so for ${alreadyDiverging === 1 ? 'that one' : 'those'} this would be the second.`
              }`,
      },
    ],
    confidence: {
      level: 'medium',
      because:
        'The environment can say that the readings differ, since when, and which reports stop tying because of it. Whether they are the same concept worded differently is a judgement, and it is not one a machine takes.',
    },
    openQuestion: `Is ${term.name.toLowerCase()} as ${found.appliesFrom} reads it the same concept as the reading in force, worded differently — or a genuinely different measure that this report needs?`,
    wouldChange: {
      hinges: `${found.appliesFrom} departs from the wording the lexicon holds.`,
      otherwise: `Raised on a clause that restates the lexicon, or on the definitions of a report that already exists, this demand would bring no further reading into being at all.`,
      turnsOn: `term:${termId}`,
    },
    settles: { question: SETTLES.meaning, desk: DESKS.lexicon },
    effect: { kind: 'settle-reading', demandId: demand.id, attributeId, termId },
    wording: READING_WORDING,
  }
}

/* --------------------------------------------------- step 6 · availability */

export interface AvailabilityRow {
  attributeId: string
  attributeName: string
  degree: AvailabilityDegree
  degreeLabel: string
  basis: AvailabilityBasis
}

export interface DemandAvailability {
  rows: AvailabilityRow[]
  counts: Record<AvailabilityDegree, number>
  summary: { usable: number; decision: number; agreement: number }
  /** The portfolio picture in one sentence, which is what costs six weeks today. */
  says: string
}

/**
 * THE THREE BUCKETS, AND WHY THEY ARE NOT THE SEVEN.
 *
 * The seven degrees are the answer; the three are what the answer costs, and a
 * management team asks the second question first. Held and held partially are
 * work somebody can start tomorrow. Held differently, held elsewhere, and data
 * with no concept behind it are all a *decision* — somebody has to say whether
 * it is the same thing — and no amount of engineering shortens that. The
 * concept with nothing behind it and the nothing at all are both a delivery
 * agreement, which is the longest of the three by an order of magnitude.
 */
export function demandAvailability(
  demand: RaisedDemand,
  period: Period,
  taken: readonly string[],
  overlay?: TermOverlay,
  assumed?: AssumedCoverage,
  /**
   * THE POPULATION, WHICH THIS DEMAND ALREADY NAMES.
   *
   * *The scope* asks which entities and tells the reader, in the section's own
   * words, that the agents work inside it and nowhere outside it. It did not:
   * every degree below was settled over the whole delivering estate, so a
   * report scoped to two entities came back with rows decided on the coverage
   * of a third. The scope the demand carries is therefore the default
   * population here, and a caller with a narrower one of its own — a chain
   * reading the report's scope *and* the perimeter the bank registered — hands
   * it in.
   *
   * An unstated scope is not an empty one. A demand that names no entity has
   * not excluded anybody, so it is answered over every delivering entity, which
   * is what `undefined` means all the way down to `coverageForAttribute`.
   */
  within?: readonly string[],
): DemandAvailability {
  const population = within ?? (demand.scope.entityIds.length === 0 ? undefined : demand.scope.entityIds)

  const counts: Record<AvailabilityDegree, number> = {
    'have-it': 0,
    'have-it-partially': 0,
    'have-it-differently': 0,
    'have-it-elsewhere': 0,
    'concept-without-data': 0,
    'data-without-concept': 0,
    'have-nothing': 0,
  }

  const summary = { usable: 0, decision: 0, agreement: 0 }

  const rows = taken.flatMap((attributeId): AvailabilityRow[] => {
    const attribute = findAttribute(attributeId)
    if (attribute === null) return []

    const basis = availabilityBasis(attributeId, period, overlay, assumed, population)
    counts[basis.degree] += 1
    summary[whatItWouldTake(basis.degree)] += 1

    return [
      { attributeId, attributeName: attribute.name, degree: basis.degree, degreeLabel: availabilityLabel(basis.degree), basis },
    ]
  })

  return {
    rows,
    counts,
    summary,
    says:
      rows.length === 0
        ? 'Nothing has been taken into this report yet, so there is nothing to answer about.'
        : /*
            ONLY THE BUCKETS THAT HAVE SOMETHING IN THEM.

            This wrote all three clauses unconditionally, so a demand every row
            of which is usable tomorrow said *4 of these are usable tomorrow, 0
            need a decision, and 0 need a delivery agreement* — two clauses
            about no rows at all, on the panel a visitor reaches one click from
            the front door. `listOf` was written for this sentence and quotes
            it in its own docstring; the situations layer has used it since,
            and this derivation was the one that never did.

            One row is one row, as well: *1 of these are usable* is the count
            reading correctly and the sentence not.
          */
          `${listOf([
            summary.usable === 0 ? null : `${summary.usable} of these ${summary.usable === 1 ? 'is' : 'are'} usable tomorrow`,
            summary.decision === 0
              ? null
              : `${summary.decision} ${summary.decision === 1 ? 'needs' : 'need'} a decision`,
            summary.agreement === 0
              ? null
              : `${summary.agreement} ${summary.agreement === 1 ? 'needs' : 'need'} a delivery agreement`,
          ])}.`,
  }
}

/* ---------------------------------------------------------- step 7 · gaps */

export interface DemandGap {
  attributeId: string
  attributeName: string
  degree: AvailabilityDegree
  /** The register that would be proposed, or null where none is registered at all. */
  proposed: SourceClaim | null
  /** Two or more authoritative claims on one datum: a contest, not a choice. */
  contested: SourceClaim[]
  /** What would change in the delivery agreement, in draft. */
  draftChange: string
  because: string
}

export function demandGaps(
  demand: RaisedDemand,
  period: Period,
  taken: readonly string[],
  overlay?: TermOverlay,
): DemandGap[] {
  return demandAvailability(demand, period, taken, overlay)
    .rows.filter((row) => whatItWouldTake(row.degree) === 'agreement')
    .map((row): DemandGap => {
      const golden = goldenSourceAsAt(row.attributeId, period)
      const scope = demand.scope.entityIds.length === 0 ? 'every delivering entity' : `${demand.scope.entityIds.length} entities in your scope`

      return {
        attributeId: row.attributeId,
        attributeName: row.attributeName,
        degree: row.degree,
        proposed: golden.candidates[0] ?? null,
        contested: golden.status === 'contested' ? golden.candidates : [],
        draftChange:
          golden.status === 'none'
            ? `Register a source for ${row.attributeName} and add it to the delivery agreement of ${scope}, from ${periodLabel(demand.scope.fromPeriod)}.`
            : `Extend the delivery agreement of ${scope} to carry ${row.attributeName} from ${periodLabel(demand.scope.fromPeriod)}, against the register already claiming it.`,
        because:
          golden.status === 'none'
            ? `No register of record is registered for it as at ${periodLabel(period)}, so there is nothing to extend — this is a source to find and an agreement to negotiate.`
            : golden.status === 'contested'
              ? 'Two registers both claim to be the record for it. Which one this report reads is a decision for a person, not something the environment can settle.'
              : `${golden.source!.name} is the registered record for it, and nothing is arriving from it into this scope as at ${periodLabel(period)}.`,
      }
    })
}

/* --------------------------------- step 8 · quality and criticality */

export interface DemandControl {
  attributeId: string
  attributeName: string
  cde: boolean
  /** The control regime that would follow, in the words the control catalogue uses. */
  regime: string
  /** The quality checks that already stand over it. */
  rules: string[]
  because: string
}

export function demandControls(demand: RaisedDemand, period: Period, taken: readonly string[]): DemandControl[] {
  return taken.flatMap((attributeId): DemandControl[] => {
    const attribute = findAttribute(attributeId)
    if (attribute === null) return []

    const existing = controlsForAttribute(attributeId)
    const rules = rulesForAttribute(attributeId).map((rule) => rule.checks)

    return [
      {
        attributeId,
        attributeName: attribute.name,
        cde: attribute.cde,
        regime:
          existing.length > 0
            ? existing.map((control) => regimeLabel(control.regime)).join(' · ')
            : attribute.cde
              ? 'No framework claims it yet — a critical element with no regime over it, which this report would be the first to depend on'
              : 'Not critical, so no attestation cycle follows from this report alone',
        rules,
        because: attribute.cde
          ? `A critical element feeding a report inherits that report's control regime, and ${rules.length === 0 ? 'no quality check stands over it today' : `${rules.length} ${rules.length === 1 ? 'check stands' : 'checks stand'} over it today`}.`
          : 'Not a critical element, so what follows is the ordinary monitoring rather than an attestation.',
      },
    ]
  })
}

/* ------------------------------------------------------- step 9 · the build */

export interface DemandBuild {
  products: { id: string; name: string; attributeIds: string[] }[]
  /** The consumer data set this report would be served by. */
  dataSetName: string
  /** Rows no data product holds — the part of the build that does not exist yet. */
  notModelled: string[]
}

export function demandBuild(demand: RaisedDemand, period: Period, taken: readonly string[]): DemandBuild {
  const byProduct = new Map<string, { id: string; name: string; attributeIds: string[] }>()
  const notModelled: string[] = []

  for (const attributeId of taken) {
    if (findAttribute(attributeId) === null) continue
    const product = productHolding(attributeId)

    if (product === null) {
      notModelled.push(attributeId)
      continue
    }

    const existing = byProduct.get(product.id) ?? { id: product.id, name: product.name, attributeIds: [] }
    existing.attributeIds.push(attributeId)
    byProduct.set(product.id, existing)
  }

  return {
    products: [...byProduct.values()],
    dataSetName: `Consumer data set for ${demand.name}`,
    notModelled,
  }
}

/* --------------------------------------------------- step 10 · the handover */

/**
 * A request waits. It does not resolve.
 *
 * Every one of these comes back `requested`, and that is the single most
 * honest thing on the path: a definition agreed at the moment somebody clicked
 * would have deleted the handover, and the handover is where every week of the
 * six actually goes. Changing role is possible and visible; skipping the wait
 * is not.
 */
export type ApprovalStatus = 'requested' | 'in-progress' | 'approved'

export interface ApprovalRequest {
  id: string
  /** What is being asked for, in one line. */
  what: string
  /** The desk it is on. A role, because that is where the lead time is. */
  waitingOn: string
  status: ApprovalStatus
  raisedAt: Period
  says: string
  /**
   * WHAT CANNOT MOVE UNTIL THIS DOES.
   *
   * A queue reporting only what is waiting reports a cost with no consequence
   * attached to it, and that is precisely how these things come to sit for a
   * year: nobody looking at the list can see what it is holding up. Counted
   * from the demand rather than asserted, so it moves as the visitor takes rows
   * into the report.
   */
  blocking: string
}

export const LEXICON_QUEUE = 'the lexicon approval queue'
export const LEXICON_OWNER = 'the lexicon owner'
export const DATA_SOURCING = 'Data Sourcing'
export const CONTROL_OWNER = 'the control owner'

export function demandApprovals(
  demand: RaisedDemand,
  period: Period,
  taken: readonly string[],
  overlay?: TermOverlay,
): ApprovalRequest[] {
  const result: ApprovalRequest[] = []

  for (const row of deriveRequirements(demand, period, overlay)) {
    if (!taken.includes(row.attributeId)) continue
    if (row.pile !== 'new-term') continue

    result.push({
      id: `approval:${demand.id}:term:${row.attributeId}`,
      what: `Agree what ${row.attributeName} means`,
      waitingOn: LEXICON_QUEUE,
      status: 'requested',
      raisedAt: period,
      says: 'Requested, not agreed. Nothing downstream of this row can be settled until somebody on that desk has taken a view, and that wait is the lead time this whole environment is arguing about.',
      blocking: `${row.attributeName} in ${demand.name} — and with it the quality regime over that row, whether it can be delivered, and where it would be built. None of the four can be answered against a meaning nobody has agreed.`,
    })
  }

  for (const conflict of demandConflicts(demand, period, taken, overlay)) {
    result.push({
      id: `approval:${demand.id}:conflict:${conflict.termId}`,
      what: `Settle which reading of ${conflict.termName.toLowerCase()} this report applies`,
      waitingOn: LEXICON_OWNER,
      status: 'requested',
      raisedAt: period,
      says: `Whether this is the same concept as the ${conflict.existing.length} readings already in force is a decision for a person. The environment can say that the readings differ and since when; it cannot say they are the same thing.`,
      blocking:
        conflict.breaks.length === 0
          ? `Nothing else reads ${conflict.termName.toLowerCase()} today, so this holds up only ${demand.name} itself.`
          : `${conflict.breaks.length} ${conflict.breaks.length === 1 ? 'report that already reads' : 'reports that already read'} ${conflict.termName.toLowerCase()} — ${conflict.breaks
              .map((entry) => entry.useCaseName)
              .join(' · ')}. Until this is settled they stop tying to ${demand.name} from ${periodLabel(conflict.since)}, and nobody downstream is told which of the readings they are looking at.`,
    })
  }

  for (const gap of demandGaps(demand, period, taken, overlay)) {
    result.push({
      id: `approval:${demand.id}:sourcing:${gap.attributeId}`,
      what: gap.draftChange,
      waitingOn: DATA_SOURCING,
      status: 'requested',
      raisedAt: period,
      says: 'A delivery agreement is a contract with a supplier. It is signed by people, on their own timetable, and this is the longest of the three waits by a distance.',
      blocking: `${gap.attributeName} in ${demand.name}, from ${periodLabel(demand.scope.fromPeriod)}. Until the agreement is signed there is no data to build on, so the mapping, the checks and the first reported figure all wait behind it.`,
    })
  }

  const critical = demandControls(demand, period, taken).filter((row) => row.cde && row.rules.length === 0)
  if (critical.length > 0) {
    result.push({
      id: `approval:${demand.id}:controls`,
      what: `Confirm the control regime over ${critical.length} critical ${critical.length === 1 ? 'element' : 'elements'} with no quality check standing over them`,
      waitingOn: CONTROL_OWNER,
      status: 'requested',
      raisedAt: period,
      says: 'A critical element with no check over it is not a gap this report creates — it is one this report would be the first to depend on, which is why it goes on somebody’s desk rather than into a footnote.',
      blocking: `${critical.map((row) => row.attributeName).join(' · ')} — and any attestation over ${demand.name} that rests on them. A signature over a figure nothing watches is a signature over an assumption.`,
    })
  }

  return result
}
