import type { Touchpoint } from '../../model/types'

/**
 * WHAT THE CHANGE TRIGGER CANNOT ANSWER ON ITS OWN.
 *
 * Beside the screen rather than inside it, for the reason
 * `exploreTouchpoints.ts` sets out: every screen reads its figures through the
 * session layer, the session layer reads this count, and a declaration living
 * in the view module puts the environment in an import cycle.
 *
 * Each entry names the block whose *question* is being asked, not the screen
 * the pixels are on. That is why the availability answer inside the intake is a
 * Sourcing touchpoint and the gap proposal is too, even though both are drawn
 * on a Change screen — the crossing is the thing the investment case exists to
 * show, and recording it by where it was drawn would erase it.
 *
 * **Nothing here inflates.** The intake reads registers this environment
 * already holds — the lexicon, the requirements, the registrations, the
 * products — and none of that is declared. What is declared is the four places
 * the intake asks a question no register in the bank can answer today.
 */
export const touchpoints: Touchpoint[] = [
  {
    capabilityId: 'intake-agent',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'new-use-case:derive',
    need: 'Turning a described data need, a selected article and an inherited report into a list of data requirements — which today is a person reading documents and asking around for six weeks, and is where the whole lead time of a new report begins.',
  },
  {
    capabilityId: 'frim-bldm-proposal',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'new-use-case:conflict',
    need: 'Whether the reading this report applies to a term is one the bank already holds, and which other reports stop reconciling if it is not — the answer nobody gets until two returns disagree in production.',
  },
  {
    /*
      A Sourcing question drawn on a Change screen, and it changed hands with
      the selection. It used to name a semantic bridge, on the reading that
      "does another domain already have this concept" is a question about
      meaning. That capability was not selected, and the re-reading is the
      better one anyway: this is the third place the availability agent asks
      its single question — is it modelled here, is the data here, and only
      when neither, has another domain already done it — so it is asked where
      the answer lives, which is Sourcing.
    */
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'new-use-case:cross-domain',
    need: 'Whether another domain already holds the same concept under a different name. The models of the other domains cannot be read from here at all, which is why a new term can never be confirmed to be new and why the answer to “do we have this” stops at this domain’s own walls.',
  },
  {
    capabilityId: 'availability-readiness',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'new-use-case:availability',
    need: 'Which of the seven degrees each requirement falls in, over the entities and periods this report actually asks for — the portfolio picture that costs six weeks today and is therefore not asked for.',
  },
  {
    capabilityId: 'golden-source',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'new-use-case:gaps',
    need: 'Which register should be the record for a datum nothing arrives for, with the competing claims named rather than silently resolved.',
  },
  {
    capabilityId: 'control-quality-requirements',
    blockId: 'quality',
    triggerId: 'change',
    place: 'new-use-case:controls',
    need: 'Which of a new report’s requirements are critical, and what control regime and quality checks follow from that — decided today, per report, by whoever is asked.',
  },
  {
    capabilityId: 'pdm-functional-mapping',
    blockId: 'integration',
    triggerId: 'change',
    place: 'new-use-case:build',
    need: 'Which data product a new requirement lands in and what consumer data set follows from it, rather than an extract shaped by whoever needed it first.',
  },
  {
    capabilityId: 'one-integrated-workflow',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'new-use-case:handover',
    need: 'Carrying a request across the desks it has to cross — the lexicon, sourcing, the control owner — as one piece of work with a state, instead of four conversations that each start from nothing.',
  },
  {
    capabilityId: 'impact-of-sourcing-change',
    blockId: 'sourcing',
    triggerId: 'change',
    place: 'change-view:source-change',
    need: 'What a change at the source reaches: which attributes, products, consumer data sets and reports, and which of those are regulatory — the walk that decides whether a supplier’s notice is a fortnight or a year.',
  },
  /*
    The delta's question is the same walk read for its complement: trace forward
    from what is changing, and everything the trace does *not* reach is what
    does not have to be redone.

    It names the sourcing impact agent, which is the only forward walk the
    owners selected — and naming it here is the honest attribution rather than
    a comfortable one. That agent is itself standing on impact analysis, which
    was not selected, so this place declares a need against a capability whose
    own foundation is missing. Declaring it anyway is the point: a place that
    quietly stopped asking because nothing left could answer it would take the
    consequence of the selection off the only screen that counts consequences.
  */
  {
    capabilityId: 'impact-of-sourcing-change',
    blockId: 'requirements',
    triggerId: 'change',
    place: 'change-view:delta',
    need: 'What a change to an existing report leaves untouched, traced forward from what is moving — the answer that makes the common case cheap, and the one nobody can give today without redoing the whole intake to find out.',
  },
]
