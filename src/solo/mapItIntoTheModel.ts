import type { AgentAnswer, ResultNote, ResultRow, Runnable } from '../model/actions'
import { chainRun } from '../model/chain'
import { attributeById, findAttribute } from '../model/attributes'
import { periodLabel } from '../model/periods'
import { sourceById } from '../model/sources'
import { termById } from '../model/terms'
import { attributeOptions, LAST_PERIOD, listOf, many } from '../actions/shared'

/**
 * WHERE WOULD THIS LAND IN THE PHYSICAL MODEL?
 *
 * The one agent in the catalogue that belongs to no chain at all.
 * `model/situations.ts` says so in as many words and treats it as a statement
 * rather than a gap: none of the eight situations runs it, it is reached
 * through this door, and a model that forced every agent into some chain would
 * be inventing situations to fill a table. This is the door.
 *
 * **It closes the gap between knowing which datum you need and knowing where it
 * physically lives.** A requirement is agreed in the bank's own terms long
 * before anybody can say which product would carry it, which registers feed
 * that product, and which consumer data sets would be rebuilt with it in — and
 * that gap is where a data request stops being a conversation and starts being
 * an engineering estimate.
 *
 * **It cannot change the physical model and it does not pretend to.** What
 * comes back is a draft: the modeller accepts or redraws it before a single
 * table moves. Nor can it decide that a physical column *means* the business
 * attribute it resembles — a name that matches is a candidate and nothing more,
 * and the modeller who knows what that table was built for is the one who
 * settles it.
 *
 * **And it will not propose a chain to carry nothing.** Sourcing comes before
 * building. Where no register is the record for a datum there is no mapping to
 * draft, and saying so is the answer: a product stood up to carry something
 * nothing delivers is the fifth of the seven degrees dressed up as the second.
 */
export const mapItIntoTheModel: Runnable = {
  id: 'pdm-functional-mapping',
  question: 'Where would this land in the physical model, and what feeds it?',
  button: 'Map it into the physical model',
  returns:
    'the product each datum would land in, the registers feeding that product and the consumer data sets that would be rebuilt with it — with a draft mapping where nothing publishes it yet',

  runs: chainRun({
    /*
      Its own name, and not the Change action's. That action proposes a mapping
      for one datum and this one reads a list of them; two files called
      `proposed-mapping` in a downloads folder is the reader working out which
      question each of them answered.
    */
    exportAs: 'where-these-would-land',

    asks: [
      {
        id: 'which-data',
        asks: 'Which data, and at which close',
        why: 'One row per datum. Where something lands depends on which chains were running at that month, and a chain that has since been retired is not somewhere to land anything.',
        fields: [
          {
            id: 'attributes',
            label: 'The data',
            kind: 'multi',
            required: true,
            options: attributeOptions,
          },
          {
            id: 'at',
            label: 'As at',
            kind: 'period',
            initial: LAST_PERIOD,
            help: 'The month the products and the chains between them are read at.',
          },
        ],
      },
    ],

    about: { column: 'Datum', name: (id) => attributeById(id).name },

    /*
      AND NO SENTENCE ABOUT THE ROWS THAT NEED NOBODY, BECAUSE THERE ARE NONE.

      One stood here, and it was a caption over nothing. Every mapping this
      agent proposes is proposed *because* something is wrong — nothing
      publishes the datum yet, or the chain that does cannot be read end to end
      — and each of those is a warning on the row that takes it out of the sweep
      before the count is taken. Run over the whole estate, not one of two
      hundred rows qualifies. That is the agent working: a mapping with nothing
      to say about it is a mapping that already exists and needs nobody, and it
      carries no proposal for a click to settle.
    */

    agents: [
      {
        capabilityId: 'pdm-functional-mapping',
        reads: 'the physical model, the business model, and the products already being built at that close',
        doing: 'looking for where each of these would land',
        /*
          THREE COLUMNS, AND THEY ARE THE THREE FIGURES AN ESTIMATE IS MADE OF.

          Where it lands, what feeds that, and what would be rebuilt with it in.
          A modeller reading this is deciding whether the answer is an afternoon
          or a quarter, and those three numbers are what decides it. Which
          registers and which data sets by name are in the list the row opens
          to: six names in a cell is a paragraph in a table.
        */
        columns: ['Where it would land', 'Registers feeding it', 'Rebuilt into'],
        title: 'Where each of these would land',
        lead: 'Which product would carry it, which registers feed that product, and which consumer data sets are drawn from it. Where there is a mapping to draft it comes back as a draft: the modeller accepts it or redraws it before a single table moves.',
        emptyBecause: 'No datum was named, so there is no physical model to map anything into.',

        answers: ({ answers, estate, period }): AgentAnswer => {
          const wanted = many(answers, 'attributes').filter((id) => findAttribute(id) !== null)

          const read = wanted.map((attributeId) => ({
            attributeId,
            build: estate.buildFor(attributeId, period),
            proposal: estate.mappingProposal(attributeId, period),
          }))

          const rows: ResultRow[] = read.map((entry) => {
            const attribute = attributeById(entry.attributeId)
            const { build } = entry
            const notes: ResultNote[] = []

            if (build.product === null) {
              notes.push({
                tone: 'warn',
                says: `Nothing publishes ${attribute.name.toLowerCase()} as at ${periodLabel(period)}.`,
                detail: build.absence,
              })
            } else {
              notes.push({
                tone: 'plain',
                says: `${build.sourceIds.length} ${build.sourceIds.length === 1 ? 'register feeds' : 'registers feed'} ${build.product.name}, and ${build.dataSets.length} consumer ${build.dataSets.length === 1 ? 'data set is' : 'data sets are'} drawn from it.`,
                detail:
                  build.dataSets.length === 0
                    ? 'No consumer data set is drawn from it at this close, so anybody reading this datum is taking an extract nothing records — which is how a change reaches a report nobody thought to tell.'
                    : `${build.dataSets.map((set) => set.name).join(' · ')} would each be rebuilt with the mapping in it.`,
                list: build.sourceIds.map((sourceId) => ({
                  what: sourceById(sourceId).name,
                  says: 'Feeds the product this would land in, so a change at it reaches this mapping.',
                })),
              })
            }

            /*
              A MAPPING THAT RUNS AND CANNOT BE READ.

              The chain exists, so this is not a mapping to draft; it is a
              mapping nobody can check. That is the mapping agent's own problem
              rather than the lineage agent's — what it drafts is the route from
              the register to the product, and a route with a stretch of it
              written down nowhere is a route it cannot draft against.
            */
            if (build.chain.undocumented.length > 0) {
              notes.push({
                tone: 'warn',
                says: `${build.chain.undocumented.length} of ${build.chain.steps.length} ${build.chain.steps.length === 1 ? 'step' : 'steps'} between the register and the product ${build.chain.undocumented.length === 1 ? 'exists' : 'exist'} only as code.`,
                detail: `${build.chain.undocumented.map((step) => step.name).join(' · ')}. The chain runs; what it does to the numbers passing through it can only be established by reading the code, which is why a change to this mapping has to be reasoned through blind.`,
              })
            }

            /*
              AND THE THING THIS AGENT MAY NEVER DO ON ITS OWN, SAID WHERE IT
              WOULD OTHERWISE BE DONE SILENTLY.

              A datum no lexicon term names has no agreed meaning to check a
              physical column against, so a matching name is the only evidence
              there is — and a matching name is a candidate and nothing more.
            */
            if (attribute.orphan) {
              notes.push({
                tone: 'warn',
                says: 'No lexicon term names this datum, so there is nothing to check a column against but its name.',
                detail:
                  'A name that matches is a candidate and nothing more. The modeller who knows what that table was built for is the one who settles whether the column means this, and until somebody agrees a term there is nothing else for them to settle it against.',
              })
            }

            return {
              id: `mapping:${entry.attributeId}`,
              about: entry.attributeId,
              says:
                build.product === null
                  ? `${attribute.name} — nothing publishes it as at ${periodLabel(period)}.`
                  : `${attribute.name} lands in ${build.product.name}${
                      attribute.orphan ? '' : `, under the lexicon term ${termById(attribute.termId).name.toLowerCase()}`
                    }, which is rebuilt every month and already carries ${build.product.attributeIds.length} attributes.`,
              cells: [
                build.product?.name ?? 'nothing publishes it',
                build.sourceIds.length === 0 ? 'none' : `${build.sourceIds.length}`,
                build.dataSets.length === 0 ? 'no consumer data set' : `${build.dataSets.length}`,
              ],
              proposal: entry.proposal,
              notes,
            }
          })

          const landed = read.filter((entry) => entry.build.product !== null).length
          const dark = read.filter((entry) => entry.build.chain.undocumented.length > 0).length

          return {
            found:
              read.length === 0
                ? 'no datum was named, so there is no physical model to map anything into'
                : listOf([
                    landed === 0
                      ? `not one of the ${read.length} is published by anything`
                      : `${landed === read.length ? `all ${read.length}` : `${landed} of ${read.length}`} already ${landed === 1 ? 'lands' : 'land'} somewhere`,
                    dark === 0 ? null : `${dark} through steps nobody wrote down`,
                  ]),
            headline:
              read.length === 0
                ? undefined
                : `${
                    landed === 0
                      ? `Nothing publishes ${read.length === 1 ? 'this datum' : `any of these ${read.length}`} as at ${periodLabel(period)}`
                      : `${landed === read.length ? `All ${read.length}` : `${landed} of ${read.length}`} ${landed === 1 ? 'has a product carrying it' : 'have a product carrying them'} as at ${periodLabel(period)}`
                  }.${
                    /*
                      AND THE SENTENCE ABOUT DRAFTS IS ONLY SAID WHERE THERE ARE
                      DRAFTS.

                      It stood here unconditionally and read, over two rows that
                      both already land somewhere and propose nothing,
                      *everything below is a draft* — a promise about rows that
                      carry no proposal at all, which is the environment
                      describing a screen it is not showing.
                    */
                    read.some((entry) => entry.proposal !== null)
                      ? ' Where a mapping is proposed below, it is a draft: the modeller accepts it or redraws it before a single table moves.'
                      : ''
                  }`,
            rows,
          }
        },
      },
    ],
  }),
}
