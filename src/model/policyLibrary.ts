import type { DefinitionDifference } from './types'
import { useCases } from './useCases'

/**
 * THE GROUNDS A DEMAND RESTS ON, SELECTED RATHER THAN TYPED.
 *
 * Somebody raising a reporting demand supplies the basis for it before any
 * agent runs, and the whole difference between a governable intake and a
 * magical one lives in the shape of that supply. A sentence — "this is for the
 * capital return" — can be quoted back and nothing more. A *selection out of a
 * structured library*, down to the article that actually defines the term, is a
 * citation carrier: every requirement derived under it can show where it came
 * from, and a reader can go and check.
 *
 * **Three levels, and the third is the one that matters most in practice.**
 * Regulation down to the article · internal policy down to the clause · and
 * inheritance from a report that already exists. The third is the fastest route
 * to consistency and exactly the place conflicts are created when it is skipped:
 * a demand that says "the same definitions the capital return applies" cannot
 * invent a fourth reading of default, and a demand that says nothing usually
 * does.
 *
 * **And what the library does not hold still goes in.** Refusing it would push
 * the person into picking the nearest wrong article, which is worse than an
 * honest gap. It is marked as outside the library and the environment says
 * plainly that it cannot cite it — the difference between an agent that is
 * uncertain and one that is confidently wrong.
 *
 * **Named functionally, never by system.** The documents below are the *kinds*
 * of instrument this trade rests on, written so a reader in the room recognises
 * them without the environment naming a real register, a real system or a real
 * internal reference. That is the confidentiality rule, and it costs the
 * argument nothing: what makes an article a citation carrier is that it names a
 * clause and settles a term, not that it names a publisher.
 */

export type DocumentKind = 'regulation' | 'policy'

export interface LibraryArticle {
  /** Unique across the whole library, so a selection names one article and no other. */
  id: string
  /** The document it sits in, carried on the article so a citation needs one lookup. */
  documentId: string
  /** How the document itself refers to it: "Article 178", "Clause 4.2". */
  ref: string
  title: string
  /** What it obliges, in one line a reader can check against the requirement derived under it. */
  requires: string
  /**
   * The lexicon terms whose meaning this article settles. This is what turns a
   * basis into requirements: select the article that defines default and the
   * demand has asked for default status, with the reference already attached.
   */
  settles: readonly string[]
  /**
   * HOW THIS CLAUSE'S WORDING DEPARTS FROM THE LEXICON'S, OR NULL WHERE IT
   * DOES NOT.
   *
   * This is the field that makes a conflict detectable before anybody has
   * built anything. Most articles here restate the reading the lexicon already
   * holds — selecting them settles a term without moving it. A few do not:
   * they define the same word for a different purpose, and a demand raised
   * under one of those is, at the moment it is raised, a new reading of a term
   * other reports are already applying.
   *
   * Saying so on the article rather than working it out from prose is the
   * whole point. A conflict inferred by comparing two sentences would be the
   * environment guessing at its own data — the same objection that made
   * `differsIn` a type on a definition variant rather than a word in its
   * description.
   */
  departs: { says: string; differsIn: DefinitionDifference } | null
}

export interface LibraryDocument {
  id: string
  kind: DocumentKind
  name: string
  /** Who it comes from, functionally — a framework or a policy owner, never a system. */
  issuer: string
  articles: readonly LibraryArticle[]
}

/** One article, written before it knows which document it belongs to. */
type ArticleSeed = Omit<LibraryArticle, 'documentId'>

function document(
  id: string,
  kind: DocumentKind,
  name: string,
  issuer: string,
  articles: ArticleSeed[],
): LibraryDocument {
  return { id, kind, name, issuer, articles: articles.map((article) => ({ ...article, documentId: id })) }
}

export const library: readonly LibraryDocument[] = [
  document(
    'statistical-credit-reporting',
    'regulation',
    'Statistical credit and credit risk reporting regulation',
    'The statistical reporting framework',
    [
      {
        id: 'statistical-credit-reporting:art-3',
        ref: 'Article 3',
        title: 'Reporting population and instrument scope',
        requires: 'Every credit instrument above the reporting threshold, reported loan by loan, for every legal entity in the reporting population.',
        settles: [],
        departs: null,
      },
      {
        id: 'statistical-credit-reporting:art-6',
        ref: 'Article 6',
        title: 'Default status of the instrument',
        requires: 'The default status of the instrument at the reporting reference date, on the definition the prudential framework sets.',
        settles: ['default-status'],
        departs: null,
      },
      {
        id: 'statistical-credit-reporting:art-7',
        ref: 'Article 7',
        title: 'Arrears and past due amounts',
        requires: 'Days in arrears counted from the oldest unpaid material obligation, and the amount past due at the reference date.',
        settles: ['days-past-due'],
        departs: null,
      },
      {
        id: 'statistical-credit-reporting:art-11',
        ref: 'Article 11',
        title: 'Outstanding nominal and carrying amounts',
        requires: 'The carrying amount before any loss allowance, at the reference date, per instrument.',
        settles: ['gross-carrying-amount'],
        departs: null,
      },
      {
        id: 'statistical-credit-reporting:art-14',
        ref: 'Article 14',
        title: 'Protection received and its valuation',
        requires: 'The value of protection received, its valuation approach and the date it was last assessed.',
        settles: ['collateral-value'],
        departs: null,
      },
    ],
  ),

  document(
    'capital-requirements',
    'regulation',
    'Capital requirements regulation',
    'The prudential framework',
    [
      {
        id: 'capital-requirements:art-178',
        ref: 'Article 178',
        title: 'Default of an obligor',
        requires: 'An obligor is in default when it is past due beyond the materiality threshold for more than the permitted number of days, or is judged unlikely to pay in full without recourse to collateral.',
        settles: ['default-status', 'unlikely-to-pay'],
        departs: null,
      },
      {
        id: 'capital-requirements:art-166',
        ref: 'Article 166',
        title: 'Exposure value at the moment of default',
        requires: 'The gross exposure expected at default, including drawn balances and the converted portion of undrawn commitments.',
        settles: ['exposure-at-default'],
        departs: null,
      },
      {
        id: 'capital-requirements:art-180',
        ref: 'Article 180',
        title: 'Requirements for own estimates of probability of default',
        requires: 'A long-run average one-year default rate per rating grade, estimated over a period covering a full economic cycle.',
        settles: ['pd-regulatory', 'obligor-rating-grade'],
        departs: null,
      },
      {
        id: 'capital-requirements:art-181',
        ref: 'Article 181',
        title: 'Loss given default under downturn conditions',
        requires: 'Loss given default calibrated to an economic downturn rather than to the average of the observed period.',
        settles: ['lgd-downturn'],
        departs: null,
      },
      {
        id: 'capital-requirements:art-501',
        ref: 'Article 501',
        title: 'Treatment of exposures to small and medium-sized enterprises',
        requires: 'Whether the counterparty falls below the turnover, balance sheet and headcount thresholds, assessed across the whole connected group.',
        settles: ['sme-indicator'],
        departs: null,
      },
    ],
  ),

  document(
    'supervisory-financial-reporting',
    'regulation',
    'Supervisory financial reporting standard',
    'The supervisory reporting framework',
    [
      {
        id: 'supervisory-financial-reporting:part-2-42',
        ref: 'Part 2 §42',
        title: 'Breakdown by counterparty sector',
        requires: 'Every exposure allocated to a counterparty sector on the classification the standard sets, at the reporting date.',
        settles: ['counterparty-sector'],
        departs: null,
      },
      {
        id: 'supervisory-financial-reporting:part-2-47',
        ref: 'Part 2 §47',
        title: 'Performing and non-performing exposures',
        requires: 'Non-performing status determined on the standard’s own criteria, which overlap with but are not identical to the prudential default definition.',
        settles: ['non-performing-exposure'],
        departs: {
          says: 'Determines non-performing status on its own criteria, which overlap the prudential default definition without matching it',
          differsIn: 'definition',
        },
      },
      {
        id: 'supervisory-financial-reporting:part-2-240',
        ref: 'Part 2 §240',
        title: 'Forbearance measures and the probation period',
        requires: 'Whether a concession has been granted to a counterparty in financial difficulty, and how long it has been under probation since.',
        settles: ['forbearance'],
        departs: null,
      },
    ],
  ),

  document(
    'impairment-standard',
    'regulation',
    'Accounting standard on financial instrument impairment',
    'The accounting framework',
    [
      {
        id: 'impairment-standard:s5-5-9',
        ref: 'Section 5.5.9',
        title: 'Significant increase in credit risk since initial recognition',
        requires: 'Allocation to stage 1, 2 or 3 on the movement in lifetime default risk since the instrument was first recognised.',
        settles: ['ifrs9-stage'],
        departs: null,
      },
      {
        id: 'impairment-standard:s5-5-17',
        ref: 'Section 5.5.17',
        title: 'Measurement of lifetime expected credit losses',
        requires: 'A point-in-time probability of default over the remaining life of the instrument, forward looking rather than through the cycle.',
        settles: ['pd-ifrs9-lifetime'],
        departs: null,
      },
    ],
  ),

  document(
    'credit-risk-definitions-policy',
    'policy',
    'Group credit risk definitions policy',
    'The credit risk policy owner',
    [
      {
        id: 'credit-risk-definitions-policy:cl-4-2',
        ref: 'Clause 4.2',
        title: 'Obligor rating and grade assignment',
        requires: 'Every obligor carries a grade from the approved rating model, reassessed at least annually and on any trigger event.',
        settles: ['obligor-rating-grade'],
        departs: null,
      },
      /**
       * THE CLAUSE THIS WHOLE PATH EXISTS TO PUT IN FRONT OF SOMEBODY.
       *
       * An internal steering report reaches for it because it is the reading
       * the business actually manages on — earlier, wider, and deliberately
       * not the one the returns are filed on. Selecting it is entirely
       * reasonable and entirely the point: the moment it is selected, the
       * demand is applying a reading of default that other reports are not,
       * and the environment can say so before a line of anything is built.
       */
      {
        id: 'credit-risk-definitions-policy:cl-5-1',
        ref: 'Clause 5.1',
        title: 'Default for internal steering purposes',
        requires: 'For steering, an obligor counts as in default from the first watchlist trigger, without waiting for the past-due threshold the prudential framework sets.',
        settles: ['default-status'],
        departs: {
          says: 'Counts an obligor in default from the first watchlist trigger, earlier than the past-due threshold the returns are filed on',
          differsIn: 'definition',
        },
      },
      {
        id: 'credit-risk-definitions-policy:cl-6-1',
        ref: 'Clause 6.1',
        title: 'Watchlist and the unlikely-to-pay judgement',
        requires: 'The internal watchlist trigger list, which is deliberately wider than the regulatory one and is applied for steering rather than for reporting.',
        settles: ['unlikely-to-pay'],
        departs: {
          says: 'Applies the internal watchlist trigger list, which is wider than the regulatory one',
          differsIn: 'population',
        },
      },
      {
        id: 'credit-risk-definitions-policy:cl-9-3',
        ref: 'Clause 9.3',
        title: 'Connected clients and group structure',
        requires: 'The group a counterparty belongs to for concentration purposes, on control rather than on ownership alone.',
        settles: ['group-structure'],
        departs: null,
      },
    ],
  ),

  document(
    'data-management-policy',
    'policy',
    'Data management and critical data element policy',
    'The data management policy owner',
    [
      {
        id: 'data-management-policy:cl-2-1',
        ref: 'Clause 2.1',
        title: 'Critical data elements and the control regime that follows',
        requires: 'Any element feeding a regulatory or financial return is critical, and inherits the control regime and attestation cycle of the return that reads it.',
        settles: [],
        departs: null,
      },
      {
        id: 'data-management-policy:cl-3-4',
        ref: 'Clause 3.4',
        title: 'Country of risk assignment',
        requires: 'The country the risk ultimately sits in, which is not necessarily the country of residence of the immediate counterparty.',
        settles: ['country-of-risk'],
        departs: null,
      },
    ],
  ),
]

export function regulations(): LibraryDocument[] {
  return library.filter((document) => document.kind === 'regulation')
}

export function policies(): LibraryDocument[] {
  return library.filter((document) => document.kind === 'policy')
}

export function findDocument(id: string): LibraryDocument | null {
  return library.find((document) => document.id === id) ?? null
}

export function documentById(id: string): LibraryDocument {
  const found = findDocument(id)
  if (!found) throw new Error(`Unknown library document: ${id}`)
  return found
}

/**
 * Null rather than a throw. Article ids arrive from a stored session and from a
 * hand-edited file, and a reference this build of the library no longer holds
 * is not a crash — it is a basis that cannot be cited, which the citation says.
 */
export function articleById(id: string): LibraryArticle | null {
  for (const document of library) {
    const found = document.articles.find((article) => article.id === id)
    if (found) return found
  }
  return null
}

/** Every article anywhere in the library that settles this term. */
export function settledBy(termId: string): LibraryArticle[] {
  return library.flatMap((document) => document.articles.filter((article) => article.settles.includes(termId)))
}

/* ------------------------------------------------------------- a selection */

export type BasisKind = 'regulation' | 'policy' | 'inheritance' | 'outside-library'

export interface BasisSelection {
  kind: BasisKind
  /** A document id, a consumer id where the kind is inheritance, or '' outside the library. */
  id: string
  /** The article inside that document. Absent where the whole document is the basis. */
  articleId?: string
  /** The person's own words, on an outside-library selection only. */
  text?: string
}

/**
 * What a selection lets a requirement say about where it came from.
 *
 * `citable` is the load-bearing field. Every requirement derived under a
 * citable basis prints its reference; one derived under a basis the library
 * cannot resolve prints the reason it has none instead, and the flow refuses
 * to attach a plausible-looking article to it.
 */
export interface Citation {
  label: string
  where: string
  citable: boolean
}

export function citationFor(selection: BasisSelection): Citation {
  if (selection.kind === 'outside-library') {
    return {
      label: (selection.text ?? '').trim() === '' ? 'Something the library does not hold' : selection.text!.trim(),
      where: 'Outside the library — the agent cannot cite this, and says so rather than attaching the nearest article it can find.',
      citable: false,
    }
  }

  if (selection.kind === 'inheritance') {
    const useCase = useCases.find((candidate) => candidate.id === selection.id)
    if (!useCase) {
      return {
        label: 'A report this environment does not hold',
        where: 'Outside the library — nothing here can be inherited from it.',
        citable: false,
      }
    }

    return {
      label: `Inherited from ${useCase.name}`,
      where: `The definitions ${useCase.name} already applies, ${useCase.cadence.toLowerCase()} at ${useCase.granularity.toLowerCase()} grain.`,
      citable: true,
    }
  }

  const document = findDocument(selection.id)
  if (document === null) {
    return {
      label: 'A document the library does not hold',
      where: 'Outside the library — the agent cannot cite this.',
      citable: false,
    }
  }

  if (selection.articleId === undefined) {
    return { label: document.name, where: `${document.issuer} — the whole document.`, citable: true }
  }

  const article = articleById(selection.articleId)
  if (article === null || article.documentId !== document.id) {
    return {
      label: document.name,
      where: 'The article named is not one this document holds, so nothing here can be cited down to it.',
      citable: false,
    }
  }

  return {
    label: `${document.name} · ${article.ref}`,
    where: `${article.ref} — ${article.title}. ${article.requires}`,
    citable: true,
  }
}

/** The lexicon terms a selection settles, which is what a demand asks for under it. */
export function termsUnder(selection: BasisSelection): string[] {
  if (selection.kind === 'inheritance' || selection.kind === 'outside-library') return []

  if (selection.articleId !== undefined) {
    const article = articleById(selection.articleId)
    return article === null ? [] : [...article.settles]
  }

  const document = findDocument(selection.id)
  return document === null ? [] : [...new Set(document.articles.flatMap((article) => [...article.settles]))]
}

const BASIS_KINDS: readonly BasisKind[] = ['regulation', 'policy', 'inheritance', 'outside-library']

/**
 * One selection, checked on the way back in from storage or a file.
 *
 * A basis with nothing in it is dropped rather than kept: an outside-library
 * entry with no words is a citation that says nothing at all, and it would
 * appear on the screen as a basis the person supplied when they supplied
 * nothing.
 */
export function readBasis(value: unknown): BasisSelection | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const record = value as Record<string, unknown>

  if (typeof record.kind !== 'string' || !BASIS_KINDS.includes(record.kind as BasisKind)) return null
  if (typeof record.id !== 'string') return null

  const kind = record.kind as BasisKind

  if (kind === 'outside-library') {
    if (typeof record.text !== 'string' || record.text.trim() === '') return null
    return { kind, id: '', text: record.text }
  }

  const selection: BasisSelection = { kind, id: record.id }
  if (typeof record.articleId === 'string' && record.articleId !== '') selection.articleId = record.articleId
  return selection
}
