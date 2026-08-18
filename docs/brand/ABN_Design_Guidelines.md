# ABN AMRO — Deck Design Guidelines (Claude Project knowledge)

> Upload this file (plus `colors_and_type.css`, the two logo PNGs in `assets/`,
> and `voorbeeld-planning-overview.html`) as **project knowledge** in a Claude
> Project. It is self-contained: everything Claude needs to design on-brand ABN
> AMRO strategy decks is in this one document.

This is a **presentation design system** for ABN AMRO's *AI Finance & Risk*
transformation programme. It exists to make every slide in an ExBo/IB strategy
pack look consistent, on-brand and credible. It is a deck/template system — not
an app UI.

---

## 1 · HOW TO USE THIS IN A CLAUDE PROJECT

Paste the block in section 9 ("Project instructions") into your Project's custom
instructions. Then just ask, e.g.:
- "Maak een Planning Overview met deze lanes en timing …"
- "Bouw een statusdeck van 6 slides voor de ExBo"
- "Voeg een agenda- en een KPI-slide toe in deze huisstijl"

Claude should output a **single self-contained HTML file** (1280×720 per slide)
that imports `colors_and_type.css`, or production-ready code — keeping every rule
below.

---

## 2 · CONTENT FUNDAMENTALS — how copy is written

- **Language:** English for ExBo/IB-facing material; Dutch for internal audiences.
- **Voice:** warm and narrative, but ABN-professional. Confident, plain, no hype.
- **Person:** institutional third person / programme voice ("the programme is on
  track"), not "I" or "you".
- **Kickers / section labels:** ALWAYS uppercase, letter-spacing 1.5–2.0px.
  e.g. `PROGRAMME · ROADMAP`, `PHASE 3 · UC DEFINITION`.
- **Headlines:** bold, sentence case, **no terminal punctuation**.
- **Subtitles:** italic, sentence case.
- **Card labels:** bold + italic lead text, then normal-weight description.
  e.g. **_Credit Risk —_** IRB redevelopment on plan.
- **BLUF first.** Status slides open with a one-line "bottom line up front" in a
  teal strip, key verdict in gold (**on track**, **at risk**).
- **Emoji:** none. Only functional glyphs: `✓` (done) and `◌` (active) on phase
  bars; `·` as a separator in kickers.
- **Numbers:** sparingly, only when they carry a decision — no stat decoration.

---

## 3 · VISUAL FOUNDATIONS

- **Palette:** disciplined **teal + gold**. Teal `#009488` is primary; dark teal
  `#00665D` carries headers, status strips, closing strips. Gold `#F9BD20` is the
  **single** accent (title underlines, kicker highlights, left accent bar on dark
  strips, Phase 5). Never two accents.
- **Backgrounds:** flat. White `#FFFFFF` for content; dark teal `#00665D` for
  title/section/closing. **No gradients, no photography, no textures, no
  illustration.** The brand reads through colour and type.
- **Typography:** **Calibri** (web substitute **Carlito**, metric-identical).
  Two weights only (400/700) + italic. Tight line-heights (1.0–1.2) — dense
  information slides. Kickers are the only tracked type (1.5px).
- **Cards:** square corners (radius 0), pale fill `#F8FAFA`, 1px `#D8DDDD` border.
  Optional **10px coloured left accent bar** carries lane/status identity.
  Highlighted cards: 2.5px full border in the lane colour. **No drop shadows.**
- **RAG pills:** the one rounded element (12px radius). Tinted bg + darker text.
  Uppercase, 8pt bold, ~70px min width.
- **Accent line:** a 50×4px gold rule directly under most slide titles.
- **Borders:** 1px default · 1.5px strong · 2.5px accent/highlight.
- **Elevation:** essentially flat (print-first / PowerPoint aesthetic). Depth
  comes from dark-teal strips against white, not shadow.
- **Animation:** static by nature. At most one restrained entrance (8px rise +
  fade, ~0.5s, small stagger), gated on `prefers-reduced-motion`. No loops/bounce.
- **Layout:** fixed 13.33in × 7.5in (1280×720px) canvas, ~48px horizontal
  padding. Status/roadmap slides reserve a left lane-label gutter (~165pt) and a
  right RAG/status gutter (~150pt). Title/closing slides centre content on dark
  teal, brandmark top-left, confidentiality footer bottom-left.

---

## 4 · COLOUR TOKENS (hex reference)

**Teal ramp** — teal `#009488` · dark `#00665D` · mid `#1A8E83` · light `#B3DCD8`
· lighter `#E5F2F0` · vlight `#F0F7F6`
**Gold** — gold `#F9BD20` · dark `#C5901C` · light `#FEF4D6` · vlight `#FFFAEC`
**Text** — primary `#1E2A2E` · body `#4A5759` · muted `#8B9591`
**Surface** — white `#FFFFFF` · card `#F8FAFA` · border `#D8DDDD` · borderLight `#EBEFEE`
**RAG** — green `#2E7D5B`/bg `#E3F0EA` · amber `#C5901C`/bg `#FEF4D6` · red `#A33A3A`/bg `#F5E4E4`
**Phase ramp (1→5, cool→warm)** — Vision `#1F4E5C` · Blueprint `#00665D` ·
UC Definition `#1A8E83` · Build `#C5901C` · Scale `#F9BD20`
**Lane / big-ticket** — Credit Risk `#00665D` · Data `#009488` · NFR Control
`#8B3A4A` · Model Dev & Validation `#4D7C5E` · Regulatory Risk `#B05E2D` ·
Finance Reporting `#4A6378` · AI F&R Strategy / buy `#5A4894`

---

## 5 · TYPE SCALE (PowerPoint pt → px on a 1280×720 canvas)

| Token | pt | px | Use |
|---|---|---|---|
| hero | 42 | 56 | Title-slide main title |
| slideTitle | 22 | 29 | Standard slide title |
| section | 20 | 27 | Section heading |
| heading | 16 | 21 | Component heading |
| subheading | 14 | 19 | Sub-heading |
| body | 12 | 16 | Body text |
| bodySmall | 10 | 13 | Small body / status |
| label | 9 | 12 | Labels, kickers |
| labelSmall | 8 | 11 | Small labels, chart text |
| micro | 7 | 9 | Micro labels, month names |

Weights: regular 400, bold 700. Line-heights: 1.0 / 1.1 / 1.15 / 1.2.
Letter-spacing: kickers 1.5px (widest); otherwise 0–1.2px.

---

## 6 · SPACING & SHAPE TOKENS

Horizontal padding 48px · left gutter 165pt · right gutter 150pt ·
card accent bar 10px · gold accent line 50×4px · card gap 8px · card inner pad 14px.
Radius: pill 12px, card 0px (square). Border: 1 / 1.5 / 2.5px.

---

## 7 · COMPONENTS (the deck building blocks)

- **BLUF status strip** — full-width dark-teal bar, 10px gold left accent, label
  in gold uppercase, one-line verdict in white (key word gold). Top of status slides.
- **Phase bar** — 5 segments in the phase ramp; `✓` done, `◌` active, no marker
  for future. Phase 5 (gold) uses dark text.
- **Content card** — pale fill, 1px border, optional 10px coloured left accent;
  highlight = 2.5px full border in lane colour.
- **RAG pill** — green / amber / red, tinted bg + darker text, 12px radius.
- **Kicker + title + gold line** — uppercase kicker → bold title → 50×4px gold rule.
- **Swimlane / Planning Overview** — left owner card (coloured accent), a Gantt
  band with phase bars positioned by timing, a RAG pill + note on the right, and a
  light "Active UCs" strip under each lane. See `voorbeeld-planning-overview.html`.
- **Group header & closing strip** — dark-teal strips for priority separators and
  the closing "Output:" line (gold bold label + white italic).

---

## 8 · ICONOGRAPHY & LOGO

Deliberately **icon-light**: no icon font, no SVG icon set, no emoji. Functional
glyphs only (`✓`, `◌`, `·`). If icons are ever truly needed, use a thin
single-weight line set (e.g. Lucide) and flag it.

**Logo:** the official ABN AMRO lockup is `assets/abn-amro-logo.png` (shield +
wordmark, on white). A transparent **shield-only** crop `assets/abn-shield.png`
is the small mark for dark-teal slides. **Use sparingly** — full lockup once per
deck, shield as a small recurring mark. Never recolour, stretch or box it.

---

## 9 · PROJECT INSTRUCTIONS (paste into the Claude Project's custom instructions)

```
You are an expert ABN AMRO deck designer. Design strategy decks for the AI Finance
& Risk programme using ONLY the brand rules in the project knowledge
(ABN_Design_Guidelines.md + colors_and_type.css).

Always:
- Output one self-contained HTML file, 1280×720px per slide, importing
  colors_and_type.css (or inline the tokens).
- Use the teal + gold palette; gold is the only accent. Flat white or dark-teal
  backgrounds — never gradients, photos, textures or illustration.
- Calibri/Carlito, two weights (400/700). Uppercase tracked kickers; bold
  sentence-case headlines with no end punctuation; italic subtitles.
- Square cards (radius 0) with borders and no shadow; rounded RAG pills only.
- Use the official logo sparingly (full lockup once; shield as a small mark).
- No emoji. Functional glyphs only: ✓ done, ◌ active, · separator.
- Lead status slides with a BLUF strip.

Ask for the slide types, lanes/workstreams, owners, timing and RAG before building
if they aren't given.
```

---

## 10 · FILES IN THIS PACKAGE

| File | What it is |
|---|---|
| `ABN_Design_Guidelines.md` | This document — the complete brand guide. |
| `colors_and_type.css` | All tokens as CSS variables + helper classes. Import in any artifact. |
| `assets/abn-amro-logo.png` | Official ABN AMRO lockup (on white). |
| `assets/abn-shield.png` | Transparent shield-only mark (for dark slides). |
| `voorbeeld-planning-overview.html` | A worked reference deck (title · Planning Overview · status · closing). |
