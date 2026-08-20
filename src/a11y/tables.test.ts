import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * A HEADER THAT IS NOT RELATED TO ITS CELLS IS A BOLD ROW.
 *
 * This environment is made of tables — that is the whole visual argument, and
 * it is the right one for people who spend their working day in spreadsheets.
 * What makes a table a table to anything not looking at pixels is the relation
 * between a header and the cells under it, and that relation is exactly one
 * attribute wide. Without `scope`, a screen reader reading the fourth cell of
 * the ninetieth row says "62%" and nothing else; with it, it says "coverage,
 * 62%", which is the difference between a number and an answer.
 *
 * The automated pass does not require this. axe checks that a `th` has data
 * cells and that a `scope`, where present, is valid — it has no rule that says
 * every header must declare one, because a single-header table can be inferred.
 * So it passed while one table in the environment had four bare headers, and
 * this is the mechanical rule that stops the next one being written the same
 * way. Mechanical rather than remembered, for the same reason the session
 * boundary is: "remember to add scope" is the kind of rule that holds for four
 * weeks.
 */

const ROOT = join(process.cwd(), 'src')

function sourceFiles(): string[] {
  const found: string[] = []

  for (const directory of ['views', 'ui']) {
    for (const name of readdirSync(join(ROOT, directory), { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx$/.test(name) || /\.test\.tsx$/.test(name)) continue
      found.push(join(ROOT, directory, name))
    }
  }

  return found
}

describe('every table header declares what it heads', () => {
  test('no <th> anywhere is written without a scope', () => {
    const bare: string[] = []

    for (const file of sourceFiles()) {
      const source = readFileSync(file, 'utf8')

      for (const match of source.matchAll(/<th\b([^>]*)>/g)) {
        const attributes = match[1]!
        if (/scope=/.test(attributes)) continue
        bare.push(`${file.replace(ROOT, '')} — <th${attributes}>`)
      }
    }

    expect(bare).toEqual([])
  })

  /**
   * And a header is a column header or a row header, never something else. A
   * typo in the value is a relation the browser drops silently — which reads
   * exactly like never having written one.
   */
  test('every scope names a direction a table actually has', () => {
    const wrong: string[] = []

    for (const file of sourceFiles()) {
      const source = readFileSync(file, 'utf8')

      for (const match of source.matchAll(/<th\b[^>]*scope="([^"]*)"/g)) {
        if (['col', 'row', 'colgroup', 'rowgroup'].includes(match[1]!)) continue
        wrong.push(`${file.replace(ROOT, '')} — scope="${match[1]}"`)
      }
    }

    expect(wrong).toEqual([])
  })
})
