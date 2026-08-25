import type { Touchpoint } from '../model/types'
import { touchpoints } from './transformationTouchpoints'
import { periodLabel, recordDateLabel, type Period } from '../model/periods'
import { entityById } from '../model/entities'
import { sourceById, sourceInForceAsAt } from '../model/sources'
import { dataProductById, findDataProduct } from '../model/dataProducts'
import { chainTo, findTransformation, inputsAsAt } from '../model/transformations'
import { lastRebuild } from '../model/rebuilds'
import { DrawerHead, ObjectDrawer } from '../ui/ObjectDrawer'
import { Assurance } from './Assurance'

/**
 * One step between what arrives and what is published — and, for four of the
 * twenty-three, a first section that cannot answer its own question.
 *
 * **That is not a gap in the demo; it is the actual situation.** Nobody wrote
 * down what those four do. The logic exists only as code and reading it takes
 * a specialist, so the honest answer to *what does this mean* is that sentence
 * and nothing else. A description composed here would be the easiest lie in
 * the environment to tell, because it would sit exactly where a reader has no
 * way to check it — and it would erase the one thing this block exists to
 * show.
 *
 * A blank section would make the same statement while looking like a bug, so
 * the absence is written out, and the capability that would end it is named
 * beside it with its status.
 */

/**
 * One, and only on the section that genuinely cannot answer.
 *
 * The **lineage Q&A agent** reads what a transformation actually does to the
 * data and says what it means in business terms. That is the half of lineage
 * the bank does not have: the technical half — which job read which table — is
 * largely mapped, and it is precisely what makes the missing half so easy to
 * overlook, because the graph looks complete until somebody asks what a step
 * means. A capability that did only this used to be declared here; the owners
 * did not select one, and the question is the Q&A agent's own — an answer to
 * *what happens to it on the way* that could not read a step would be a
 * technical graph with a friendly sentence in front of it.
 *
 * The other three sections declare nothing. Where a step runs, since when, for
 * which entities and what it publishes into are all modelled here, and a
 * capability marker under an answer the screen has already given is a claim on
 * an investment case that has not been earned.
 */
export { touchpoints } from './transformationTouchpoints'

export function TransformationDrawer({
  transformationId,
  period,
  onClose,
  onOpenProduct,
  onOpenCapability,
}: {
  transformationId: string
  period: Period
  onClose: () => void
  /** Opens what this step publishes into, so the chain can be walked in both directions. */
  onOpenProduct?: (dataProductId: string) => void
  onOpenCapability?: (capabilityId: string) => void
}) {
  /* Its own guard, like every other drawer's: the id originates in a URL. */
  const step = findTransformation(transformationId)
  if (step === null) {
    return (
      <aside className="drawer" aria-label="Unknown transformation">
        <DrawerHead title="Not in this estate" sub={transformationId} onClose={onClose} />
        <section className="drawer__section">
          <p className="drawer__answer">
            No transformation step carries this id. Steps are reached by opening a data product and clicking a step in
            the chain that builds it.
          </p>
        </section>
      </aside>
    )
  }

  const output = dataProductById(step.output.id)
  const inputs = inputsAsAt(step, period)
  const chain = chainTo(output.id, period)
  const rebuild = lastRebuild(output.id, period)
  const entitiesHere = step.entityIds.map((entityId) => entityById(entityId))

  return (
    <ObjectDrawer
      title={step.name}
      sub={
        <>
          Transformation step · {step.where === 'in-platform' ? 'inside the platform' : 'outside the platform'} ·{' '}
          {step.documented ? 'documented' : 'never written down'}
        </>
      }
      touchpoints={touchpoints}
      onClose={onClose}
      onOpenCapability={onOpenCapability}
      answers={{
        /* ---------------------------------------------------- WHAT IT MEANS */
        meaning: {
          /*
            The place is declared only where the answer is genuinely missing. A
            documented step describes itself and needs nothing built for it to
            do so — a marker under that would claim a need this screen has not
            demonstrated, which is what makes every other declared place worth
            less.
          */
          place: step.documented ? undefined : 'transformation-drawer:meaning',
          body: step.documented ? (
            <p className="drawer__definition" data-testid="what-it-does">
              {step.what}
            </p>
          ) : (
            <div className="callout" data-testid="undocumented">
              <p className="callout__lead">Nobody has written down what this does.</p>
              <p className="callout__note">
                The logic exists <strong>only as code</strong>, and reading it takes a specialist — someone who can open
                the job, follow what it changes, and say in ordinary words what the data means afterwards. That is not a
                gap in this environment: it is the situation. This step has run every month since{' '}
                {recordDateLabel(step.since)} and nothing anywhere describes it, so nothing downstream of it can be
                explained to a regulator, reasoned about when a definition changes, or checked by the people who own the
                figures it produces.
              </p>
            </div>
          ),
        },

        /* ---------------------------------------------- WHERE IT COMES FROM */
        sourcing: {
          body: (
            <>
              <p className="drawer__answer">
                {inputs.length} {inputs.length === 1 ? 'input' : 'inputs'} as at {periodLabel(period)}.
                {!step.documented &&
                  ' What goes in and what comes out is known — the scheduler records that much. What happens between them is not.'}
              </p>
              <ul className="consumers" data-testid="inputs">
                {inputs.map((input) => {
                  if (input.kind === 'source') {
                    const register = sourceById(input.id)
                    const standing = sourceInForceAsAt(register, period)
                    return (
                      <li key={input.id}>
                        {register.name}{' '}
                        {/*
                          A step can go on reading a register the estate has
                          retired, and this one does — every month since May
                          2024. Labelled "register of record" with nothing
                          else, it read as this panel disagreeing with the
                          Sourcing list, which stopped showing that register
                          the month it went. It is a finding rather than a
                          disagreement, and it has to look like one.
                        */}
                        <span className="table__sub" data-testid={standing ? 'input-standing' : 'input-retired'}>
                          {standing
                            ? 'register of record'
                            : `retired ${register.retiredAt === null ? '' : `in ${periodLabel(register.retiredAt)}`}, and still read here`}
                        </span>
                      </li>
                    )
                  }

                  const upstream = findDataProduct(input.id)!
                  return (
                    <li key={input.id}>
                      {upstream.name} <span className="table__sub">a product built earlier in the month</span>
                    </li>
                  )
                })}
              </ul>
            </>
          ),
        },

        /* -------------------------------------------------- HOW IT IS BUILT */
        build: {
          body: (
            <>
              <p className="drawer__answer" data-testid="where-it-runs">
                {step.where === 'in-platform' ? (
                  <>
                    It runs <strong>inside the platform</strong>, on the monthly schedule, since{' '}
                    {recordDateLabel(step.since)}.
                  </>
                ) : (
                  <>
                    It runs <strong>outside the platform</strong> — a person doing it by hand between two automated
                    stages — since {recordDateLabel(step.since)}.
                  </>
                )}
                {step.until !== null && ` It stopped in ${periodLabel(step.until)}.`}
              </p>

              {entitiesHere.length > 0 && (
                <p className="drawer__meta" data-testid="entities">
                  It exists only for {entitiesHere.map((entity) => entity.name).join(' and ')}. Nothing about the other
                  entities goes through it, which is why it is invisible from anywhere that looks at the feed as a whole.
                </p>
              )}

              <p className="drawer__meta">
                It publishes into{' '}
                {onOpenProduct ? (
                  /* Inline, not `.table__name`: that one is display: block and
                     broke this sentence in half, stranding the comma. */
                  <button className="linked" type="button" onClick={() => onOpenProduct(output.id)}>
                    {output.name}
                  </button>
                ) : (
                  <strong>{output.name}</strong>
                )}
                , which takes {chain.steps.length} {chain.steps.length === 1 ? 'step' : 'steps'} in total as at{' '}
                {periodLabel(period)}.
              </p>
            </>
          ),
        },

        /* ------------------------------------------ TRUST AND PROVABILITY */
        assurance: {
          body: (
            <div data-testid="assurance">
              <p className="drawer__answer">
                {chain.documented ? (
                  <>
                    The chain this step sits in <strong>can be read end to end</strong> as at {periodLabel(period)}:
                    every one of its {chain.steps.length} steps has a description behind it.
                  </>
                ) : (
                  <>
                    The chain this step sits in <strong>cannot be read end to end</strong> as at {periodLabel(period)}.{' '}
                    {chain.undocumented.length} of its {chain.steps.length} steps{' '}
                    {chain.undocumented.length === 1 ? 'has' : 'have'} nothing describing{' '}
                    {chain.undocumented.length === 1 ? 'it' : 'them'}, so a figure published at the end of it can be
                    traced but not explained.
                  </>
                )}
              </p>

              <p className="drawer__meta">
                {rebuild === null
                  ? `Nothing was rebuilt at ${periodLabel(period)}.`
                  : rebuild.status === 'succeeded'
                    ? `${output.name.charAt(0).toUpperCase()}${output.name.slice(1)} published in ${periodLabel(rebuild.period)}, so this step ran and nothing about it was reported.`
                    : `${output.name.charAt(0).toUpperCase()}${output.name.slice(1)} did not publish in ${periodLabel(rebuild.period)}. ${rebuild.note}`}
              </p>

              {/*
                This said no quality rule was modelled in this environment and
                that controls, evidence and lineage belonged to a block with no
                screen. Neither half is true any more, so it is replaced rather
                than reworded — with the component the product, register and
                attribute drawers use, asked about what this step's output
                publishes. A step is not checked; what comes out of it is.
              */}
              <Assurance
                attributeIds={output.attributeIds}
                period={period}
                carries="the product it writes publishes"
              />
            </div>
          ),
        },
      }}
    />
  )
}
