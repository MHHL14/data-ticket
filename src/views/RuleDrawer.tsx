import type { Touchpoint } from '../model/types'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { attributeById } from '../model/attributes'
import { termById, definitionAt } from '../model/terms'
import { findRule, rulesForAttributeAsAt } from '../model/dqRules'
import { deviationHistory, runFor } from '../model/dqRuns'
import { deliversIn, entities } from '../model/entities'
import { registrationsAsAt } from '../model/sources'
import { sourceById } from '../model/sources'
import { controlsForAttribute, regimeLabel } from '../model/controls'
import { DOMAIN_LABELS } from '../model/domains'
import { buildFor } from '../derive/build'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'
import { BuildChain, chainSummary } from './BuildChain'

/**
 * One check, answering the four questions every object in the estate answers.
 *
 * The interesting section is the fourth, and what makes it interesting is that
 * a rule is the only object here whose own assurance is a row of six answers
 * rather than one. A check that reads six books produces six results, and the
 * estate figure over them is true of nobody: two entities are mid-migration and
 * fail most of what runs against them. The split is the answer; the average is
 * the thing that gets quoted.
 */

/**
 * One, and on the one thing a run record cannot say.
 *
 * Every month somebody looks at a deviation and decides whether it is an error
 * to fix, a known state of a migrating book, or something to hold back from
 * reporting. That judgement is taken, acted on, and recorded nowhere — so next
 * month the same deviation arrives looking exactly as new as it did the first
 * time. The runs themselves are a log the bank could keep and largely does,
 * which is why nothing else here is declared.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'dq-execution',
    blockId: 'quality',
    triggerId: 'run',
    place: 'rule-drawer:assurance',
    need: 'Whether a deviation was accepted with a reason, escalated, or held back from reporting — a judgement taken every month and written down nowhere.',
  },
]

export function RuleDrawer({
  ruleId,
  period,
  onClose,
  onOpenCapability,
}: {
  ruleId: string
  period: Period
  onClose: () => void
  onOpenCapability?: (capabilityId: string) => void
}) {
  /* Its own guard, like every other drawer's: the id originates in a URL. */
  const rule = findRule(ruleId)
  if (rule === null) {
    return (
      <aside className="drawer" aria-label="Unknown quality rule">
        <DrawerHead title="Not in this estate" sub={ruleId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No quality rule carries this id. The catalogue beside this panel holds every rule in force at this period.
          </p>
        </section>
      </aside>
    )
  }

  const attribute = attributeById(rule.attributeId)
  const term = attribute.orphan ? null : termById(attribute.termId)
  const definition = term === null ? null : definitionAt(term, period)
  const registrations = registrationsAsAt(rule.attributeId, period)
  const build = buildFor(rule.attributeId, period)
  const live = entities.filter((entity) => deliversIn(entity, period))
  const runs = live.map((entity) => ({ entity, run: runFor(rule.id, entity.id, period) }))
  const deviating = runs.filter((row) => row.run.outcome === 'deviated')
  const over = controlsForAttribute(rule.attributeId).filter((control) => control.requires.includes(rule.category))
  const siblings = rulesForAttributeAsAt(rule.attributeId, period)

  return (
    <ObjectDrawer
      title={rule.checks}
      label={`Quality rule — ${attribute.name}`}
      sub={
        <>
          A {rule.category} check · guarding {attribute.name} · in force from {recordDateLabel(rule.inForceFrom)}
        </>
      }
      touchpoints={touchpoints}
      onClose={onClose}
      onOpenCapability={onOpenCapability}
      answers={{
        /* ---------------------------------------------------- WHAT IT MEANS */
        meaning: {
          body: (
            <>
              <p className="drawer__definition" data-testid="checks">
                {rule.checks}
              </p>
              {rule.threshold !== null && (
                <p className="drawer__meta" data-testid="threshold">
                  It reports below <strong>{Math.round(rule.threshold * 100)} per cent</strong>. Every completeness bar
                  in this catalogue sits in the seventies and eighties — below what a data policy would ask for and
                  roughly at what the feeds actually deliver. That is what happens when checks are written by the people
                  who have to answer for them, and it means a pass here is a statement about the bar rather than about
                  the datum.
                </p>
              )}
              <p className="drawer__meta" data-testid="guards">
                It guards <strong>{attribute.name}</strong>, {DOMAIN_LABELS[attribute.domain].toLowerCase()}
                {attribute.cde ? ', a critical data element' : ''}.{' '}
                {definition === null
                  ? 'No definition held for its term at this period, so what the check compares against was not yet agreed.'
                  : definition}
              </p>
              {siblings.length > 1 && (
                <p className="drawer__meta">
                  {siblings.length} checks stand on this attribute at {periodLabel(period)}, in{' '}
                  {new Set(siblings.map((sibling) => sibling.category)).size} of the five categories.
                </p>
              )}
            </>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          body:
            registrations.length === 0 ? (
              <div className="callout" data-testid="nothing-arrives">
                <p className="callout__lead">Nothing arrives for what this check guards.</p>
                <p className="callout__note">
                  No register is registered to deliver {attribute.name.toLowerCase()} as at {periodLabel(period)}, so
                  this check has never had anything to read. It sits in the catalogue, in force, reporting not-run every
                  month — which is what a catalogue looks like when somebody writes a check before anybody has confirmed
                  the data arrives. Registering a source starts the runs; nothing here has to be changed.
                </p>
              </div>
            ) : (
              <>
                <p className="drawer__answer">
                  What it reads arrives from{' '}
                  <strong>
                    {registrations.length === 1 ? '' : `${registrations.length} registers, `}
                    {registrations.map((registration) => sourceById(registration.sourceId).name).join(' and ')}
                  </strong>
                  , as at {periodLabel(period)}.
                </p>
                <ul className="consumers" data-testid="registers">
                  {registrations.map((registration) => (
                    <li key={registration.sourceId}>
                      {sourceById(registration.sourceId).name}
                      <span className="table__sub">{registration.claim}</span>
                    </li>
                  ))}
                </ul>
                <p className="drawer__meta">
                  It runs against every entity delivering in the month, one answer each — {live.length} at{' '}
                  {periodLabel(period)}.
                </p>
              </>
            ),
        },

        /* -------------------------------------------------- HOW IT IS BUILT */
        build: {
          body:
            build.product === null ? (
              <p className="drawer__answer" data-testid="no-product">
                <strong>No data product publishes what it guards.</strong> {build.absence}
              </p>
            ) : (
              <>
                <p className="drawer__answer">
                  What it checks is what <strong>{build.product.name}</strong> published. As at {periodLabel(period)}:{' '}
                  {chainSummary(build.chain)}
                </p>
                <BuildChain chain={build.chain} />
                <p className="drawer__meta">
                  A check reads the end of that chain and never the middle of it. Where a step in it is undocumented, a
                  passing check says the value is well formed and says nothing at all about whether the step that
                  produced it did what anybody thinks it does.
                </p>
              </>
            ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          place: 'rule-drawer:assurance',
          body: (
            <div data-testid="assurance">
              <p className="drawer__answer">
                {deviating.length === 0
                  ? `Every one of the ${runs.length} books it ran against in ${periodLabel(period)} passed.`
                  : `It deviated at ${deviating.length} of the ${runs.length} books it ran against in ${periodLabel(
                      period,
                    )}.`}
              </p>

              <table className="minitable" aria-label="What this check found, entity by entity">
                <thead>
                  <tr>
                    <th scope="col">Entity</th>
                    <th scope="col">Outcome</th>
                    <th scope="col" className="table__num">
                      Records
                    </th>
                    <th scope="col" className="table__num">
                      Months deviating
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map(({ entity, run }) => (
                    <tr key={entity.id}>
                      <td>{entity.name}</td>
                      <td>
                        <span
                          className={
                            run.outcome === 'passed'
                              ? 'tag tag--good'
                              : run.outcome === 'deviated'
                                ? 'tag tag--bad'
                                : 'tag tag--warn'
                          }
                        >
                          {run.outcome === 'not-run' ? 'did not run' : run.outcome}
                        </span>
                      </td>
                      <td className="table__num">
                        {run.recordsDeviating === 0 ? (
                          <span className="table__none">—</span>
                        ) : (
                          `${run.recordsDeviating.toLocaleString('en-GB')} of ${run.recordsChecked.toLocaleString('en-GB')}`
                        )}
                      </td>
                      <td className="table__num">{deviationHistory(rule.id, entity.id).length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {deviating.length > 0 && (
                <p className="drawer__meta" data-testid="why">
                  {deviating[0]!.run.note}
                </p>
              )}

              <p className="drawer__meta" data-testid="controls">
                {over.length === 0
                  ? 'No control regime asks to be shown this check, so nothing it finds ever reaches an evidence pack.'
                  : `${over.length === 1 ? 'One framework asks' : `${over.length} frameworks ask`} to be shown this check: ${over
                      .map((control) => regimeLabel(control.regime))
                      .join(' and ')}. What it found this month would be assembled by hand into their packs, if anybody assembled one.`}
              </p>
            </div>
          ),
        },
      }}
    />
  )
}
