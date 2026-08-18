import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import PptxGenJS from 'pptxgenjs'
import { content } from '../src/content'
import type { InitiativeId, Lever, TshirtSize } from '../src/content/types'
import { calculateStep } from '../src/session/businessCase'
import { emptySession, parseSession } from '../src/session/store'
import type { SessionState } from '../src/session/types'

// ---------------------------------------------------------------------------
// Deck model — pure, testable, no pptxgenjs in sight. `buildDeckModel` turns
// the static content plus one captured session into everything a slide needs
// to say. Whether a figure is missing (no FTE baseline yet, no response
// recorded, no commitment made) is carried explicitly rather than
// approximated with a zero or an empty string, because a deck generated
// before a session has happened is a legitimate artefact — it is the deck a
// facilitator walks in with, and it must say "not captured yet", not lie
// with a zero.
// ---------------------------------------------------------------------------

export interface DeckOpportunityRow {
  id: string
  sequence: number
  title: string
  lever: Lever
  buildSize: TshirtSize
  materialitySize: TshirtSize
}

/** A response the owner gave on one opportunity. `detail` is the reason (ruled out)
 * or the condition (conditional) — empty for a believed response, which needs neither. */
export interface DeckResponseRow {
  title: string
  detail: string
}

export interface DeckAddition {
  title: string
  note: string
  stepNumber: number
}

export interface DeckStepFigure {
  stepNumber: number
  hasBaseline: boolean
  fte: number | null
  freedFte: number
  residualReviewFte: number
}

export interface DeckModel {
  fileName: string
  title: string
  subtitle: string
  initiativeNumber: number
  kicker: string
  ownerNames: string[]
  /** Owner name(s), joined for a credit line — "Willem Klomp" or "Martijn Blaak and Cynthia Moussa". */
  ownerCredit: string
  opportunities: DeckOpportunityRow[]
  believed: DeckResponseRow[]
  ruledOut: DeckResponseRow[]
  conditional: DeckResponseRow[]
  /** False when this initiative's opportunities have no recorded response at all — the
   * three buckets above are then all empty, and the slide should say so rather than
   * silently showing nothing. */
  hasAnyResponses: boolean
  additions: DeckAddition[]
  stepFigures: DeckStepFigure[]
  /** False when none of this initiative's steps have an FTE baseline yet. */
  hasAnyBaseline: boolean
  totalFreedFte: number
  totalResidualReviewFte: number
  /** What the owner took on. Null when nothing was recorded — distinct from an empty string. */
  commitment: string | null
}

export function buildDeckModel(initiativeId: InitiativeId, session: SessionState): DeckModel {
  const initiative = content.initiatives.find((i) => i.id === initiativeId)
  if (!initiative) {
    throw new Error(`Unknown initiative id: ${initiativeId}`)
  }

  const opportunities = content.opportunities
    .filter((o) => o.initiativeId === initiativeId)
    .slice()
    .sort((a, b) => a.sequence - b.sequence)

  const opportunityById = new Map(opportunities.map((o) => [o.id, o]))

  const believed: DeckResponseRow[] = []
  const ruledOut: DeckResponseRow[] = []
  const conditional: DeckResponseRow[] = []
  let responseCount = 0

  for (const response of session.responses) {
    const opportunity = opportunityById.get(response.opportunityId)
    if (!opportunity) continue
    responseCount += 1

    if (response.verdict === 'believe') {
      believed.push({ title: opportunity.title, detail: '' })
    } else if (response.verdict === 'blocked') {
      ruledOut.push({ title: opportunity.title, detail: response.note })
    } else {
      conditional.push({ title: opportunity.title, detail: response.note })
    }
  }

  const additions: DeckAddition[] = session.additions
    .filter((a) => a.initiativeId === initiativeId)
    .map((a) => ({ title: a.title, note: a.note, stepNumber: a.stepNumber }))

  const stepFigures: DeckStepFigure[] = initiative.stepNumbers.map((stepNumber) => {
    const input = session.stepInputs[stepNumber]
    if (!input) {
      return { stepNumber, hasBaseline: false, fte: null, freedFte: 0, residualReviewFte: 0 }
    }
    const result = calculateStep(input)
    return {
      stepNumber,
      hasBaseline: result.hasBaseline,
      fte: input.fte,
      freedFte: result.freedFte,
      residualReviewFte: result.residualReviewFte,
    }
  })

  const ownerNames = initiative.owners.map((o) => o.fullName)

  return {
    fileName: `initiative-${initiative.number}-${initiative.id}.pptx`,
    title: initiative.title,
    subtitle: initiative.objective,
    initiativeNumber: initiative.number,
    kicker: `Initiative ${initiative.number}`,
    ownerNames,
    ownerCredit: ownerNames.join(' and '),
    opportunities: opportunities.map((o) => ({
      id: o.id,
      sequence: o.sequence,
      title: o.title,
      lever: o.lever,
      buildSize: o.buildSize,
      materialitySize: o.materialitySize,
    })),
    believed,
    ruledOut,
    conditional,
    hasAnyResponses: responseCount > 0,
    additions,
    stepFigures,
    hasAnyBaseline: stepFigures.some((s) => s.hasBaseline),
    totalFreedFte: stepFigures.reduce((sum, s) => sum + s.freedFte, 0),
    totalResidualReviewFte: stepFigures.reduce((sum, s) => sum + s.residualReviewFte, 0),
    commitment: session.commitments[initiativeId] ?? null,
  }
}

// ---------------------------------------------------------------------------
// Brand
// ---------------------------------------------------------------------------

/** Official ABN AMRO palette — src/styles/tokens.css is the source of truth.
 * No `#`, no alpha: pptxgenjs corrupts the file on either. There is no red
 * and no gold in this palette; do not invent one for "ruled out" or "risk". */
const COLOR = {
  green: '009286',
  greenDark: '004C4C',
  petrol: '00646C',
  yellow: 'F3C000',
  darkGrey: '54646C',
  mediumGrey: '79838C',
  lightGrey: 'BBBEC3',
  white: 'FFFFFF',
  greenVLight: 'F2FAF9',
} as const

const FONT = 'Calibri'

const LEVER_LABEL: Record<Lever, string> = {
  ai: 'AI',
  automation: 'Automation',
  both: 'AI and automation',
}

const SHIELD_PATH = join(process.cwd(), 'public/brand/abn-shield.png')

function kicker(text: string): string {
  return text.toUpperCase()
}

// ---------------------------------------------------------------------------
// Slide builders — each takes the presentation and the model, and adds
// exactly one slide. No option object is ever reused across two addText/
// addShape calls: pptxgenjs mutates the object it is given, so every call
// below gets its own freshly-built literal.
// ---------------------------------------------------------------------------

function addTitleSlide(pres: PptxGenJS, model: DeckModel): void {
  const slide = pres.addSlide()
  slide.background = { color: COLOR.greenDark }

  slide.addImage({ path: SHIELD_PATH, x: 11.9, y: 0.5, w: 0.7, h: 0.88 })

  slide.addText(kicker(model.kicker), {
    x: 0.7,
    y: 2.5,
    w: 11,
    h: 0.5,
    fontFace: FONT,
    fontSize: 14,
    bold: true,
    color: COLOR.yellow,
    charSpacing: 2,
    margin: 0,
  })

  slide.addText(model.title, {
    x: 0.7,
    y: 3.0,
    w: 11.9,
    h: 1.6,
    fontFace: FONT,
    fontSize: 34,
    bold: true,
    color: COLOR.white,
    margin: 0,
    valign: 'top',
  })

  slide.addText(model.subtitle, {
    x: 0.7,
    y: 4.6,
    w: 11.2,
    h: 0.8,
    fontFace: FONT,
    fontSize: 16,
    color: COLOR.white,
    margin: 0,
  })

  slide.addText(`Owner: ${model.ownerCredit}`, {
    x: 0.7,
    y: 6.6,
    w: 11.2,
    h: 0.4,
    fontFace: FONT,
    fontSize: 13,
    color: COLOR.lightGrey,
    margin: 0,
  })
}

function addSectionHeader(slide: PptxGenJS.Slide, kickerText: string, heading: string): void {
  slide.addText(kicker(kickerText), {
    x: 0.6,
    y: 0.4,
    w: 12.1,
    h: 0.4,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: COLOR.petrol,
    charSpacing: 2,
    margin: 0,
  })
  slide.addText(heading, {
    x: 0.6,
    y: 0.78,
    w: 12.1,
    h: 0.6,
    fontFace: FONT,
    fontSize: 24,
    bold: true,
    color: COLOR.greenDark,
    margin: 0,
  })
}

function addUseCasesSlide(pres: PptxGenJS, model: DeckModel): void {
  const slide = pres.addSlide()
  slide.background = { color: COLOR.white }
  addSectionHeader(slide, model.kicker, 'Use cases')

  const headerRow = [
    { text: '#', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'Use case', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'Lever', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'Build size', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'Benefit size', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
  ]

  const bodyRows = model.opportunities.map((o, index) => {
    const zebra = index % 2 === 1 ? COLOR.greenVLight : COLOR.white
    return [
      { text: String(o.sequence), options: { color: COLOR.darkGrey, fill: { color: zebra } } },
      { text: o.title, options: { color: COLOR.darkGrey, fill: { color: zebra }, fontSize: 12 } },
      { text: LEVER_LABEL[o.lever], options: { color: COLOR.darkGrey, fill: { color: zebra } } },
      { text: o.buildSize, options: { color: COLOR.darkGrey, fill: { color: zebra } } },
      { text: o.materialitySize, options: { color: COLOR.darkGrey, fill: { color: zebra } } },
    ]
  })

  slide.addTable([headerRow, ...bodyRows], {
    x: 0.6,
    y: 1.6,
    w: 12.1,
    colW: [0.6, 7.5, 1.7, 1.15, 1.15],
    fontFace: FONT,
    fontSize: 13,
    valign: 'middle',
    autoPage: false,
    margin: [4, 6, 4, 6],
    border: { type: 'solid', color: COLOR.lightGrey, pt: 0.5 },
  })
}

/** One slide per response bucket — believed, ruled out, conditional. Shares the same
 * shape: a title bullet list, each carrying its detail line where the bucket has one. */
function addResponseSlide(
  pres: PptxGenJS,
  model: DeckModel,
  opts: { kickerText: string; heading: string; rows: DeckResponseRow[]; emptyText: string; detailLabel: string | null },
): void {
  const slide = pres.addSlide()
  slide.background = { color: COLOR.white }
  addSectionHeader(slide, opts.kickerText, opts.heading)

  if (!model.hasAnyResponses || opts.rows.length === 0) {
    slide.addText(opts.emptyText, {
      x: 0.6,
      y: 1.8,
      w: 12.1,
      h: 1,
      fontFace: FONT,
      fontSize: 16,
      italic: false,
      color: COLOR.mediumGrey,
      margin: 0,
    })
    return
  }

  const items = opts.rows.map((row, index) => {
    const text = opts.detailLabel && row.detail ? `${row.title} — ${opts.detailLabel}: ${row.detail}` : row.title
    return {
      text,
      options: {
        bullet: true,
        breakLine: index < opts.rows.length - 1,
        fontFace: FONT,
        fontSize: 15,
        color: COLOR.darkGrey,
        paraSpaceAfter: 12,
      },
    }
  })

  slide.addText(items, {
    x: 0.6,
    y: 1.7,
    w: 12.1,
    h: 5.4,
    margin: 0,
    valign: 'top',
    fit: 'shrink',
  })
}

function addAdditionsSlide(pres: PptxGenJS, model: DeckModel): void {
  const slide = pres.addSlide()
  slide.background = { color: COLOR.white }
  addSectionHeader(slide, model.kicker, `${model.ownerCredit}'s own additions`)

  if (model.additions.length === 0) {
    slide.addText('No additions were raised in this session.', {
      x: 0.6,
      y: 1.8,
      w: 12.1,
      h: 1,
      fontFace: FONT,
      fontSize: 16,
      color: COLOR.mediumGrey,
      margin: 0,
    })
    return
  }

  const items = model.additions.map((addition, index) => ({
    text: `${addition.title} (step ${addition.stepNumber}) — ${addition.note}`,
    options: {
      bullet: true,
      breakLine: index < model.additions.length - 1,
      fontFace: FONT,
      fontSize: 15,
      color: COLOR.darkGrey,
      paraSpaceAfter: 12,
    },
  }))

  slide.addText(items, {
    x: 0.6,
    y: 1.7,
    w: 12.1,
    h: 5.4,
    margin: 0,
    valign: 'top',
    fit: 'shrink',
  })
}

function formatFte(value: number): string {
  return `${value.toFixed(1)} FTE`
}

function addBusinessCaseSlide(pres: PptxGenJS, model: DeckModel): void {
  const slide = pres.addSlide()
  slide.background = { color: COLOR.white }
  addSectionHeader(slide, model.kicker, 'Business case')

  if (!model.hasAnyBaseline) {
    slide.addText('No FTE baseline was captured for this initiative\'s steps yet — ask the owner before this figure can be shown.', {
      x: 0.6,
      y: 1.8,
      w: 12.1,
      h: 1,
      fontFace: FONT,
      fontSize: 16,
      color: COLOR.mediumGrey,
      margin: 0,
    })
    return
  }

  const headerRow = [
    { text: 'Step', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'FTE today', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'Freed capacity', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
    { text: 'Residual review effort', options: { bold: true, color: COLOR.white, fill: { color: COLOR.greenDark } } },
  ]

  const bodyRows = model.stepFigures.map((step, index) => {
    const zebra = index % 2 === 1 ? COLOR.greenVLight : COLOR.white
    return [
      { text: `Step ${step.stepNumber}`, options: { color: COLOR.darkGrey, fill: { color: zebra } } },
      {
        text: step.hasBaseline ? formatFte(step.fte ?? 0) : 'Not captured',
        options: { color: COLOR.darkGrey, fill: { color: zebra } },
      },
      {
        text: step.hasBaseline ? formatFte(step.freedFte) : '—',
        options: { color: COLOR.darkGrey, fill: { color: zebra } },
      },
      {
        text: step.hasBaseline ? formatFte(step.residualReviewFte) : '—',
        options: { color: COLOR.darkGrey, fill: { color: zebra } },
      },
    ]
  })

  slide.addTable([headerRow, ...bodyRows], {
    x: 0.6,
    y: 1.6,
    w: 12.1,
    colW: [2.6, 3.17, 3.17, 3.16],
    fontFace: FONT,
    fontSize: 13,
    valign: 'middle',
    autoPage: false,
    margin: [4, 6, 4, 6],
    border: { type: 'solid', color: COLOR.lightGrey, pt: 0.5 },
  })

  slide.addText(kicker('Total freed capacity'), {
    x: 0.6,
    y: 4.6,
    w: 5.9,
    h: 0.4,
    fontFace: FONT,
    fontSize: 11,
    bold: true,
    color: COLOR.petrol,
    charSpacing: 1.5,
    margin: 0,
  })
  slide.addText(formatFte(model.totalFreedFte), {
    x: 0.6,
    y: 5.0,
    w: 5.9,
    h: 0.7,
    fontFace: FONT,
    fontSize: 30,
    bold: true,
    color: COLOR.green,
    margin: 0,
  })

  slide.addText(kicker('Review effort that always remains'), {
    x: 6.8,
    y: 4.6,
    w: 5.9,
    h: 0.4,
    fontFace: FONT,
    fontSize: 11,
    bold: true,
    color: COLOR.petrol,
    charSpacing: 1.5,
    margin: 0,
  })
  slide.addText(formatFte(model.totalResidualReviewFte), {
    x: 6.8,
    y: 5.0,
    w: 5.9,
    h: 0.7,
    fontFace: FONT,
    fontSize: 30,
    bold: true,
    color: COLOR.darkGrey,
    margin: 0,
  })
  slide.addText('A human keeps reviewing, so no reduction reaches 100% — this stays on top of what is freed.', {
    x: 0.6,
    y: 5.8,
    w: 12.1,
    h: 0.6,
    fontFace: FONT,
    fontSize: 12,
    color: COLOR.mediumGrey,
    margin: 0,
  })
}

function addCommitmentSlide(pres: PptxGenJS, model: DeckModel): void {
  const slide = pres.addSlide()
  slide.background = { color: COLOR.greenDark }

  slide.addText(kicker(`${model.ownerCredit} took on`), {
    x: 0.7,
    y: 2.7,
    w: 11.9,
    h: 0.5,
    fontFace: FONT,
    fontSize: 14,
    bold: true,
    color: COLOR.yellow,
    charSpacing: 2,
    margin: 0,
  })

  const commitmentText = model.commitment ?? 'No commitment was recorded in this session.'

  slide.addText(commitmentText, {
    x: 0.7,
    y: 3.2,
    w: 11.9,
    h: 2.5,
    fontFace: FONT,
    fontSize: model.commitment ? 26 : 18,
    bold: model.commitment !== null,
    color: COLOR.white,
    margin: 0,
    valign: 'top',
  })
}

function buildSlides(pres: PptxGenJS, model: DeckModel): void {
  addTitleSlide(pres, model)
  addUseCasesSlide(pres, model)
  addResponseSlide(pres, model, {
    kickerText: model.kicker,
    heading: `What ${model.ownerCredit} believed`,
    rows: model.believed,
    emptyText: 'No use case was marked believed in this session yet.',
    detailLabel: null,
  })
  addResponseSlide(pres, model, {
    kickerText: model.kicker,
    heading: `What ${model.ownerCredit} ruled out`,
    rows: model.ruledOut,
    emptyText: 'No use case was ruled out in this session yet.',
    detailLabel: 'reason',
  })
  addResponseSlide(pres, model, {
    kickerText: model.kicker,
    heading: `What ${model.ownerCredit} made conditional`,
    rows: model.conditional,
    emptyText: 'No use case was made conditional in this session yet.',
    detailLabel: 'condition',
  })
  addAdditionsSlide(pres, model)
  addBusinessCaseSlide(pres, model)
  addCommitmentSlide(pres, model)
}

// ---------------------------------------------------------------------------
// File output
// ---------------------------------------------------------------------------

export async function writeDeck(model: DeckModel, outDir: string): Promise<string> {
  const pres = new PptxGenJS()
  pres.layout = 'LAYOUT_WIDE' // must be set before any addSlide call
  buildSlides(pres, model)

  mkdirSync(outDir, { recursive: true })
  const filePath = join(outDir, model.fileName)
  await pres.writeFile({ fileName: filePath })
  return filePath
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function loadSessionFromArg(path: string | undefined): SessionState {
  if (!path) return emptySession()
  const text = readFileSync(path, 'utf8')
  return parseSession(text) ?? emptySession()
}

export async function main(): Promise<void> {
  const session = loadSessionFromArg(process.argv[2])
  const outDir = join(process.cwd(), 'out')

  for (const initiative of content.initiatives) {
    const model = buildDeckModel(initiative.id, session)
    const filePath = await writeDeck(model, outDir)
    console.log(`Wrote ${filePath}`)
  }
}

if (process.argv[1]?.endsWith('generate-pptx.ts')) {
  main().catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
}
