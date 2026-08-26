import { useState } from 'react'
import type { Capability } from '../model/types'
import type { Register, RegisterLayer } from '../model/registers'
import type { ViewState } from '../routes'
import { bandById, bands } from '../model/bands'
import { AgentName } from '../ui/icons'
import {
  existingRegisters,
  infrastructureRegisterIds,
  registerById,
  registers,
  registersInLayer,
  registersOnTheDrawing,
} from '../model/registers'
import { blockById, blocks } from '../model/blocks'
import { capabilities, capabilitiesToBuild } from '../model/capabilities'
import { initiatives } from '../model/initiatives'
import { CURRENT_PERIOD } from '../model/periods'
import { useEstate } from '../ui/SessionContext'
import { Export } from '../ui/Export'
import { toCsv } from '../ui/csv'
import { typed } from '../ui/workbook'
import { ToBuild } from '../ui/ObjectDrawer'

/**
 * The bank's own architecture drawing, with this programme laid over it.
 *
 * **The four bands run left to right in the order the existing drawing runs,
 * carrying the same systems under the same functional names.** Recognisability
 * does half the work of persuasion here: a data architect who knows this estate
 * has to see their own picture before they see anything new drawn on it, or the
 * whole thing reads as somebody else's diagram about somebody else's bank. So
 * the bands and their systems are transcribed rather than reinterpreted, and
 * the system names sit behind the functional ones exactly as the model records
 * them.
 *
 * **Two layers are added, and they are marked as added.** A meaning layer above
 * the bands and an assurance layer running underneath all four. Both are drawn
 * in the language this environment uses for something that is not there —
 * dashed, tinted, with the absence stated in words — because *their absence
 * from the original is the finding*. Quietly folding them in as though the bank
 * had always drawn them would delete the one thing this screen exists to show:
 * that the two blocks carrying nearly every opportunity in this programme are
 * precisely the two its own pipeline drawing has no room for. Which blocks
 * those are is not written down here either; `coverageOfBands()` works it out
 * from where each block's answers do their reading, so the claim moves on its
 * own when a later plan adds a screen.
 *
 * **Two bands hold no register, and each says why.** An empty band that gives
 * its reason is information — delivery is a handoff, consumption is where you
 * land — and an empty band that says nothing looks like a bug in the drawing.
 *
 * **A register and a capability differ in shape, not only in colour.** A
 * register is a box: it has a name, a status and a place. A capability is a
 * marked chip *inside* the boxes it reads and writes — smaller, dashed, carrying
 * a diamond that no register carries. Colour disappears when this is printed
 * for a steering committee and it disappears for a colour-blind reader, and
 * this screen cannot afford to be legible only in one of its two most likely
 * viewings.
 *
 * **The switch is what the screen is for.** *Show only what exists today* takes
 * away both added layers, every capability, and the one register on a band that
 * has not been built — and what is left is the bank's drawing, unaltered. It is
 * a plain button at the top rather than an option inside a menu, because the
 * before-and-after is the argument and an argument nobody finds is not made.
 *
 * **Density is answered with filters that account for themselves.** Nineteen
 * capabilities attached across nineteen registers is a lot of chips, and the honest
 * response is to let a reader cut the picture down by initiative, by person, by
 * wave or to what has still to be built — never to thin it silently. Every
 * filter reports what it left out, in figures, in the same line.
 */

/** How a capability touches a register. Three groups per box, so nothing is drawn twice. */
type Direction = 'reads' | 'writes' | 'both'

const DIRECTION_LABELS: Record<Direction, string> = {
  reads: 'Reads it',
  writes: 'Writes back to it',
  both: 'Reads it and writes back',
}

const LAYER_TITLES: Record<RegisterLayer, string> = {
  meaning: 'The meaning layer',
  assurance: 'The assurance layer',
}

const LAYER_NOTES: Record<RegisterLayer, string> = {
  meaning:
    'What the data means — the lexicon, the policy it rests on, the requests raised against it. It feeds every band below and appears on none of them.',
  assurance:
    'Whether the data can be trusted — the rules, the controls, the evidence, the lineage. It runs underneath all four bands at once, which is exactly why a drawing of four bands has nowhere to put it.',
}

function directionOf(capability: Capability, registerId: string): Direction | null {
  const reads = capability.reads.includes(registerId)
  const writes = capability.writes.includes(registerId)
  if (reads && writes) return 'both'
  if (reads) return 'reads'
  if (writes) return 'writes'
  return null
}

/** The people, taken from the initiatives rather than listed again. One owner cell carries two names. */
function people(): string[] {
  return [...new Set(initiatives.flatMap((initiative) => initiative.owner.split(' / ')))].sort()
}

/**
 * One capability, attached to one register.
 *
 * A button rather than a div, because every chip in this picture is a way
 * through to the thing itself. The diamond is the shape that separates a
 * capability from a register and is hidden from a screen reader, which gets the
 * same distinction from the label instead — "capability" is in the words.
 */
function CapabilityNode({
  capability,
  direction,
  selected,
  onSelect,
}: {
  capability: Capability
  direction: Direction
  selected: boolean
  onSelect: (capabilityId: string) => void
}) {
  return (
    <li>
      <button
        type="button"
        data-testid="capability-node"
        className={selected ? 'arch__cap arch__cap--on' : 'arch__cap'}
        aria-label={`${capability.name} — a capability that does not exist yet. ${DIRECTION_LABELS[direction]}.`}
        aria-pressed={selected}
        onClick={() => onSelect(capability.id)}
      >
        <span className="arch__cap-mark" aria-hidden="true" />
        {/* The whole row is this screen's own control, so the ⓘ has nowhere to go inside it — see `bare`. */}
        <AgentName capabilityId={capability.id} bare />
      </button>
    </li>
  )
}

/**
 * One register, and everything hanging off it.
 *
 * The count above the chips is there for the reader who is not going to read
 * ninety-eight names — one chip per capability per register, because
 * `directionOf` gives a capability that both reads and writes one register a
 * single chip that says so rather than two. Summing the reads and the writes
 * in the catalogue gets a hundred and nine, and a hundred and nine is a
 * quantity this screen never draws: fifteen capabilities write to the
 * provenance log and one touches agent orchestration, and that difference is
 * the argument for building the first one first.
 *
 * **Every figure written into a comment on this screen is transcribed into a
 * test**, in `ArchitectureView.test.tsx` under *the figures its comments
 * state* — the chips drawn, the reads and writes summed, the fifteen and the
 * one named just above, the nineteen across nineteen at the top of this file,
 * and the ten in `capabilitiesInPicture`. Three of them drifted
 * inside one task apiece and were pinned by nothing, which is how a paragraph
 * that reads as reasoning turns into a paragraph that is quietly false. Change
 * the catalogue and that test fails; the failure is the reminder to come back
 * here and edit the prose.
 */
function RegisterBox({
  register,
  shown,
  capabilitiesInPicture,
  selected,
  onSelect,
}: {
  register: Register
  shown: Capability[]
  /**
   * Whether this picture is showing capabilities at all. It is not the same
   * question as whether any are attached here, and conflating the two put a
   * falsehood on the screen: under *show only what exists today* every register
   * announced that nothing read or wrote it, which reads as a claim about the
   * register when it is a fact about the switch. Ten capabilities read the
   * store; the switch had merely taken them away.
   */
  capabilitiesInPicture: boolean
  selected: string | null
  onSelect: (capabilityId: string) => void
}) {
  const attached = shown
    .map((capability) => ({ capability, direction: directionOf(capability, register.id) }))
    .filter((entry): entry is { capability: Capability; direction: Direction } => entry.direction !== null)

  /**
   * Every register still to be built is also a capability in the catalogue,
   * under the same id — it has to be, or nothing in the plan would ever build
   * it. Guarded rather than assumed: a register that lost its capability would
   * otherwise crash the screen instead of simply not offering the way through.
   */
  const buildsIt = register.status === 'to-build' ? capabilities.find((entry) => entry.id === register.id) : undefined

  return (
    <div
      className={register.status === 'to-build' ? 'arch__register arch__register--to-build' : 'arch__register'}
      data-testid={register.status === 'to-build' ? 'register-to-build' : 'register-exists'}
    >
      <p className="arch__register-name">
        {register.name}
        {register.status === 'to-build' && <ToBuild />}
      </p>
      <p className="arch__register-holds">{register.holds}</p>

      {buildsIt !== undefined && (
        <p className="arch__register-builds">
          <AgentName capabilityId={buildsIt.id} onOpenCapability={onSelect} />{' '}
          is what would build it
        </p>
      )}

      {capabilitiesInPicture && (
        <p className="arch__register-count">
          {attached.length === 0
            ? 'No capability left in this filtered picture reads or writes it'
            : `${attached.length} of the capabilities read or write it`}
        </p>
      )}

      {(['reads', 'writes', 'both'] as Direction[]).map((direction) => {
        const group = attached.filter((entry) => entry.direction === direction)
        if (group.length === 0) return null

        return (
          <div className="arch__group" key={direction}>
            <p className="arch__group-label">
              {DIRECTION_LABELS[direction]} · {group.length}
            </p>
            <ul className="arch__caps">
              {group.map((entry) => (
                <CapabilityNode
                  key={entry.capability.id}
                  capability={entry.capability}
                  direction={direction}
                  selected={selected === entry.capability.id}
                  onSelect={onSelect}
                />
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

/** A layer the existing drawing has no room for, drawn as an addition and labelled as one. */
function Layer({
  layer,
  shown,
  shownRegisters,
  capabilitiesInPicture,
  selected,
  onSelect,
}: {
  layer: RegisterLayer
  shown: Capability[]
  shownRegisters: Register[]
  capabilitiesInPicture: boolean
  selected: string | null
  onSelect: (capabilityId: string) => void
}) {
  const held = registersInLayer(layer)
  const visible = held.filter((register) => shownRegisters.includes(register))

  return (
    <section className="arch__layer" data-testid="layer" aria-label={LAYER_TITLES[layer]}>
      <header className="arch__layer-head">
        <h2 className="arch__layer-title">{LAYER_TITLES[layer]}</h2>
        <p className="arch__layer-added">
          Added here · not on the bank’s drawing · {held.length} registers
        </p>
      </header>
      <p className="arch__layer-note">{LAYER_NOTES[layer]}</p>

      <div className="arch__layer-registers">
        {visible.map((register) => (
          <RegisterBox
            key={register.id}
            register={register}
            shown={shown}
            capabilitiesInPicture={capabilitiesInPicture}
            selected={selected}
            onSelect={onSelect}
          />
        ))}
      </div>

      {visible.length < held.length && (
        <p className="arch__note">
          {held.length - visible.length} of its {held.length} registers are filtered out of this picture, not missing
          from it.
        </p>
      )}
    </section>
  )
}

export function ArchitectureView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  /**
   * The switch and the filters are component state rather than URL state, and
   * that is a deliberate limit rather than an oversight: the URL carries where
   * a visitor is and what they have open, which is what gets forwarded. A
   * picture cut down to one owner is a thing you do in the room, in front of
   * the person whose name is on it, and it lasts about as long as the question.
   */
  const [existingOnly, setExistingOnly] = useState(false)
  const [initiative, setInitiative] = useState('all')
  const [person, setPerson] = useState('all')
  const [wave, setWave] = useState('all')
  const [toBuildOnly, setToBuildOnly] = useState(false)

  const coverage = estate.coverageOfBands()
  const missing = coverage.blocksNotOnTheDrawing.map((blockId) => blockById(blockId).label)
  const onDrawing = registersOnTheDrawing()
  const onDrawingExisting = onDrawing.filter((register) => register.status === 'exists')
  /*
    Counted from the catalogue's own function, like the nav's figure and the
    investment list. The same filter written out here would have agreed with
    them right up until the day it did not.
  */
  const stillToBuild = capabilitiesToBuild().length

  /**
   * The switch overrules everything. Nothing that does not exist survives it —
   * not a layer, not a capability, and not the one register sitting on a band
   * that has not been built. A picture claiming to be "what exists today" with
   * something unbuilt still in it would undo the whole point of showing the two
   * side by side.
   */
  const shownCapabilities = existingOnly
    ? []
    : capabilities.filter((capability) => {
        if (initiative === 'none' && capability.initiativeIds.length > 0) return false
        if (initiative !== 'all' && initiative !== 'none' && !capability.initiativeIds.includes(initiative)) return false
        if (person !== 'all') {
          const owners = capability.initiativeIds.flatMap((id) => {
            const found = initiatives.find((candidate) => candidate.id === id)
            return found ? found.owner.split(' / ') : []
          })
          if (!owners.includes(person)) return false
        }
        if (wave !== 'all' && !estate.waves.some((entry) => entry.number === Number(wave) && entry.capabilityIds.includes(capability.id)))
          return false
        if (toBuildOnly && capability.status !== 'to-build') return false
        return true
      })

  const shownRegisters = registers.filter((register) => {
    if (existingOnly) return register.bandId !== null && register.status === 'exists'
    if (toBuildOnly) return register.status === 'to-build'
    return true
  })

  const hiddenCapabilities = capabilities.length - shownCapabilities.length
  const hiddenRegisters = registers.length - shownRegisters.length
  const infrastructure = infrastructureRegisterIds
    .map((id) => registerById(id))
    .filter((register) => shownRegisters.includes(register))

  function select(capabilityId: string) {
    onChange({ ...view, selected: capabilityId })
  }

  return (
    <section className="list">
      <header className="list__head">
        <h1 className="list__title">Architecture</h1>
        <hr className="list__rule" />

        {/*
          TWO SENTENCES, AND THEN THE PICTURE. Both paragraphs below were half
          again as long, and on a 1440×860 laptop the header alone pushed the
          first band off the bottom of the screen — an essay about a drawing
          instead of the drawing. Nothing was dropped; everything was said
          shorter.
        */}
        <p className="list__caption">
          <strong>The {bands.length} bands below are the bank’s own drawing</strong>, in its order and under its own
          names —
          so that anybody who knows this estate recognises it before being shown anything new on it.
        </p>

        {/*
          The finding, and it is derived rather than asserted: coverageOfBands()
          decides which blocks the drawing depicts by counting where each
          block's answers actually do their reading. Written down as a sentence
          it would be a claim that quietly stopped being true; counted, it moves
          the day a later plan adds a screen whose answers read from the bands.
        */}
        <p className="list__caption" data-testid="not-on-the-drawing">
          <strong>
            {missing.length} of the {blocks.length} blocks are not on it at all
          </strong>{' '}
          — {missing.join(' and ')}. A pipeline drawing depicts transport, so it has nowhere to put the{' '}
          <strong>meaning</strong> travelling through the pipes or the <strong>assurance</strong> that any of it can be
          trusted. Those are the two layers added below, and they carry nearly every opportunity in this programme.
        </p>
      </header>

      <div className="arch__controls">
        {/*
          The one control that makes the conversation, given the plain
          prominence of a button rather than being filed under options. Clicking
          it twice is the whole argument: this is what you have, this is what is
          proposed.
        */}
        <button
          className="button arch__switch"
          type="button"
          aria-pressed={existingOnly}
          onClick={() => setExistingOnly(!existingOnly)}
        >
          {existingOnly ? 'Show what is proposed as well' : 'Show only what exists today'}
        </button>

        <p className="arch__switch-note">
          {existingOnly ? (
            <>
              <strong>This is the drawing the bank has today.</strong> {bands.length} bands and the{' '}
              {onDrawingExisting.length} registers on them. Taken away: {registers.length - onDrawing.length} registers
              the drawing has no room for, {onDrawing.length - onDrawingExisting.length} on a band that has not been
              built, and {stillToBuild} of the {capabilities.length} capabilities — which is all of them.
            </>
          ) : (
            <>
              The bank has {bands.length} bands and {onDrawingExisting.length} registers on them. Proposed here:{' '}
              {registers.length - onDrawing.length} registers off the drawing,{' '}
              {onDrawing.length - onDrawingExisting.length} on a band and still to be built, and {capabilities.length}{' '}
              capabilities attached to what they read and write.
            </>
          )}
        </p>

        <div className="arch__filters">
          <label className="arch__filter">
            <span className="arch__filter-label">Initiative</span>
            <select
              className="arch__select"
              value={initiative}
              disabled={existingOnly}
              onChange={(event) => setInitiative(event.target.value)}
            >
              <option value="all">All {initiatives.length}, and the work nobody owns</option>
              {initiatives.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
              <option value="none">Nobody owns it</option>
            </select>
          </label>

          <label className="arch__filter">
            <span className="arch__filter-label">Owner</span>
            <select
              className="arch__select"
              value={person}
              disabled={existingOnly}
              onChange={(event) => setPerson(event.target.value)}
            >
              <option value="all">Everyone</option>
              {people().map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="arch__filter">
            <span className="arch__filter-label">Build wave</span>
            <select
              className="arch__select"
              value={wave}
              disabled={existingOnly}
              onChange={(event) => setWave(event.target.value)}
            >
              <option value="all">Every wave</option>
              {estate.waves.map((entry) => (
                <option key={entry.number} value={String(entry.number)}>
                  {entry.number} · {entry.name}
                </option>
              ))}
            </select>
          </label>

          <label className="arch__filter arch__filter--check">
            <input
              type="checkbox"
              checked={toBuildOnly}
              disabled={existingOnly}
              onChange={(event) => setToBuildOnly(event.target.checked)}
            />
            <span className="arch__filter-label">Only what still has to be built</span>
          </label>
        </div>

        {/*
          A filtered picture that does not account for what it dropped is worse
          than a filtered table: a table at least leaves rows to count. So every
          filter reports its own removals here, in figures, whether or not it
          removed anything.
        */}
        <p className="list__filtered" data-testid="filtered">
          {existingOnly ? (
            <>
              The filters are off while the drawing shows only what exists — there is nothing proposed left for them to
              cut down. All {capabilities.length} capabilities are out of the picture, and the switch above puts them
              back.
            </>
          ) : hiddenCapabilities === 0 && hiddenRegisters === 0 ? (
            <>
              All {capabilities.length} capabilities and all {registers.length} registers are in the picture. No filter
              is leaving anything out.
            </>
          ) : (
            <>
              Showing {shownCapabilities.length} of the {capabilities.length} capabilities and {shownRegisters.length} of
              the {registers.length} registers. {hiddenCapabilities} capabilities and {hiddenRegisters} registers are
              left out by the filters — clearing them brings every one back.
            </>
          )}
        </p>

        {/*
          The one filter that currently removes nothing, saying so itself. Not
          one of the nineteen exists, so "only what still has to be built" is
          the whole catalogue — which is the finding rather than a broken
          control, and a reader who ticks it and sees no change deserves the
          reason rather than a shrug.
        */}
        {toBuildOnly && !existingOnly && (
          <p className="list__filtered">
            Every capability in the catalogue is still to be built, so that tick takes none of them away. It takes away
            the {existingRegisters().length} registers that do exist, which is the picture of what this programme would add.
          </p>
        )}

        {/*
          THE REGISTER LIST, AS SOMETHING THAT LEAVES THE DRAWING.

          The picture is the argument in the room; the list is what the person
          whose name is on one of these rows takes back to their desk. It is
          built from the registers actually in the picture rather than from the
          catalogue, so a drawing cut down to one owner exports that owner's
          registers and says so on its cover — the same rule every table here
          follows about a filter.
        */}
        <Export
          build={() => toCsv(registerRows(shownRegisters))}
          sheets={() => [
            {
              name: 'Registers on the drawing',
              columns: REGISTER_COLUMNS,
              rows: registerRows(shownRegisters)
                .slice(1)
                .map((row) => row.map(typed)),
              emptyBecause: 'Every filter above is cutting everything out, so there is no register left in the picture.',
            },
          ]}
          what="Registers in the architecture"
          question="Which registers does this architecture rest on, which of them exist, and what does each hold?"
          period={CURRENT_PERIOD}
          rows={shownRegisters.length}
          label={`Export ${shownRegisters.length} ${shownRegisters.length === 1 ? 'register' : 'registers'} as CSV`}
        />
      </div>

      <div className="arch">
        {!existingOnly && (
          <Layer
            layer="meaning"
            shown={shownCapabilities}
            shownRegisters={shownRegisters}
            capabilitiesInPicture={!existingOnly}
            selected={view.selected}
            onSelect={select}
          />
        )}

        {/*
          The bands, in the order of the drawing they came from. Comparable
          shapes, one column each, systems above the registers — because on the
          original the systems are what the band *is*, and a band that led with
          its registers would already be a different picture.
        */}
        <div className="arch__bands">
          {estate.bandUsage().map((band) => {
            const definition = bands.find((candidate) => candidate.id === band.bandId)!
            const visible = band.registers.filter((register) => shownRegisters.includes(register))

            return (
              <section className="arch__band" key={band.bandId} aria-label={band.label}>
                {/*
                  Sticky, and carrying the "holds no register" fact in the
                  label itself. The picture is nearly four thousand pixels tall
                  at 1440×860, and with the label scrolled away the four columns
                  stopped reading as four bands at all — the recognisability the
                  whole screen is built on lasted exactly one viewport. The
                  empty bands were worse: their reason scrolled off and left a
                  blank column, which is precisely the "looks like a bug"
                  the reason was written to prevent.
                */}
                <h2 className="arch__band-label" data-testid="band-label">
                  {band.label}
                  {band.holdsNone !== null && <span className="arch__band-none"> · holds no register</span>}
                </h2>

                <ul className="arch__systems">
                  {definition.systems.map((system) => (
                    <li className="arch__system" key={system.name}>
                      {system.name}
                      {system.systemName !== null && <span className="arch__system-name"> ({system.systemName})</span>}
                    </li>
                  ))}
                </ul>

                {band.holdsNone !== null ? (
                  <p className="arch__holds-none" data-testid="band-holds-none">
                    <strong>No register describes this band.</strong> {band.holdsNone}
                  </p>
                ) : (
                  <>
                    {visible.map((register) => (
                      <RegisterBox
                        key={register.id}
                        register={register}
                        shown={shownCapabilities}
                        capabilitiesInPicture={!existingOnly}
                        selected={view.selected}
                        onSelect={select}
                      />
                    ))}
                    {visible.length < band.registers.length && (
                      <p className="arch__note">
                        {band.registers.length - visible.length} of its {band.registers.length} registers are filtered
                        out of this picture, not missing from it.
                      </p>
                    )}
                  </>
                )}
              </section>
            )
          })}
        </div>

        {!existingOnly && (
          <Layer
            layer="assurance"
            shown={shownCapabilities}
            shownRegisters={shownRegisters}
            capabilitiesInPicture={!existingOnly}
            selected={view.selected}
            onSelect={select}
          />
        )}

        {/*
          Neither a band nor a layer. Orchestration does not carry meaning, does
          not establish assurance and moves nothing — it sits under the whole
          picture, and giving it a home it does not have would make the two
          layers above look like a filing convenience rather than a finding.
        */}
        {!existingOnly && infrastructure.length > 0 && (
          <section className="arch__infra" aria-label="Under the whole picture">
            <p className="arch__layer-added">Added here · under the whole picture · neither band nor layer</p>
            <div className="arch__layer-registers">
              {infrastructure.map((register) => (
                <RegisterBox
                  key={register.id}
                  register={register}
                  shown={shownCapabilities}
                  capabilitiesInPicture={!existingOnly}
                  selected={view.selected}
                  onSelect={select}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  )
}

/**
 * The register list behind the drawing, as rows.
 *
 * Built from the registers in the picture rather than from the catalogue, so a
 * filtered drawing exports what it shows — the same rule every table in this
 * environment follows about a filter, on the one screen that has no table to
 * read it off.
 */
const REGISTER_COLUMNS: readonly string[] = [
  'Register',
  'What it holds',
  'Which layer',
  'Which band',
  'Does it exist today',
  'Capabilities that read it',
]

function registerRows(shown: readonly Register[]): string[][] {
  return [
    [...REGISTER_COLUMNS],
    ...shown.map((register) => [
      register.name,
      register.holds,
      register.layer ?? 'On no layer',
      register.bandId === null ? 'Off the drawing' : bandById(register.bandId).label,
      register.status === 'exists' ? 'Yes' : 'No — still to be built',
      `${capabilities.filter((capability) => capability.reads.includes(register.id)).length}`,
    ]),
  ]
}
