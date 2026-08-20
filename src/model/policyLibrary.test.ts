import {
  articleById,
  citationFor,
  documentById,
  library,
  policies,
  readBasis,
  regulations,
  settledBy,
  type BasisSelection,
} from './policyLibrary'
import { terms } from './terms'
import { useCases } from './useCases'

/**
 * THE BASIS IS SELECTED, NOT TYPED.
 *
 * A person raising a reporting demand supplies the grounds it rests on before
 * any agent runs, and the whole difference between a governable intake and a
 * magical one is that the grounds are a *selection out of a structured
 * library* rather than a sentence. A selection can be cited; a sentence can
 * only be quoted back.
 *
 * These tests pin the two properties the rest of the flow leans on: every
 * selection resolves to a citation, and a selection that resolves to nothing
 * citable says so out loud rather than inventing a reference.
 */

describe('the library', () => {
  test('holds regulation and internal policy, and keeps them apart', () => {
    expect(regulations().length).toBeGreaterThan(0)
    expect(policies().length).toBeGreaterThan(0)
    expect(regulations().every((document) => document.kind === 'regulation')).toBe(true)
    expect(policies().every((document) => document.kind === 'policy')).toBe(true)
    expect(regulations().length + policies().length).toBe(library.length)
  })

  /**
   * The point of the library is that it goes down to the article. "This rests
   * on the capital framework" is not a basis anybody can check; "this rests on
   * the article that defines default" is.
   */
  test('goes down to article level, and every article names where it sits', () => {
    for (const document of library) {
      expect(document.articles.length).toBeGreaterThan(0)

      for (const article of document.articles) {
        expect(article.ref).not.toBe('')
        expect(article.title).not.toBe('')
        expect(article.requires).not.toBe('')
        expect(articleById(article.id)).toEqual(article)
      }
    }
  })

  test('every article id is unique across the whole library', () => {
    const ids = library.flatMap((document) => document.articles.map((article) => article.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  /**
   * An article that settles a term nobody holds would put a citation on a
   * requirement the estate cannot resolve — a reference to a definition that
   * does not exist, which is worse than no reference at all.
   */
  test('every term an article settles is a term the lexicon holds', () => {
    const known = new Set(terms.map((term) => term.id))

    for (const document of library) {
      for (const article of document.articles) {
        for (const termId of article.settles) expect(known.has(termId)).toBe(true)
      }
    }
  })

  test('at least one article settles the definition of default status', () => {
    expect(settledBy('default-status').length).toBeGreaterThan(0)
  })
})

describe('a citation', () => {
  test('names the document and the article for a regulation selection', () => {
    const article = settledBy('default-status')[0]!
    const selection: BasisSelection = { kind: 'regulation', id: article.documentId, articleId: article.id }
    const citation = citationFor(selection)

    expect(citation.citable).toBe(true)
    expect(citation.label).toContain(documentById(article.documentId).name)
    expect(citation.where).toContain(article.ref)
  })

  /**
   * Inheriting from a report that already exists is the fastest route to
   * consistency and the exact place conflicts are created when it is skipped,
   * so it is a first-class kind of basis rather than a note somebody typed.
   */
  test('names the report a demand inherits its definitions from', () => {
    const citation = citationFor({ kind: 'inheritance', id: 'corep-credit' })

    expect(citation.citable).toBe(true)
    expect(citation.label).toContain(useCases.find((useCase) => useCase.id === 'corep-credit')!.name)
  })

  /**
   * THE HONEST ANSWER ABOUT WHAT IS NOT IN THE LIBRARY.
   *
   * Something the library does not hold can still be the real basis for a
   * demand, and refusing it would push the person into picking the nearest
   * wrong article. It goes in as free text, marked as outside the library,
   * and the environment says plainly that it cannot cite it — which is the
   * difference between an agent that is uncertain and one that is confidently
   * wrong.
   */
  test('says plainly that it cannot cite something outside the library', () => {
    const citation = citationFor({ kind: 'outside-library', id: '', text: 'A term sheet held by the desk.' })

    expect(citation.citable).toBe(false)
    expect(citation.label).toContain('A term sheet held by the desk.')
    expect(citation.where.toLowerCase()).toContain('outside the library')
  })

  test('refuses to invent a reference for a document the library does not hold', () => {
    const citation = citationFor({ kind: 'regulation', id: 'not-a-document', articleId: 'not-an-article' })
    expect(citation.citable).toBe(false)
  })
})

/**
 * A basis arrives from a stored session and from a file somebody hand-edited,
 * so it is checked on the way in exactly as a decision is.
 */
describe('reading a basis back', () => {
  test('accepts a selection the library can resolve', () => {
    const article = settledBy('default-status')[0]!
    expect(readBasis({ kind: 'regulation', id: article.documentId, articleId: article.id })).toEqual({
      kind: 'regulation',
      id: article.documentId,
      articleId: article.id,
    })
  })

  test('drops anything it cannot read', () => {
    expect(readBasis({ kind: 'nonsense', id: 'x' })).toBeNull()
    expect(readBasis(null)).toBeNull()
    expect(readBasis({ kind: 'outside-library', id: '' })).toBeNull()
  })

  test('keeps free text on an outside-library selection', () => {
    expect(readBasis({ kind: 'outside-library', id: '', text: 'A desk note.' })).toEqual({
      kind: 'outside-library',
      id: '',
      text: 'A desk note.',
    })
  })
})
