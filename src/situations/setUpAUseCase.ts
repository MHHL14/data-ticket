import { tallyOf, type AgentAnswer, type ResultRow, type Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { PILE_LABELS } from '../model/demand'
import { termById } from '../model/terms'
import { periodLabel } from '../model/periods'
import { listOf, many } from '../actions/shared'
import { deriveDataRequirements } from '../actions/deriveDataRequirements'
import { carrying, chosen, knownBy, named, population } from './shared'

/**
 * SET UP A NEW USE CASE — THE LONGEST CHAIN, AND THE ONE THE OTHER SEVEN ARE
 * READ AGAINST.
 *
 * `intake → FRIM & BLDM → DQ Generator → availability`, and the order is the
 * argument. The intake writes the request down; the mapping agent settles what
 * each requirement *means* in the bank's own terms; the quality generator says
 * what would have to hold for the figure to be trusted; and availability
 * answers last, on purpose. Asking *can we get this* before anybody has agreed
 * *what this is* is how a data request comes back answered about the wrong
 * attribute, six weeks later.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT PASSES, AND WHAT IT MEANS THAT IT PASSES
 * ─────────────────────────────────────────────────────────────────────────
 *
 * §6.1 of the design says it in these words: the intake hands each requirement
 * its **verbal description**, its **legal reference chain** and — where the
 * text leaves room — **the question it weighed**. The mapping agent reads those
 * three, and hands on the term, the attribute and the reading in force. The
 * quality generator and availability both work on that parcel, which is why
 * availability can be two steps downstream of the agent whose answer it needs.
 *
 * **A row you turn down does not reach the agent after it.** That is the whole
 * of what deciding *between* agents means, and it is what the handover exists
 * to make true: the parcel is read off the rows and off what the visitor did
 * with them, so rejecting a requirement makes the next agent's count fall by
 * one and its answer change. An environment in which a decision was recorded
 * and changed nothing downstream would be asking for consent rather than for a
 * judgement.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHERE THE QUESTIONS COME FROM TODAY
 * ─────────────────────────────────────────────────────────────────────────
 *
 * From `deriveDataRequirements`, unchanged: the report, the demand in the
 * person's own words, the basis down to the article, the scope, and the list
 * they already have. That action asks the same question this situation does and
 * raises the same demand, so a second copy of its five sub-questions would be
 * two forms to keep in step for nothing. §6.1's own field list — granularity as
 * a first-class question, internal policies down to the clause, the inheritance
 * dropdown, the history requirement — is Task 10's, and it lands here.
 *
 * What is *not* borrowed is the answer. Every agent below computes its own
 * block out of what it was handed, which is the difference between a chain and
 * the four-block answer that action returns in one pass.
 */

/* What the parcels carry, written once so the giver and the screen agree. */
const FROM_INTAKE = ['verbal description', 'legal reference chain', 'the question it weighed'] as const
const FROM_MAPPING = ['the term and its definition', 'the attribute', 'the reading in force'] as const

export const setUpAUseCase: Runnable = {
  id: 'set-up-a-use-case',
  situationId: 'set-up-a-use-case',
  question: 'A new report is being asked of us. What do I need, and can we actually get it?',
  button: 'Set up a new use case',
  returns:
    'one row per datum this demand asks for — with the clause behind it, the term it reads, what quality would have to hold, and whether it can be delivered',

  runs: chainRun({
    asks: deriveDataRequirements.asks,
    knows: knownBy('set-up-a-use-case'),
    commit: deriveDataRequirements.commit,
    exportAs: 'new-use-case',

    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'what you wrote, the articles you selected, and the policy library down to the clause',
        doing: 'reading what you wrote against the names the estate holds',
        title: 'The data requirements themselves',
        lead: 'One row per datum this demand asks for, with the clause it came out of and what put it on the list. Take it, take it on different terms, or turn it down — and what you turn down does not reach the agents after this one.',
        emptyBecause:
          'The articles you selected settle no term this estate holds, and your description names nothing it can match. That is an answer rather than a failure: what you are asking for may genuinely not exist here.',

        answers: ({ estate, period, subject }): AgentAnswer => {
          const derived = subject === null ? [] : estate.derivedRequirements(subject, period)
          const citable = derived.filter((row) => row.citations.some((citation) => citation.citable)).length

          const rows: ResultRow[] = derived.map((row) => ({
            id: row.id,
            says: `${row.attributeName} — ${row.because}`,
            /*
              THE THREE THINGS THIS AGENT SETTLES, ONE PER COLUMN.

              The datum, what put it on the list, and where the meaning of it
              stands as at this period — which is the whole of what an intake
              knows and the whole of what a reader is scanning a requirement
              register for. The sentence behind them is not lost: a row that is
              opened prints it above its argument, which is where a paragraph
              belongs.

              What it rests on is the article and not the sentence about the
              article. `because` reads "…settles the meaning of X, so a report
              raised under it is asking for it" on every row, so as a cell it
              would be one clause of difference wrapped in twenty words of the
              same, printed a thousand times.
            */
            cells: [
              row.attributeName,
              row.citations.map((citation) => citation.label).join(' · ') || 'your own words',
              PILE_LABELS[row.pile],
            ],
            proposal: estate.requirementProposalById(row.id, period),
            notes: [],
          }))

          /*
            THE PARCEL, READ OFF THE ROWS *AND* OFF WHAT WAS DECIDED ABOUT THEM.

            A rejected requirement is dropped and an adjusted one goes on in the
            words somebody adjusted it to. Both are the same rule: what the next
            agent works on is what this bank agreed to, not what an agent
            proposed.
          */
          const passed = derived.flatMap((row) => {
            const decision = estate.decisionFor(row.id)
            if (decision !== null && decision.action === 'reject') return []

            return [
              carrying(row.attributeId, {
                [FROM_INTAKE[0]]: decision?.adjustment ?? row.because,
                [FROM_INTAKE[1]]: row.citations.map((citation) => citation.label).join(' · ') || 'no clause behind it',
                [FROM_INTAKE[2]]: row.openQuestion ?? 'nothing left open',
              }),
            ]
          })

          /*
            *The rest* were nought of them, and it still had a clause of its own
            — *6 can be cited to a clause; the rest rest on your own words and
            say so*, over six rows all of which are cited. A count of nought is
            said in the positive here or it is not said: every one of them, or
            not one of them, or the two numbers where both are real.
          */
          const uncited = derived.length - citable

          return {
            found:
              derived.length === 0
                ? 'nothing this estate holds answers to what you supplied'
                : `${derived.length} data ${derived.length === 1 ? 'requirement' : 'requirements'}, ${
                    uncited === 0 ? 'every one of them citable' : `${citable} of them citable`
                  } down to an article`,
            headline:
              derived.length === 0
                ? undefined
                : `${derived.length} ${derived.length === 1 ? 'row' : 'rows'} out of what you supplied. ${
                    uncited === 0
                      ? 'Every one of them can be cited to a clause.'
                      : citable === 0
                        ? `Not one of them can be cited to a clause: ${uncited === 1 ? 'it rests' : 'they rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
                        : `${citable} can be cited to a clause; the other ${uncited} ${uncited === 1 ? 'rests' : 'rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
                  }`,
            columns: ['Datum', 'What it rests on', 'Where the meaning stands'],
            rows,
            hands: handedOn('requirements', [...FROM_INTAKE], passed),
          }
        },
      },

      {
        capabilityId: 'frim-bldm-proposal',
        takesFrom: ['intake-agent'],
        reads: 'the lexicon, the BLDM, and the readings earlier reports already apply',
        doing: 'matching each requirement to a term and comparing it against the readings in force',
        title: 'The term and the attribute behind each row',
        lead: 'The same comparison that finds the attribute finds the near-duplicate. Where a term this report asks for is already read another way, it says so — dated, and with the reports that stop reconciling.',
        emptyBecause: 'Nothing reached this agent, so there is no term to propose and nothing to compare.',

        answers: (given): AgentAnswer => {
          const { estate, period, subject } = given
          const over = taken(given, 'intake-agent')
          const conflicts = subject === null ? [] : estate.demandConflicts(subject, period, over)

          const rows: ResultRow[] = over.map((attributeId) => {
            const attribute = attributeById(attributeId)
            const term = attribute.orphan ? null : termById(attribute.termId)
            const conflict = conflicts.find((candidate) => candidate.attributeId === attributeId) ?? null

            const agreed = term !== null && estate.approvedAsAt(term, period)

            return {
              id: `term:${attributeId}`,
              /*
                FOUR THINGS ABOUT ONE MAPPING, AND THEY ARE FOUR DIFFERENT
                QUESTIONS.

                Whether the store's name and the lexicon's name are the same
                name is the mapping; whether the figure is delivered or computed
                decides what it costs; whether the wording is agreed decides
                whose desk it is on. A reader scanning for the one row that is
                not agreed should not have to read six sentences to find it.

                The conflict is not a column. It is the note under the first
                cell — *you have just created the fourth definition of default
                status* — because it is a finding about this row rather than a
                dimension every row has, and a column reading "—" five times out
                of six is a reader learning to ignore the sixth.
              */
              cells: [
                attribute.name,
                term === null ? 'no term names it' : term.name,
                attribute.derived ? 'Computed' : 'Delivered',
                term === null ? 'Never settled by anybody' : agreed ? 'Agreed and in force' : 'Proposed, not agreed',
              ],
              /*
                *X reads X* IS NOT A SENTENCE, IT IS A COLLAPSED ONE.

                The clause earns its place where the attribute in the store and
                the term in the lexicon are two different names — that is the
                mapping, and it is what this agent is for. Where they are one
                name there is nothing being read as anything else, and saying it
                anyway put four rows of *Collateral value at reporting date
                reads Collateral value at reporting date* on the block, which is
                how the two rows that did say something got read as more of the
                same. So the identical case says the thing that is actually true
                about it and the rest of the row goes on unchanged.
              */
              says:
                term === null
                  ? `${attribute.name} arrives in the store and no lexicon term names it. The attribute is the only thing there is; the meaning has never been settled by anybody.`
                  : `${
                      term.name === attribute.name
                        ? `${attribute.name} carries the lexicon term of its own name${attribute.derived ? ', and is computed rather than delivered' : ''}.`
                        : `${attribute.name} reads ${term.name}${attribute.derived ? ', which is computed rather than delivered' : ''}.`
                    } ${
                      agreed ? 'The wording is agreed and in force.' : 'The wording is proposed and nobody has agreed it yet.'
                    }`,
              standing: conflict === null ? undefined : 'conflict',
              proposal: null,
              notes:
                conflict === null
                  ? []
                  : [{ tone: 'conflict', says: conflict.says, detail: `Held since ${periodLabel(conflict.since)}.` }],
            }
          })

          return {
            found:
              over.length === 0
                ? 'nothing reached this agent, so there is no term to settle'
                : conflicts.length === 0
                  ? `${over.length} ${over.length === 1 ? 'term' : 'terms'}, and none of them read two ways`
                  : `${over.length} terms, ${conflicts.length} of which ${conflicts.length === 1 ? 'is' : 'are'} already read another way`,
            columns: ['Attribute', 'The term it reads', 'Delivered or computed', 'The wording'],
            rows,
            hands: handedOn(
              'attributes',
              [...FROM_MAPPING],
              over.map((attributeId) => {
                const attribute = attributeById(attributeId)
                const term = attribute.orphan ? null : termById(attribute.termId)

                return carrying(attributeId, {
                  [FROM_MAPPING[0]]: term === null ? 'no term names it' : term.name,
                  [FROM_MAPPING[1]]: `${attribute.name}${attribute.derived ? ', computed' : ', delivered'}`,
                  [FROM_MAPPING[2]]:
                    term !== null && estate.approvedAsAt(term, period) ? 'agreed and in force' : 'not agreed yet',
                })
              }),
            ),
          }
        },
      },

      {
        capabilityId: 'control-quality-requirements',
        takesFrom: ['frim-bldm-proposal'],
        reads: 'the critical-element registration, the control framework, and the quality rules already written',
        doing: 'working out what is critical and what regime follows from it',
        title: 'What is critical, and the quality that follows',
        lead: 'A critical element feeding a report inherits that report’s control regime. The checks are drafted from what the record says about the datum rather than thought up from nothing — and where one already runs, saying so is a better answer than a new proposal.',
        emptyBecause: 'Nothing reached this agent, so there is no element to be critical and no regime to follow.',

        answers: (given): AgentAnswer => {
          const { estate, period, subject } = given
          const over = taken(given, 'frim-bldm-proposal')
          const controls = subject === null ? [] : estate.demandControls(subject, period, over)
          const critical = controls.filter((row) => row.cde)

          const rows: ResultRow[] = controls.map((row) => ({
            id: `quality:${row.attributeId}`,
            says: `${row.attributeName} — ${row.cde ? 'a critical data element' : 'not a critical element'}. ${row.regime}. ${
              row.rules.length === 0
                ? 'No check stands over it today'
                : `${row.rules.length} ${row.rules.length === 1 ? 'check stands' : 'checks stand'} over it today`
            }.`,
            /*
              THE TWO THINGS A READER IS SCANNING A QUALITY BLOCK FOR.

              Is this one critical, and is anything watching it. Those are the
              two dimensions the answer actually has, and they are what the
              summary line above the table counts — so a reader who doubts the
              line can now check it by looking down a column instead of reading
              six sentences.

              The regime is deliberately not a third column. Where a framework
              claims the datum it is a list of framework names and would fit;
              where none does, the record says so in a sentence — "no framework
              claims it yet, and this report would be the first to depend on
              that" — and a column that is a phrase on five rows and a paragraph
              on the sixth is the shape this table exists to get away from. It
              is on the row's own line, an inch below, where the argument is.
            */
            cells: [
              row.attributeName,
              row.cde ? 'Critical' : 'Not critical',
              row.rules.length === 0
                ? 'Nothing stands over it'
                : `${row.rules.length} ${row.rules.length === 1 ? 'check' : 'checks'}`,
            ],
            proposal: null,
            notes:
              row.cde && row.rules.length === 0
                ? [
                    {
                      tone: 'warn',
                      says: 'A critical element with nothing standing over it.',
                      detail: `Nothing has been written for it as at ${periodLabel(period)}, and this report would be the first to depend on that.`,
                    },
                  ]
                : [],
          }))

          /* A nought inside a double negative is a reader unpicking *0 of those have no check* twice to be told nothing is wrong. */
          const unwatched = critical.filter((row) => row.rules.length === 0).length

          return {
            found:
              controls.length === 0
                ? 'nothing reached this agent, so there is nothing to be critical'
                : critical.length === 0
                  ? `not one of ${controls.length} rows is a critical data element`
                  : `${critical.length} of ${controls.length} rows are critical data elements`,
            headline:
              controls.length === 0
                ? undefined
                : critical.length === 0
                  ? `Not one of these ${controls.length} rows is registered as a critical data element.`
                  : `${critical.length} of ${controls.length} rows are critical, and ${
                      unwatched === 0
                        ? `every one of those has a quality check standing over it today`
                        : `${unwatched} of those ${unwatched === 1 ? 'has' : 'have'} no quality check standing over ${unwatched === 1 ? 'it' : 'them'} today`
                    }.`,
            columns: ['Datum', 'Critical', 'Checks standing today'],
            rows,
          }
        },
      },

      {
        capabilityId: 'availability-readiness',
        takesFrom: ['frim-bldm-proposal'],
        /*
          The perimeter, the basis and the derogations come out of *what only
          you know* rather than out of the chain — §6.1 says so in as many
          words — which is why this agent's line names them beside what it was
          handed.
        */
        reads: 'the store and the physical model, over the entities and the basis you registered',
        doing: 'asking whether each row can actually be delivered',
        title: 'Whether it can actually be delivered',
        lead: 'Seven degrees, never a yes or a no. This is the question that costs six weeks today, which is why it does not get asked until somebody has already committed to the report.',
        emptyBecause: 'Nothing reached this agent, so there is nothing to ask the store about.',

        answers: (given): AgentAnswer => {
          const { answers, estate, known, period, subject } = given
          const over = taken(given, 'frim-bldm-proposal')

          /*
            THE POPULATION IS SETTLED BEFORE ANYTHING IS COUNTED OVER IT.

            The report's own scope, inside the perimeter this bank registered.
            One list, computed once, and it does both jobs: the store is asked
            about exactly these entities, and the line under the block names
            exactly these entities. It used to do neither — the degrees were
            settled over every delivering entity in the record and the line
            printed the registered five — so a report scoped to two came back
            decided on the coverage of a third, named a perimeter nobody had
            chosen, and made a scope control that does not scope.
          */
          const counted = population(known, many(answers, 'entities'))
          const availability = subject === null ? null : estate.demandAvailability(subject, period, over, counted)

          const rows: ResultRow[] = (availability?.rows ?? []).map((row) => ({
            id: `availability:${row.attributeId}`,
            says: `${row.attributeName} — ${row.degreeLabel.toLowerCase()}. ${
              row.basis.weakest === null
                ? `Nothing was delivering for it as at ${periodLabel(period)}.`
                : `Settled on ${row.basis.weakest.entityName} at ${Math.round(row.basis.weakest.fraction * 100)}% — the weakest entity in scope decides, never the average.`
            }`,
            /*
              HOW FAR WE HAVE IT, AND WHICH ENTITY DECIDED THAT.

              Seven degrees is a scale, so it is a column: a reader looking for
              the rows that are not there yet reads down one strip rather than
              through six sentences that open the same way. And the entity
              beside it is the argument for the degree — the weakest entity in
              scope decides and never the average, which is a claim worth
              putting where it can be checked against a name and a percentage.

              What it would take is *not* a column, because the shell already
              draws it: the standing below becomes the cell at the end of every
              row. Two columns saying the same thing is the one failure this
              environment cannot afford twice on one screen.
            */
            cells: [
              row.attributeName,
              row.degreeLabel,
              row.basis.weakest === null
                ? 'nothing was delivering'
                : `${row.basis.weakest.entityName} at ${Math.round(row.basis.weakest.fraction * 100)}%`,
            ],
            /*
              WHAT THE ROW STILL NEEDS IS THE ANSWER THE SUMMARY IS COUNTING.

              All three of the seven degrees' costs, not one of them. Only the
              delivery agreement was marked, so a row the derivation had put in
              *needs a decision* arrived on screen reading *Ready* — under a
              line saying five of them needed one. The two are now one quantity:
              the standing is read off `whatItWouldTake`, and the sentence below
              is counted off the standings.
            */
            standing:
              estate.whatItWouldTake(row.degree) === 'agreement' ? 'sourcing'
              : estate.whatItWouldTake(row.degree) === 'decision' ? 'decide'
              : undefined,
            proposal: null,
            notes: [],
          }))

          const tally = tallyOf(rows)

          /*
            Only the answers anything actually came back in. *0 need a delivery
            agreement* is a clause about no rows at all, and the three-way split
            is at its most useful when two of the three are absent — that is the
            whole finding.
          */
          const costs = listOf([
            tally.ready === 0 ? null : `${tally.ready} usable tomorrow`,
            tally.decide === 0 ? null : `${tally.decide} needing a decision`,
            tally.sourcing === 0 ? null : `${tally.sourcing} needing a delivery agreement`,
          ])

          const reading = listOf([
            tally.ready === 0 ? null : `${tally.ready} ${tally.ready === 1 ? 'is' : 'are'} usable tomorrow`,
            tally.decide === 0 ? null : `${tally.decide} ${tally.decide === 1 ? 'needs' : 'need'} a decision`,
            tally.sourcing === 0
              ? null
              : `${tally.sourcing} ${tally.sourcing === 1 ? 'needs' : 'need'} a delivery agreement`,
          ])

          return {
            found: availability === null || costs === '' ? 'nothing to ask about' : costs,
            headline:
              availability === null || reading === ''
                ? undefined
                : `${reading} — counted over ${named(counted)}, on the ${chosen(known, 'consolidation-basis')} perimeter.`,
            columns: ['Datum', 'How far we have it', 'The weakest entity in scope'],
            rows,
          }
        },
      },
    ],
  }),
}

/** The ids of what an earlier agent handed over. */
function taken(given: ChainInput, from: string): string[] {
  return given.handed(from).items.map((item) => item.id)
}
