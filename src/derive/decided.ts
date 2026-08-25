import type { Capability, TriggerId } from '../model/types'
import type { Decision, ProposalAction } from '../model/proposals'
import type { Session } from '../model/session'
import { attributeById } from '../model/attributes'
import { capabilityById } from '../model/capabilities'
import { entityById } from '../model/entities'
import { dataProductById } from '../model/dataProducts'
import { ruleById } from '../model/dqRules'
import { sourceById } from '../model/sources'
import { termById } from '../model/terms'
import { useCasesForAttribute } from '../model/requirements'
import { useCaseById } from '../model/useCases'
import { demandById } from '../model/session'
import { periodLabel, type Period } from '../model/periods'
import { touchpointsFor, triggersFor } from '../model/touchpoints'
import { capabilities } from '../model/capabilities'

/**
 * WHAT THIS VISITOR DECIDED, WHAT IT DID, AND WHAT THEY WOULD BE TAKING ON.
 *
 * The closing screen, and it is deliberately about the person rather than about
 * the demonstration. Somebody who has clicked through a shared link for twenty
 * minutes has taken half a dozen decisions; the strongest possible ending is
 * their own list of them, the figures those decisions moved, what is now sitting
 * on somebody else's desk because of them, and what would have to be built for
 * any of it to be real work rather than clicking.
 *
 * **Three sections and an order.** What you decided is first, because it is
 * theirs. What it did to the environment is second, because that is the claim
 * this whole thing makes. What you would be taking on is last, because it is the
 * ask — and an ask made before the evidence is a pitch.
 *
 * **Nothing here is stored.** Every line is read off the session and the model
 * at the moment it is shown, exactly like every other figure, which is what
 * makes *reset environment* leave nothing behind.
 */

/** One thing the visitor did, in their own terms. */
export interface Act {
  id: string
  /** What was decided about, in one line. */
  what: string
  action: ProposalAction
  /** What they did, in the verbs the subject calls for. */
  said: string
  /** What they typed, where the action asked for something. Empty otherwise. */
  detail: string
  period: Period
  /** Which way in it was taken from. A property of what was decided, not of where the pixels were. */
  where: TriggerId
}

/**
 * Which trigger a decision belongs to, read from what it settles.
 *
 * From the effect rather than from a field on the decision, because the same
 * proposal is offered in more than one place — a term approval sits in Explore's
 * queue and inside the intake — and recording where somebody happened to be
 * standing would make the closing screen a history of their clicking rather than
 * of their deciding.
 */
const WHERE: Record<Decision['effect']['kind'], TriggerId> = {
  'approve-term': 'explore',
  'take-requirement': 'change',
  'decide-deviation': 'run',
  /*
    The four that answer *what has to change* — a register of record, a
    supplier's agreement, where a datum is built, what has to be true of it.
    All four are Change, whichever block's screen they were taken on: the
    trigger is a property of what was decided and not of where the pixels were.
  */
  'settle-source': 'change',
  'amend-agreement': 'change',
  'settle-mapping': 'change',
  'settle-check': 'change',
  /*
    Which reading of a term one report applies is settled inside a change to
    that report, and it answers the same question the lexicon queue answers —
    which is why it shares a `settles` class with a term approval and not a
    trigger with one.
  */
  'settle-reading': 'change',
}

const TERM_SAID: Record<ProposalAction, string> = {
  accept: 'approved the wording as it was proposed',
  adjust: 'approved it on your own wording',
  reject: 'declined it',
}

const REQUIREMENT_SAID: Record<ProposalAction, string> = {
  accept: 'took the row into your report',
  adjust: 'took it on different terms',
  reject: 'left it out',
}

const DEVIATION_SAID: Record<ProposalAction, string> = {
  accept: 'sent it back to be corrected',
  adjust: 're-requested the delivery',
  reject: 'accepted it, with a reason',
}

const SOURCE_SAID: Record<ProposalAction, string> = {
  accept: 'settled where it should come from',
  adjust: 'settled it on a register of your own choosing',
  reject: 'left it where it stands',
}

const AGREEMENT_SAID: Record<ProposalAction, string> = {
  accept: 'sent the amendment to be drafted',
  adjust: 'sent it to be drafted on your own terms',
  reject: 'left the agreement as it stands',
}

const MAPPING_SAID: Record<ProposalAction, string> = {
  accept: 'took the mapping as it was proposed',
  adjust: 'took it on different terms',
  reject: 'left it unmapped',
}

const READING_SAID: Record<ProposalAction, string> = {
  accept: 'followed the reading already in force',
  adjust: 'settled the reading on your own wording',
  reject: 'kept this report’s own reading',
}

const CHECK_SAID: Record<ProposalAction, string> = {
  accept: 'put the check on the control owner’s desk',
  adjust: 'put it there on your own wording',
  reject: 'left it undrafted',
}

/** Everything the visitor did, oldest first, described from what it settles. */
export function acts(session: Session): Act[] {
  return session.decisions.map((decision) => {
    const detail = decision.adjustment ?? decision.reason ?? ''
    const base = { id: decision.proposalId, action: decision.action, detail, period: decision.period }

    if (decision.effect.kind === 'approve-term') {
      return {
        ...base,
        what: `What ${termById(decision.effect.termId).name} means`,
        said: TERM_SAID[decision.action],
        where: WHERE['approve-term'],
      }
    }

    if (decision.effect.kind === 'take-requirement') {
      const demand = demandById(session, decision.effect.demandId)
      return {
        ...base,
        what: `${attributeById(decision.effect.attributeId).name}, for ${demand?.name ?? 'a report you raised'}`,
        said: REQUIREMENT_SAID[decision.action],
        where: WHERE['take-requirement'],
      }
    }

    if (decision.effect.kind === 'decide-deviation') {
      const rule = ruleById(decision.effect.ruleId)
      return {
        ...base,
        what: `The break on ${attributeById(rule.attributeId).name} at ${entityById(decision.effect.entityId).name} in ${periodLabel(decision.effect.period)}`,
        said: DEVIATION_SAID[decision.action],
        where: WHERE['decide-deviation'],
      }
    }

    if (decision.effect.kind === 'settle-source') {
      return {
        ...base,
        what: `Where ${attributeById(decision.effect.attributeId).name} comes from`,
        said: SOURCE_SAID[decision.action],
        where: WHERE['settle-source'],
      }
    }

    if (decision.effect.kind === 'amend-agreement') {
      return {
        ...base,
        what: `${attributeById(decision.effect.attributeId).name} in the delivery agreement of ${entityById(decision.effect.entityId).name}`,
        said: AGREEMENT_SAID[decision.action],
        where: WHERE['amend-agreement'],
      }
    }

    if (decision.effect.kind === 'settle-reading') {
      const demand = demandById(session, decision.effect.demandId)
      return {
        ...base,
        what: `Which reading of ${termById(decision.effect.termId).name} ${demand?.name ?? 'a report you raised'} applies`,
        said: READING_SAID[decision.action],
        where: WHERE['settle-reading'],
      }
    }

    if (decision.effect.kind === 'settle-mapping') {
      return {
        ...base,
        what: `Where ${attributeById(decision.effect.attributeId).name} is built, and by what steps`,
        said: MAPPING_SAID[decision.action],
        where: WHERE['settle-mapping'],
      }
    }

    return {
      ...base,
      what: `The ${decision.effect.category} check over ${attributeById(decision.effect.attributeId).name}`,
      said: CHECK_SAID[decision.action],
      where: WHERE['settle-check'],
    }
  })
}

/**
 * WHAT A DECISION ON A BREAK HANDS TO SOMEBODY ELSE.
 *
 * Two of the three actions are handovers and the third is not, and the
 * difference is the whole lead-time argument in miniature. Correcting means
 * somebody at the delivering entity has to change records and the month has to
 * be restated. Re-requesting means the same book has to be sent again. Both
 * leave the estate waiting.
 *
 * Accepting it with a reason does not: it is settled, on the record, by the
 * person who took it. Putting that on a desk too would be the environment
 * refusing to hear an answer it did not like — and it would make the queue
 * grow by one for every decision, which would say that deciding never resolves
 * anything.
 */
export interface Handover {
  id: string
  what: string
  waitingOn: string
  status: 'requested'
  says: string
  raisedAt: Period
  /** What cannot move until this does — the consumers reading the broken element. */
  blocking: string
}

/**
 * What is downstream of a datum, in words, so a handover can say what is
 * waiting on it. Read from the requirement register rather than from the
 * decision: what waits is whoever asks for the element, which is a fact about
 * the estate and not about the person who decided.
 */
function blockedBy(attributeId: string, period: Period): string {
  const reading = useCasesForAttribute(attributeId, period)
  const element = attributeById(attributeId).name

  return reading.length === 0
    ? `Nothing asks for ${element} as at ${periodLabel(period)}, so nothing downstream is waiting on this — which is worth saying, because it is the reason work like this can sit for years.`
    : `${reading.length} ${reading.length === 1 ? 'consumer reads' : 'consumers read'} ${element} — ${reading
        .map((useCaseId) => useCaseById(useCaseId).name)
        .join(' · ')}. Every one of them goes on reading it as it stands until this comes back.`
}

export function handovers(session: Session): Handover[] {
  return session.decisions.flatMap((decision) => {
    if (decision.action === 'reject') return []

    /*
      WHERE THE CHANGE ACTIONS' DECISIONS GO.

      None of them writes to a register — rung six of the ladder is empty and
      stays empty — so all any of them can do is put the work on the desk that
      would have to do it. That is not a weaker outcome than writing: it is
      where the lead time of this estate actually lives, and putting it on a
      named desk with what is waiting on it is the whole of the argument.
    */
    if (decision.effect.kind === 'settle-source') {
      const element = attributeById(decision.effect.attributeId).name
      const registered = decision.effect.sourceId

      return [
        {
          id: `handover:${decision.proposalId}`,
          what:
            registered === null
              ? `Find a register of record for ${element} and register it`
              : `Register ${sourceById(registered).name} as the record for ${element}${decision.action === 'adjust' && decision.adjustment !== undefined ? ` — ${decision.adjustment}` : ''}`,
          waitingOn:
            'data sourcing — a register of record is registered by them, and nothing in this environment writes to that register',
          status: 'requested' as const,
          says:
            registered === null
              ? 'Nothing in this estate holds it, so what has been handed on is a search rather than a registration. That is the fifth of the seven degrees, and the expensive end of this question by an order of magnitude.'
              : 'Settling which of two registers is the record is a decision; making it so is a registration, and the registration is theirs. Deciding it here takes the contest off the table and puts the paperwork on a desk.',
          raisedAt: decision.period,
          blocking: blockedBy(decision.effect.attributeId, decision.period),
        },
      ]
    }

    if (decision.effect.kind === 'amend-agreement') {
      const entity = entityById(decision.effect.entityId)
      const element = attributeById(decision.effect.attributeId).name

      return [
        {
          id: `handover:${decision.proposalId}`,
          what: `Draft and sign the amendment to the delivery agreement of ${entity.name} for ${element}${decision.action === 'adjust' && decision.adjustment !== undefined ? ` — ${decision.adjustment}` : ''}`,
          waitingOn: `data sourcing and ${entity.name} — a delivery agreement is a contract with a supplier, and it is signed on the supplier's own timetable`,
          status: 'requested' as const,
          says: 'Nothing is signed by deciding it. The amendment goes out as a draft against three prose documents kept by three people, and this is the longest of the three waits this environment records.',
          raisedAt: decision.period,
          blocking: blockedBy(decision.effect.attributeId, decision.period),
        },
      ]
    }

    /*
      SETTLING WHICH READING A REPORT APPLIES IS A DESK, LIKE THE REST OF THEM.

      Rung six of the ladder is empty here as it is everywhere: nothing in this
      environment writes to the lexicon. What accepting the proposal does is put
      the reading on the lexicon owner's desk with the reports that stop tying
      attached to it — and until they take a view, every one of those reports
      goes on filing its own figure.

      A rejection is filtered out above with every other rejection, and here that
      is exactly right: keeping this report's own reading is a decision that
      hands nobody anything. It is on the record, it is on the trail, and it
      leaves the estate where it stood.
    */
    if (decision.effect.kind === 'settle-reading') {
      const term = termById(decision.effect.termId)
      const demand = demandById(session, decision.effect.demandId)

      return [
        {
          id: `handover:${decision.proposalId}`,
          what: `Settle the reading of ${term.name} that ${demand?.name ?? 'the report you raised'} applies${decision.action === 'adjust' && decision.adjustment !== undefined ? ` — ${decision.adjustment}` : ''}`,
          waitingOn:
            'the lexicon owner — what a term means is agreed by them, and nothing in this environment writes to the lexicon',
          status: 'requested' as const,
          says: 'Following the reading already in force is the cheapest thing anybody does in this whole record and it still has to be agreed: the wording it settles under is the one other reports are already filing against. Until it is, they go on filing theirs.',
          raisedAt: decision.period,
          blocking: blockedBy(decision.effect.attributeId, decision.period),
        },
      ]
    }

    if (decision.effect.kind === 'settle-check') {
      const element = attributeById(decision.effect.attributeId).name

      return [
        {
          id: `handover:${decision.proposalId}`,
          what: `Write the ${decision.effect.category} check over ${element}${decision.action === 'adjust' && decision.adjustment !== undefined ? ` — ${decision.adjustment}` : ''}`,
          waitingOn:
            'the control owner — a check is written, signed and put into the monthly run by them, and nothing in this environment writes a rule',
          status: 'requested' as const,
          says: 'A drafted check nobody has taken a view on is a suggestion. This one has been settled, so it is on the desk of whoever would have to sign it — and until they do, nothing is watching this datum that was not watching it before.',
          raisedAt: decision.period,
          blocking: blockedBy(decision.effect.attributeId, decision.period),
        },
      ]
    }

    if (decision.effect.kind === 'settle-mapping') {
      const product = dataProductById(decision.effect.productId)
      const element = attributeById(decision.effect.attributeId).name
      const built = product.attributeIds.includes(decision.effect.attributeId)

      return [
        {
          id: `handover:${decision.proposalId}`,
          what: built
            ? `Write down what the undescribed steps building ${product.name} do, for ${element}${decision.action === 'adjust' && decision.adjustment !== undefined ? ` — ${decision.adjustment}` : ''}`
            : `Map ${element} into ${product.name}${decision.action === 'adjust' && decision.adjustment !== undefined ? ` — ${decision.adjustment}` : ''}`,
          waitingOn: `the owner of ${product.name} — the chain is theirs, and so is the month it would first be rebuilt in`,
          status: 'requested' as const,
          says: built
            ? 'The step runs either way. What is waiting is somebody reading it and writing down what it does, which is the only thing that turns a chain that runs into a chain that can be explained.'
            : 'Deciding where a datum should land is not landing it. The build runs on the product owner’s own release, and until it does every consumer of this datum goes on taking an extract nothing records.',
          raisedAt: decision.period,
          blocking: blockedBy(decision.effect.attributeId, decision.period),
        },
      ]
    }

    if (decision.effect.kind !== 'decide-deviation') return []

    const rule = ruleById(decision.effect.ruleId)
    const entity = entityById(decision.effect.entityId)
    const element = attributeById(rule.attributeId).name

    return [
      {
        id: `handover:${decision.proposalId}`,
        what:
          decision.action === 'accept'
            ? `Correct the ${element} records at ${entity.name} and restate ${periodLabel(decision.effect.period)}`
            : `Send ${periodLabel(decision.effect.period)} again from ${entity.name}${decision.adjustment === undefined ? '' : ` — ${decision.adjustment}`}`,
        waitingOn:
          decision.action === 'accept'
            ? `the data owner at ${entity.name} — the records are theirs and so is the restatement`
            : `${entity.name}'s delivery manager — a re-delivery is a run of their month, not of ours`,
        status: 'requested' as const,
        says:
          decision.action === 'accept'
            ? 'Deciding to correct something is not correcting it. The break comes off the queue of things nobody has taken a view on and goes onto the desk of the people who hold the records, which is where it will sit for as long as it sits.'
            : 'A re-delivery runs on the supplier’s timetable and not on the reporting one. This is the wait that shows up as a late close two months later, attributed to whoever was closest at the time.',
        raisedAt: decision.period,
        /*
          Read at the month the break is in rather than at the month it was
          decided in: what is waiting on it is whoever asked for the element
          then, and a decision taken in June about a break in March does not
          change who was reading it in March.
        */
        blocking: blockedBy(rule.attributeId, decision.effect.period),
      },
    ]
  })
}

/**
 * WHAT WOULD HAVE TO EXIST FOR ANY OF IT TO BE REAL WORK.
 *
 * Scoped to the ways in the visitor actually used, which is the honest
 * approximation and is said as one: a person who never opened Prove is not
 * being asked to fund the snapshot store on the strength of what they saw. What
 * they *did* walk declared, at each place, the thing it could not answer without
 * — and that declaration is the ask.
 *
 * Ranked by how many places in the environment need each one, because that
 * figure is the only part of the investment case nobody in the room can argue
 * away: it is arrived at by adding up sentences the screens wrote about
 * themselves, in places the visitor clicked on the way here.
 */
export interface TakingOn {
  capability: Capability
  /** How many places in the whole environment need it. */
  places: number
  /** How many of those places are on the ways in this visitor used. */
  placesHere: number
  /** Whether any initiative has been made responsible for it. */
  owned: boolean
}

export function takingOn(session: Session, alsoVisited: readonly TriggerId[] = []): TakingOn[] {
  const used = new Set<TriggerId>([...acts(session).map((act) => act.where), ...alsoVisited])
  if (session.requests.length > 0) used.add('explore')
  if (session.demands.length > 0) used.add('change')

  return capabilities
    .filter((capability) => capability.status === 'to-build')
    .map((capability) => ({
      capability,
      places: touchpointsFor(capability.id).length,
      placesHere: touchpointsFor(capability.id).filter((touchpoint) => used.has(touchpoint.triggerId)).length,
      owned: capability.initiativeIds.length > 0,
    }))
    .filter((row) => row.placesHere > 0)
    .sort((left, right) => right.places - left.places || left.capability.name.localeCompare(right.capability.name))
}

/** The triggers a capability breaks on, for a screen naming one. */
export function triggersBrokenBy(capabilityId: string): TriggerId[] {
  return triggersFor(capabilityId)
}

/** A capability by id, so a screen holding one does not reach past this file for the rest. */
export function capabilityFor(capabilityId: string): Capability {
  return capabilityById(capabilityId)
}
