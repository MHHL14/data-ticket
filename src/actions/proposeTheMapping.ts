import type { ActionOutcome, ActionRun, ResultRow } from '../model/actions'
import { attributeById, findAttribute } from '../model/attributes'
import { termById } from '../model/terms'
import { sourceById } from '../model/sources'
import { periodLabel } from '../model/periods'
import { attributeOptions, one } from './shared'

/**
 * HOW DOES THIS GET FROM SOURCE TO DATA PRODUCT?
 *
 * The Change action of the block that has no capability of its own, and the
 * absence is the finding rather than a gap in the drawing. Both agents here
 * belong to somebody else — the mapping is the translation initiative's, the
 * plain-language reading of a transformation is the lineage initiative's — and
 * the integration block is served entirely by its neighbours. The environment
 * shows that by naming them rather than by saying it.
 *
 * **One sub-question, and the shape does not change because of it.** *Run the
 * checks* asks a month and this asks a datum; the anatomy of both is the same
 * seven stages, which is the whole reason the shell was built once.
 *
 * **The undocumented step is the payload here.** Every step in this estate
 * runs, every month, and has done for years. What some of them do not have is
 * anybody's description of what they do — so between the register and the
 * published figure there is a stretch that exists only as code, which is the
 * answer an examiner gets today and the reason a definition change has to be
 * reasoned through blind.
 */
export const proposeTheMapping: ActionRun = {
  asks: [
    {
      id: 'which-requirement',
      asks: 'Which requirement needs a mapping',
      why: 'One datum. The answer is a place in the physical model and a chain of steps, and both are specific to it.',
      fields: [
        {
          id: 'attribute',
          label: 'The requirement',
          kind: 'choice',
          required: true,
          options: attributeOptions,
          placeholder: 'Choose the requirement…',
        },
      ],
    },
  ],

  agents: [
    {
      capabilityId: 'pdm-functional-mapping',
      reads: 'the physical model, the BLDM and the products already being built',
      doing: 'looking for where this would land',
      title: 'Where it would land',
      lead: 'Which product would carry it, which registers feed that product, and which consumer data sets are drawn from it. This closes the gap between knowing which attribute you need and knowing where it physically lives.',
      emptyBecause:
        'No attribute in this estate carries that id, so there is no physical model to map it into. An address can outlive the thing it pointed at.',
    },
    {
      capabilityId: 'semantic-bridge',
      reads: 'the transformation logic and the lexicon term behind the attribute',
      doing: 'reading each step and putting it into ordinary words',
      title: 'What the steps actually do, in plain words',
      lead: 'Technical lineage is largely delivered by the platform; business lineage is kept by nobody. This is the gap between them — each step tied back to the term and the attribute, with the ones nobody ever wrote down marked as exactly that.',
      emptyBecause:
        'No product publishes this datum, so there is no chain of steps to read. That is an answer: it arrives, or it does not, and either way nothing rebuilds it into anything.',
    },
  ],

  commit: (answers) => one(answers, 'attribute'),

  run: ({ answers, estate, period, subject }): ActionOutcome => {
    const attributeId = subject ?? one(answers, 'attribute')
    if (findAttribute(attributeId) === null) return {}

    const attribute = attributeById(attributeId)
    const term = attribute.orphan ? null : termById(attribute.termId)
    const build = estate.buildFor(attributeId, period)

    /* -------------------------------------------------- the mapping agent */

    /**
     * The mapping itself, where there is one to make.
     *
     * Two of the three states this datum can be in are decisions — nothing
     * publishes it, or something does through steps nobody wrote down — and the
     * third is an answer: it is mapped, the chain reads end to end, and there is
     * nothing here to settle. See `derive/build.ts` for which is which and why
     * the product follows the register.
     */
    const proposed = estate.mappingProposal(attributeId, period)

    const landing: ResultRow[] =
      build.product === null
        ? [
            {
              id: 'nowhere',
              says: `Nothing publishes ${attribute.name.toLowerCase()} as at ${periodLabel(period)}.`,
              proposal: proposed,
              /*
                WHY NOTHING PUBLISHES IT, SAID ONCE.

                The note and the last line of the card's basis were the same
                paragraph two inches apart — and the note's heading, *there is
                nothing to map it into yet*, is contradicted by the card
                directly under it naming the product it should land in. Where
                there is a proposal the basis carries the reason and travels
                with it into the export; where there is none, the note is the
                only place it can be said.
              */
              notes:
                proposed === null
                  ? [{ tone: 'warn' as const, says: 'There is nothing to map it into yet.', detail: build.absence }]
                  : [],
            },
          ]
        : [
            {
              id: `product:${build.product.id}`,
              says: `${attribute.name} would land in ${build.product.name}, which is rebuilt every month and already carries ${build.product.attributeIds.length} attributes.`,
              proposal: proposed,
              notes: [
                {
                  tone: 'plain',
                  says: `${build.sourceIds.length} ${build.sourceIds.length === 1 ? 'register feeds' : 'registers feed'} that product, and ${build.dataSets.length} consumer ${build.dataSets.length === 1 ? 'data set is' : 'data sets are'} drawn from it.`,
                  detail:
                    build.dataSets.length === 0
                      ? 'No consumer data set is drawn from it as at this close, so anybody reading this datum is taking an extract that nothing records — which is how a change reaches a report nobody thought to tell.'
                      : `${build.dataSets.map((set) => set.name).join(' · ')} would each be rebuilt with the mapping in it.`,
                  list: build.sourceIds.map((sourceId) => ({
                    what: sourceById(sourceId).name,
                    says: 'Feeds the product this would land in, so a change at it reaches this mapping.',
                  })),
                },
              ],
            },
          ]

    /* ------------------------------------------------ the semantic bridge */

    const steps: ResultRow[] = build.chain.steps.map((step) => ({
      id: `step:${step.id}`,
      says:
        step.documented && step.what !== ''
          ? `${step.name} — ${step.what}`
          : `${step.name} — nobody ever wrote down what this does.`,
      proposal: null,
      notes: step.documented
        ? []
        : [
            {
              tone: 'warn',
              says: 'Undocumented, and it runs every month regardless.',
              detail: `This step has run since ${step.since === 'in-force-at-open' ? 'before this record opens' : periodLabel(step.since)} and nothing anywhere describes it${
                term === null ? '' : `, so what it does to ${term.name.toLowerCase()} can only be established by reading code`
              }. That is what an examiner is told today, and it is why a definition change here has to be reasoned through blind.`,
            },
          ],
    }))

    const undocumented = build.chain.undocumented.length

    return {
      'pdm-functional-mapping': {
        found:
          build.product === null
            ? 'no product to land it in'
            : `${build.product.name}, fed by ${build.sourceIds.length} ${build.sourceIds.length === 1 ? 'register' : 'registers'}`,
        headline:
          build.product === null
            ? undefined
            : `${attribute.name} maps into ${build.product.name}${term === null ? '' : `, under the lexicon term ${term.name.toLowerCase()}`}.`,
        rows: landing,
      },
      'semantic-bridge': {
        found:
          steps.length === 0
            ? 'no chain to read'
            : undocumented === 0
              ? `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, every one of them written down`
              : `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, ${undocumented} of which nobody wrote down`,
        headline:
          steps.length === 0
            ? undefined
            : undocumented === 0
              ? `All ${steps.length} steps can be read end to end, which is the exception rather than the rule here.`
              : `${undocumented} of ${steps.length} steps exist only as code. The chain runs; it cannot be explained.`,
        rows: steps,
      },
    }
  },

  exportAs: 'proposed-mapping',
}
