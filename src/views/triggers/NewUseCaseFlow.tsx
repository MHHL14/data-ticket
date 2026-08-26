import { useState, type ReactNode } from 'react'
import type { ViewState } from '../../routes'
import type { RaisedDemand } from '../../model/demand'
import type { RaisedRequest } from '../../model/session'
import type { Capability, UseCaseKind } from '../../model/types'
import {
  ORIGIN_LABELS,
  PILE_LABELS,
  PILE_MEANS,
  PORTFOLIOS,
  USE_CASE_KINDS,
  demandId,
  type RequirementPile,
} from '../../model/demand'
import { citationFor, library, type BasisSelection } from '../../model/policyLibrary'
import { linesPastedIn, matchAList } from '../../model/inputModes'
import { entities, deliversIn, stillOnboarding } from '../../model/entities'
import { attributes } from '../../model/attributes'
import { CURRENT_PERIOD, periodLabel, periodIndex, periods, type Period } from '../../model/periods'
import { ProposalCard } from '../../ui/ProposalCard'
import { Queue } from '../../ui/Queue'
import { useSession } from '../../ui/SessionContext'
import { capabilityAt, ToBuild} from '../../ui/ObjectDrawer'
import { AgentName } from '../../ui/icons'
import { ordinalWord } from '../../model/demand'
import { registerById } from '../../model/registers'

import { touchpoints } from './changeTouchpoints'

/**
 * RAISING A REPORTING DEMAND OF YOUR OWN, IN ELEVEN STEPS.
 *
 * The only place in this environment where somebody stops watching and starts
 * using it, and the whole design of the screen follows from one rule: **the
 * person supplies first.** The request in their own words, the basis selected
 * out of a structured library down to the article, the report whose definitions
 * they are following, the scope they are drawing, and the list they already had
 * in a spreadsheet — all of it before a single agent runs. Only then does
 * anything derive, and every derived row shows which of those inputs put it
 * there.
 *
 * Turned round — an agent proposing and a person confirming — this would be the
 * magical version, and it would be indefensible in the room it is being shown
 * in. An agent that works inside what a person gave it can be argued with; one
 * that produces a list from nowhere can only be believed or not.
 *
 * **The step this screen exists for is the fifth.** A visitor who has just
 * defined their own report and is told, immediately and with dates, that they
 * have created the fourth definition of default status has understood the
 * entire argument without anybody explaining it to them.
 *
 * **And the tenth is the one that keeps it honest.** Nothing here resolves.
 * Every approval goes onto a named desk and stays there, because the handover
 * is where the six weeks actually are, and an intake that skipped it would be
 * demonstrating something that is not true.
 */

/** The eleven, in the order the design sets them out. */
export const STEPS: readonly { n: number; label: string; question: string }[] = [
  { n: 1, label: 'The request', question: 'what do you want, in your own words, and what does it rest on' },
  { n: 2, label: 'Scope', question: 'which entities, which portfolios, and from when' },
  { n: 3, label: 'Requirements', question: 'what the agent makes of what you gave it' },
  { n: 4, label: 'Decide', question: 'row by row: take it, adjust it, or turn it down' },
  { n: 5, label: 'Conflicts', question: 'what this report would do to the meanings other reports apply' },
  { n: 6, label: 'Availability', question: 'how much of this the bank already has, in seven degrees' },
  { n: 7, label: 'Gaps', question: 'what would have to be sourced, and from where' },
  { n: 8, label: 'Quality', question: 'what is critical, and what regime follows from that' },
  { n: 9, label: 'Build', question: 'where it would land, and what would be built for you' },
  { n: 10, label: 'Approval', question: 'whose desk each part of this is now on' },
  { n: 11, label: 'It exists', question: 'the report, in the estate, counted everywhere' },
]

const CADENCES = ['Monthly', 'Quarterly', 'Annual', 'Continuous']
const GRAINS = ['Loan by loan', 'Contract', 'Portfolio', 'Exposure class', 'Aggregated', 'Time series']

const KIND_LABELS: Record<UseCaseKind, string> = {
  statistical: 'Statistical reporting',
  supervisory: 'Supervisory reporting',
  capital: 'Capital reporting',
  investor: 'Investor reporting',
  accounting: 'Accounting',
  model: 'Model development',
  'model-governance': 'Model governance',
  internal: 'Internal management reporting',
  scenario: 'Scenario and stress',
}

/** What the person has typed so far, before any of it is a demand. */
interface Draft {
  name: string
  kind: UseCaseKind
  cadence: string
  granularity: string
  purpose: string
  wording: string
  basis: BasisSelection[]
  inheritsFrom: string | null
  entityIds: string[]
  portfolioIds: string[]
  fromPeriod: Period
  importFileName: string
  importLines: string
}

const EMPTY_DRAFT: Draft = {
  name: '',
  kind: 'internal',
  cadence: 'Monthly',
  granularity: 'Portfolio',
  purpose: '',
  wording: '',
  basis: [],
  inheritsFrom: null,
  entityIds: [],
  portfolioIds: [],
  fromPeriod: periods[periods.length - 1]!,
  importFileName: '',
  importLines: '',
}

export function NewUseCaseFlow({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const { estate, raiseDemand, withdrawDemand, decide } = useSession()

  const demand = view.demand === undefined ? null : estate.demandById(view.demand)
  const step = view.step ?? 1

  /**
   * WHAT EXPLORE ALREADY KNEW, AND THE REASON IT IS NOT TYPED AGAIN.
   *
   * A search that came back short and was raised as a request is the ordinary
   * way somebody arrives here: they asked whether the bank already had a thing,
   * were told it did not, and pressed on. Making them retype the sentence they
   * had just typed would be the environment doing to them exactly what it
   * argues the bank does to everybody — and the request already holds their
   * wording, so it is carried.
   *
   * Read from the session rather than from the URL. The request is the thing
   * that was raised, and a half-filled form is not a finding to forward, so
   * neither of them belongs in an address.
   */
  const carried = estate.session.requests[estate.session.requests.length - 1] ?? null

  /**
   * The half-filled form. Component state rather than URL state, and
   * deliberately: a partly typed report is not a finding anybody sends to a
   * colleague, and it should not survive a shared link. Everything that *is*
   * worth sending — which report, which step — is in the address.
   */
  const [draft, setDraft] = useState<Draft>(() =>
    carried === null ? EMPTY_DRAFT : { ...EMPTY_DRAFT, wording: carried.wording },
  )
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))

  const go = (next: number) => onChange({ ...view, step: next })

  /* What the person has supplied, ready to be raised. */
  function raise() {
    const lines = linesPastedIn(draft.importLines)
    const raised: RaisedDemand = {
      id: demandId(estate.demands),
      name: draft.name.trim(),
      kind: draft.kind,
      cadence: draft.cadence,
      granularity: draft.granularity,
      purpose: draft.purpose.trim(),
      wording: draft.wording.trim(),
      basis: draft.basis,
      inheritsFrom: draft.inheritsFrom,
      scope: { entityIds: draft.entityIds, portfolioIds: draft.portfolioIds, fromPeriod: draft.fromPeriod },
      imported:
        draft.importFileName.trim() === '' || lines.length === 0
          ? null
          : { fileName: draft.importFileName.trim(), lines },
      added: [],
      raisedAt: CURRENT_PERIOD,
    }

    raiseDemand(raised)
    onChange({ ...view, demand: raised.id, step: 3 })
  }

  return (
    <section className="change" data-testid="new-use-case-flow">
      <header className="change__head">
        <h1 className="list__title">Raise a reporting demand</h1>
        <hr className="list__rule" />
        <p className="list__caption">
          {demand === null ? (
            <>
              Eleven steps, and the first two are yours. Nothing derives until you have said what you want and what it
              rests on — which is what makes what comes after it something you can argue with rather than something you
              have to believe.
            </>
          ) : (
            <>
              <strong>{demand.name}</strong> — raised as at {periodLabel(demand.raisedAt)}, serving from{' '}
              {periodLabel(demand.scope.fromPeriod)}. {estate.takenFor(demand.id).length} of{' '}
              {estate.derivedRequirements(demand.id, CURRENT_PERIOD).length} proposed rows taken so far.
            </>
          )}
        </p>

        <ol className="change__steps" data-testid="flow-steps">
          {STEPS.map((entry) => (
            <li key={entry.n}>
              <button
                className="change__step"
                type="button"
                aria-current={entry.n === step ? 'step' : undefined}
                /*
                  Steps past the second need a report to exist to be about. A
                  disabled control that says why is better than one that opens
                  a panel counted over nothing.
                */
                disabled={demand === null && entry.n > 2}
                onClick={() => go(entry.n)}
              >
                <span className="change__step-n">{entry.n}</span>
                <span className="change__step-label">{entry.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="change__question">{STEPS[step - 1]?.question}</p>
      </header>

      <div className="change__body">
        {step === 1 && <RequestStep draft={draft} set={set} onNext={() => go(2)} demand={demand} carried={carried} />}
        {step === 2 && (
          <ScopeStep
            draft={draft}
            set={set}
            demand={demand}
            period={CURRENT_PERIOD}
            onRaise={raise}
            onOpen={(id) => onChange({ ...view, demand: id, step: 3 })}
          />
        )}

        {/*
          A STEP THAT WAS ASKED FOR DIRECTLY, WITH NOTHING TO WORK ON.

          Nine of the eleven steps stand on a raised demand, and a link to any
          of them drew the title, the rail, the step's own question and then
          nothing at all — nine addresses this environment accepts and no
          screen fills. That is precisely what `model/destinations.ts` calls
          the one contradiction this environment cannot survive, arrived at
          from the other end: not a destination with no screen, but a screen
          with no body.

          A line, not a panel, and no second way back: the rail two inches
          above already has step one live on it, and a button repeating it
          would be the screen apologising twice.
        */}
        {demand === null && step >= 3 && (
          <p className="change__lead" data-testid="flow-nothing-raised">
            Nothing has been raised yet, so this step has nothing to work on. It begins at step 1, above.
          </p>
        )}

        {demand !== null && step >= 3 && (
          <Derived
            demand={demand}
            view={view}
            step={step}
            onChange={onChange}
            decide={decide}
            estate={estate}
            onWithdraw={() => {
              withdrawDemand(demand.id)
              onChange({ ...view, demand: undefined, step: 1 })
            }}
          />
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------ step 1 · what you want */

function RequestStep({
  draft,
  set,
  onNext,
  demand,
  carried,
}: {
  draft: Draft
  set: (patch: Partial<Draft>) => void
  onNext: () => void
  demand: RaisedDemand | null
  /** The request this intake was opened out of, where it was. */
  carried: RaisedRequest | null
}) {
  const [documentId, setDocumentId] = useState(library[0]!.id)
  const [articleId, setArticleId] = useState(library[0]!.articles[0]!.id)
  const [outside, setOutside] = useState('')

  if (demand !== null) return <Supplied demand={demand} />

  const document = library.find((candidate) => candidate.id === documentId) ?? library[0]!

  return (
    <>
      <Panel
        title="The request"
        lead="Your words, before anybody else's. The free text is not a formality — it is what the agent reads, alongside the articles you select below."
      >
        <div className="change__fields">
          <Field label="What is it called">
            <input
              className="change__input"
              value={draft.name}
              onChange={(event) => set({ name: event.target.value })}
              placeholder="Internal credit risk MI — concentration and early warning"
            />
          </Field>
          <Field label="What kind of report">
            <select className="arch__select" value={draft.kind} onChange={(event) => set({ kind: event.target.value as UseCaseKind })}>
              {USE_CASE_KINDS.map((kind) => (
                <option value={kind} key={kind}>
                  {KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="How often">
            <select className="arch__select" value={draft.cadence} onChange={(event) => set({ cadence: event.target.value })}>
              {CADENCES.map((cadence) => (
                <option value={cadence} key={cadence}>
                  {cadence}
                </option>
              ))}
            </select>
          </Field>
          <Field label="At what grain">
            <select
              className="arch__select"
              value={draft.granularity}
              onChange={(event) => set({ granularity: event.target.value })}
            >
              {GRAINS.map((grain) => (
                <option value={grain} key={grain}>
                  {grain}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="What is it for">
          <input
            className="change__input change__input--wide"
            value={draft.purpose}
            onChange={(event) => set({ purpose: event.target.value })}
            placeholder="Steering the book against the concentration limits, monthly."
          />
        </Field>

        <Field label="Describe your data need in your own words">
          <textarea
            className="proposal__field"
            rows={3}
            value={draft.wording}
            onChange={(event) => set({ wording: event.target.value })}
            placeholder="A monthly view of default status and collateral value across the book, with days past due behind it."
          />
        </Field>

        {carried !== null && (
          <p className="change__note" data-testid="carried-in">
            Carried in from a search that came back short, so that none of it is typed twice: “{carried.wording}”,
            asked as at {periodLabel(carried.period)}, now waiting on {carried.waitingOn}. Change any of it — this is
            your report and the search was only where it started.
          </p>
        )}
      </Panel>

      <Panel
        title="The basis"
        lead="Selected out of a library rather than typed, down to the article. Every requirement derived under a selection shows where it came from — which is the whole difference between a proposal you can check and one you have to take on trust."
      >
        <div className="change__fields">
          <Field label="Regulation or policy">
            <select
              className="arch__select"
              value={documentId}
              onChange={(event) => {
                setDocumentId(event.target.value)
                const next = library.find((candidate) => candidate.id === event.target.value)
                if (next) setArticleId(next.articles[0]!.id)
              }}
            >
              <optgroup label="Regulation">
                {library
                  .filter((candidate) => candidate.kind === 'regulation')
                  .map((candidate) => (
                    <option value={candidate.id} key={candidate.id}>
                      {candidate.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Internal policy">
                {library
                  .filter((candidate) => candidate.kind === 'policy')
                  .map((candidate) => (
                    <option value={candidate.id} key={candidate.id}>
                      {candidate.name}
                    </option>
                  ))}
              </optgroup>
            </select>
          </Field>
          <Field label="Down to the article">
            <select className="arch__select" value={articleId} onChange={(event) => setArticleId(event.target.value)}>
              {document.articles.map((article) => (
                <option value={article.id} key={article.id}>
                  {article.ref} — {article.title}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <p className="change__note" data-testid="article-requires">
          {document.articles.find((article) => article.id === articleId)?.requires}
        </p>

        <button
          className="button"
          type="button"
          onClick={() =>
            set({
              basis: [
                ...draft.basis,
                { kind: document.kind === 'policy' ? 'policy' : 'regulation', id: document.id, articleId },
              ],
            })
          }
        >
          Add this article as a basis
        </button>

        <h3 className="change__subheading">Or follow a report that already exists</h3>
        <p className="change__note">
          The fastest route to consistency there is, and the exact place a fourth definition gets created when it is
          skipped. A report that follows another's definitions inherits the elements that report treats as critical,
          with the readings it already applies.
        </p>
        <div className="change__chips">
          {INHERITABLE.map((useCaseId) => (
            <button
              className={draft.inheritsFrom === useCaseId ? 'button' : 'button button--quiet'}
              type="button"
              key={useCaseId}
              onClick={() =>
                draft.inheritsFrom === useCaseId
                  ? set({
                      inheritsFrom: null,
                      basis: draft.basis.filter((selection) => selection.kind !== 'inheritance'),
                    })
                  : set({
                      inheritsFrom: useCaseId,
                      basis: [
                        ...draft.basis.filter((selection) => selection.kind !== 'inheritance'),
                        { kind: 'inheritance', id: useCaseId },
                      ],
                    })
              }
            >
              {INHERITABLE_LABELS[useCaseId]}
            </button>
          ))}
        </div>

        <h3 className="change__subheading">Or something the library does not hold</h3>
        <p className="change__note">
          It goes in as free text and is marked as outside the library. The agent will still read it — and it will say
          on every row derived under it that it cannot cite an article for it, rather than attaching the nearest one it
          can find.
        </p>
        <Field label="In your own words, what it rests on">
          <textarea
            className="proposal__field"
            rows={2}
            value={outside}
            onChange={(event) => setOutside(event.target.value)}
            placeholder="A term sheet the desk keeps, agreed with the front office in March."
          />
        </Field>
        <button
          className="button button--quiet"
          type="button"
          disabled={outside.trim() === ''}
          onClick={() => {
            set({ basis: [...draft.basis, { kind: 'outside-library', id: '', text: outside.trim() }] })
            setOutside('')
          }}
        >
          Add it as outside the library
        </button>

        {draft.basis.length > 0 && (
          <ul className="change__basis" data-testid="selected-basis">
            {draft.basis.map((selection, index) => {
              const citation = citationFor(selection)
              return (
                <li key={`${selection.kind}-${selection.id}-${selection.articleId ?? index}`}>
                  <span className={citation.citable ? 'tag tag--good' : 'tag tag--warn'}>
                    {citation.citable ? 'Citable' : 'Outside the library'}
                  </span>{' '}
                  <strong>{citation.label}</strong>
                  <span className="change__basis-where">{citation.where}</span>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() => set({ basis: draft.basis.filter((_, at) => at !== index) })}
                  >
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      <Panel
        title="The list you already have"
        lead="Optional, and common: these requirements usually exist in a spreadsheet long before anybody asks for them formally. Every line is matched against the lexicon and the model; what names nothing here comes back as itself rather than being dropped."
      >
        <div className="change__fields">
          <Field label="What is the list called">
            <input
              className="change__input"
              value={draft.importFileName}
              onChange={(event) => set({ importFileName: event.target.value })}
              placeholder="cre-mi-requirements.csv"
            />
          </Field>
          <Field label="The names on it, one to a line">
            <textarea
              className="change__input"
              rows={4}
              value={draft.importLines}
              onChange={(event) => set({ importLines: event.target.value })}
              placeholder={'Days past due\nIFRS 9 stage\nCounterparty vibe score'}
            />
          </Field>
        </div>
        <p className="change__note">
          Nothing is read between the lines: a line is recognised when it names a term in the lexicon or an attribute in
          the model, and no line is resolved to the nearest thing that resembles it.
        </p>
      </Panel>

      <div className="change__actions">
        <button className="button" type="button" disabled={draft.name.trim() === ''} onClick={onNext}>
          Next — the scope
        </button>
        {draft.name.trim() === '' && <span className="change__hint">A report needs a name before it can be scoped.</span>}
      </div>
    </>
  )
}

/** The reports worth offering to inherit from: the ones whose definitions others already follow. */
const INHERITABLE = ['corep-credit', 'anacredit', 'finrep-f18', 'ifrs9-ecl', 'credit-risk-mi']

const INHERITABLE_LABELS: Record<string, string> = {
  'corep-credit': 'COREP C 07 / C 08',
  anacredit: 'AnaCredit',
  'finrep-f18': 'FINREP F 18.00',
  'ifrs9-ecl': 'IFRS 9 ECL',
  'credit-risk-mi': 'Credit risk MI',
}

/* ------------------------------------------------------- step 2 · scope */

function ScopeStep({
  draft,
  set,
  demand,
  period,
  onRaise,
  onOpen,
}: {
  draft: Draft
  set: (patch: Partial<Draft>) => void
  demand: RaisedDemand | null
  period: Period
  onRaise: () => void
  onOpen: (id: string) => void
}) {
  if (demand !== null) {
    return (
      <Panel title="Scope" lead="What this report was drawn around.">
        <ScopeSummary demand={demand} period={period} />
        <button className="button" type="button" onClick={() => onOpen(demand.id)}>
          On to the requirements
        </button>
      </Panel>
    )
  }

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id]

  /*
    An entity inside its first year has not completed a reporting cycle, and a
    report scoped onto one is being served migration figures. The environment
    says so at the moment the box is ticked rather than three steps later, next
    to a coverage percentage that would look like a data quality problem.
  */
  const shortHistory = draft.entityIds
    .map((id) => entities.find((entity) => entity.id === id))
    .filter((entity): entity is (typeof entities)[number] => entity !== undefined)
    .filter((entity) => stillOnboarding(entity, draft.fromPeriod))

  return (
    <>
      <Panel
        title="Scope"
        lead="The agent works inside this and nowhere outside it. Which entities, which portfolios, and from which reporting period — because an answer about coverage is an answer about a population, and one drawn over the wrong population is worse than none."
      >
        <h3 className="change__subheading">Entities</h3>
        <div className="change__chips" data-testid="scope-entities">
          {entities.map((entity) => (
            <button
              className={draft.entityIds.includes(entity.id) ? 'button' : 'button button--quiet'}
              type="button"
              key={entity.id}
              aria-pressed={draft.entityIds.includes(entity.id)}
              onClick={() => set({ entityIds: toggle(draft.entityIds, entity.id) })}
            >
              {entity.name}
              {!deliversIn(entity, draft.fromPeriod) && <span className="tag tag--bad">not yet delivering</span>}
            </button>
          ))}
        </div>

        <h3 className="change__subheading">Portfolios</h3>
        <div className="change__chips" data-testid="scope-portfolios">
          {PORTFOLIOS.map((portfolio) => (
            <button
              className={draft.portfolioIds.includes(portfolio.id) ? 'button' : 'button button--quiet'}
              type="button"
              key={portfolio.id}
              aria-pressed={draft.portfolioIds.includes(portfolio.id)}
              onClick={() => set({ portfolioIds: toggle(draft.portfolioIds, portfolio.id) })}
            >
              {portfolio.label}
            </button>
          ))}
        </div>

        <Field label="Serving from">
          <select
            className="arch__select"
            value={draft.fromPeriod}
            onChange={(event) => set({ fromPeriod: event.target.value })}
          >
            {periods
              .slice(Math.max(0, periodIndex(period) - 24))
              .map((candidate) => (
                <option value={candidate} key={candidate}>
                  {periodLabel(candidate)}
                </option>
              ))}
          </select>
        </Field>

        {shortHistory.length > 0 && (
          <p className="change__warning" data-testid="short-history">
            <strong>Short history · </strong>
            {shortHistory.map((entity) => `${entity.name} has been delivering since ${periodLabel(entity.onboardedAt)}`).join('; ')}
            . Inside a first full year the figures are migration figures rather than steady-state ones, and they say more
            about the onboarding programme than about the data. For a model this is not a caveat, it is a disqualifier —
            the history is not deep enough to estimate on.
          </p>
        )}
      </Panel>

      <div className="change__actions">
        <button
          className="button"
          type="button"
          disabled={draft.entityIds.length === 0}
          onClick={onRaise}
        >
          Raise it — and see what the agent makes of it
        </button>
        {draft.entityIds.length === 0 && (
          <span className="change__hint">
            At least one entity, or there is no population for any of the answers to be about.
          </span>
        )}
      </div>
    </>
  )
}

function ScopeSummary({ demand, period }: { demand: RaisedDemand; period: Period }) {
  return (
    <ul className="handover__list">
      <li>
        <strong>Entities</strong> —{' '}
        {demand.scope.entityIds.map((id) => entities.find((entity) => entity.id === id)?.name ?? id).join(' · ')}
      </li>
      <li>
        <strong>Portfolios</strong> —{' '}
        {demand.scope.portfolioIds.length === 0
          ? 'the whole book'
          : demand.scope.portfolioIds
              .map((id) => PORTFOLIOS.find((portfolio) => portfolio.id === id)?.label ?? id)
              .join(' · ')}
      </li>
      <li>
        <strong>Serving from</strong> — {periodLabel(demand.scope.fromPeriod)}, read as at {periodLabel(period)}
      </li>
    </ul>
  )
}

/** What the person supplied, shown back once the report exists. */
function Supplied({ demand }: { demand: RaisedDemand }) {
  return (
    <Panel
      title="What you supplied"
      lead="Everything below this step was derived from exactly this and nothing else."
    >
      <ul className="handover__list" data-testid="supplied">
        <li>
          <strong>In your own words</strong> — {demand.wording === '' ? 'nothing written' : `“${demand.wording}”`}
        </li>
        <li>
          <strong>What it is for</strong> — {demand.purpose === '' ? 'not stated' : demand.purpose}
        </li>
        <li>
          <strong>Cadence and grain</strong> — {demand.cadence}, {demand.granularity.toLowerCase()}
        </li>
        {demand.basis.map((selection, index) => {
          const citation = citationFor(selection)
          return (
            <li key={`basis-${index}`}>
              <strong>{citation.citable ? 'Basis' : 'Basis, outside the library'}</strong> — {citation.label}.{' '}
              {citation.where}
            </li>
          )
        })}
        {demand.basis.length === 0 && (
          <li>
            <strong>Basis</strong> — none selected, so nothing derived under it can be cited at all.
          </li>
        )}
        {demand.imported !== null && (
          <li>
            <strong>The list you brought</strong> — {demand.imported.fileName}, {demand.imported.lines.length}{' '}
            {demand.imported.lines.length === 1 ? 'line' : 'lines'}
          </li>
        )}
      </ul>
    </Panel>
  )
}

/* --------------------------------------------------- steps 3 to 11 */

function Derived({
  demand,
  view,
  step,
  onChange,
  decide,
  estate,
  onWithdraw,
}: {
  demand: RaisedDemand
  view: ViewState
  step: number
  onChange: (next: ViewState) => void
  decide: ReturnType<typeof useSession>['decide']
  estate: ReturnType<typeof useSession>['estate']
  onWithdraw: () => void
}) {
  const period = CURRENT_PERIOD
  const rows = estate.derivedRequirements(demand.id, period)
  const taken = estate.takenFor(demand.id)

  if (step === 3) return <PilesStep rows={rows} demand={demand} onNext={() => onChange({ ...view, step: 4 })} />

  if (step === 4) {
    return (
      <DecideStep
        demand={demand}
        rows={rows}
        taken={taken}
        estate={estate}
        period={period}
        decide={decide}
        onNext={() => onChange({ ...view, step: 5 })}
      />
    )
  }

  if (taken.length === 0) {
    return (
      <Panel title={STEPS[step - 1]!.label} lead="Nothing has been taken into this report yet.">
        <p className="change__note">
          Every answer from here on is counted over the rows you decided to take. None has been taken, so there is
          nothing for this step to be about — which is an empty state rather than a blank one, and it is the honest
          shape of the question.
        </p>
        <button className="button" type="button" onClick={() => onChange({ ...view, step: 4 })}>
          Back to deciding the rows
        </button>
      </Panel>
    )
  }

  if (step === 5) return <ConflictStep demand={demand} estate={estate} period={period} />
  if (step === 6) return <AvailabilityStep demand={demand} estate={estate} period={period} />
  if (step === 7) return <GapStep demand={demand} estate={estate} period={period} view={view} onChange={onChange} />
  if (step === 8) return <ControlStep demand={demand} estate={estate} period={period} />
  if (step === 9) return <BuildStep demand={demand} estate={estate} period={period} />
  if (step === 10) return <ApprovalStep demand={demand} estate={estate} period={period} />

  return <ExistsStep demand={demand} estate={estate} view={view} onChange={onChange} onWithdraw={onWithdraw} />
}

/* -------------------------------------------------- step 3 · the piles */

function PilesStep({
  rows,
  demand,
  onNext,
}: {
  rows: ReturnType<ReturnType<typeof useSession>['estate']['derivedRequirements']>
  demand: RaisedDemand
  onNext: () => void
}) {
  const piles: RequirementPile[] = ['new-term', 'needs-derivation', 'term-exists']
  /* Counted once, so the sentence below cannot say one number and list another. */
  const residue = demand.imported === null ? [] : matchAList(demand.imported.lines).unrecognised

  return (
    <>
      <Panel
        title="What the agent makes of it"
        lead="Three piles, and the distance between them is the distance between an afternoon and half a year. Every row says which of your inputs put it there and what can be cited for it."
        place="new-use-case:derive"
      >
        {rows.length === 0 ? (
          <p className="change__note" data-testid="nothing-derived">
            Nothing was derived. The articles you selected settle no term this estate holds, and your description names
            nothing it can match — which is an answer rather than a failure: what you are asking for may genuinely not
            exist here. Go back and select an article, follow an existing report, or name the data in words the lexicon
            would recognise.
          </p>
        ) : (
          <div className="change__piles" data-testid="piles">
            {piles.map((pile) => {
              const here = rows.filter((row) => row.pile === pile)

              return (
                <section className="change__pile" key={pile} data-testid={`pile-${pile}`}>
                  <h3 className="change__pile-name">
                    {PILE_LABELS[pile]}
                    <span className="change__pile-count">{here.length}</span>
                  </h3>
                  <p className="change__note">{PILE_MEANS[pile]}</p>
                  <ul className="change__pile-list">
                    {here.map((row) => (
                      <li key={row.id}>
                        {row.attributeName}
                        <span className="table__sub">{ORIGIN_LABELS[row.from]}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}

        {/*
          THE RESIDUE, NAMED RATHER THAN COUNTED.

          It used to be a fraction of however many rows somebody said their file
          had. Now every line is matched and the ones that name nothing here are
          printed as they were written — which is the whole of what mode B
          produces that nothing else does. That is the second kind of not having
          something and the more expensive one: not that the datum is missing,
          but that nobody can tell whether it is, because the row is a phrase in
          a column with no definition behind it.
        */}
        {residue.length > 0 && (
          <p className="change__warning" data-testid="import-residue">
            <strong>Your list · </strong>
            {residue.length} of {demand.imported!.lines.length}{' '}
            {demand.imported!.lines.length === 1 ? 'line' : 'lines'} {residue.length === 1 ? 'names' : 'name'} nothing
            here — {residue.map((line) => `“${line}”`).join(' · ')}. Each is a phrase in a column with no definition
            behind it, so nobody can tell whether the datum is missing or merely unnamed.
          </p>
        )}
      </Panel>

      <div className="change__actions">
        <button className="button" type="button" onClick={onNext} disabled={rows.length === 0}>
          Decide them, row by row
        </button>
      </div>
    </>
  )
}

/* ------------------------------------------------- step 4 · deciding */

function DecideStep({
  demand,
  rows,
  taken,
  estate,
  period,
  decide,
  onNext,
}: {
  demand: RaisedDemand
  rows: ReturnType<ReturnType<typeof useSession>['estate']['derivedRequirements']>
  taken: string[]
  estate: ReturnType<typeof useSession>['estate']
  period: Period
  decide: ReturnType<typeof useSession>['decide']
  onNext: () => void
}) {
  const { raiseDemand } = useSession()
  const [adding, setAdding] = useState('')

  const proposed = rows.filter((row) => row.from !== 'added-by-hand').length
  const byHand = rows.filter((row) => row.from === 'added-by-hand').length

  const candidates = attributes
    .filter((attribute) => !rows.some((row) => row.attributeId === attribute.id))
    .slice(0, 400)

  return (
    <>
      <Panel
        title="Row by row"
        lead="Take it, take it on different terms, or turn it down with a reason. Nothing is taken by default: a report whose requirements nobody agreed to is exactly the situation this environment exists to argue against."
      >
        <p className="change__note" data-testid="decide-counts">
          <strong>{taken.length} taken</strong> · {proposed} proposed by the agent · {byHand} written by you. The two
          are counted apart everywhere, because a screen may not claim an agent produced a line a person wrote.
        </p>

        <div className="change__add">
          <select className="arch__select" value={adding} onChange={(event) => setAdding(event.target.value)}>
            <option value="">Add a requirement yourself…</option>
            {candidates.map((attribute) => (
              <option value={attribute.id} key={attribute.id}>
                {attribute.name}
              </option>
            ))}
          </select>
          <button
            className="button button--quiet"
            type="button"
            disabled={adding === ''}
            onClick={() => {
              raiseDemand({ ...demand, added: [...demand.added, adding] })
              setAdding('')
            }}
          >
            Add it
          </button>
        </div>

        {rows.map((row) => (
          <ProposalCard
            key={row.id}
            proposal={estate.requirementProposalById(row.id, period)!}
            decision={estate.decisionFor(row.id)}
            period={period}
            onDecide={(action, detail) => decide(estate.requirementProposalById(row.id, period)!, action, detail, period)}
          />
        ))}
      </Panel>

      <div className="change__actions">
        <button className="button" type="button" onClick={onNext} disabled={taken.length === 0}>
          What this does to the rest of the estate
        </button>
        {taken.length === 0 && (
          <span className="change__hint">Take at least one row — nothing downstream has anything to be about yet.</span>
        )}
      </div>
    </>
  )
}

/* ---------------------------------------------- step 5 · the conflict */

function ConflictStep({
  demand,
  estate,
  period,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  period: Period
}) {
  const conflicts = estate.demandConflicts(demand.id, period)

  return (
    <Panel
      title="What this does to meanings other reports apply"
      lead="Asked the moment a row is taken, not after something has been built on it. This is the answer that today arrives when two returns disagree in production."
      place="new-use-case:conflict"
    >
      {conflicts.length === 0 ? (
        <p className="change__note" data-testid="no-conflict">
          <strong>Nothing new.</strong> Every term this report asks for, it asks for on a reading the bank already
          holds — because you either inherited a report's definitions or selected articles that restate the lexicon.
          That is not luck; it is what inheriting a basis is for, and it is the difference between a report that costs a
          data set and one that costs a reconciliation.
        </p>
      ) : (
        conflicts.map((conflict) => (
          <section className="change__conflict" key={conflict.termId} data-testid={`conflict-${conflict.termId}`}>
            <p className="change__conflict-says">{conflict.says}</p>
            <p className="change__note">
              You selected <strong>{conflict.appliesFrom}</strong>, which {conflict.applies.toLowerCase()}. As at{' '}
              {periodLabel(period)} the bank already holds {conflict.existing.length}{' '}
              {conflict.existing.length === 1 ? 'reading' : 'readings'} of this term, and from{' '}
              {periodLabel(conflict.since)} — the first period this report is asked to serve — there is one more.
            </p>

            <table className="minitable" aria-label={`Readings of ${conflict.termName} in force`}>
              <thead>
                <tr>
                  <th scope="col">Whose reading</th>
                  <th scope="col">What it says</th>
                  <th scope="col">Since</th>
                </tr>
              </thead>
              <tbody>
                {conflict.existing.map((reading) => (
                  <tr key={reading.holder}>
                    <td>{reading.holder}</td>
                    <td className="table__prose">{reading.definition}</td>
                    <td>{reading.since === null ? 'before this record opens' : periodLabel(reading.since)}</td>
                  </tr>
                ))}
                <tr className="table__row--on">
                  <td>
                    <strong>{demand.name}</strong>
                  </td>
                  <td className="table__prose">{conflict.applies}</td>
                  <td>{periodLabel(conflict.since)}</td>
                </tr>
              </tbody>
            </table>

            <h3 className="change__subheading">
              {conflict.breaks.length} {conflict.breaks.length === 1 ? 'report stops' : 'reports stop'} reconciling with
              this one
            </h3>
            <ul className="change__breaks" data-testid={`breaks-${conflict.termId}`}>
              {conflict.breaks.map((row) => (
                <li key={row.useCaseId}>
                  <strong>{row.useCaseName}</strong>
                  {row.alreadyDiverging && <span className="tag tag--warn">already in a break</span>}
                  <span className="change__basis-where">{row.says}</span>
                </li>
              ))}
            </ul>

            <p className="change__note">
              Whether this is the same concept as the readings above is a decision for a person, and it goes to the
              lexicon owner at step 10. The environment can say that the readings differ and since when. It cannot say
              they are the same thing, and an agent that claimed to would be the most expensive kind of wrong here.
            </p>
            {/*
              WHY THE LEXICON STILL COUNTS THREE.

              The drawer for this term, one block away, says there are three
              definitions on it — and it is right. Yours is requested and not
              agreed, which is exactly what step 10 is about: nothing here
              resolves on the click that raised it. Saying so is what keeps the
              two screens from looking as though they disagree, when what they
              are actually doing is distinguishing a reading somebody has asked
              for from a reading the bank applies.
            */}
            <p className="change__note" data-testid="conflict-not-yet-in-force">
              The lexicon still counts {conflict.existing.length} readings of {conflict.termName.toLowerCase()}, and
              that is not a disagreement with the sentence above it. Yours is <strong>requested</strong>: it is what
              this report would apply from {periodLabel(conflict.since)}, and it becomes the{' '}
              {conflict.ordinal === 4 ? 'fourth' : `${conflict.ordinal}th`} the bank actually holds only when somebody
              on that desk agrees it is a different concept rather than the same one worded differently.
            </p>
          </section>
        ))
      )}
    </Panel>
  )
}

/* ------------------------------------------ step 6 · the seven degrees */

function AvailabilityStep({
  demand,
  estate,
  period,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  period: Period
}) {
  const answer = estate.demandAvailability(demand.id, period)

  return (
    <Panel
      title="How much of this the bank already has"
      lead="Seven degrees, never a yes or a no, and the portfolio picture before any zoom into a row. This is the question that costs six weeks today, which is why it does not get asked."
      place="new-use-case:availability"
    >
      <p className="change__headline" data-testid="portfolio-picture">
        {answer.says}
      </p>

      <table className="minitable" aria-label="The seven-degree answer per requirement">
        <thead>
          <tr>
            <th scope="col">Requirement</th>
            <th scope="col">Answer</th>
            <th scope="col">What settled it</th>
          </tr>
        </thead>
        <tbody>
          {answer.rows.map((row) => (
            <tr key={row.attributeId} data-testid={`degree-${row.attributeId}`}>
              <td>{row.attributeName}</td>
              <td>{row.degreeLabel}</td>
              <td className="table__prose">
                {row.basis.weakest === null
                  ? `Nothing was delivering for it as at ${periodLabel(CURRENT_PERIOD)}.`
                  : `${row.basis.weakest.entityName} at ${Math.round(row.basis.weakest.fraction * 100)}% — the weakest entity in scope decides, not the average.`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

/* -------------------------------------------------- step 7 · the gaps */

function GapStep({
  demand,
  estate,
  period,
  view,
  onChange,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  period: Period
  view: ViewState
  onChange: (next: ViewState) => void
}) {
  const gaps = estate.demandGaps(demand.id, period)

  return (
    <Panel
      title="What would have to be sourced"
      lead="A gap is a row nothing arrives for. Each one gets a proposed register, the competing claims where there are any, and a draft change to the delivery agreement — none of which the environment may sign."
      place="new-use-case:gaps"
    >
      {gaps.length === 0 ? (
        <p className="change__note" data-testid="no-gaps">
          <strong>No gaps.</strong> Every row you took already arrives from somewhere as at {periodLabel(period)}. That
          is the cheap end of this: what remains is a decision or a data set, not a delivery agreement.
        </p>
      ) : (
        gaps.map((gap) => (
          <section className="change__gap" key={gap.attributeId} data-testid={`gap-${gap.attributeId}`}>
            <h3 className="change__subheading">{gap.attributeName}</h3>
            <p className="change__note">{gap.because}</p>
            <p className="change__draft">
              <strong>Draft change · </strong>
              {gap.draftChange}
            </p>
            {gap.contested.length > 0 && (
              <ul className="change__breaks">
                {gap.contested.map((claim) => (
                  <li key={claim.source.id}>
                    <strong>{claim.source.name}</strong>
                    <span className="change__basis-where">{claim.claim}</span>
                  </li>
                ))}
              </ul>
            )}
            <button
              className="button button--quiet"
              type="button"
              onClick={() => onChange({ ...view, destination: 'sourcing', do: undefined, tab: 'sources', selected: null, query: '' })}
            >
              Open Sourcing
            </button>
          </section>
        ))
      )}
    </Panel>
  )
}

/* ----------------------------------------------- step 8 · the controls */

function ControlStep({
  demand,
  estate,
  period,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  period: Period
}) {
  const rows = estate.demandControls(demand.id, period)
  const critical = rows.filter((row) => row.cde)

  return (
    <Panel
      title="What is critical, and what follows from it"
      lead="A critical element feeding a report inherits that report's control regime and its attestation cycle. In draft — the control owner decides, at step 10."
      place="new-use-case:controls"
    >
      <p className="change__headline">
        {critical.length} of {rows.length} rows are critical data elements.
      </p>
      <table className="minitable" aria-label="Criticality and the regime that follows">
        <thead>
          <tr>
            <th scope="col">Requirement</th>
            <th scope="col">Critical</th>
            <th scope="col">Regime</th>
            <th scope="col" className="table__num">
              Checks today
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.attributeId} data-testid={`control-${row.attributeId}`}>
              <td>{row.attributeName}</td>
              <td>
                {row.cde ? <span className="tag tag--warn">Critical</span> : <span className="table__none">—</span>}
              </td>
              <td className="table__prose">{row.regime}</td>
              <td className="table__num">
                {row.rules.length === 0 ? <span className="table__none">none</span> : row.rules.length}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

/* -------------------------------------------------- step 9 · the build */

function BuildStep({
  demand,
  estate,
  period,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  period: Period
}) {
  const build = estate.demandBuild(demand.id, period)

  return (
    <Panel
      title="Where it would land"
      lead="Which data products already hold what you asked for, and what would be built on top of them for you."
      place="new-use-case:build"
    >
      <p className="change__headline">{build.dataSetName}</p>
      <ul className="change__breaks" data-testid="build-products">
        {build.products.map((product) => (
          <li key={product.id}>
            <strong>{product.name}</strong>
            <span className="change__basis-where">
              {product.attributeIds.length} of your rows already land here, rebuilt every month.
            </span>
          </li>
        ))}
      </ul>
      {build.notModelled.length > 0 && (
        <p className="change__warning" data-testid="not-modelled">
          <strong>{build.notModelled.length} rows no data product holds.</strong> They arrive, or they do not, and
          either way nothing rebuilds them into anything — so this part of the report is a build rather than a data set
          drawn from one.
        </p>
      )}
    </Panel>
  )
}

/* ----------------------------------------------- step 10 · the handover */

function ApprovalStep({
  demand,
  estate,
  period,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  period: Period
}) {
  const approvals = estate.demandApprovals(demand.id, period)

  return (
    <Panel
      title="Whose desk this is on now"
      lead="You ask, and you wait. Nothing on this screen resolves, and that is the point of it: the handover is where the lead time actually is, and an intake that skipped it would be demonstrating something that is not true."
      place="new-use-case:handover"
    >
      <Queue
        entries={approvals}
        period={period}
        empty={
          <>
            Nothing is waiting on anybody. Every term this report asks for was already agreed, everything it needs
            already arrives, and nothing critical is uncovered — which does happen, and is what a report built entirely
            out of what the bank already has looks like.
          </>
        }
      />
      <p className="change__note">
        Changing role is possible in a real workflow and would be visible here. Skipping the wait is not: an approval
        that came back on the click that raised it would have deleted the only honest answer this environment has to how
        much of this is really automated.
      </p>
    </Panel>
  )
}

/* ------------------------------------------- step 11 · it exists now */

function ExistsStep({
  demand,
  estate,
  view,
  onChange,
  onWithdraw,
}: {
  demand: RaisedDemand
  estate: ReturnType<typeof useSession>['estate']
  view: ViewState
  onChange: (next: ViewState) => void
  onWithdraw: () => void
}) {
  const consumers = estate.consumers(CURRENT_PERIOD)
  const taken = estate.takenFor(demand.id)

  return (
    <>
      <Panel
        title="It exists"
        lead="Not a summary of what would happen. The report is in the estate, every count includes it, and nothing anywhere can tell it apart from the ten that shipped except the label saying you raised it."
      >
        <ul className="handover__list" data-testid="exists-facts">
          <li>
            <strong>In the consumer list</strong> — {consumers.length} consumers as at {periodLabel(CURRENT_PERIOD)},
            counting yours. It carries a provenance tier like every other one, and its tier is <em>assumed</em>, because
            it is the least established thing on the screen.
          </li>
          <li>
            <strong>In the requirement total</strong> — {estate.requirementTotal(CURRENT_PERIOD)} requirements raised as at{' '}
            {periodLabel(CURRENT_PERIOD)}, {taken.length} of them yours.
          </li>
          <li>
            <strong>In the shared-attribute analysis</strong> — every row you took now shows your report in the
            consumers asking for that datum, which is the estate's own finding applied to you: you have asked for things
            other people had already asked for.
          </li>
          <li>
            <strong>In the chain</strong> — it is an anchor in the lineage view like any other report.
          </li>
          <li>
            <strong>In what you decided</strong> — every accept, adjustment and rejection you took is in your session
            and exports with it.
          </li>
        </ul>

        <div className="change__chips">
          <button
            className="button"
            type="button"
            onClick={() => onChange({ ...view, destination: 'requirements', do: undefined, selected: null, query: demand.name })}
          >
            Find it in Requirements
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={() => onChange({ ...view, destination: 'sourcing', do: undefined, tab: 'sources', selected: null, query: '' })}
          >
            Find its sourcing
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={() => onChange({ ...view, destination: 'quality', do: undefined, tab: 'lineage', node: `use-case:${demand.id}`, selected: null })}
          >
            Walk its chain
          </button>
        </div>
      </Panel>

      <Panel
        title="Or take it back"
        lead="Withdrawing removes the report and every decision you took on its rows, and every figure returns to where it was. A report you cannot withdraw is a report you were never really free to raise."
      >
        <button className="button button--quiet" type="button" onClick={onWithdraw}>
          Withdraw this report
        </button>
      </Panel>
    </>
  )
}

/* --------------------------------------------------------- the furniture */

/**
 * WHAT AN AGENT ON THIS FLOW READS, AND — ONLY WHERE THERE IS ONE — WHAT OF IT
 * IS NOT THERE YET.
 *
 * The second clause was unguarded, and printed *— of which 0 do not exist
 * today* on any panel whose agent happens to read only registers that already
 * exist. Four of the capabilities this flow stands on are in that position. A
 * clause that subtracts nothing, about a set with nothing in it, on the screen
 * whose whole subject is what this programme would have to build.
 *
 * It is a function rather than three lines of JSX because the rule is worth
 * testing and a rule inside a panel that only draws once a demand has been
 * raised and derived is a rule nothing can reach. Here it is asked of every
 * capability the flow declares.
 */
export function readsLine(capability: Capability): string {
  const missing = capability.reads.filter((id) => registerById(id).status === 'to-build').length
  const reads = `Reads ${capability.reads.map((id) => registerById(id).name).join(' · ')}`

  return missing === 0 ? `${reads}.` : `${reads} — of which ${missing} do not exist today.`
}

function Panel({
  title,
  lead,
  place,
  children,
}: {
  title: string
  lead: string
  /** The touchpoint this panel stands on, where it stands on one. */
  place?: string
  children: ReactNode
}) {
  const capability = place === undefined ? null : capabilityAt(touchpoints, place)

  return (
    <section className="change__panel">
      <h2 className="change__panel-title">{title}</h2>
      <p className="change__lead">{lead}</p>
      {children}
      {capability !== null && (
        <p className="callout__requires">
          Requires · <AgentName capabilityId={capability.id} />
          {capability.status === 'to-build' && <ToBuild />}
          <span className="change__reads">{readsLine(capability)}</span>
        </p>
      )}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="change__field">
      <span className="change__field-label">{label}</span>
      {children}
    </label>
  )
}
