import type { ReactNode } from 'react'
import type { Touchpoint } from '../model/types'
import { touchpoints } from './qualityTouchpoints'
import { periodAsked, type ViewState } from '../routes'
import { AskedPeriod } from '../ui/AskedPeriod'
import { CURRENT_PERIOD, periodLabel, periods, recordDateLabel, type Period } from '../model/periods'
import { attributes, attributeById } from '../model/attributes'
import { blockById, tabsFor, defaultTab } from '../model/blocks'
import {
  attributesGuardedAsAt,
  guardsNothingThatArrives,
  ruleById,
  rulesAsAt,
  RULE_CATEGORIES,
  type DQRule,
} from '../model/dqRules'
import { runsIn, type DQRun } from '../model/dqRuns'
import { controlsAsAt, controlsForAttribute, regimeLabel } from '../model/controls'
import { medianDaysToEvidence } from '../model/evidence'
import { entityById } from '../model/entities'
import { useCaseById } from '../model/useCases'
import type { Deviation } from '../derive/quality'
import type { PriorityRow } from '../derive/coverageOfControls'
import { ObjectList } from '../ui/ObjectList'
import { LineageView } from './LineageView'
import { useEstate } from '../ui/SessionContext'

/**
 * CAN WE TRUST IT, AND CAN WE PROVE IT — ASKED THREE TIMES, BECAUSE A RULE, A
 * MONTH AND A CRITICAL ELEMENT ARE THREE DIFFERENT OBJECTS.
 *
 * *What is checked at all* is a catalogue: a sentence, a category, a date it
 * came into force. *What did the checks find this month* is a run against six
 * books, with a volume behind it and consumers downstream of it. *What is
 * nothing watching* is a critical data element and the frameworks that stand
 * over it, or do not. Put in one table those three share four columns out of
 * eleven and each one's finding is buried in the other two.
 *
 * THE BLOCK'S OWN FINDING, STATED ONCE, ON THE TAB A VISITOR LANDS ON.
 *
 * Rules are written where consumers press, where something arrives and where
 * the lexicon has agreed what a datum means. Criticality is on none of those
 * three lists — nothing in this estate connects the critical-element flag to
 * the rule catalogue — so critical elements end up unguarded, and the number
 * that fall out is counted rather than written down. Beside it sits the other
 * half nobody feels until an examiner asks: evidence is assembled by hand, so
 * most of the closes in this record have nothing behind them at all.
 *
 * Both figures come from `derive/coverageOfControls`, which is where the
 * control drawer reads them too. Two counts of one population is the failure
 * this project has already found five times.
 */

/**
 * Two, and both on the answers this screen genuinely cannot give.
 *
 * Everything else here is a register the bank could keep and largely does: the
 * rule catalogue is a document, the runs are a log, the control framework is a
 * framework. Declaring those would pad the one part of the investment case
 * nobody in the room can argue away.
 *
 * What cannot be answered is the movement no rule was ever written for — the
 * check nobody thought to write, which is by construction invisible to a
 * catalogue — and the coverage comparison itself, which is a set difference
 * across three registers that are held apart today by three different people
 * and have never once been read against each other.
 */
export { touchpoints } from './qualityTouchpoints'

const BLOCK = blockById('quality')

function per(count: number, total: number): string {
  return total === 0 ? '0' : (Math.round((count / total) * 1000) / 10).toFixed(1)
}

/** The runs of one rule in one period, gathered once for the whole table. */
function runsByRule(period: Period): Map<string, DQRun[]> {
  const byRule = new Map<string, DQRun[]>()
  for (const run of runsIn(period)) {
    const existing = byRule.get(run.ruleId)
    if (existing) existing.push(run)
    else byRule.set(run.ruleId, [run])
  }
  return byRule
}

/** What this month's runs of a rule came to, in a phrase rather than four columns. */
function outcomeLabel(runs: DQRun[]): ReactNode {
  if (runs.length === 0) return <span className="table__none">nothing ran</span>

  const deviated = runs.filter((run) => run.outcome === 'deviated').length
  const notRun = runs.filter((run) => run.outcome === 'not-run').length

  if (notRun === runs.length) return <span className="tag tag--warn">never had anything to read</span>
  if (deviated === 0) return <span className="tag tag--good">passed at all {runs.length}</span>

  return (
    <span className="tag tag--bad">
      deviated at {deviated} of {runs.length}
    </span>
  )
}

function matchesRule(rule: DQRule, query: string): boolean {
  return (
    rule.checks.toLowerCase().includes(query) ||
    rule.category.includes(query) ||
    attributeById(rule.attributeId).name.toLowerCase().includes(query)
  )
}

export function QualityView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const tab = view.tab ?? defaultTab('quality')
  const query = view.query.trim().toLowerCase()

  /* Changing tab drops the selection, as it does in the other two tabbed
     blocks: a rule picked on one tab is not a row on the next, and carrying the
     id across would leave the URL naming something the table it sits beside has
     never heard of. */
  const tabs = (
    <nav className="tabs" aria-label={`${BLOCK.label} — four places`}>
      {tabsFor('quality').map((candidate) => (
        <button
          className="tabs__tab"
          type="button"
          key={candidate.id}
          aria-current={candidate.id === tab ? 'page' : undefined}
          onClick={() => onChange({ ...view, tab: candidate.id, selected: null })}
        >
          {candidate.label}
        </button>
      ))}
    </nav>
  )

  if (tab === 'period') return <PeriodTab view={view} onChange={onChange} tabs={tabs} query={query} />
  if (tab === 'coverage') return <CoverageTab view={view} onChange={onChange} tabs={tabs} query={query} />
  /*
    The fourth place is a drawing rather than a table, so it is its own file and
    does not go through ObjectList: there is no population to count, no column
    to sort and no search box that would mean anything over a chain of twelve
    nodes.
  */
  if (tab === 'lineage') return <LineageView view={view} onChange={onChange} tabs={tabs} />
  return <RulesTab view={view} onChange={onChange} tabs={tabs} query={query} />
}

interface TabProps {
  view: ViewState
  onChange: (next: ViewState) => void
  tabs: ReactNode
  query: string
}

/* ================================================================== RULES */

function RulesTab({ view, onChange, tabs, query }: TabProps) {
  /*
    The catalogue as it stands. A rule is in force or it is not; the
    caption names the close the catalogue was read at.
  */
  const period = CURRENT_PERIOD
  const estate = useEstate()
  const standing = rulesAsAt(period)
  const rows = query ? standing.filter((rule) => matchesRule(rule, query)) : standing
  const runs = runsByRule(period)

  /*
    EVERY FIGURE IN THIS HEADER IS COUNTED OFF `standing`, WHICH IS THE PERIOD'S
    OWN CATALOGUE.

    Three of them were not, and they were wrong in the same way: a split by
    category taken over all 179 rules printed under a sentence saying "over all
    127 rules standing at this period", and a count of unguarded critical
    elements taken at the last period printed beside a rule count taken at this
    one. A header where four figures move with the period and two do not is
    worse than one where none does — the reader has no way to tell which is
    which.
  */
  const guarded = new Set(attributesGuardedAsAt(period).map((attribute) => attribute.id))
  const byCategory: Record<string, number> = Object.fromEntries(RULE_CATEGORIES.map((category) => [category, 0]))
  for (const rule of standing) byCategory[rule.category] = (byCategory[rule.category] ?? 0) + 1
  const neverRan = guardsNothingThatArrives().filter((rule) => standing.includes(rule))
  const unguardedCritical = attributes.filter((attribute) => attribute.cde && !guarded.has(attribute.id))
  const summary = estate.coverageOfControlsAsAt(period)

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      captions={[
        {
          id: 'caption-rules',
          body: (
            <>
              <strong>{standing.length} quality rules</strong> stood as at {periodLabel(period)}, guarding{' '}
              <strong>{guarded.size} of the {attributes.length} attributes</strong> in the estate. The other{' '}
              {attributes.length - guarded.size} carry no check at all — not because anybody decided they did not need
              one, but because a check gets written where a consumer presses, where something arrives, and where the
              lexicon has agreed what the datum means.
            </>
          ),
        },
        {
          /*
            The block's own finding. Criticality is on none of the three lists
            above, which is exactly why the first figure is not zero — and the
            second is what "we can produce it on request" means once you count
            the requests nobody has made yet.
          */
          id: 'caption-nothing-watching',
          body: (
            <>
              <strong>
                {summary.uncovered} of the {summary.criticalElements} critical data elements have nothing standing over
                them
              </strong>
              ,{' '}
              {unguardedCritical.length === summary.uncovered
                ? `and every one of them has no check written for it at all`
                : `and ${unguardedCritical.length} of those have no check written for them at all`}
              . Beside that,{' '}
              <strong>
                {summary.monthsWithNoEvidence} of the {periods.length} closes in this record
              </strong>{' '}
              have no assembled evidence behind any control whatsoever: packs exist only where somebody made one, and
              making one takes a person about {medianDaysToEvidence()} working days.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {standing.length} shown — matched on what the check says, the attribute it guards and its
            category.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-categories',
          what: 'How the catalogue divides by category',
          figure: RULE_CATEGORIES.map((category) => byCategory[category]).join(' · '),
          note: `Completeness, validity, consistency, timeliness, plausibility — in that order, over all ${
            RULE_CATEGORIES.length
          } categories and all ${
            standing.length
          } rules standing as at ${periodLabel(period)}. The two a catalogue is always thinnest on are the two nobody enjoys writing: whether the value is the one in force at the close, and whether it moved believably.`,
        },
        {
          id: 'finding-critical-unguarded',
          what: 'Critical data elements with no check at all',
          figure: `${unguardedCritical.length} of ${summary.criticalElements}`,
          note: `${unguardedCritical
            .slice(0, 4)
            .map((attribute) => attribute.name)
            .join(', ')}${
            unguardedCritical.length > 4 ? ` and ${unguardedCritical.length - 4} others` : ''
          }. Nothing in this estate connects the critical-element flag to the rule catalogue, so the two drifted apart without anybody deciding anything.`,
        },
        {
          id: 'finding-never-ran',
          what: 'Rules guarding an attribute nothing delivers',
          figure: `${neverRan.length} of ${standing.length}`,
          note: `In force, agreed, and with nothing to read: no register was ever registered for what ${
            neverRan.length === 1 ? 'it guards' : 'they guard'
          }, so every one of the ${periods.length} months reports not-run rather than a pass. Register a source and the runs start on their own.`,
        },
        {
          id: 'finding-no-rule',
          what: `Attributes nothing checks as at ${periodLabel(period)}`,
          figure: `${attributes.length - guarded.size} of ${attributes.length}`,
          note: 'Counted from the catalogue rather than marked on the attribute, so writing one check moves it. The bar every completeness rule sets sits in the seventies and eighties — roughly where the feeds actually deliver — so a comfortable pass rate here is a statement about the bar rather than about the data.',
        },
      ]}
      tableLabel="Quality rules in force"
      wide
      columns={[
        { key: 'check', header: 'What it checks' },
        { key: 'guards', header: 'Guards' },
        { key: 'category', header: 'Category' },
        { key: 'from', header: 'In force from' },
        { key: 'bar', className: 'table__num', header: 'Bar' },
        { key: 'period', header: `In ${periodLabel(period)}` },
      ]}
      rows={rows}
      rowKey={(rule) => rule.id}
      period={period}
      selected={view.selected}
      onSelect={(rule: DQRule) => onChange({ ...view, selected: rule.id })}
      query={view.query}
      renderRow={(rule: DQRule) => {
        const attribute = attributeById(rule.attributeId)

        return (
          <>
            <td>
              <button className="table__name" type="button" onClick={() => onChange({ ...view, selected: rule.id })}>
                {rule.checks}
              </button>
            </td>
            <td>
              {attribute.name}
              {attribute.cde && <span className="table__sub">critical data element</span>}
            </td>
            <td>{rule.category}</td>
            <td>{recordDateLabel(rule.inForceFrom)}</td>
            <td className="table__num">
              {rule.threshold === null ? (
                <span className="table__none">—</span>
              ) : (
                `${Math.round(rule.threshold * 100)}%`
              )}
            </td>
            <td>{outcomeLabel(runs.get(rule.id) ?? [])}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">
              No rule in force at {periodLabel(period)} matches “{view.query}”.
            </p>
            <p className="list__empty-note">
              This tab searches what a check says, the attribute it guards and its category. What each check found month
              by month is on This period; what nothing is watching is on Coverage.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            No quality rule was in force as at {periodLabel(period)}. The catalogue grows across the record, so the
            earliest months are genuinely thinner — this is not a filter failing.
          </p>
        )
      }
    />
  )
}

/* ============================================================ THIS PERIOD */

function PeriodTab({ view, onChange, tabs, query }: TabProps) {
  /*
    The checks that ran in a month, which is a question with a month in it.
  */
  const period = periodAsked(view)
  const estate = useEstate()
  /*
    Sorted into a copy, not where it stands. The estate hands the same array to
    every reader of the same period — see `derive/periodCache.ts` — so a sort in
    place here would reorder what the Run screen and the closing screen see, and
    the deviation somebody was looking at would be a different one by the time
    they clicked through to it. The estate freezes what it hands out, which is
    how this was caught rather than shipped.
  */
  const all = [...estate.openDeviations(period)].sort(
    (left, right) => right.recordsDeviating - left.recordsDeviating,
  )
  const rows = query
    ? all.filter(
        (deviation) =>
          attributeById(deviation.attributeId).name.toLowerCase().includes(query) ||
          entityById(deviation.entityId).name.toLowerCase().includes(query) ||
          deviation.category.includes(query),
      )
    : all

  const summary = estate.qualityAsAt(period)
  const standing = estate.standingDeviations(period)
  const records = all.reduce((total, deviation) => total + deviation.recordsDeviating, 0)
  const extractOnly = [...new Set(all.flatMap((deviation) => deviation.takingAnExtract))]

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      ask={<AskedPeriod view={view} onChange={onChange} label="Checks run in" />}
      captions={[
        {
          id: 'caption-pass-rate',
          body: (
            <>
              <strong>
                {summary.passed} of the {summary.checked} checks that ran in {periodLabel(period)} passed
              </strong>{' '}
              — {per(summary.passed, summary.checked)} per cent — with {summary.deviated} deviating and{' '}
              {summary.notRun} not running at all. One row per rule per entity, because a check that reads six books
              produces six answers and reporting them as one would hide the only thing worth knowing.
            </>
          ),
        },
        {
          id: 'caption-average',
          body: (
            <>
              That rate is an average over six books in wildly different health, and on its own it is close to useless:
              two entities are mid-migration and fail most of what runs against them while the other four are fine. Open
              a rule to see the split, and read the pass rate beside the coverage the sourcing block shows for the same
              attribute — <strong>a check passing is a statement about the bar it sets</strong>, not about the datum.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {all.length} shown — matched on the attribute, the entity and the category of the check.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-standing',
          what: 'Deviations that were already there last month',
          figure: `${standing.length} of ${all.length}`,
          note: 'Nothing in this estate ever closes one. A check that has deviated every month for two years reads exactly like one that deviated this morning on every screen showing only the current month, which is why the month it started is walked back through the runs rather than recorded anywhere.',
        },
        {
          id: 'finding-records',
          what: 'Records behind this month’s deviations',
          figure: records.toLocaleString('en-GB'),
          note: 'Counted off the runs, against a book that grows across the record. It is not a severity: nothing in this estate assigns one, and the environment inventing a score would be taking a decision away from the person whose job it is.',
        },
        {
          id: 'finding-extract',
          what: 'Consumers downstream of a deviation through an extract',
          figure: `${extractOnly.length} of ${estate.consumers(period).length}`,
          note: `${extractOnly
            .map((useCaseId) => useCaseById(useCaseId).name)
            .join(', ')} asked for an attribute that deviated this month and have no data set built for them. They are downstream of it through an extract nobody models — so an impact analysis run off the requirement register would warn them and miss everybody a data set carries it to by default.`,
        },
        {
          id: 'finding-not-run',
          what: 'Checks that could not run',
          figure: `${summary.notRun} of ${summary.checked + summary.notRun}`,
          note: 'A book that was not there did not pass, and a check with no feed behind it has never had anything to read. Both are reported as not-run rather than folded into the rate, because a pass rate that counted them would be four clean years from an entity that had not onboarded.',
        },
      ]}
      tableLabel="What the checks found"
      wide
      columns={[
        { key: 'check', header: 'What it checks' },
        { key: 'guards', header: 'Guards' },
        { key: 'entity', header: 'At' },
        { key: 'records', className: 'table__num', header: 'Records' },
        { key: 'since', header: 'Deviating since' },
        { key: 'downstream', header: 'Downstream' },
      ]}
      rows={rows}
      rowKey={(deviation) => `${deviation.ruleId}:${deviation.entityId}`}
      period={period}
      selected={view.selected}
      onSelect={(deviation: Deviation) => onChange({ ...view, selected: deviation.ruleId })}
      query={view.query}
      renderRow={(deviation: Deviation) => (
        <>
          <td>
            {/*
              The check, then what it found. This printed the finding under a
              column headed "What it checks", which is a different sentence
              about a different thing — and on the one screen where the two
              have to be told apart, because a check passing is a statement
              about its bar and a deviation is a statement about the data.
            */}
            <button
              className="table__name"
              type="button"
              onClick={() => onChange({ ...view, selected: deviation.ruleId })}
            >
              {ruleById(deviation.ruleId).checks}
            </button>
            <span className="table__sub">{deviation.note}</span>
          </td>
          <td>{attributeById(deviation.attributeId).name}</td>
          <td>{entityById(deviation.entityId).name}</td>
          <td className="table__num">
            {deviation.recordsDeviating.toLocaleString('en-GB')}
            <span className="table__sub">of {deviation.recordsChecked.toLocaleString('en-GB')}</span>
          </td>
          <td>
            {periodLabel(deviation.deviatingSince)}
            {deviation.deviatingSince !== deviation.period && <span className="table__sub">still open</span>}
          </td>
          <td data-testid="downstream">
            {deviation.consumers.length === 0 ? (
              <span className="table__none">no built path</span>
            ) : (
              `${deviation.consumers.length} through a data set`
            )}
            {deviation.takingAnExtract.length > 0 && (
              <span className="table__sub">{deviation.takingAnExtract.length} more take an extract</span>
            )}
          </td>
        </>
      )}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">
              Nothing that deviated in {periodLabel(period)} matches “{view.query}”.
            </p>
            <p className="list__empty-note">
              This tab searches the attribute a check guards, the entity it ran at and its category. Every rule in force
              is on Rules, whether or not it found anything this month.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            Nothing deviated in {periodLabel(period)} — every check that ran, passed. That is a statement about the
            bar each check sets as much as about the data; the coverage the sourcing block shows for the same attributes
            is the figure to read beside it.
          </p>
        )
      }
    />
  )
}

/* =============================================================== COVERAGE */

function CoverageTab({ view, onChange, tabs, query }: TabProps) {
  /*
    What stands over the critical elements, which is a state rather than an
    event — read at the latest close and saying so.
  */
  const period = CURRENT_PERIOD
  const estate = useEstate()
  const all = estate.controlPriorityAsAt(period)
  const rows = query
    ? all.filter((row) => row.name.toLowerCase().includes(query) || row.says.toLowerCase().includes(query))
    : all

  const summary = estate.coverageOfControlsAsAt(period)
  const stacked = estate.duplicatedControlsAsAt(period)
  const standing = new Set(controlsAsAt(period).map((control) => control.id))
  const months = estate.monthsWithNoEvidence()

  return (
    <ObjectList
      title={BLOCK.label}
      tabs={tabs}
      captions={[
        {
          id: 'caption-coverage',
          body: (
            <>
              <strong>
                {summary.uncovered} of the {summary.criticalElements} critical data elements have nothing standing over
                them as at {periodLabel(period)}
              </strong>
              , {summary.singlyCovered} have exactly one framework, and {summary.stacked} have more than one —
              different signatories, overlapping evidence, neither aware of the other. The three add up to every critical element
              there is, so all three can be read without any of them having to be trusted.
            </>
          ),
        },
        {
          id: 'caption-order',
          body: (
            <>
              The order below holds exactly one judgement and it is stated rather than scored:{' '}
              <strong>an element nothing is watching comes before an element two frameworks both watch</strong>, because
              the first is a risk and the second is a cost. Inside each group the order is the number of consumers that
              asked for the datum — counted, not weighted. There is no severity here, because a severity is a decision.
            </>
          ),
        },
      ]}
      note={
        query !== '' && rows.length > 0 ? (
          <>
            {rows.length} of {all.length} shown — matched on the element and on what is wrong with it.
          </>
        ) : undefined
      }
      findings={[
        {
          id: 'finding-short-of-a-check',
          what: 'Controls asking for a check nobody ever wrote',
          figure: `${summary.controlsShortOfACheck} of ${summary.controls}`,
          note: 'Not a failure of the control and not a failure of the catalogue — it is the space between the two, and it is invisible today because the rule catalogue and the control framework are held in different places by different people.',
        },
        {
          id: 'finding-stacked',
          what: 'Elements two frameworks both stand over',
          figure: `${stacked.length} of ${summary.criticalElements}`,
          note: stacked.length
            ? `${stacked
                .slice(0, 3)
                .map((row) => `${row.name} — ${row.frameworks.join(' and ')}`)
                .join('; ')}. Nothing has to be built: two frameworks have to agree which of them the evidence is assembled for, which is a conversation rather than a change.`
            : 'Every critical element has at most one framework over it.',
        },
        {
          id: 'finding-months-without-evidence',
          what: 'Closes with no assembled evidence at all',
          figure: `${months.length} of ${periods.length}`,
          note: `Packs exist only where somebody made one — the year end, and a quarter in which somebody was asked to explain. Every other close would have to be reconstructed from scratch if it were asked about, and the ${summary.packs} that do exist took a median of ${medianDaysToEvidence()} working days each.`,
        },
      ]}
      tableLabel="Critical data elements and what stands over them"
      wide
      columns={[
        { key: 'element', header: 'Critical data element' },
        { key: 'stands', header: 'What stands over it' },
        { key: 'wrong', header: 'What is wrong' },
        { key: 'exposure', className: 'table__num', header: 'Consumers' },
        { key: 'take', header: 'What it would take' },
      ]}
      rows={rows}
      rowKey={(row) => row.attributeId}
      period={period}
      selected={view.selected}
      query={view.query}
      renderRow={(row: PriorityRow) => {
        /*
          As at the period, like the list itself. Unfiltered this named the
          frameworks standing today beside a row saying nothing checked it in
          2022 — one row contradicting itself in two adjacent columns.
        */
        const over = controlsForAttribute(row.attributeId).filter((control) => standing.has(control.id))

        return (
          <>
            <td>{row.name}</td>
            <td>
              {over.length === 0 ? (
                <span className="table__none" data-testid="nothing-stands-over-it">
                  nothing stands over it
                </span>
              ) : (
                <ul className="cell-list">
                  {over.map((control) => (
                    <li key={control.id}>
                      <button
                        className="table__name"
                        type="button"
                        data-control={control.id}
                        onClick={() => onChange({ ...view, selected: control.id })}
                      >
                        {regimeLabel(control.regime)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </td>
            <td>{row.says}</td>
            <td className="table__num">{row.exposure}</td>
            <td>{row.whatItWouldTake}</td>
          </>
        )
      }}
      empty={(searching) =>
        searching ? (
          <>
            <p className="list__empty-line">Nothing on the priority list matches “{view.query}”.</p>
            <p className="list__empty-note">
              This tab searches the element and what is wrong with it. Every critical element with exactly one framework
              over it is deliberately absent: that is the intended shape and it is counted in the caption above.
            </p>
          </>
        ) : (
          <p className="list__empty-line">
            Every critical data element has exactly one framework standing over it, which the model underneath this
            screen cannot actually produce — if you are reading this, the control framework and the rule catalogue have
            come apart.
          </p>
        )
      }
    />
  )
}
