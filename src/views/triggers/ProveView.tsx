import type { ViewState, ProvePath } from '../../routes'
import { periodAsked, PROVE_PATHS } from '../../routes'
import { AskedPeriod } from '../../ui/AskedPeriod'
import { touchpoints } from './proveTouchpoints'
import { attributes } from '../../model/attributes'
import { controlsAsAt } from '../../model/controls'
import { lineageNodeId } from '../../model/nodeIds'
import { periodLabel, periods, periodIndex } from '../../model/periods'
import { Queue } from '../../ui/Queue'
import { useSession } from '../../ui/SessionContext'
import { capabilityAt, ToBuild} from '../../ui/ObjectDrawer'
import { AgentName } from '../../ui/icons'
import { asAtFilenameOf, toCsv } from '../../ui/csv'
import { Export } from '../../ui/Export'
import { typed } from '../../ui/workbook'
import type { Difference, Origin, PackAssembly, Reproduction } from '../../derive/prove'

export { touchpoints } from './proveTouchpoints'

/**
 * SHOW IT, AND SHOW THAT IT HOLDS.
 *
 * Four paths, and they are the four questions an estate is finally judged on
 * rather than four views of one. Where did this come from. Show me the evidence
 * behind this control. What is nothing watching at all. And — the one this
 * whole environment is finally judged on — reproduce what you reported two
 * years ago and explain the difference.
 *
 * **The markers on this screen are dense, and that is the honest picture rather
 * than a failure.** Three of the four cannot be answered today at all: the
 * chain is walkable only by somebody who can read a graph, the pack is
 * assembled by hand or not at all, and reproducing a close needs a snapshot of
 * it that nobody has ever taken. The fourth, coverage, is set arithmetic over
 * registers the bank already has — the cheapest real win in the catalogue. The
 * contrast between them is what this screen is for.
 *
 * **What reproduce does not do is stated as plainly as what it does.** There is
 * no snapshot store, so nothing anywhere holds the figure as it stood at a
 * close. This screen therefore names every reason the figure would come out
 * differently, each evidenced from the record, and says out loud that the
 * arithmetic itself would need something nobody has built. Two numbers side by
 * side would mean inventing the one on the left, which is the behaviour this
 * environment exists to argue against.
 */

const PATH_LABELS: Record<ProvePath, string> = {
  origin: 'Show the origin',
  pack: 'Assemble an evidence pack',
  coverage: 'Coverage',
  reproduce: 'Reproduce and compare',
}

/** How many figures, controls or differences to put on the screen at once. */
const SHOWN = 12

/**
 * An artefact as a file, without an object URL to create and forget to revoke.
 *
 * Plain text rather than CSV, and deliberately: these two are documents
 * somebody files and reads two years later, not columns somebody sorts. What
 * they share with every table export is the *name* — see `asAtFilenameOf` —
 * because a download folder holding two naming conventions is two products'
 * worth of habits.
 */
function download(text: string): string {
  return `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`
}

export function ProveView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const path = (PROVE_PATHS.includes(view.path as ProvePath) ? view.path : 'origin') as ProvePath

  return (
    <section className="change" data-testid="prove-view">
      <header className="change__head">
        <h1 className="list__title">Prove it</h1>
        {/*
          Prove is always asked *as at* a moment — which definition held, what
          the control found, whether a close from two years ago recomputes — so
          the month is part of the question rather than a setting on the page.
        */}
        <AskedPeriod view={view} onChange={onChange} label="As at" />
        <hr className="list__rule" />
        <p className="list__caption">
          Four questions an estate is judged on, and three of them cannot be answered in this bank today. Where a figure
          came from. What the evidence behind a control actually is. What nothing is watching. And whether a close from
          two years ago can be recomputed and explained — which is the one model validation asks for.
        </p>
      </header>

      <div className="change__chips" data-testid="prove-paths">
        {PROVE_PATHS.map((candidate) => (
          <button
            className="button button--quiet"
            type="button"
            key={candidate}
            aria-pressed={candidate === path}
            onClick={() => onChange({ ...view, path: candidate, selected: null })}
          >
            {PATH_LABELS[candidate]}
          </button>
        ))}
      </div>

      {path === 'origin' && <Origin view={view} onChange={onChange} />}
      {path === 'pack' && <Pack view={view} onChange={onChange} />}
      {path === 'coverage' && <Coverage view={view} onChange={onChange} />}
      {path === 'reproduce' && <Reproduce view={view} onChange={onChange} />}
    </section>
  )
}

/* ============================================================ 1 · the origin */

function Origin({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()

  const critical = attributes.filter((attribute) => attribute.cde).slice(0, SHOWN)
  const nodeId = view.selected ?? null
  const chain = nodeId === null ? null : estate.originOf(nodeId, period)

  return (
    <div className="change__body" data-testid="prove-origin">
      <section className="change__panel">
        <h2 className="change__panel-title">Where did this figure come from?</h2>
        <p className="change__lead">
          Pick a reported figure and the environment walks it back to the register it originated in, across all four
          blocks, with the breaks left in rather than smoothed over. These are the critical elements — the ones somebody
          eventually has to sign for.
        </p>
        <div className="change__chips">
          {critical.map((attribute) => (
            <button
              className="button button--quiet"
              type="button"
              key={attribute.id}
              onClick={() => onChange({ ...view, selected: lineageNodeId('attribute', attribute.id) })}
            >
              {attribute.name}
            </button>
          ))}
        </div>
      </section>

      {chain !== null && (
        <>
          <section className="change__panel">
            <h2 className="change__panel-title">{chain.label}</h2>
            <p className="change__headline">{chain.says}</p>

            <ul className="chain" data-testid="prove-chain">
              {chain.walk.steps.map((step) => (
                <li key={step.node.id} style={{ paddingLeft: `${Math.min(step.depth, 8) * 12}px` }}>
                  <span className="chain__name">{step.node.label}</span>
                  <span className="chain__what">
                    {step.node.sub}
                    {step.via !== null && ` · ${step.via.says}`}
                  </span>
                </li>
              ))}
            </ul>

            {chain.walk.breaks.length > 0 && (
              <>
                <h3 className="change__subheading">Where it cannot be read</h3>
                <ul className="change__breaks">
                  {chain.walk.breaks.map((gap) => (
                    <li key={`${gap.kind}-${gap.nodeId}`}>
                      <strong>{gap.label}</strong> — {gap.says}
                    </li>
                  ))}
                </ul>
              </>
            )}

            <p className="callout__requires">
              Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:origin').id} />
              <ToBuild />
            </p>
            <p className="callout__requires">
              Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:origin-article').id} />
              <ToBuild />
            </p>
          </section>

          <section className="change__panel">
            <h2 className="change__panel-title">And as something you can file</h2>
            <p className="change__lead">
              Plain text, because an artefact whose whole purpose is to be forwarded and read by somebody two years
              later should not need this environment to open it.
            </p>
            <a
              className="button"
              download={asAtFilenameOf(`Origin of ${chain.nodeId.replace(':', ' ')}`, period, 'txt')}
              href={download(estate.originArtefact(chain))}
            >
              Export it
            </a>
            {/*
              And as a workbook, because the two are for different people. The
              filed text is for whoever reads it two years later with nothing
              installed; the workbook is for the person who has to check the
              chain step by step this afternoon, and a chain in rows is a chain
              you can sort, filter and paste beside another one.
            */}
            <Export
              build={() => toCsv(chainRows(chain))}
              sheets={() => [
                {
                  name: 'The chain back to the source',
                  columns: CHAIN_COLUMNS,
                  rows: chainRows(chain)
                    .slice(1)
                    .map((row) => row.map(typed)),
                  emptyBecause: 'The chain reaches nothing from here at this month.',
                },
              ]}
              what={`Origin of ${chain.nodeId.replace(':', ' ')}`}
              question="Where did this figure come from, and what happened to it on the way?"
              period={period}
              rows={chain.walk.steps.length}
              label={`Export ${chain.walk.steps.length} ${chain.walk.steps.length === 1 ? 'step' : 'steps'} as CSV`}
            />
            <details className="findings">
              <summary className="findings__summary">What would be exported</summary>
              <pre className="artefact" data-testid="prove-artefact">
                {estate.originArtefact(chain)}
              </pre>
            </details>
          </section>
        </>
      )}
    </div>
  )
}

/* =============================================================== 2 · the pack */

function Pack({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()

  const standing = controlsAsAt(period)
  const assembly = view.selected === null ? null : estate.packAssembly(view.selected, period)

  return (
    <div className="change__body" data-testid="prove-pack">
      <section className="change__panel">
        <h2 className="change__panel-title">Show me the evidence behind this control</h2>
        <p className="change__lead">
          {standing.length} controls stood over this estate as at {periodLabel(period)}. Everything a pack contains
          is already here — the runs, what they read, what they found, the role that has to sign. What does not exist is
          anybody putting it together, which is why most of the {periods.length} closes in this record have nothing
          behind them at all.
        </p>
        <div className="change__chips">
          {standing.slice(0, SHOWN).map((control) => (
            <button
              className="button button--quiet"
              type="button"
              key={control.id}
              onClick={() => onChange({ ...view, selected: control.id })}
            >
              {estate.controlName(control.id)}
            </button>
          ))}
        </div>
      </section>

      {assembly !== null && (
        <>
          <section className="change__panel">
            <h2 className="change__panel-title">{assembly.controlName}</h2>
            <p className="change__headline" data-testid="prove-pack-says">
              {assembly.says}
            </p>
            <p className="change__note" data-testid="prove-runs">
              {assembly.runs.length} runs under it in {periodLabel(assembly.period)} — {assembly.passed} passed,{' '}
              {assembly.deviated} deviated, {assembly.notRun} could not run.
            </p>
            {/*
              THE BOUNDARY, WITHOUT ASSERTING A FACT THE PANEL ABOVE CONTRADICTS.

              This opened *The pack is assembled and it is not signed*, three
              lines under a sentence reading *A pack was assembled for Jun 2026
              … It was complete on day 18 and signed on day 23* — and beside a
              queue row headed *Signed on working day 23*. Two packs are in
              play, the one the record holds and the one this screen assembles,
              and nothing said which was which; what a reader met was the same
              screen saying signed and not signed within one panel.

              The point of the line was never the signature state. It is where
              this environment stops, which is true of every pack it will ever
              draw, so it says that and nothing about whether anybody has
              signed anything.
            */}
            <p className="change__lead" data-testid="prove-signoff">
              Signing it is {assembly.signedOffBy}'s, and nothing here can do that on their behalf — which is the whole
              reason a pack is worth anything.
            </p>
            <p className="callout__requires">
              Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:pack').id} />
              <ToBuild />
            </p>
            <p className="callout__requires">
              Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:pack-store').id} />
              <ToBuild />
            </p>
          </section>

          {/*
            A pack is not evidence until somebody signs it, and nothing here can
            sign on their behalf. So the path ends where every other path in this
            environment ends: on a named desk, with the wait stated rather than
            skipped.
          */}
          <section className="change__panel" data-testid="prove-queue">
            <h2 className="change__panel-title">And then it waits</h2>
            <Queue
              period={assembly.period}
              entries={[
                {
                  id: `signature:${assembly.controlId}:${assembly.period}`,
                  what: `Sign the evidence pack behind ${assembly.controlName} for ${periodLabel(assembly.period)}`,
                  waitingOn: assembly.signedOffBy,
                  status: assembly.assembled === null ? ('requested' as const) : ('approved' as const),
                  /*
                    The close it is a pack for. A signature is asked for at the
                    month the evidence covers, so that is the month it starts
                    waiting from — anything else would date the wait from when
                    somebody happened to open this screen.
                  */
                  raisedAt: assembly.period,
                  blocking: `Every attestation resting on ${assembly.controlName} for ${periodLabel(assembly.period)}. Until it is signed the control has run and cannot be shown to have run, which to a supervisor is the same as not having run.`,
                  says:
                    assembly.assembled === null
                      ? `Assembling it is ${assembly.cost === null ? 'not possible — nothing ran under it this month' : `${assembly.cost.gatherDays} working days of gathering`}, and then it sits for ${assembly.cost?.signOffDays ?? 0} more waiting for a signature. The agent assembles and never signs.`
                      : `Signed on working day ${assembly.assembled.signedOffOnDay} after the close, ${assembly.assembled.signedOffOnDay - assembly.assembled.assembledOnDay} days after the pack was complete.`,
                },
              ]}
              empty="Nothing to sign."
            />
          </section>

          <section className="change__panel">
            <h2 className="change__panel-title">The pack itself</h2>
            <a
              className="button"
              download={asAtFilenameOf(`Evidence pack ${assembly.controlName}`, assembly.period, 'txt')}
              href={download(estate.packArtefact(assembly))}
            >
              Export it
            </a>
            {/*
              The same pack as a workbook. A supervisor asks what ran and what
              it found, and the answer is a table of runs — which in a file
              somebody can filter is a different thing from the same table
              inside a paragraph.
            */}
            <Export
              build={() => toCsv(packRows(assembly))}
              sheets={() => [
                {
                  name: 'What ran under this control',
                  columns: PACK_COLUMNS,
                  rows: packRows(assembly)
                    .slice(1)
                    .map((row) => row.map(typed)),
                  emptyBecause:
                    'Nothing ran under this control at that close, which is why there is no pack to assemble rather than a pack that is empty.',
                },
              ]}
              what={`Evidence pack ${assembly.controlName}`}
              question="What stands behind this control, what did it find, and who signs it off?"
              period={assembly.period}
              rows={assembly.runs.length}
              label={`Export ${assembly.runs.length} ${assembly.runs.length === 1 ? 'run' : 'runs'} as CSV`}
            />
            <details className="findings">
              <summary className="findings__summary">What would be exported</summary>
              <pre className="artefact" data-testid="prove-artefact">
                {estate.packArtefact(assembly)}
              </pre>
            </details>
          </section>
        </>
      )}
    </div>
  )
}

/* ============================================================= 3 · coverage */

function Coverage({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()

  const summary = estate.coverageOfControlsAsAt(period)
  const uncovered = estate.uncoveredAsAt(period)
  const priority = estate.controlPriorityAsAt(period)

  return (
    <div className="change__body" data-testid="prove-coverage">
      <section className="change__panel">
        <h2 className="change__panel-title">What is nothing watching?</h2>
        <p className="change__headline">
          <span data-testid="prove-uncovered">{summary.uncovered}</span> of {summary.criticalElements} critical elements
          have no control standing over them as at {periodLabel(period)}. {summary.stacked} have two or more, which
          is the same evidence assembled twice by two signatories.
        </p>
        <p className="change__lead">
          A priority list rather than a feeling, and the one judgement in the order is stated rather than scored: an
          element nothing is watching comes before an element two frameworks are both watching, because the first is a
          risk and the second is a cost. Inside each group the order is how many consumers asked for the datum —
          counted, not weighted.
        </p>
        <p className="callout__requires">
          Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:coverage').id} />
          <ToBuild />
        </p>
      </section>

      <section className="change__panel">
        <h2 className="change__panel-title">Nothing stands over these</h2>
        <ul className="change__breaks">
          {uncovered.map((element) => (
            <li key={element.attributeId} data-testid={`uncovered-${element.attributeId}`}>
              <button
                className="table__name"
                type="button"
                onClick={() =>
                  onChange({ ...view, path: 'origin', selected: lineageNodeId('attribute', element.attributeId) })
                }
              >
                {element.name}
              </button>
              <span className="change__basis-where">
                {element.says} {element.whatItWouldTake}{' '}
                {element.consumers.length === 0
                  ? `No consumer asks for it as at ${periodLabel(period)}.`
                  : `${element.consumers.length} ${element.consumers.length === 1 ? 'consumer asks' : 'consumers ask'} for it.`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="change__panel">
        <h2 className="change__panel-title">And the order to take them in</h2>
        <table className="minitable">
          <thead>
            <tr>
              <th scope="col">Element</th>
              <th scope="col">What is wrong</th>
              <th scope="col" className="table__num">Consumers exposed</th>
            </tr>
          </thead>
          <tbody>
            {priority.slice(0, SHOWN).map((row) => (
              <tr key={`${row.kind}-${row.attributeId}`}>
                <td>{row.name}</td>
                <td>
                  <span className="table__sub">{row.says}</span>
                </td>
                <td className="table__num">{row.exposure}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

/* ========================================================== 4 · reproducing */

function Reproduce({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  /* The month is part of what is being asked here, so it is read from the
     question rather than from a frame around it. See `AskedPeriod`. */
  const period = periodAsked(view)
  const { estate } = useSession()

  const consumers = estate.consumers(period)
  const chosen = consumers.find((useCase) => useCase.id === view.selected) ?? null
  const reproduction = chosen === null ? null : estate.reproduce(chosen.id, period)

  return (
    <div className="change__body" data-testid="prove-reproduce">
      <section className="change__panel">
        <h2 className="change__panel-title">Recompute a close, and explain what moved</h2>
        {/*
          WHAT IT DOES, IN A VERB THE PANEL BELOW DOES NOT TAKE BACK.

          This said *the environment recomputes it with the definitions that
          held then*, and the panel immediately under it — *What this can and
          cannot reproduce* — says the figure itself is exactly what is not
          reproduced, because no snapshot of a close is held anywhere. The
          limit was already in the right place; the promise above it was one
          verb too strong, and a reader who takes the first sentence at its
          word arrives at the second one feeling sold something.
        */}
        <p className="change__lead">
          Pick a report and a period — the period switch at the top of the screen walks {periods.length} of them — and
          the environment reads it back against the definitions that held then, and names every reason the answer would
          differ from what was reported at the time. This is the requirement model validation actually has.
        </p>
        <div className="change__chips">
          {consumers.map((useCase) => (
            <button
              className="button button--quiet"
              type="button"
              key={useCase.id}
              onClick={() => onChange({ ...view, selected: useCase.id })}
            >
              {useCase.name}
            </button>
          ))}
        </div>
      </section>

      {/*
        The limit is stated before the answer rather than in a footnote after
        it. A reader who has already looked at a list of differences and then
        finds out what was not compared has been led somewhere; a reader told
        first is being levelled with.
      */}
      <section className="change__panel">
        <h2 className="change__panel-title">What this can and cannot reproduce</h2>
        <p className="change__lead" data-testid="prove-limit">
          {estate.reproduce(chosen?.id ?? consumers[0]!.id, period).reproduces}
        </p>
        <p className="callout__requires" data-testid="prove-limit-requires">
          Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:reproduce').id} />
          <ToBuild />
        </p>
        <p className="callout__requires">
          Requires · <AgentName capabilityId={capabilityAt(touchpoints, 'prove-view:reproduce-trail').id} />
          <ToBuild />
        </p>
      </section>

      {reproduction !== null && (
        <section className="change__panel">
          <h2 className="change__panel-title">
            {reproduction.useCaseName}, as at {periodLabel(period)}
          </h2>

          {reproduction.identical ? (
            <p className="change__headline" data-testid="prove-identical">
              {reproduction.says}
            </p>
          ) : (
            <>
              <p className="change__headline">{reproduction.says}</p>
              {reproduction.differences.map((difference, index) => (
                <div
                  className="change__conflict"
                  key={`${difference.cause}-${difference.what}-${index}`}
                  data-testid={`difference-${index}`}
                >
                  <h3 className="change__subheading">
                    <span className="tag tag--warn">{estate.causeLabel(difference.cause)}</span> {difference.what}
                  </h3>
                  <dl className="proposal__basis">
                    <div className="proposal__basis-line" data-testid="as-reported">
                      <dt>As reported at the time</dt>
                      <dd>{difference.asReported}</dd>
                    </div>
                    <div className="proposal__basis-line" data-testid="as-recomputed">
                      <dt>As it would recompute now</dt>
                      <dd>{difference.asRecomputed}</dd>
                    </div>
                    <div className="proposal__basis-line" data-testid="because">
                      <dt>Why it moved</dt>
                      <dd>
                        {difference.because}{' '}
                        {periodIndex(difference.since) > periodIndex(period) &&
                          `Dated ${periodLabel(difference.since)}, after this close.`}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </>
          )}

          {/*
            THE ONE ARTEFACT WITH TWO FIGURES SIDE BY SIDE.

            As reported and as it would recompute are the whole product of this
            path, and a file carrying only one of them would be the version of
            this screen that invents a number. Where nothing differs the file is
            still offered, because "we reproduced it and it came out the same"
            is the finding a validator most wants in writing.
          */}
          <Export
            build={() => toCsv(differenceRows(reproduction, estate.causeLabel))}
            sheets={() => [
              {
                name: 'What would come out differently',
                columns: DIFFERENCE_COLUMNS,
                rows: differenceRows(reproduction, estate.causeLabel)
                  .slice(1)
                  .map((row) => row.map(typed)),
                emptyBecause: reproduction.says,
              },
            ]}
            what={`Reproducing ${reproduction.useCaseName}`}
            question={`Recompute ${reproduction.useCaseName} as at ${periodLabel(period)} and name every reason it would come out differently.`}
            supplied={() => [
              { what: 'What is being reproduced, and what is not', detail: reproduction.reproduces },
              { what: 'How it came out', detail: reproduction.says },
            ]}
            period={period}
            rows={reproduction.differences.length}
            label={`Export ${reproduction.differences.length} ${
              reproduction.differences.length === 1 ? 'difference' : 'differences'
            } as CSV`}
          />

          <button
            className="button button--quiet"
            type="button"
            onClick={() => onChange({ ...view, selected: null })}
          >
            Another report
          </button>
        </section>
      )}
    </div>
  )
}

/* ============================================ the three artefacts, as rows */

/**
 * A chain as columns.
 *
 * The filed text is for whoever opens it two years later with nothing
 * installed; this is for the person checking it step by step this afternoon,
 * who wants to sort it, filter it and set it beside another one. Same walk,
 * same order, same breaks — read off the same derivation, so the two cannot
 * come to disagree.
 */
const CHAIN_COLUMNS: readonly string[] = ['Step', 'What it is', 'How the chain reached it', 'Where it breaks']

function chainRows(chain: Origin): string[][] {
  return [
    [...CHAIN_COLUMNS],
    ...chain.walk.steps.map((step) => [
      step.node.label,
      step.node.sub,
      step.via === null ? 'The figure itself — the walk starts here.' : step.via.says,
      chain.walk.breaks
        .filter((gap) => gap.nodeId === step.node.id)
        .map((gap) => gap.says)
        .join(' · '),
    ]),
  ]
}

/** The pack as the table a supervisor actually asks for: what ran, and what it found. */
const PACK_COLUMNS: readonly string[] = ['The check', 'At which book', 'Outcome', 'Records read', 'Records deviating']

function packRows(assembly: PackAssembly): string[][] {
  return [
    [...PACK_COLUMNS],
    ...assembly.runs.map((run) => [
      run.ruleId,
      run.entityId,
      run.outcome,
      `${run.recordsChecked}`,
      `${run.recordsDeviating}`,
    ]),
  ]
}

/**
 * The differences, as rows.
 *
 * The one export on this screen with two figures side by side, and it is right
 * that it is: as reported and as it would recompute are the whole product of
 * reproduce-and-compare, and a file with only one of them would be the version
 * of this screen that invents a number.
 */
const DIFFERENCE_COLUMNS: readonly string[] = [
  'What differs',
  'Why it moved',
  'As reported at the time',
  'As it would recompute now',
  'Moved in',
]

function differenceRows(reproduction: Reproduction, causeLabel: (cause: Difference['cause']) => string): string[][] {
  return [
    [...DIFFERENCE_COLUMNS],
    ...reproduction.differences.map((difference) => [
      difference.what,
      `${causeLabel(difference.cause)} — ${difference.because}`,
      difference.asReported,
      difference.asRecomputed,
      difference.since,
    ]),
  ]
}
