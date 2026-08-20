# What a stranger noticed

The built bundle, served from `dist`, opened on a profile with no session, no
stored dismissal and nothing remembered. All four triggers walked. Every screen
read as somebody who was in none of the conversations that produced it.

This is the list of everything that made that reader pause. Some of it was
fixed. The rest is written down here, which is the more useful half: **a list of
accepted imperfections is worth more than a claim that there are none**, and it
is what should make the parts not listed here credible.

---

## Fixed

### A percentage with no denominator

`Coverage` is a column on the landing table and a column in every attribute
drawer, and it read as a number between 60 and 99 with a per-cent sign. A share
of what? Records, months, entities and attributes would each have been a
different claim, and two of them would have made the seven-degree answer
printed directly above the table read as nonsense.

The drawer now says it, once, beside the table: coverage is the share of the
records in scope for that entity in which the attribute actually arrives
populated — not the share of entities, and not the share of months.

It is stated in the drawer rather than on the landing column because the
landing screen was deliberately cut back to a table rather than an essay, and
the drawer is where a reader who cares about the figure has already clicked.

### Sixteen of something

The delivering-entities table had a column headed `In scope` reading 16, 14,
12. Sixteen attributes, sources, months or reports — nothing on the screen
settled it. It is now `Attributes in scope`.

### Three registers named by an acronym alone

`BLDM`, `PDM` and `DUR` appeared bare in the reads-from list of a drawer, where
the sentence saying what they hold cannot travel with them. They now lead with
what they are — the business logical data model (BLDM), the physical data model
(PDM), the data request register (DUR) — as `the store (DDS)` already did, and
as `bands.ts` already required of the systems on the drawing. Guarded by a test
so the next name added has to make the same choice.

### A hole in the check that guards the deployment

Not a reading problem, but found in the same pass, and the most serious thing
on this page. The confidentiality check walked `src` and `scripts` only, and
`index.html` ships verbatim. An identifier planted there passed the check and
produced a green build. It now reads everything that ships. See
`docs/DEPLOYMENT.md`.

---

## Known and accepted

Each of these was noticed, considered, and left. The reason matters more than
the item.

### The seven degrees have to be met before they are explained

A stranger's first screen prints `Have it, but not like this` and `Have the
data, not the concept` in a table column, several clicks before anything sets
out what the seven degrees are.

**Left, deliberately.** The phrases are close enough to plain English to survive
being read cold, and every one of them is one click from a drawer that explains
exactly how that answer was reached and which entity decided it. The
alternative — a legend above the table — is the essay the landing screen was
cut back to remove. If this is ever revisited, the fix is a hover definition on
the column, not more prose on the page.

### `Term status: Derivation` names a kind, not a state

The other values in that column are states — `In lexicon`, `In approval`,
`New term`, `Conflict`. `Derivation` is the odd one: it says what the attribute
*is* rather than where its definition has got to.

**Left.** It is accurate, and it is the vocabulary the department already uses.
Renaming it to something like `Derived, no term of its own` would be clearer to
an outsider and less recognisable to the audience this is actually for, which is
the wrong trade for this room.

### `critical` under an attribute name is a formal designation

`Credits · critical` means the attribute is a registered critical data element,
not that somebody thinks it is important.

**Left.** The drawer header spells it out in full — `CREDITS · CRITICAL DATA
ELEMENT` — one click away, and the abbreviation is what makes the table
scannable at two hundred rows.

### "cannot be answered in this bank today"

The Prove screen says three of its four questions cannot be answered in this
bank today, on a screen whose own note says nothing in it belongs to any bank.

**Left, and the tension is real but the sentence is the correct one.** The
figures are invented; the shape of the problem is not, and that distinction is
the whole argument of the environment. Softening it to "in a bank like this
one" would make the one true sentence on the screen sound as invented as the
numbers.

### The gate gives no hint of the password

Somebody who receives a forwarded link without the password is stopped with no
way forward and no contact named.

**Left, and confirmed by the owner on 20 August 2026.** The password travels in
the message that carries the link. A hint is a courtesy to the wrong person and
no help at all to the right one, who already has it. If forwarding without the
password turns out to be common, the answer is Vercel's deployment protection —
which fails properly, with an account prompt — rather than a weaker doorknob.

### "What held it up" is populated for products that published on time

In the monthly rebuild table, a product with outcome `published` still carries a
line saying it could not start until a late entity had delivered.

**Left, because it is the finding rather than a defect.** Those products
published *and* were held up; the dependency is what compressed the whole month
into the last three days. Blanking the column for anything that published would
hide precisely the chain the screen exists to show.

### The 0% rows

Nine attributes read `0%` coverage rather than a low percentage, which looks at
first like a missing figure.

**Left, and already answered on the screen.** The disclosure above the table
states it: modelled and agreed, with no source registered — "there is no feed
there to be incomplete about". A reader who wonders finds the answer without
leaving the screen.

### The six delivering entities carry the bank's own subsidiary names

Their figures are entirely invented and labelled as assumptions, and any visitor
can set them to something else. The names are not invented.

**Accepted, and confirmed by the owner on 20 August 2026.** It was flagged
rather than decided here, because what an audience reads as a real claim is not
a judgement to make from inside a repository. The owner's answer was that real
names are fine. They remain the one place where a real name carries an invented
figure, which is why it is still written down here rather than quietly settled.
The names live in one array in `src/model/entities.ts` if it ever goes the other
way. See `docs/DEPLOYMENT.md`.

### `FRIM & BLDM agent` still leads with acronyms

The registers were renamed to lead with what they are; this capability was not.

**Left.** It is the name of an agent that works *on* the lexicon and the model,
so the acronyms are its subject rather than its identity, and its purpose
sentence directly underneath says so in full. Renaming it "the term and
attribute proposal agent" would be more readable and less accurate.

### Below 1280 the layout degrades rather than adapting

Read at 640 wide, the environment is usable but cramped, and some tables scroll
sideways.

**Accepted, and stated in the spec as a choice.** The target is a laptop at 1280
and up. A phone is not a target device.

---

## Checked and found sound

Worth recording, because the point of this page is that the unlisted parts can
be trusted.

- **All four triggers reach an end and offer a way on.** No screen ends flat;
  the empty states name what to do rather than showing a blank panel.
- **Every object answers all four questions**, including where the answer is
  *not known* — it says why, and what would be needed.
- **`TO BUILD — THIS DOES NOT EXIST TODAY`** is the clearest marker in the
  environment. Never colour alone, never abbreviated, and never left to be
  inferred.
- **`High confidence` carries its reason** in the sentence directly beneath it,
  so the marker is never a bare grade.
- **The gate, the first-visit note and its dismissal** all behave on a genuinely
  cold profile: the note appears once, never takes focus, covers nothing, and
  does not return after it is dismissed.
- **An adjusted assumption recomputes the environment**, and shows itself as an
  adjustment with the record's own figure beside it.
- **The bundle is four files and two images**, with nothing in it from the
  previous product.
