import type { ViewState } from '../../routes'
import type { Hit, NearMiss } from '../../derive/lookup'
import type { ProposalEffect } from '../../model/proposals'
import { touchpoints } from './exploreTouchpoints'
import { attributes, findAttribute } from '../../model/attributes'
import { entities, deliversIn } from '../../model/entities'
import { terms } from '../../model/terms'
import { useCaseById, useCases } from '../../model/useCases'
import { blocks } from '../../model/blocks'
import { CURRENT_PERIOD, periodLabel } from '../../model/periods'
import { ObjectList } from '../../ui/ObjectList'
import { ProposalCard } from '../../ui/ProposalCard'
import { useSession } from '../../ui/SessionContext'
import { capabilityAt, ToBuild} from '../../ui/ObjectDrawer'
import { AgentName } from '../../ui/icons'

export { touchpoints } from './exploreTouchpoints'

/**
 * A WAY IN, NOT A FIFTH BLOCK.
 *
 * *Do we already have this?* is not a part of the estate, it is an approach to
 * all four parts of it — which is why this screen sits above the blocks in the
 * nav rather than beside them, and why no block is the front door.
 *
 * **Why this is a screen of its own rather than the requirements search
 * promoted.** The search in the requirements block filters *that block's
 * rows*, which is browsing and is worth keeping: a reader looking down two
 * hundred attributes wants the list narrowed, in place, without leaving. But a
 * filter over one table can only ever answer with attributes, and the question
 * this screen is asked reaches consumers, delivering entities and registers of
 * record as well. More to the point, a filtered table has nowhere to put the
 * answer: the seven-degree verdict, the near miss stated as one, and the way
 * out. So the two are not the same thing wearing different labels — one
 * narrows a list, the other answers a question — and the requirements block's
 * dead end now hands over to here rather than ending.
 *
 * **The rule this screen exists for: the answer is never a bare no.** An
 * environment that replied "no results" would have reproduced, in software,
 * the exact problem it is arguing against. Every answer is one of the seven
 * degrees; where the estate holds something close, it says what is close about
 * it and in what way it falls short; and every answer, above all a negative
 * one, offers to raise the request — carrying everything the search already
 * knew, so that none of it is typed twice.
 *
 * **And there is always something to do here.** A visitor who has asked
 * nothing yet is not shown an empty box: the four ways in are on the screen,
 * and so is the approval queue — the terms sitting on somebody's desk as at
 * the chosen period, each with the three actions on it. Approving one moves
 * the figure in the nav beside this screen, the lexicon in force on the
 * requirements screen, and the seven-degree answer for the attribute that
 * carries it. That is what a decision landing looks like.
 */

const KIND_LABELS: Record<Hit['kind'], string> = {
  attribute: 'Attribute',
  consumer: 'Consumer',
  entity: 'Delivering entity',
  register: 'Register of record',
}

/** How many of the waiting proposals to put on the screen at once. */
const QUEUE_SHOWN = 4

/**
 * Who a raised request now waits on, decided by what the estate answered
 * rather than by a dropdown. The point of saying it is that the lead time
 * lives in the handover: a request that needs a definition agreed waits on a
 * different desk, for a different length of time, than one that needs a feed.
 */
function waitingOn(degree: string): string {
  if (degree === 'have-nothing') return 'Data Sourcing — a new source, a new delivery agreement and a new feed'
  if (degree === 'have-it-differently') {
    return 'the lexicon owner — whether the near miss is the same concept is a decision for a person'
  }
  if (degree === 'data-without-concept') return 'the lexicon approval queue — the data is here, the meaning is not agreed'
  return 'the consumer data set owner — the datum is here; what is missing is a set that serves you'
}

export function ExploreView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate, session, decide, raise } = useSession()

  const query = view.query.trim()
  const answer = estate.lookUp(query, CURRENT_PERIOD)
  const queue = estate.termApprovalProposals(CURRENT_PERIOD)
  const settled = estate.decidedProposals(CURRENT_PERIOD)

  /*
    The proposals about the thing that was actually asked for. A visitor who
    types the name of a datum whose meaning nobody has agreed should not have
    to go looking down a queue of fourteen for the one that answers them — the
    decision belongs beside the answer.

    Decided ones stay on the screen. Dropping them at the moment of the
    decision would show a visitor nothing at all for having acted, which is the
    opposite of what the decision is for.
  */
  const askedAbout = new Set(
    [...answer.hits, ...answer.near.map((miss) => miss.hit)]
      .filter((hit) => hit.kind === 'attribute')
      .map((hit) => findAttribute(hit.id)?.termId)
      .filter((termId): termId is string => termId !== undefined && termId !== ''),
  )
  /*
    A proposal is about the thing that was asked for when it settles one of the
    terms behind the answer. The effect carries its own kind now that the
    Change trigger writes a second one, so the question is asked of the kind
    rather than of a field that only one of them has.
  */
  const settlesAsked = (proposal: { effect: ProposalEffect }) =>
    proposal.effect.kind === 'approve-term' && askedAbout.has(proposal.effect.termId)

  const focus = [
    ...settled.filter(({ proposal }) => settlesAsked(proposal)),
    ...queue.filter(settlesAsked).map((proposal) => ({ proposal, decision: estate.decisionFor(proposal.id) })),
  ]

  /*
    The proposals worth putting in front of somebody first: the ones the estate
    already leans on hardest. Counted, like the confidence itself — a queue
    ordered by id would put the argument in the visitor's hands by accident.
  */
  const ranked = [...queue].sort(
    (left, right) => RANK[right.confidence.level] - RANK[left.confidence.level],
  )

  const requestId = `${CURRENT_PERIOD}:${query.toLowerCase()}`
  const raised = session.requests.find((request) => request.id === requestId) ?? null

  /* What the search already knew, so that none of it is typed again. */
  const carried = [
    { what: 'The wording', detail: query },
    { what: 'The reporting period', detail: periodLabel(CURRENT_PERIOD) },
    { what: 'What the estate answered', detail: answer.says },
    {
      what: 'What was already searched',
      detail: `${attributes.length} attributes, ${terms.length} lexicon terms, ${useCases.length} consumers, ${entities.length} delivering entities and every register of record`,
    },
    ...answer.near.map((miss) => ({ what: 'The near miss', detail: miss.says })),
  ]

  const openAttribute = (attributeId: string) =>
    onChange({ ...view, destination: 'requirements', do: undefined, selected: attributeId, query: '' })

  return (
    <>
      {/*
        NAMED FOR WHAT IT DOES, BECAUSE "EXPLORE" NAMES A GROUP THAT IS GONE.

        This screen was the Explore way in, and it kept the heading after the
        ways in became actions inside the blocks. A visitor now arrives here
        from *Search the repository* → **Raise a request for it**, and lands on
        a page headed with the name of a navigation group they have never seen
        and cannot get back to. The heading says what the screen is: one
        question over the whole estate, and the way out of an answer that came
        back short.
      */}
      <ObjectList
        title="Ask the whole estate, and raise a request where the answer is not enough"
        captions={[
          {
            id: 'caption-reach',
            body: (
              <>
                One question over the whole estate: <strong>{attributes.length} attributes</strong>, the {terms.length}{' '}
                lexicon terms behind them, {useCases.length} consumers and{' '}
                {entities.filter((entity) => deliversIn(entity, CURRENT_PERIOD)).length} entities delivering as at{' '}
                {periodLabel(CURRENT_PERIOD)}. The answer is one of seven degrees, never a yes or a no.
              </>
            ),
          },
          ...(query === ''
            ? []
            : [
                {
                  id: 'caption-answer',
                  body: (
                    <>
                      <span className={`tag tag--${answer.degree === 'have-nothing' ? 'bad' : 'warn'}`}>
                        {answer.degree === 'have-nothing' ? 'Have nothing' : 'Answer'}
                      </span>{' '}
                      {answer.says}
                    </>
                  ),
                },
              ]),
        ]}
        /*
          Only where there is something to say. It read "0 things in the estate
          carries …" above an empty state that had just said the same thing
          better, in a sentence that did not agree with itself. A count of
          nothing is the empty state's job.
        */
        note={
          query === '' ? (
            <>Type in the search box at the top of the screen, or take one of the four ways in below.</>
          ) : answer.hits.length === 0 ? undefined : (
            <>
              {answer.hits.length} {answer.hits.length === 1 ? 'thing in the estate carries' : 'things in the estate carry'}{' '}
              “{query}” — matched on attribute names, the lexicon terms behind them, the consumers asking and the
              entities and registers behind them.
            </>
          )
        }
        tableLabel="What the estate holds under this name"
        columns={[
          { key: 'what', header: 'What' },
          { key: 'kind', header: 'Kind' },
          { key: 'matched', header: 'Matched on' },
          { key: 'asked', header: 'Asked for by' },
          { key: 'degree', header: 'Availability' },
        ]}
        rows={answer.hits}
        rowKey={(hit) => `${hit.kind}:${hit.id}`}
        period={CURRENT_PERIOD}
        query={view.query}
        renderRow={(hit) => (
          <>
            <td>
              <button
                className="table__name"
                type="button"
                onClick={() => {
                  if (hit.kind === 'attribute') return openAttribute(hit.id)
                  if (hit.kind === 'entity') {
                    return onChange({ ...view, destination: 'sourcing', do: undefined, tab: 'entities', selected: hit.id, query: '' })
                  }
                  if (hit.kind === 'register') {
                    return onChange({ ...view, destination: 'sourcing', do: undefined, tab: 'sources', selected: hit.id, query: '' })
                  }
                  /*
                    A consumer has no drawer of its own anywhere in the
                    environment, so the honest onward move is its demand: the
                    requirements block filtered to what this consumer asks for,
                    which is the search it already supports.
                  */
                  return onChange({ ...view, destination: 'requirements', do: undefined, selected: null, query: hit.name })
                }}
              >
                {hit.name}
              </button>
            </td>
            <td>{KIND_LABELS[hit.kind]}</td>
            <td>
              <span className="table__sub">{hit.matchedOn}</span>
            </td>
            {/*
              The lookup run backwards, on the row rather than on a screen of
              its own: which reports already ask for this, and with it the
              reason a new demand should inherit their reading instead of
              writing a fourth one.
            */}
            <td>
              {hit.kind !== 'attribute' ? (
                <span className="table__none">—</span>
              ) : hit.askedForBy.length === 0 ? (
                <span className="table__none">nobody, as at {periodLabel(CURRENT_PERIOD)}</span>
              ) : (
                hit.askedForBy.map((useCaseId) => useCaseById(useCaseId).name).join(' · ')
              )}
            </td>
            <td>{hit.degree === null ? <span className="table__none">—</span> : estate.availabilityLabel(hit.degree)}</td>
          </>
        )}
        empty={(searching) =>
          searching ? (
            <>
              <p className="list__empty-line">Nothing in the estate carries “{query}”.</p>
              <p className="list__empty-note">
                That is an answer rather than a dead end — the same answer as today, minus the six weeks of waiting for
                somebody to look. What comes closest, and what it would cost, is below.
              </p>
            </>
          ) : (
            /*
              The four ways in are below rather than in here. This box is the
              environment's "nothing found" treatment — yellow, narrow,
              hemmed in — and it is the right shape for an absence and the
              wrong shape for a doorway: rendered inside it, four ways to
              start read as four things that have gone wrong.
            */
            <p className="list__empty-line">Nothing asked yet — the four ways in are below.</p>
          )
        }
      />

      <section className="explore__after">
        {query === '' && <WaysIn view={view} onChange={onChange} />}
        {query !== '' && answer.near.length > 0 && <NearMisses near={answer.near} onOpen={openAttribute} />}

        {focus.length > 0 && (
          <div className="explore__focus" data-testid="explore-focus">
            <h2 className="explore__heading">
              {focus.length === 1 ? 'A decision on this one' : `${focus.length} decisions on these`}
            </h2>
            <p className="explore__lead">
              What was asked for rests on a term nobody has agreed yet. Settling it is the difference between an
              afternoon and a project, and it can be settled here.
            </p>
            {focus.map(({ proposal, decision }) => (
              <ProposalCard
                key={proposal.id}
                proposal={proposal}
                decision={decision}
                period={CURRENT_PERIOD}
                onDecide={(action, detail) => decide(proposal, action, detail, CURRENT_PERIOD)}
              />
            ))}
          </div>
        )}

        {query !== '' && (
          <div className="explore__exit" data-testid="explore-exit">
            <h2 className="explore__heading">And if the answer is not enough</h2>
            {raised === null ? (
              <>
                <p className="explore__lead">
                  Raising it carries everything the search already knew, so that none of it is typed twice. It waits on{' '}
                  <strong>{waitingOn(answer.degree)}</strong> — and that handover is where the lead time is.
                </p>
                <ul className="handover__list">
                  {/*
                    Keyed by position, not by the label. Two near misses carry
                    the same label — that is what a near miss is, one of
                    several — and React was dropping the second of them.
                  */}
                  {carried.map((line, index) => (
                    <li key={`${line.what}-${index}`}>
                      <strong>{line.what}</strong> — {line.detail}
                    </li>
                  ))}
                </ul>
                <button
                  className="button"
                  type="button"
                  onClick={() =>
                    raise({
                      id: requestId,
                      wording: query,
                      period: CURRENT_PERIOD,
                      carried,
                      waitingOn: waitingOn(answer.degree),
                    })
                  }
                >
                  Start a request for it
                </button>
              </>
            ) : (
              <div className="handover" data-testid="explore-raised">
                <p className="handover__lead">
                  Raised as at {periodLabel(raised.period)}. It waits on {raised.waitingOn}.
                </p>
                <ul className="handover__list">
                  {raised.carried.map((line, index) => (
                    <li key={`${line.what}-${index}`}>
                      <strong>{line.what}</strong> — {line.detail}
                    </li>
                  ))}
                </ul>
                <p className="handover__note">
                  What has happened is real: the request is in your session, it is counted in the bar above, and it
                  names the desk it is on. The next move is the intake — eleven steps that turn a request into a
                  reporting demand the estate can answer — and it opens with what you have already said in it, so that
                  none of this is typed twice.
                </p>
                <button
                  className="button"
                  type="button"
                  onClick={() =>
                    onChange({
                      ...view,
                      destination: 'requirements',
                      do: 'change',
                      flow: 'new',
                      step: 1,
                      demand: undefined,
                      selected: null,
                      query: '',
                    })
                  }
                >
                  Take it into the intake
                </button>
                <p className="callout__requires">
                  Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'explore-view:exit').id} />
                  <ToBuild />
                </p>
              </div>
            )}
          </div>
        )}

        {/*
          The queue. It is here rather than on a screen of its own because this
          is where somebody arrives asking what the bank has agreed — and the
          honest answer includes what it has not agreed yet, sitting on a desk.
        */}
        <div className="explore__queue">
          <h2 className="explore__heading">Waiting on somebody, as at {periodLabel(CURRENT_PERIOD)}</h2>
          <p className="explore__lead">
            <strong>
              {queue.length} {queue.length === 1 ? 'term' : 'terms'}
            </strong>{' '}
            requested by {periodLabel(CURRENT_PERIOD)} and not approved by it. Every one of them is an attribute the
            store may already be
            full of, that nobody is bound by the meaning of.{' '}
            {queue.length > QUEUE_SHOWN && `The ${QUEUE_SHOWN} the estate leans on hardest are below.`}
          </p>
          {queue.length === 0 ? (
            <p className="explore__lead" data-testid="queue-empty">
              Nothing is waiting. Every term requested by {periodLabel(CURRENT_PERIOD)} had been approved by it — including
              anything you settled yourself.
            </p>
          ) : (
            ranked
              .filter((proposal) => !settlesAsked(proposal))
              .slice(0, QUEUE_SHOWN)
              .map((proposal) => (
                <ProposalCard
                  key={proposal.id}
                  proposal={proposal}
                  decision={estate.decisionFor(proposal.id)}
                  period={CURRENT_PERIOD}
                  onDecide={(action, detail) => decide(proposal, action, detail, CURRENT_PERIOD)}
                />
              ))
          )}
        </div>
      </section>
    </>
  )
}

const RANK: Record<'high' | 'medium' | 'low', number> = { high: 2, medium: 1, low: 0 }

/**
 * The near miss, said as one. This is the part of the answer that is worth the
 * most and is hardest to get from anybody today: not "no", but "we have
 * something very like it, and here is exactly how it differs".
 */
function NearMisses({ near, onOpen }: { near: NearMiss[]; onOpen: (attributeId: string) => void }) {
  return (
    <div className="explore__near" data-testid="explore-near">
      <h2 className="explore__heading">
        {near.length} near {near.length === 1 ? 'miss' : 'misses'}
      </h2>
      <ul className="explore__near-list">
        {near.map((miss, index) => (
          <li key={`${miss.kind}-${miss.hit.id}-${index}`} data-testid={`near-${miss.kind}`}>
            <button className="table__name" type="button" onClick={() => onOpen(miss.hit.id)}>
              {miss.hit.name}
            </button>
            <span className="explore__near-says">{miss.says}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The four ways in, for a visitor who has asked nothing yet. Each one ends in
 * something to click: a block to browse, an attribute to run the lookup
 * backwards from, an entity to read forwards from.
 */
function WaysIn({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate } = useSession()
  const mostAsked = estate.sortByDemand(attributes, CURRENT_PERIOD).slice(0, 5)
  const delivering = entities.filter((entity) => deliversIn(entity, CURRENT_PERIOD))

  return (
    <div className="explore__ways" data-testid="explore-ways-in">
      <div className="explore__way">
        <h2 className="explore__heading">Ask</h2>
        <p className="explore__lead">
          The box at the top of the screen searches all of it at once. The answer comes back as one of the seven
          degrees, with the near miss named — never as a bare no.
        </p>
      </div>

      <div className="explore__way">
        <h2 className="explore__heading">Browse</h2>
        <p className="explore__lead">Four parts of the estate, each a list you can filter and open.</p>
        <div className="explore__chips">
          {blocks.map((block) => (
            <button
              className="button button--quiet"
              type="button"
              key={block.id}
              onClick={() => onChange({ ...view, destination: block.id, selected: null, query: '' })}
            >
              {block.label}
            </button>
          ))}
        </div>
      </div>

      <div className="explore__way">
        <h2 className="explore__heading">Look it up in reverse</h2>
        <p className="explore__lead">
          From a datum to the reports that ask for it. These five are the most asked for as at{' '}
          {periodLabel(CURRENT_PERIOD)}, counted from the requirements raised.
        </p>
        <div className="explore__chips">
          {mostAsked.map((attribute) => (
            <button
              className="button button--quiet"
              type="button"
              key={attribute.id}
              onClick={() => onChange({ ...view, query: attribute.name })}
            >
              {attribute.name}
            </button>
          ))}
        </div>
      </div>

      <div className="explore__way">
        <h2 className="explore__heading">Start from an entity</h2>
        <p className="explore__lead">
          What this one sends, since when, how completely and with what quality. {delivering.length} were delivering as
          at {periodLabel(CURRENT_PERIOD)}.
        </p>
        <div className="explore__chips">
          {delivering.map((entity) => (
            <button
              className="button button--quiet"
              type="button"
              key={entity.id}
              onClick={() =>
                onChange({ ...view, destination: 'sourcing', do: undefined, tab: 'entities', selected: entity.id, query: '' })
              }
            >
              {entity.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
