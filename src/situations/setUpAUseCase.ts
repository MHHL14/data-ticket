import { tallyOf, type AgentAnswer, type ResultRow, type RowStanding, type Runnable } from '../model/actions'
import { chainRun, handedOn, type ChainInput } from '../model/chain'
import { attributeById } from '../model/attributes'
import { unrecognisedImportLines, type AvailabilityRow } from '../derive/intake'
import { domains } from '../model/domains'
import { periods } from '../model/periods'
import { measuredOnAnAccountingFramework, termById } from '../model/terms'
import { periodLabel } from '../model/periods'
import { bankProfileField } from '../model/bankProfile'
import { labelOf } from '../model/fields'
import { lineOfUnrecognisedId, unrecognisedLineId } from '../model/inputModes'
import { domainOptions, historyOptions, listOf, longerThanTheRecord, many, one } from '../actions/shared'
import { deriveDataRequirements } from '../actions/deriveDataRequirements'
import { carrying, chosen, chosenMany, knownBy, named, population, registeredThreshold } from './shared'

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
 * person's own words with granularity beside it, the basis down to the article
 * and down to the clause, the report whose definitions can be inherited, the
 * scope, and the list they already have. That action asks the same question
 * this situation does and raises the same demand, so a second copy of its five
 * sub-questions would be two forms to keep in step for nothing. What §6.1 adds
 * on top of them is not about the demand at all — see the sub-question below.
 *
 * What is *not* borrowed is the answer. Every agent below computes its own
 * block out of what it was handed, which is the difference between a chain and
 * the four-block answer that action returns in one pass.
 */

/**
 * THE GRAINS AT WHICH A REPORT IS ASKED PER INSTRUMENT.
 *
 * Two of the six. A loan and a contract are instruments; a portfolio, an
 * exposure class, an aggregate and a time series are not — they are already
 * summed over something, so a boundary read at debtor level and a figure
 * reported at that grain are not in conflict. Written out rather than inferred
 * because the list is short, closed and read once.
 */
const INSTRUMENT_GRAINS: readonly string[] = ['Loan by loan', 'Contract']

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
    /*
      THE FIVE THAT ACTION ALREADY ASKS, AND THE TWO §6.1 ADDS TO THEM.

      `deriveDataRequirements` asks the same question this situation does and
      raises the same demand — the report, the demand in the person's own words,
      the basis down to the article, the scope, the list they already have — so
      a second copy of those five would be two forms to keep in step for
      nothing.

      What §6.1 adds is not about the demand at all: it is about **what the
      agents are allowed to do with it**. How far the mapping agent may look
      past the domain a datum arrives in, and how much history the report needs.
      Both are pre-filled and both move figures, which is the only reason either
      is here.

      **What is not here is the cascading framework · module · templates ·
      version.** §6.1 marks it required and it is the key to the technical
      package — without a version the intake cites a rule that has since
      changed. This estate holds no taxonomy register, no module list and no
      version history, so a cascading control here would be four dropdowns of
      names typed out by hand, indistinguishable on screen from real ones. That
      is the one thing this environment refuses to do, and the honest cost of
      refusing is recorded here rather than papered over with a plausible list.
    */
    asks: [
      ...deriveDataRequirements.asks,
      {
        id: 'what-the-agents-may-do',
        asks: 'What the agents may work with',
        why: 'Two limits rather than two preferences. How far the mapping agent may look decides which requirements come back with a term at all, and how much history you need decides which entities can answer for it.',
        fields: [
          {
            id: 'domains',
            label: 'Domains to search',
            kind: 'multi',
            initial: [...domains],
            options: domainOptions,
            help: 'A datum arriving in a domain you leave out is not matched against the lexicon, and the row says that rather than coming back as though nothing named it.',
          },
          {
            id: 'history',
            label: 'History required',
            kind: 'choice',
            initial: '24',
            options: historyOptions,
            help: 'An entity that has not been delivering for this long cannot answer for the whole series, and the answer names which ones cannot.',
          },
        ],
      },
    ],
    knows: knownBy('set-up-a-use-case'),
    commit: deriveDataRequirements.commit,
    exportAs: 'new-use-case',

    /*
      WHAT ONE ROW OF THIS ANSWER IS ABOUT, WHICH IS WHAT MAKES IT ONE TABLE.

      A datum. The intake puts it on the list, the mapping agent settles what it
      means, the quality generator says what would have to hold for it, and
      availability says whether it can be delivered — four questions about one
      thing, which is one row with four groups of columns rather than four
      tables of the same six rows.

      The id is the attribute's, because that is what the parcels carry: the
      intake hands each requirement on under the attribute it asks for, and
      every agent after it works on exactly those ids. So the join is identity
      on something the chain was already passing.
    */
    /*
      Every row of this table is about a datum, except the ones that are about a
      line of somebody's list that names no datum at all. That is exactly what
      those rows report, so they name themselves.
    */
    about: { column: 'Datum', name: (id) => lineOfUnrecognisedId(id) ?? attributeById(id).name },

    /**
     * §7'S OWN SENTENCE, AND THE REASON IT COULD NOT BE WRITTEN UNTIL NOW.
     *
     * *"19 rows refer to an existing term, are covered by a check that already
     * runs, and are present for every entity. Those rows need nothing from
     * you."* Three clauses and three different agents: the mapping agent knows
     * the first, the quality generator the second, availability the third. On a
     * table per agent no block could evaluate all three — the intake, which is
     * the only block with anything to accept, knows none of them — so the
     * sentence was unwritable and the volume it exists to make workable had
     * nowhere to go.
     *
     * Here all three are in the row. Each clause is exactly one agent being
     * content with the row: a term in force and read one way, a check standing
     * over it today, and a degree of availability that needs nobody. What the
     * declaration writes is the criterion; the count, the sentence's subject
     * and the button's target are one derived set read off the rows.
     */
    bulk: 'read a term the lexicon has already agreed, are covered by a quality check that already runs, and can be delivered for every entity in scope',

    agents: [
      {
        capabilityId: 'intake-agent',
        reads: 'what you wrote, the articles you selected, and the policy library down to the clause',
        doing: 'reading what you wrote against the names the estate holds',
        /*
          WHAT PUT IT ON THE LIST, AND NOT THE DATUM ITSELF.

          §7 names the columns a row of this chain carries — term · basis ·
          critical · quality · availability — and *basis* is this agent's, the
          whole of it. The datum is the row, and the chain names it once in the
          first column; four agents each printing its name would be four
          readings of one word across one row.

          Where the meaning of it stands was a second column here, and it went
          when the four blocks became one table: nine findings across a row is
          the width at which a column stops being read, and the pile a
          requirement is in is a fact about the intake's own working rather than
          one of the five dimensions the judgement is made on. It is still on
          the row's own line, which is what a row opens to.

          What it rests on is the article and not the sentence about the
          article. `because` reads "…settles the meaning of X, so a report
          raised under it is asking for it" on every row, so as a cell it would
          be one clause of difference wrapped in twenty words of the same,
          printed a thousand times.
        */
        columns: ['What it rests on'],
        title: 'The data requirements themselves',
        lead: 'One row per datum this demand asks for, with the clause it came out of and what put it on the list. Take it, take it on different terms, or turn it down — and what you turn down does not reach the agents after this one.',
        emptyBecause:
          'The articles you selected settle no term this estate holds, and your description names nothing it can match. That is an answer rather than a failure: what you are asking for may genuinely not exist here.',

        answers: ({ estate, period, subject }): AgentAnswer => {
          const derived = subject === null ? [] : estate.derivedRequirements(subject, period)
          const citable = derived.filter((row) => row.citations.some((citation) => citation.citable)).length
          const demand = subject === null ? null : estate.demandById(subject)

          const rows: ResultRow[] = derived.map((row) => ({
            id: row.id,
            /* The datum this row is about, which is what every agent after this one works on. */
            about: row.attributeId,
            /*
              A row with no clause behind it stands at *no citation*, which is
              §4's mode C keeping its own promise: a description produces
              candidates without a citation **and says so**. The tab is already
              in this table; what was missing was the rows reaching it.
            */
            standing: row.citations.some((citation) => citation.citable) ? undefined : ('uncited' as RowStanding),
            says: `${row.attributeName} — ${row.because}`,
            cells: [
              row.citations.some((citation) => citation.citable)
                ? row.citations.map((citation) => citation.label).join(' · ')
                : `No clause · ${row.citations.map((citation) => citation.label).join(' · ') || 'your own words'}`,
            ],
            proposal: estate.requirementProposalById(row.id, period),
            notes: [],
          }))

          /**
           * AND THE LINES OF THEIR LIST THAT NAME NOTHING HERE — MODE B'S OTHER
           * HALF, IN THE CHAIN'S OWN TABLE.
           *
           * §4 says this mode **reports what it does not recognise rather than
           * dropping it**, and a count in a sentence is not a report. Each line
           * is a row about itself rather than about an attribute — which is the
           * finding — so it joins the table under an identity of its own, and
           * the agents after this one are silent on it for the honest reason
           * that it was never handed on to them.
           */
          const unrecognised: ResultRow[] =
            demand === null
              ? []
              : unrecognisedImportLines(demand).map((line, at) => ({
                  id: unrecognisedLineId(at, line),
                  about: unrecognisedLineId(at, line),
                  standing: 'uncited' as RowStanding,
                  says: `“${line}” is on the list you brought and names nothing this estate holds — no term in the lexicon and no attribute in the model. It is not that the datum is missing; it is that nobody can tell whether it is.`,
                  cells: [`No clause · A row in ${demand.imported?.fileName ?? 'the list you brought'}`],
                  proposal: null,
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
              derived.length === 0 && unrecognised.length === 0
                ? undefined
                : derived.length === 0
                  ? `Nothing this estate holds answers to what you supplied, and ${unrecognised.length} ${
                      unrecognised.length === 1 ? 'line' : 'lines'
                    } of the list you brought ${unrecognised.length === 1 ? 'names' : 'name'} nothing here either.`
                  : /*
                      *Requirements* rather than *rows*, because the table below
                      counts both these and the lines of somebody's list that
                      named nothing — and a sentence saying four over a tab
                      reading six is the kind of disagreement this environment
                      is least able to afford.
                    */
                    `${derived.length} ${derived.length === 1 ? 'requirement' : 'requirements'} out of what you supplied. ${
                      uncited === 0
                        ? 'Every one of them can be cited to a clause.'
                        : citable === 0
                          ? `Not one of them can be cited to a clause: ${uncited === 1 ? 'it rests' : 'they rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
                          : `${citable} can be cited to a clause; the other ${uncited} ${uncited === 1 ? 'rests' : 'rest'} on your own words and ${uncited === 1 ? 'says' : 'say'} so.`
                    }${
                      unrecognised.length === 0
                        ? ''
                        : ` And ${unrecognised.length} ${unrecognised.length === 1 ? 'line' : 'lines'} of the list you brought ${
                            unrecognised.length === 1 ? 'names' : 'name'
                          } nothing here.`
                    }`,
            /* Drawn whether or not a row reached it: on this block, none is an answer worth seeing. */
            tabs: ['uncited'],
            rows: [...rows, ...unrecognised],
            hands: handedOn('requirements', [...FROM_INTAKE], passed),
          }
        },
      },

      {
        capabilityId: 'frim-bldm-proposal',
        takesFrom: ['intake-agent'],
        reads: 'the lexicon, the BLDM, and the readings earlier reports already apply',
        doing: 'matching each requirement to a term and comparing it against the readings in force',
        /*
          THE TERM, AND — IN THE SAME CELL — WHETHER ANYBODY HAS AGREED IT.

          §7's first column, and the first clause of the sentence at the top of
          the table. Two columns here once, with the wording beside the name;
          one now, because §7 names five findings per row and each of them has
          to be legible at the width five leave. A term nobody has agreed is the
          exception rather than the rule, so the cell carries the name and says
          when the wording is not in force, instead of a column that reads
          *agreed and in force* five times out of six.

          Whether the figure is delivered or computed was a column too. It
          decides what a requirement costs, which is a real question and not one
          of the five the judgement is made on. It stays on the row's own line.

          The conflict is not a column either. It is the note under the row's
          name — *you have just created the fourth definition of default status*
          — because it is a finding about this row rather than a dimension every
          row has.
        */
        columns: ['The term it reads'],
        title: 'The term and the attribute behind each row',
        lead: 'The same comparison that finds the attribute finds the near-duplicate. Where a term this report asks for is already read another way, it says so — dated, and with the reports that stop reconciling.',
        emptyBecause: 'Nothing reached this agent, so there is no term to propose and nothing to compare.',

        answers: (given): AgentAnswer => {
          const { answers, estate, known, period, subject } = given
          const over = taken(given, 'intake-agent')
          const conflicts = subject === null ? [] : estate.demandConflicts(subject, period, over)

          /*
            THE FRAMEWORK THE AMOUNTS ARE MEASURED ON, WHICH §6.1 HANDS THIS
            AGENT ALONG WITH THE GRANULARITY.

            *"Institutions shall report all amounts based on the accounting
            framework they use."* A term whose wording rests on an accounting
            standard is a measure, and proposing one is proposing it **on a
            framework**; a term resting on a regulation or a policy is a
            classification and rests on no framework at all.

            The boundary chosen here is the narrowest one that is genuinely
            true: the estate's accounting-standard terms are written on the
            international standard, so a bank that registers a national regime
            is being handed measures it does not report on. Those rows are not
            wrong — they are the rows where somebody has to say which of the two
            figures this report means, and that is exactly the question the
            mapping agent exists to put on the table rather than answer.

            Register the international standard and this costs nothing, which is
            the right shape for it: it is a boundary that only bites where it
            should.
          */
          const framework = chosen(known, 'accounting-framework')
          const onFramework = framework.startsWith('ifrs')

          /*
            HOW FAR THIS AGENT WAS ALLOWED TO LOOK.

            §6.1 asks it as a question about the agent rather than about the
            data, and that is exactly what it is: the mapping agent's cheap work
            is inside its own domain, and looking past it is what costs. A datum
            arriving in a domain nobody allowed is not matched against the
            lexicon at all — and the row says so, which is a different answer
            from *no term names it* and a much more useful one, because the fix
            is a checkbox rather than a term nobody has written.

            An unanswered field is every domain rather than none. A form that
            arrived cleared would have the agent silently declining to look
            anywhere, and a chain that came back saying nothing was matched
            would be reporting an empty selection as a fact about the estate.
          */
          const searching = many(answers, 'domains')
          const allowed = searching.length === 0 ? [...domains] : searching
          const outside = over.filter((attributeId) => !allowed.includes(attributeById(attributeId).domain))

          /*
            AND IT IS ASKED ONLY OF THE ROWS THIS AGENT ACTUALLY LOOKED AT.

            A row in a domain nobody allowed has not been matched against the
            lexicon, so it has no term and no basis to be measured on — and the
            framework check, asked over it anyway, produced a row saying *"has
            not been matched against the lexicon at all"* with a note underneath
            naming the standard its term rests on. Two sentences about one row,
            contradicting each other, in the space of an inch.
          */
          const measured = over.filter((attributeId) => {
            const attribute = attributeById(attributeId)
            if (outside.includes(attributeId) || attribute.orphan) return false
            return measuredOnAnAccountingFramework(termById(attribute.termId))
          })
          const offFramework = onFramework ? [] : measured

          const rows: ResultRow[] = over.map((attributeId) => {
            const attribute = attributeById(attributeId)
            const term = attribute.orphan ? null : termById(attribute.termId)
            const conflict = conflicts.find((candidate) => candidate.attributeId === attributeId) ?? null
            const offIt = offFramework.includes(attributeId)
            const notLookedAt = outside.includes(attributeId)

            const agreed = term !== null && estate.approvedAsAt(term, period)

            return {
              id: `term:${attributeId}`,
              about: attributeId,
              cells: [
                notLookedAt ? 'not looked for'
                : term === null ? 'no term names it'
                : agreed ? term.name
                : `${term.name}, not agreed`,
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
                notLookedAt
                  ? `${attribute.name} arrives in the ${attribute.domain} domain, which you did not put on the list of domains this agent may search. It has not been matched against the lexicon at all — which is not the same as nothing naming it.`
                  : term === null
                  ? `${attribute.name} arrives in the store and no lexicon term names it. The attribute is the only thing there is; the meaning has never been settled by anybody.`
                  : `${
                      term.name === attribute.name
                        ? `${attribute.name} carries the lexicon term of its own name${attribute.derived ? ', and is computed rather than delivered' : ''}.`
                        : `${attribute.name} reads ${term.name}${attribute.derived ? ', which is computed rather than delivered' : ''}.`
                    } ${
                      agreed ? 'The wording is agreed and in force.' : 'The wording is proposed and nobody has agreed it yet.'
                    }`,
              /*
                AND WHAT THIS AGENT IS NOT CONTENT WITH, SAID RATHER THAN LEFT
                TO BE INFERRED.

                A term read two ways is a conflict, and a term nobody has agreed
                — or that no lexicon entry names at all — is a wording somebody
                has to settle before anything is built on it. Both of them are
                this row needing a person, and saying so is what makes the
                sentence at the top of the table exactly true: *read a term the
                lexicon has already agreed* is this agent being content, and
                nothing else.
              */
              standing:
                conflict !== null ? 'conflict'
                : notLookedAt || term === null || !agreed || offIt ? 'decide'
                : undefined,
              /*
                THE CONFLICT IS SOMETHING TO SETTLE, NOT SOMETHING TO READ.

                A finding a visitor can only read is a finding they read and
                pass over, and this is the finding the whole situation exists to
                produce. So the row carries the derivation's own proposal —
                apply the reading already in force — and the two buttons §7
                names, which are the two things anybody actually does about a
                conflict once they have understood it.
              */
              proposal: conflict?.proposal ?? null,
              resolves:
                conflict === null
                  ? undefined
                  : [
                      {
                        label:
                          conflict.follow.holder.toLowerCase() === 'the lexicon'
                            ? 'Follow the lexicon reading'
                            : `Follow ${conflict.follow.holder}`,
                        takes: 'accept',
                      },
                      {
                        label: 'Keep mine',
                        takes: 'reject',
                        records: `This report applies its own reading of ${conflict.termName.toLowerCase()} from ${periodLabel(conflict.since)}, out of ${conflict.appliesFrom}.`,
                      },
                    ],
              notes: [
                ...(conflict === null
                  ? []
                  : [
                      {
                        tone: 'conflict' as const,
                        says: conflict.says,
                        /*
                          Dated on both ends, because both dates are the
                          argument: since when the readings already in force
                          have differed, and from when this one starts. A
                          conflict with one date reads as a disagreement; with
                          two it reads as a history.
                        */
                        detail: `The bank already holds ${conflict.existing.length} ${
                          conflict.existing.length === 1 ? 'reading' : 'readings'
                        } of ${conflict.termName.toLowerCase()} as at ${periodLabel(period)}; from ${periodLabel(conflict.since)} there is one more, out of ${conflict.appliesFrom}. The two differ in the ${conflict.differsIn.replace('-', ' ')}.`,
                        /*
                          AND THE REPORTS THAT STOP RECONCILING, BY NAME.

                          The clause that turns a definitional argument into a
                          number somebody has to explain to somebody else. Each
                          of them says what it applies today and from when the
                          two figures stop tying; the ones already failing to
                          reconcile with each other are flagged, because they are
                          the ones where this is the second problem rather than
                          the first.
                        */
                        list: conflict.breaks.map((row) => ({
                          what: row.useCaseName,
                          says: row.says,
                          flag: row.alreadyDiverging ? 'already in a break' : undefined,
                        })),
                      },
                    ]),
                ...(offIt
                  ? [
                      {
                        tone: 'warn' as const,
                        says: `Measured on an accounting standard this bank does not report on.`,
                        detail: `${term === null ? attribute.name : term.name} rests on ${term === null ? 'no lexicon wording at all' : term.basis.toLowerCase()}, and you registered ${registeredFramework(framework)} as the framework the amounts are measured on. Two entities measuring one term on different frameworks report two figures, and which of them this report means is a decision rather than a mapping.`,
                      },
                    ]
                  : []),
              ],
            }
          })

          return {
            found:
              over.length === 0
                ? 'nothing reached this agent, so there is no term to settle'
                : conflicts.length === 0
                  ? `${over.length} ${over.length === 1 ? 'term' : 'terms'}, and none of them read two ways`
                  : `${over.length} terms, ${conflicts.length} of which ${conflicts.length === 1 ? 'is' : 'are'} already read another way`,
            /*
              THE FRAMEWORK, COUNTED RATHER THAN PRINTED BACK.

              What only this bank knows is the best argument in the demonstration
              and it was, until this task, a block whose answers no agent read.
              The line below is where the accounting framework earns its place in
              this chain: how many of the terms this report asks for are measured
              on a framework at all, and — where the bank reports on a national
              regime — how many of those rest on a standard it does not use.
            */
            headline:
              over.length === 0
                ? undefined
                : (measured.length === 0
                  ? `Not one of these ${over.length} ${over.length === 1 ? 'terms is' : 'terms are'} measured on an accounting framework: ${over.length === 1 ? 'it is a classification, a flag or a count' : 'they are classifications, flags and counts'}, and the framework you registered does not reach ${over.length === 1 ? 'it' : 'them'}.`
                  : offFramework.length === 0
                    ? `${measured.length} of ${over.length} ${measured.length === 1 ? 'terms is' : 'terms are'} measured on an accounting framework, and every one of those rests on the standard behind ${registeredFramework(framework)} — the framework you registered.`
                    : `${measured.length} of ${over.length} ${measured.length === 1 ? 'terms is' : 'terms are'} measured on an accounting framework, and ${measured.length === 1 ? 'it rests' : 'every one of them rests'} on a standard you do not report on: you registered ${registeredFramework(framework)}.`) +
                  (outside.length === 0
                    ? ''
                    : ` ${outside.length} of them ${outside.length === 1 ? 'arrives' : 'arrive'} in a domain this agent was not allowed to search, so ${outside.length === 1 ? 'it was' : 'they were'} not matched against the lexicon at all.`),
            rows,
            hands: handedOn(
              'attributes',
              [...FROM_MAPPING],
              over.map((attributeId) => {
                const attribute = attributeById(attributeId)
                const term = attribute.orphan ? null : termById(attribute.termId)
                const conflict = conflicts.find((candidate) => candidate.attributeId === attributeId) ?? null
                const settled = conflict === null ? null : estate.decisionFor(conflict.proposal.id)

                return carrying(attributeId, {
                  [FROM_MAPPING[0]]: outside.includes(attributeId)
                    ? 'not looked for — outside the domains this agent may search'
                    : term === null
                      ? 'no term names it'
                      : term.name,
                  [FROM_MAPPING[1]]: `${attribute.name}${attribute.derived ? ', computed' : ', delivered'}`,
                  /*
                    AND WHAT PASSES IS WHAT WAS DECIDED, NOT WHAT WAS FOUND.

                    A conflict settled by following the reading already in force
                    stops being a further reading, and the agents after this one
                    have to be told that rather than going on working against the
                    finding. That is the whole of what deciding *between* two
                    agents means: turn the resolution down and the parcel says so
                    too, in the other direction.
                  */
                  [FROM_MAPPING[2]]:
                    conflict === null
                      ? term !== null && estate.approvedAsAt(term, period)
                        ? 'agreed and in force'
                        : 'not agreed yet'
                      : settled === null
                        ? `read ${conflict.ordinal} ways from ${periodLabel(conflict.since)}, and nobody has settled which one this report applies`
                        : settled.action === 'reject'
                          ? `this report applies its own reading from ${periodLabel(conflict.since)}, settled`
                          : `follows the reading already in force, settled — no further reading comes into being`,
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
        /*
          THE TWO THINGS A READER IS SCANNING A QUALITY BLOCK FOR.

          Is this one critical, and is anything watching it. Those are the two
          dimensions the answer actually has, and they are what the summary line
          counts — so a reader who doubts the line can check it by looking down
          a column instead of reading six sentences.

          The regime is deliberately not a third column. Where a framework
          claims the datum it is a list of framework names and would fit; where
          none does, the record says so in a sentence — "no framework claims it
          yet, and this report would be the first to depend on that" — and a
          column that is a phrase on five rows and a paragraph on the sixth is
          the shape this table exists to get away from. It is on the row's own
          line, which is what a row opens to.
        */
        columns: ['Critical', 'Checks today'],
        title: 'What is critical, and the quality that follows',
        lead: 'A critical element feeding a report inherits that report’s control regime. The checks are drafted from what the record says about the datum rather than thought up from nothing — and where one already runs, saying so is a better answer than a new proposal.',
        emptyBecause: 'Nothing reached this agent, so there is no element to be critical and no regime to follow.',

        answers: (given): AgentAnswer => {
          const { answers, estate, known, period, subject } = given
          const over = taken(given, 'frim-bldm-proposal')
          const controls = subject === null ? [] : estate.demandControls(subject, period, over)

          /*
            WHICH ROWS ARE CRITICAL, WHICH IS TWO REGISTERS AND NO FORMULA.

            Nothing here computes a rating and nothing ever will: every
            organisation that tried to build a formula for this abandoned it,
            and §9 forbids it outright. What happens is that two registered
            facts are read.

            The estate's own critical-element registration answers for the
            elements it has rated. Most of what a real demand asks for it has
            not rated at all — and the bank's registered rating is what it
            applies to those. The boundary chosen is the narrow one: **only a
            rating of Critical pulls the unrated rows into the control regime.**
            At Important, which is what this bank registered, the unrated rows
            stay outside it and the figures are exactly what the estate's own
            register gives.

            That boundary is arguable, which is the point of it. Somebody who
            believes an unrated element feeding a regulatory return is critical
            by default changes one dropdown and watches the count move, and the
            argument is then about the rating rather than about the code.
          */
          const rating = chosen(known, 'criticality')
          const unratedAreCritical = rating === 'critical'
          const isCritical = (row: { cde: boolean }): boolean => row.cde || unratedAreCritical

          const critical = controls.filter(isCritical)

          /*
            AND THE BOUNDARY THE POPULATION IS READ AT, WHICH IS THE HALF OF THE
            THRESHOLD NO SUPERVISORY PACKAGE CAN CONTAIN.

            §5's example is not the figure — it is the figure **read at debtor
            level rather than per instrument**. Where this report is asked at an
            instrument grain and the boundary is read per debtor, the population
            the threshold selects is not the population the report reports on:
            every check drafted over these rows has to aggregate to the debtor
            before the boundary can be applied to it, and a check written
            straight against the instrument counts a different set of rows.

            Read the boundary per instrument, or ask the report at a grain that
            is not per instrument, and there is nothing to say — which is the
            right shape for a boundary.
          */
          const boundary = registeredThreshold(known, 'thresholds')
          const grain = one(answers, 'granularity')
          const perInstrument = INSTRUMENT_GRAINS.includes(grain)
          const mustAggregate = boundary !== null && boundary.basis === 'per-debtor' && perInstrument
          const toDraft = controls.filter((row) => row.rules.length === 0)

          const rows: ResultRow[] = controls.map((row) => ({
            id: `quality:${row.attributeId}`,
            about: row.attributeId,
            says: `${row.attributeName} — ${
              row.cde
                ? 'a critical data element'
                : unratedAreCritical
                  ? 'not rated by the estate, and critical on the rating you registered'
                  : 'not a critical element'
            }. ${row.regime}. ${
              row.rules.length === 0
                ? 'No check stands over it today'
                : `${row.rules.length} ${row.rules.length === 1 ? 'check stands' : 'checks stand'} over it today`
            }.`,
            cells: [
              isCritical(row) ? 'Critical' : 'Not critical',
              row.rules.length === 0
                ? 'Nothing stands over it'
                : `${row.rules.length} ${row.rules.length === 1 ? 'check' : 'checks'}`,
            ],
            /*
              AND A DATUM WITH NOTHING STANDING OVER IT NEEDS SOMEBODY.

              Not because a check is owed on every datum, but because deciding
              *whether* one is owed is the thing this agent is for and the thing
              nobody can do for it. It is also the second clause of the sentence
              at the top of the table — *covered by a quality check that already
              runs* — and a clause is only allowed to be there if it is exactly
              this agent being content.
            */
            standing: row.rules.length === 0 ? 'decide' : undefined,
            proposal: null,
            notes: [
              ...(isCritical(row) && row.rules.length === 0
                ? [
                    {
                      tone: 'warn' as const,
                      says: 'A critical element with nothing standing over it.',
                      detail: `Nothing has been written for it as at ${periodLabel(period)}, and this report would be the first to depend on that.${
                        row.cde ? '' : ` It is critical here on the rating you registered rather than on the estate's own, which has not rated it.`
                      }`,
                    },
                  ]
                : []),
              ...(mustAggregate && toDraft.includes(row)
                ? [
                    {
                      tone: 'warn' as const,
                      says: `Any check drafted for it has to aggregate to the debtor before your boundary applies.`,
                      detail: `You registered ${boundary!.amount.toLocaleString('en-GB')} ${boundary!.unit} read per debtor, and this report is asked at ${grain.toLowerCase()} grain. The two select different populations, so a check written straight against the instrument counts a set of rows the boundary was never drawn around.`,
                    },
                  ]
                : []),
            ],
          }))

          /* A nought inside a double negative is a reader unpicking *0 of those have no check* twice to be told nothing is wrong. */
          const unwatched = critical.filter((row) => row.rules.length === 0).length

          /*
            The boundary as a counted clause, or nothing at all. A sentence
            saying that nought checks have to aggregate to the debtor is a
            sentence about no rows, which is the shape every summary line in
            this environment is written to avoid.
          */
          const aggregation =
            !mustAggregate || toDraft.length === 0
              ? ''
              : ` Every check drafted for the ${toDraft.length} with nothing standing over ${toDraft.length === 1 ? 'it' : 'them'} has to aggregate to the debtor first: your boundary is read per debtor and this report is asked at ${grain.toLowerCase()} grain.`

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
                  ? `Not one of these ${controls.length} rows is registered as a critical data element.${aggregation}`
                  : `${critical.length} of ${controls.length} rows are critical, and ${
                      unwatched === 0
                        ? `every one of those has a quality check standing over it today`
                        : `${unwatched} of those ${unwatched === 1 ? 'has' : 'have'} no quality check standing over ${unwatched === 1 ? 'it' : 'them'} today`
                    }.${aggregation}`,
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
        /*
          HOW FAR WE HAVE IT, AND NOT WHICH ENTITY DECIDED THAT.

          Seven degrees is a scale, so it is a column: a reader looking for the
          rows that are not there yet reads down one strip rather than through
          six sentences that open the same way every time.

          The entity that settled the degree is the *argument* for it — the
          weakest entity in scope decides and never the average — and it had a
          column of its own until the four blocks became one table. It is on the
          row's own line now, named with its percentage, because §7 gives a row
          five findings and an argument for one of them is not a sixth.

          What it would take is not a column either, because the shell already
          draws it: the standing becomes the cell at the end of every row. Two
          columns saying the same thing is the one failure this environment
          cannot afford twice on one screen.
        */
        columns: ['How far we have it'],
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

          /*
            HOW LONG A SERIES THIS REPORT NEEDS, AND WHO CANNOT DELIVER IT.

            §6.1's own line: *set it to sixty months and two entities fall
            away*. The seven degrees answer whether a datum arrives; this
            answers whether it has been arriving for long enough, and they are
            different questions with different fixes — a coverage gap is a
            delivery problem and a history gap cannot be fixed at all, because
            nobody can go back and start delivering earlier.

            Sixty months is on the list deliberately even though this record
            opens fifty-four months ago. A report that genuinely needs five
            years cannot be answered by anybody here, and saying that is a
            finding about the record rather than about the entities — which is
            why the shortfall names the record where the record is the reason.
          */
          const wanted = Number(one(answers, 'history') || '24')
          const beyondTheRecord = longerThanTheRecord(wanted)

          /*
            One predicate, called twice — on the row and on the count above it —
            rather than written twice. The clause under this block claims a
            number of rows, and a count worked out from *whether a row happens
            to carry a note* would go on agreeing with the table only until some
            other note was attached to one.
          */
          const shortFor = (row: AvailabilityRow) => row.basis.judged.filter((entity) => entity.historyMonths < wanted)

          const rows: ResultRow[] = (availability?.rows ?? []).map((row) => {
            const short = shortFor(row)

            return {
            id: `availability:${row.attributeId}`,
            about: row.attributeId,
            says: `${row.attributeName} — ${row.degreeLabel.toLowerCase()}. ${
              row.basis.weakest === null
                ? `Nothing was delivering for it as at ${periodLabel(period)}.`
                : `Settled on ${row.basis.weakest.entityName} at ${Math.round(row.basis.weakest.fraction * 100)}% — the weakest entity in scope decides, never the average.`
            }`,
            cells: [row.degreeLabel],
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
              : estate.whatItWouldTake(row.degree) === 'decision' || short.length > 0 ? 'decide'
              : undefined,
            proposal: null,
            notes:
              short.length === 0
                ? []
                : [
                    {
                      tone: 'warn' as const,
                      /*
                        WHAT THE MONTHS ARE MONTHS OF, SAID EXACTLY.

                        `historyMonths` is how long the **entity** has been
                        delivering into this record, not how long this datum has
                        been arriving from it — the estate holds no start date
                        per attribute, and claiming one would be the environment
                        making up the only figure on this row a reader could not
                        check. So the sentence is about the entity, which is
                        what it is about, and the consequence for the datum
                        follows from it rather than being asserted about it.
                      */
                      says: `${short.length} of the ${row.basis.judged.length} ${row.basis.judged.length === 1 ? 'entity' : 'entities'} in scope ${short.length === 1 ? 'is' : 'are'} too new to answer for ${wanted} months of it.`,
                      detail: beyondTheRecord
                        ? `${short.map((entity) => `${entity.entityName} has been delivering into this record for ${entity.historyMonths} months`).join(' · ')}. This record opens ${periods.length} months ago, so ${wanted} months cannot be answered for by anybody: the shortfall is the record's rather than the entity's.`
                        : `${short.map((entity) => `${entity.entityName} has been delivering into this record for ${entity.historyMonths} months`).join(' · ')}. History is the one gap a delivery agreement cannot close, because nobody can go back and start delivering earlier.`,
                    },
                  ],
            }
          })

          const tally = tallyOf(rows)
          /* Counted over the same rows the table draws, through the same predicate they were marked by. */
          const shortOfHistory = (availability?.rows ?? []).filter((row) => shortFor(row).length > 0).length

          /*
            Only the answers anything actually came back in. *0 need a delivery
            agreement* is a clause about no rows at all, and the three-way split
            is at its most useful when two of the three are absent — that is the
            whole finding.

            AND THE MIDDLE ONE SAYS *WOULD TAKE* RATHER THAN *NEEDS*, WHICH IS
            THE WHOLE OF THE DIFFERENCE BETWEEN THIS LINE AND THE TAB UNDER IT.

            It read *10 need a decision*, over a table whose tab strip counted
            *Needs a decision 14*. Both figures were right. This block is
            answering `whatItWouldTake` about availability, on its own rows; the
            strip counts the worst standing any of the four agents gave a row,
            and every row here also carries a proposal from the intake agent, so
            four more of them stand at *decide* for a reason that has nothing to
            do with whether the data arrives. Two tallies of one word, one above
            the other, and a reader with no way to know they were answers to
            different questions.

            Neither tally can be made to move — they are both counted, and both
            of what they say they are — so what changes is the words. The block
            keeps its own vocabulary and the strip keeps the table's, and a
            sweep in `situations.test.ts` fails any line that reaches for the
            strip's words with a figure that is not the strip's.
          */
          const costs = listOf([
            tally.ready === 0 ? null : `${tally.ready} usable tomorrow`,
            tally.decide === 0 ? null : `${tally.decide} that would take a decision`,
            tally.sourcing === 0 ? null : `${tally.sourcing} needing a delivery agreement`,
          ])

          const reading = listOf([
            tally.ready === 0 ? null : `${tally.ready} ${tally.ready === 1 ? 'is' : 'are'} usable tomorrow`,
            tally.decide === 0 ? null : `${tally.decide} would take a decision`,
            tally.sourcing === 0
              ? null
              : `${tally.sourcing} ${tally.sourcing === 1 ? 'needs' : 'need'} a delivery agreement`,
          ])

          return {
            found: availability === null || costs === '' ? 'nothing to ask about' : costs,
            headline:
              availability === null || reading === ''
                ? undefined
                : `${reading} — counted over ${named(counted)}, on the ${chosen(known, 'consolidation-basis')} perimeter${derogations(known)}${
                    shortOfHistory === 0
                      ? ''
                      : ` ${shortOfHistory} of them ${shortOfHistory === 1 ? 'runs' : 'run'} into an entity too new to answer for the ${wanted} months of history you asked for.`
                  }`,
            rows,
          }
        },
      },
    ],
  }),
}

/**
 * The framework this bank registered, in the words the block prints beside it.
 *
 * Written once because it is said three times in this file — twice in the
 * summary line and once on every row the boundary bites — and a label composed
 * separately in three places is three chances for the screen to name the
 * registered answer differently from the block a visitor filled in.
 */
function registeredFramework(chosenId: string): string {
  return labelOf(bankProfileField('accounting-framework'), chosenId).toLowerCase()
}

/**
 * WHAT THE DEROGATIONS DO TO THE POPULATION, AND WHAT NOT HAVING AN INDEX
 * COSTS.
 *
 * §6.1 hands this agent the entities, the basis **and** the derogations, and
 * the reason is the one the field itself gives: a derogation takes exposures
 * out of the population, so a coverage figure counted without it is counted
 * over rows that were never in scope.
 *
 * **And this is the one of the four that cannot move a coverage figure, which
 * is the finding rather than a shortfall in it.** The derogations are chosen
 * from a structured policy index nobody has built, so they arrive as sentences
 * with no clause behind them — and without a clause there is nothing to resolve
 * to a set of exposures. The environment can say how many narrow this
 * population; it cannot say which rows any of them removes, so every degree
 * above is counted over the whole of it. Narrowing by a figure nobody could
 * check would be worth less than saying that plainly, and the sentence says it:
 * *nothing below takes them out of the population.*
 *
 * That is what the sixth precondition costs, priced on the screen where the
 * cost lands, and it is a better argument for funding it than the same sentence
 * in a business case.
 */
function derogations(known: Parameters<typeof chosenMany>[0]): string {
  const taken = chosenMany(known, 'derogations')

  if (taken.length === 0) {
    return ', with no derogation narrowing it.'
  }

  return `, narrowed by ${taken.length} ${taken.length === 1 ? 'derogation' : 'derogations'} that ${taken.length === 1 ? 'carries' : 'carry'} no clause — there is no policy index to select one from, so nothing below takes ${taken.length === 1 ? 'it' : 'them'} out of the population.`
}

/** The ids of what an earlier agent handed over. */
function taken(given: ChainInput, from: string): string[] {
  return given.handed(from).items.map((item) => item.id)
}
