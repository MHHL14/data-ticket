# What a stranger noticed

The built bundle, served from `dist`, opened on a profile with no session, no
stored dismissal and nothing remembered. Every screen read as somebody who was
in none of the conversations that produced it.

This is the list of everything that made that reader pause. Some of it was
fixed. The rest is written down here, which is the more useful half: **a list of
accepted imperfections is worth more than a claim that there are none**, and it
is what should make the parts not listed here credible.

---

## Three walks, and why this page has three parts

The first walk was of an environment with four blocks and four ways in, and its
list is at the bottom of this page under **Still true after the rebuild** — the
items on it that the product has not moved past.

The second walk, on 20 August 2026, was of the same environment after it became
a workbench: a dashboard on the four blocks, fifteen actions inside them, the
reporting period out of the top bar and back inside the questions that have a
month in them, and every action a guided sequence — sub-questions, named agents
running visibly, one result block each, accept · adjust · reject per row. The
walk covered all four blocks and one action of each kind: *Search the
repository* (Explore), *Propose the golden source* (Change), *Run the checks*
(Run) and *Show the build chain* (Prove), with *Check the approval queue* and
the search screen's handover read on the way past.

The third walk, on 26 August 2026, was of the same environment after the eight
processes landed: two entrances instead of one, eight situations and twelve
agents, every chain running with three agent states and named handovers, one
joined table per chain, info panels on all twelve, three input modes, eleven
solo runs and an export at every outcome. It is written up in **The third walk**
directly below. Everything between *Fixed* and *Still true after the rebuild*
came out of the second walk and is left where it was.

---

## The third walk — after the eight processes landed

**89 addresses, counted out of the model rather than listed.** The enumeration
is the one `src/ui/icons.test.tsx` already builds for the two marks — home, the
two entrances, the three places underneath, the closing screen, the four blocks
and every tab each declares, a chain anchored on the lineage tab, all fifteen
declared actions, all eight situations opened, all eleven solo runs opened,
every path through Run and Prove, every way into Explore and Change, the eleven
steps of the intake, and ten drawers. A hand-written list of routes cannot fail
for a screen nobody remembered, and the walk inherits that property: a ninth
situation would be walked the day it is declared.

Every one was opened in the state a shared link produces — nothing stored,
nothing dismissed, nothing decided — and the visible text of each written out
and read. The first three screens a stranger meets were then measured in a real
browser at **1280×800** and **1440×900**, in that same arriving state.

### Fixed

#### A summary line that read as the tab counting the same rows

On *Set up a new use case* — the first situation, on the path a demonstration
walks — the availability agent's line said **7 are usable tomorrow and 10 need a
decision**, and the tab strip directly beneath it counted **All 17 · Conflicts 3
· Needs a decision 14**, with no *Ready* tab drawn at all.

Both figures were counted and both were right. The block answers *what it would
take* over its own rows; the strip counts the worst standing any of the four
agents gave a row, and every row here also carries a proposal from the intake
agent, so four more of them stand at *needs a decision* for a reason that has
nothing to do with whether the data arrives. Two tallies of one word, one above
the other, and nothing on the screen saying they answered different questions.

Neither tally can move, so the words did: the block keeps its own vocabulary —
*would take a decision* — and the strip keeps the table's. A sweep over all
eight chains now fails any summary line that reaches for a tab's words with a
figure that is not that tab's. It reproduced the defect exactly before the fix.

**This is the seventh defect of this kind on this branch, and the first one the
existing property test could not have caught** — it asserts a block's sentence
against that block's own rows, which is the tally the sentence was already
using. The new sweep asks the other question.

#### A deviation counted as though it were a check

*96 checks stand over the data behind it as at Jun 2026, and 141 of them
deviated.* A subset larger than the set it was drawn from, on the screen a
reader opens to find out whether last month holds. The register and product
drawers said it the same way — *25 checks between them, of which 37 deviated* —
while the singular branch three lines above them had it right all along: *6 of
the runs behind them deviated*.

Nothing was miscounted. A check is written once and runs once per delivering
entity per month, so the runs outnumber the checks by however many books there
are. It was *of them* that was false.

#### A pass rate standing against the deviation count

*1,068 checks ran, 812 passed and 256 deviated — 76.0% of what ran.* The
percentage is the pass rate; 256 of 1,068 is 24%. A risk reader scanning that
line saw three quarters of the book failing. The same sentence, the same way
round, on the entity panel. The share now stands beside the figure it is a share
of, and a test asserts that relationship rather than the wording.

#### A close that took eleven days and published on day sixteen

*The close took 11 working days* stood two lines above *it published on day 16*,
on a panel whose day numbers are working days after the close and whose own
table says the books shut on day 15. The eleven runs from the first delivery
landing, which the sentence never said. It says it now, and the test reconciles
the two scales through the day the first book arrived.

#### A count that disagreed with the column beneath it

The investment table said **17 of the 19 have nothing in their way** over a
column in which fifteen rows read *Nothing ahead of it*. Two predicates over one
set: `unblocked()` asked only whether anything was scheduled ahead of a
capability, and the column also asks whether anything it rests on is being built
at all. It was the harder clause that was missing — a prerequisite the owners
did not select never arrives, so a capability resting on one cannot be started
in any wave — so it belongs in `unblocked` on the meaning of the word as well as
on the arithmetic.

#### A pointer at another screen's figure that was not that figure

Integration & Products ended a finding with *the other 6 are the attributes the
sourcing block counts as having no register at all*. Sourcing counts nine, and
says so on its own screen, on requirements and on the front door. The six are
the nine minus the three that no register feeds and a product publishes anyway.
A pointer at another screen's count that is not that count is worse than no
pointer: the reader who follows it finds the environment disagreeing with
itself. The denominator is now asked of sourcing's own list.

#### Two live sentences about an empty set

*Reads A · B · C — of which 0 do not exist today*, on any panel of the intake
flow whose agent happens to read only registers that already exist — and four of
them do. A clause that subtracts nothing, about a set with nothing in it, on the
screen whose whole subject is what this programme would have to build.

And under it, *4 of these are usable tomorrow, 0 need a decision, and 0 need a
delivery agreement*. `listOf` was written for exactly that sentence and quotes
it in its own docstring; the situations layer has used it for some time and the
derivation feeding the intake never did.

One older test went with the second of these: it asked the portfolio line for
*usable tomorrow* and was passing only because the line printed *0 of these are
usable tomorrow* over a single row that needs a decision.

#### A pack that was signed and not signed on one panel

The evidence pack opened *The pack is assembled and it is not signed* three
lines under *A pack was assembled for Jun 2026 … It was complete on day 18 and
signed on day 23*, and beside a queue row headed *Signed on working day 23*. Two
packs were in play — the one the record holds and the one the screen assembles —
and nothing said which was which. The point of that line was never the signature
state but where this environment stops, which is true of every pack it will ever
draw, so it says that and claims nothing about who has signed.

#### A promise the panel underneath took back

*Reproduce and compare* led with *the environment recomputes it with the
definitions that held then*, and the panel immediately beneath it — *What this
can and cannot reproduce* — says the figure itself is the one thing that cannot
be reproduced, because no snapshot of a close is held anywhere. The limit was
already in the right place; the promise above it was one verb too strong.

#### A month set inside a run and dropped at the door

A run that asks a month and hands on to a question that also asks one is the
only place in this environment where an answer is forwarded, and both targets
declared the latest close as a literal, so `initial` never consulted the view. A
person who had read the availability run at an older close arrived at the
sourcing question silently reset to June 2026. Both doors now ask the view. What
still does not survive is a reload or a pasted link; see below.

#### Nine intake steps that a shared link opened onto nothing

Nine of the eleven steps stand on a raised demand, and a link to any of them —
which is the only way to reach one cold, and exactly what a shared link is —
drew the title, the rail, the step's own question and then nothing at all. That
is the contradiction `model/destinations.ts` says this environment cannot
survive, arrived at from the other end: not a destination with no screen but a
screen with no body. One line now says why, and the rail two inches above
already carries the way back.

#### An agent's name overrunning its column at both sizes

The agents entrance sets its first column at a width rather than measuring it,
so that every one of the twelve italic lines starts at the same x. It was 34ch
against a longest name of thirty-three characters, and that gap was arithmetic
rather than measurement: rendered in Chrome at 1280×800 and again at 1440×900,
*DQ Monitoring & Anomaly Detection* came out 265px wide in a 258px cell and hung
seven pixels into the gap beside it. The face is metric-compatible with the one
this is designed in, so that is what the shipped screen does rather than a
fallback artefact — `ch` is the width of a zero, and that name carries four
capitals, an ampersand and a robot, each wider than a zero. The test now asks
the column to clear the longest name by four characters instead of merely
reaching it.

#### The front door saying one claim three times

*Counted at the moment it is shown* and *nothing here is stored* are the side
nav's own sentence, carried on every screen there is, and the first-visit note
repeats both in its lead. The caption over the four blocks said them a third
time, so a reader arriving cold met one claim three times before reaching a
figure — on the screen this project has been given the too-much-text criticism
about most often. The element went rather than the words; what is left is the
one thing a reader cannot get anywhere else once the note is dismissed, which is
which close the figures are counted at.

#### The three figures the architecture screen states in prose (carried in)

`ArchitectureView.tsx` states three figures in its comments — the chips the
picture draws, the reads and writes summed off the catalogue, and how many
capabilities read the store — and all three drifted inside a single earlier task,
pinned by nothing. The choice put was to strike the numbers or to hold them.

**They are held.** The gap between the chips drawn and the attachments summed is
the argument for building the provenance log first, and a gap with no size is
not an argument. Comments are documentation in this codebase; a figure written
into one is a claim about the product.

The assertions are literals on purpose, which is the opposite of what this file
does everywhere else. A test that recomputes the comment's own arithmetic agrees
with the comment long after the comment has gone stale; transcribing the
sentence means the catalogue moving breaks the test and sends somebody back to
the prose. Dropping one read from the catalogue fails three of the five.

### Left standing, and why

#### `blockCount` and `underneathCount` are dead at runtime

Nothing on a screen calls either — the docstring says so itself — and
`derive/home.ts` recomputes the four populations `blockCount` defines, two of
them in character-for-character the same expression. Two expressions of one
quantity is what this environment argues against, and this is one.

It is left because of what deleting it would cost in the one place that is not
mechanical: `counts.test.ts` uses the pair as the **oracle** for a different
claim — that every counted nav entry carries a noun and every uncounted one
carries none — and the honest replacement oracle is `homeTiles`, which is a
design decision rather than a substitution. Inventing an oracle at the end of a
long night is how a checklist test gets written. The rest is mechanical: delete
both from `derive/counts.ts`, drop the import and the three sites in
`withSession.ts`, and move `describe('blockCount')` to `home.test.ts` as
assertions on `homeTiles`, where the figures are actually printed.

The risk this leaves is latent rather than live: dead code cannot put a wrong
figure on a screen, but a future reader who calls it may get one that disagrees
with the front door.

#### The appendix's flag line on a clean row

Every row of *the chain beneath what could not be shown* now carries a line
beside its name, where a clean row previously had none: *The path runs back to
…* where nothing breaks, *Cannot be read through …* where something does.

Considered and left, because the code carries an explicit argument for it and
the argument is not obviously wrong: where nothing breaks, where the path ends
is the one thing about a whole path that is neither in the table nor in the
row's own cells. Reversing it would delete information rather than remove noise.
It is recorded because it is a genuine element added to every row of a block and
the owner's rule is about elements, so it is a judgement somebody else may want
to make differently.

#### An unrecognised line of your list explains itself only when opened

A line you brought that names nothing this estate holds comes back as a row
rather than being dropped, which is what the input mode promises. While the row
is shut it says the line itself and *No clause · A row in <your file>*, and the
three agents downstream say *Not handed to it*. The sentence explaining that
nobody can tell whether the datum is missing costs a click.

Left, because that is where this environment's own rule puts reasoning: the row
opens. Adding a flag line would also be the item directly above, done twice.

#### A month does not survive a reload or a pasted link

`routes.ts` decides what is serialised, and `asksAPeriod` answers false for a
situation and for a solo run — so `period=` is never written for either, and a
month set inside one lives only in React state. It survives a click through a
door (fixed above); it does not survive a refresh or a shared link.

Left because making it survive means teaching `routes.ts` which declarations ask
a month, which it cannot see today without importing them, and the existing
tests for the gate — *a screen that does not ask one drops it rather than
honouring it* — are an argument that would have to be answered rather than
edited. The comment that promised the address carried it has been corrected.

#### Ten other period fields still declare the latest close as a literal

The same shape as the fix above, on questions nothing forwards into today. Left
as the smaller thing built and the larger one named: changing all ten touches
ten files for a case no route reaches.

#### The eight situations need about seventy pixels of scroll at 1280×800

At 1440×900 all eight fit the port with nothing to scroll. At 1280×800 the
workspace column is 668px of content in a 599px port, so the last situation —
*Establish lineage for a report* — sits at the fold. Nothing is clipped and
nothing is cut off; a reader scrolls a little. Left, because the alternative is
either taking a situation off the screen or tightening rows that are already at
the density the rest of the environment uses.

#### Findings raised by the walk that were not chased to the end

The walk read the text of all 89 addresses. These were raised, are plausible,
and were not verified against the model in the time available. They are written
down rather than half-fixed, because a figure changed without understanding what
it counts is how the six defects on this branch got there in the first place.

- **Coverage** heads a row *Elements two frameworks both stand over* while
  eleven of the twenty rows under it name three frameworks. The screen's own
  lead says *more than one*, which is right.
- **Coverage** names 18 elements nothing stands over, and the priority table
  under it lists 12 of them with no *and six more*.
- **Coverage** prints *nothing stands over it* and *A framework does claim it*
  in adjacent cells of one row. The arithmetic behind it is sound; the row as
  printed reads as a contradiction.
- The **deviation screen** counts an unbroken run exclusively — *Jan 2022, 53
  unbroken months as at Jun 2026* — where every other screen counts inclusively
  and the record is 54 months deep.
- A **register drawer** says *Read by 4 transformation steps, which build 3 data
  products* and, four lines down, *2 of the 5 products publishing them cannot be
  read end to end*. Two populations, plausibly both correct, and nothing saying
  they are different ones.
- An **attribute drawer** heads a panel *6 checks have deviated on it in Jun
  2026* over four rows, two lines under *4 checks guard it … and 6 of the runs
  behind them deviated* — the same runs-versus-checks confusion fixed elsewhere,
  in a heading this walk did not reach.
- The **to-be-built table** says *Nothing ahead of it* on rows whose own drawer
  lists *What has to come first*. The column means *blocked by something later
  in the schedule*; the drawer means *depends on*. Both are defensible and they
  read as a contradiction.
- **`#/quality?tab=period`** says ten consumers *have no data set built for
  them* while Integration says three of ten do.
- The **to-be-built** note says *each row says what its absence costs* of the
  two rows standing on unselected work; those rows say only *not selected —
  nobody is building it*.
- The banner claims each consumer's tier is *printed wherever that consumer is
  named*, and several lists name consumers without one.

### Checked, and found sound

Three things this walk suspected and then disproved, recorded because the point
of this page is that the unlisted parts can be trusted.

- **The registered facts really are pre-filled.** *Registered once, pre-filled
  here, and changeable* stands over eight fields that a text-only capture shows
  as em dashes. Rendered, five of them arrive answered — prudential,
  IFRS as endorsed, per debtor, important, to the thousand — and no asterisk
  appears because no required field is unanswered. Clear one and the asterisk
  comes back with the gate, which is what its own comment says it does.
- **`Search the repository — 14 waiting`** is not a transposed badge. The screen
  that action opens lists the approval queue with three buttons per row, which
  is the population the figure counts, under the rule the counts file states:
  a number only where the screen it opens lists what it counts.
- **The arithmetic is right far more often than it is wrong.** Row counts were
  taken against the headline on more than thirty tables across the walk — 19
  capabilities, 15 actions, 8 situations, 12 agents, 14 registers, 6 entities,
  11 products and 3 data sets, 23 transformation steps, 179 rules split
  45+39+50+27+18, coverage split 18+23+20 of 61, the 54-month delivery strip,
  the 20-node origin walk, 57 declared places summing across both the initiative
  table and the five ladder rungs — and they agreed. That is what makes the
  handful above read as defects rather than as style.

---

## The second walk — Fixed

### An instruction the screen gave no way to follow

Under every finished action stood *"Nothing has moved yet. The agents have
answered and you have settled none of it… **Take a row above and this fills
in**."*

Most of the fifteen actions return rows that report rather than propose — a
seven-degree answer, a step in a chain, a draft amendment the estate held no
proposal for — and on those there is no row above to take. *Propose the golden
source*, *Propose the mapping* and *Propose DQ requirements* were all among
them, so three of the four Change actions ended by asking for a decision the
screen could not accept.

It is the one instruction on the page a reader will actually try, and it is now
told the truth: where nothing in the answer carries a proposal, the panel says
so and says why. The shell works it out from the outcome it already has, so no
declaration has to remember.

The sentence is still needed — eight of the fifteen answer with readings and
always will, because a seven-degree answer and a step in a chain are facts about
the estate and there is nothing to accept about a fact — but the three Change
actions are no longer among them. See the next item.

### Three of the four Change actions had nothing to accept

*This was on the accepted list. It should not have been, and the reason is
worth more than the fix: a gap in the thing that answers the product's central
criticism is not an imperfection to live with.* The owner's sharpest observation
of the built environment was that it reads and does not act. A cell named
**Propose** that proposes nothing is that same criticism surviving inside the
answer to it — and the argument for leaving it, that closing it meant three new
proposal kinds and that was out of scope for the walk-through, was a statement
about the task rather than about the product.

All three propose now, through the same card, the same session layer and the
same four things that make a proposal trustworthy — what it read, where it is
unsure, what would have changed its mind as a fact in the estate that resolves,
and the comparable earlier decisions or the plain statement that there are none.

- ***Propose the golden source*** proposes the register of record where two
  contest it — the earlier-registered claimant, with precedence named as the
  whole of the reasoning and *which system the datum is created in* named as the
  thing this estate does not hold — and where nothing holds it at all, proposes
  the search and names no register. Beside it, the amendment to each entity's
  delivery agreement, compared across all three artefacts as at the month it
  would run from, and absent where they already provide for the datum.
- ***Propose the mapping*** proposes where a datum nothing publishes should land
  — the product the register of record for it already feeds — and, where the
  chain into it cannot be read, the account of the steps that exist only as
  code, saying outright that it cannot draft the words because nothing here
  holds a step's logic.
- ***Propose DQ requirements*** proposes each drafted check as its own decision,
  one per category, with the validity check turning on whether anybody has
  approved the wording it would be written against — which the visitor can
  change two clicks away, in the approval queue.

**Nothing registers, builds or writes.** Rung six of the ladder is still empty
and still says so. What a decision moves is which desk the work is on, counted
three ways on the closing panel and in the queue the Change screen lists.

The shell needed no special case: the three declarations changed and
`ui/Action.tsx` did not, which is the property its last test exists to keep
true.

**And running the three at 1440×860 found six things the tests could not**,
because every one of them is a fact said twice or a fact said in the model's
words. A control reason reached a reader as `nothing-checks-it`. The contest
between two registers printed under both claimants, so one finding read as two.
Two paragraphs appeared as a note and again as the card's own basis two inches
below. *2 of the three artefacts would have to change* was said over two edits
to one document. A wording nobody has approved was called *the reading in
force*, two lines above a card saying nobody had agreed it — and the validity
check claimed to be written against *a definition somebody signed* whether or
not anybody had. Three of the six were in text that predates this work. They
are fixed, and pinned by tests that hold as properties rather than as strings:
no row repeats its own basis as a note, and no reason identifier reaches a
sentence — checked against the keys the record itself uses, so a fourth one
cannot slip past.

### A panel that credited itself with somebody else's decision

The same panel was headed **What this did to the environment**, and what it
counts is `whatYouDecided` — every decision taken anywhere in the session. So
after deciding one break under *Run the checks*, the build chain — which has no
decision on it at all — printed a table saying it had moved a figure it never
touched.

The panel is right and its heading was wrong. It now reads **What your decisions
have moved**, and says in its own lead that it counts the whole session,
whichever action each decision was taken in. On a page whose argument is that
one quantity is expressed once, a heading that misattributes it is that argument
being lost on its own screen.

### A count of registers a reader could not check

Every result block names the registers its agent read and then says *"1 of those
does not exist today."* Seven names, one of them missing, and nothing saying
which. On the screen whose entire claim is that the working is shown, an
unattributable count is the worst possible shape for one.

Each register now says for itself: *the structured lexicon index (to build)*.
Words rather than colour, on the rule `TO BUILD` follows everywhere else, and
the sentence under it becomes checkable against the list above it.

### A pointer to something that was never on the page

The build chain's note against a consumer on an unmodelled extract read *"it is
downstream of **every break above** without appearing anywhere as downstream of
them."* There are no breaks above: that is the chain, and the breaks are in the
month's checks two actions away. The sentence had been written for the screen
that lists them and carried over unread.

### A nought and a contradiction in one sentence

The lineage block reports two different failures — steps nobody wrote down, and
consumers reading an extract nothing models — and either on its own filled the
block. So *days past due*, the first element anybody picks, whose every step
**is** documented, was headed:

> 0 of 3 steps behind days past due exist only as code as at Jun 2026. The chain
> runs; it cannot be explained.

Three cases now, not two. Where the steps are all written down and the far end
is not, it says that.

### Two more noughts said as negatives

- *"…and **0 other stores** hold it without being the record of anything"* — a
  nought inside a negative clause, which a reader has to unpick twice to arrive
  at the plainest thing on the screen. It now says the register is the only
  place in the estate that holds it.
- *"**0 undocumented steps** and 6 consumers on an extract"* in an agent's
  one-line finding. It now reports only the half there is something to report.

The environment already had this rule written down — `Action.tsx` refuses to say
*"of which 0 do not exist today"* for exactly this reason — and three places had
not been held to it.

### Two rows that read as one row

The anomaly block printed *"Days past due at AAHG has failed every month since
Oct 2025"* **twice**, and three more pairs like it on the same screen. Two rules
can stand over the same element at the same book and both can have been failing
for years. Read cold that is not a list with a repeat in it; it is a screen a
reader stops trusting to count.

Naming the category was not enough — two of the four pairs are both consistency
rules — so each row now quotes the check that has been failing, which is the
only thing that separates them and the thing a reader needs anyway.

### One sentence printed twice

In the approval queue, every row read *"Approve X into the lexicon, as worded
when it was proposed"* and the card two lines below opened with the same
sentence. Fourteen rows, each saying itself twice. Where the only thing an agent
has to say about a row **is** what it proposes, the sentence is now printed once.
Decided in `SuggestionRow` rather than in the declaration, because a declaration
that had to remember not to repeat itself would be fifteen chances to forget.

### A sentence a reader had to take two runs at

The precedent card's empty state ran the class of question into the sentence:

> Nothing in this record settles **what to do about a check that failed** yet…

Two of the three classes are clauses rather than nouns. It is set apart now —
*Nothing of this kind — what to do about a check that failed — has been decided
in this record before* — and checked against every class the environment has,
because the one that broke was the one nobody had read on this card.

### A screen pointing at a navigation group that no longer exists

*Run the month* said the figure a visitor can move *"is the figure in the nav
beside this screen."* The ways-in group is gone; that figure sits beside **Run
the checks** on the quality block, which is what the sentence now says.

### A heading named after that same group

The whole-estate search screen was headed **Explore** — the name of a nav group
a visitor now arrives having never seen and cannot get back to. It is named for
what it does: ask the whole estate, and raise a request where the answer is not
enough.

### The same figure printed two ways

*"1068 checks ran"* stood beside *"8,594,466 records"* on one screen. One
convention printed two ways is small to read past and exactly the kind of small
thing that makes a reader wonder which of the two was typed by hand.

### A superlative over a set of one

*"1 attribute in the estate carries "collateral", and this is the answer for
**the best of them**."* Also in the agent's finding line: *"3 things, best of
them have it, but not like this."*

### Six bare numbers over six different populations

On the walk, the nav printed 558, 6, 14, 179, 25, 4 with nothing beside them
saying what any of them counted. Read against the dashboard, whose sourcing tile
is headed *13 registers of record*, the 6 in the nav looked like the same
quantity counted a second way — which is the one thing this environment cannot
be caught doing.

They stay bare on the screen, because the nav was cut back to labels and figures
on purpose. What they carry now is the noun, for anybody who hovers and for
everybody reading with a screen reader, who otherwise hears a label and a bare
figure and nothing at all to say which population it counts. The noun lives
beside the arithmetic in `derive/counts.ts`, so the two cannot drift apart, and
it is read through the session layer like every other figure in that nav.

Four of those six have since left the nav altogether. The four blocks stopped
being navigation when the two ways in replaced them, and their figures moved to
the dashboard tile and the block screen, where the same rule holds and the same
noun is read from the same place. What the nav prints now is the two ways in,
what is still to be built and the four initiatives — and the two ways in are the
sharper version of the problem this item is about, because eight and twelve sit
one above the other and both are about agents.

Writing it down caught a second thing: the integration figure is fourteen and
would have been labelled *data products*, when it is eleven data products and
three consumer data sets — a wrong noun on a right number, next to a dashboard
tile reading *11 data products*.

### A box that quietly did two things

*Propose the golden source* asks **From** — the month an amendment would run
from. The shell runs every agent at the month a declaration asks for, so that
box is also the month the record is read at. Set it to January 2023 and the
agent correctly proposes sourcing against a register whose registration has
since been withdrawn, and nothing on the screen says why.

That behaviour is right and it was invisible. The field says now that it decides
both, and the answer names the month it read the record at. A comment in
`ui/Action.tsx` claiming *"Run and Prove ask a month, Explore and Change do
not"* — which is the spec's rule and not what the declarations do — was
corrected rather than left to mislead the next reader.

### Unreachable code that shipped

`ChangeView` drew a screen of its own: a heading reading *Change*, three doors,
the reports raised so far, and the queue. `App.tsx` draws that component only
where the address carries a `flow=`, and every value a `flow=` can take routes
past it. No address anywhere resolved to that screen. It was in the bundle and
nobody could open it.

Unreachable code that ships is worse than absent code, because the next reader
cannot tell a screen nobody uses from a screen nobody can reach. It is gone, and
so are its styles and the two tests that were rehearsing a route no visitor has.
Nothing on it was lost: the three doors are the three onward links under *Derive
data requirements*, the queue is the second agent of *Check the approval queue*
where it is counted against its own median, and the reports raised so far are in
the consumer list, which was the claim that mattered.

---

## The four older trigger screens — what was decided

`ExploreView`, `ChangeView`, `RunView` and `ProveView` are reached only from an
action's *where this goes on to*, or from the intake's `flow=`. The question put
was whether they come out.

**Three of the four stay whole, one loses its own screen, and none of the four
comes out** — because reading them showed that each still holds something no
action answers. That is the finding: the premise that their default paths are
superseded is true of two of them and false of the other two.

| Screen | What it still holds that no action does | What reaches it |
|---|---|---|
| **ExploreView** (`path=ask`) | The way *out* of an answer that came back short: a request that carries the wording, what was searched, and what came closest, onto a named desk — which is where the lead time of this estate actually lives. | *Search the repository* → **Raise a request for it** |
| **ChangeView** (`flow=new · delta · source`) | The eleven-step intake, and the two other ways a change arrives — a change to a report that already exists, and a change at a register traced backwards. Those two carry the volume in real life and no action touches them. | *Derive data requirements* → **Walk it in eleven steps** · **Change a report that already exists** · **Trace a change at the source**; and the first-visit note's *Raise a report of your own* |
| **RunView** (`path=period · report · entity · deviation`) | The whole month across blocks — what arrived, what was rebuilt, what ran, and the lead time between them. *Run the checks* answers only the checks and *Check the deliveries* only the arrivals; nothing else puts the three together or reads the month from one consumer, one supplier, or one break. | *Check the deliveries* → **One supplier's whole history**; *Run the checks* → **Is my report all right this month**; the other two paths from the chips inside |
| **ProveView** (`path=origin · pack · coverage · reproduce`) | Coverage and reproduce-and-compare, which no action answers at all. | *Show the definition as it stood* → **Reproduce a close and explain the difference**; *Assemble the evidence pack* → **What nothing is watching at all** |

What came out is `ChangeView`'s own body, above. What did **not** come out, and
why, is the next item.

---

## Known and accepted

Each of these was noticed, considered, and left. The reason matters more than
the item.

### `Show the origin` and `Assemble an evidence pack` answer a question an action answers better

Two of `ProveView`'s four paths ask what *Trace to source* and *Assemble the
evidence pack* now ask, over the same derivations, with less around them.

**Left, because each is the only place the filed plain-text artefact exists** —
the document somebody forwards and reads two years later with nothing installed.
The action shell emits CSV and a workbook and has never heard of a filed text,
and teaching it would be adding a field to the declaration vocabulary. So they
stay, and a visitor who reaches `ProveView` by either onward link can click a
chip and get the older, thinner answer to a question the action answers better.
That is a real duplication and it is written down rather than hidden. The fix,
when it comes, is one field on `ActionRun`, not two more screens.

### The near miss can be the top hit

Search *collateral* and *Collateral value at reporting date* comes back as the
best match **and** as *1 near miss*. A reader asks why their exact match is
listed as a near miss.

**Left.** The near miss is not about the name but about the degree: we have it,
built and delivered, and only into three consumer data sets — so anything else
asking for it is asking for a new data set, not for new data. That is the
sentence the whole screen exists to produce, and it is worth the moment of
double-take. If it is revisited, what changes is the heading over the section,
not the answer under it.

### The same nouns carry two populations on two screens

The dashboard says *167 attributes they resolve to* and *178 lexicon terms in
force*; the search screen says *204 attributes* and *192 lexicon terms*.

**Left, because they are genuinely four different populations and each is
labelled** — 167 is the attributes some requirement resolves to, 204 is every
attribute in the store including the orphans nothing names; 178 is the terms in
force at the close, 192 is every term the lexicon holds including the ones never
approved. A reader who compares the two screens still has to read the label to
see it, and this environment's own standard is that one quantity is expressed
once. These are four quantities, expressed once each, with four labels. It is
recorded because the distinction is real and thin.

### `Four blocks, 15 things you can do`

A spelled number and a numeral in one heading.

**Left.** The fifteen is `ACTIONS.length` — counted, so it cannot come to
disagree with the tiles underneath it — and spelling it would mean a
number-to-words table whose only job is one heading. A counted figure that reads
slightly awkwardly beats a written one that can go stale.

### The export blurb names columns that are empty where nothing proposes

*"…where it was unsure, what would have changed its mind and what you decided"*
is said under every action, including the eight that propose nothing.

**Left.** It describes the file's columns and the file genuinely has them; the
line directly above it now says there was nothing to settle, so the two are read
together. Making the blurb conditional would be a second place the answer's
shape is decided.

### The approval queue ages, but not against a median

Each waiting term says *34 months in the queue as at Jun 2026*. The median
comparison — *eight against a median of seven is an ordinary approval, eight
against a median of one has been dropped* — is applied to the session's own
handovers and not to the fourteen terms.

**Left.** `derive/ageing.ts` counts the median over exactly the entries drawn
beside it, which is the property that makes the comparison worth anything; the
term queue is drawn by the proposal card, which shows one proposal and has no
population to compare against. Wiring it in means the card knowing about the
list it happens to be in, which is a worse trade than an absolute figure a
reader can compare for themselves.

### Three of §9's four silences are on a screen; the fourth is on none

§9 of the design names four places where the regulation says nothing and the
environment is required to say so: no threshold for deciding a change to a
source is material, no notice period for warning a consumer, no retention
obligation for reference data, and no validation rule between the two returns
everybody wants to tie. Three of the four are said, in the answer a chain comes
back with or in the lead above it. **The retention one is said nowhere.**

Retiring a source is described correctly, and in the right place, as an exit,
lifecycle and retention problem rather than a heavier schema change. But that
names the *kind* of problem it is; it never says that how long the data has to
be kept afterwards is not written down anywhere, which is the silence §9 is
about.

**Left, deliberately.** One clause on the source-impact screen would close it,
and writing that clause while building the test that found the gap would mean
the environment showing a silence it had never decided to show. It belongs to
whoever builds the retirement path, beside the exit strategy and the named
alternative, where a reader has a reason to care. Until then `model/claims.test.ts`
asserts *these three and not the fourth* in so many words — so the test fails if
one of the three stops being said, **and fails when the fourth starts being
said**, which is when somebody moves it across.

---

## Still true after the rebuild

Carried forward from the first walk. Each was re-read on 20 August 2026 and
still stands.

### The seven degrees have to be met before they are explained

A stranger's first table prints `Have it, but not like this` and `Have the data,
not the concept` several clicks before anything sets out what the seven degrees
are.

**Left, deliberately.** The phrases are close enough to plain English to survive
being read cold, and every one of them is one click from a drawer that explains
exactly how that answer was reached and which entity decided it. The alternative
— a legend above the table — is the essay the landing screen was cut back to
remove. If this is ever revisited, the fix is a hover definition on the column,
not more prose on the page.

### `Term status: Derivation` names a kind, not a state

The other values in that column are states — `In lexicon`, `In approval`, `New
term`, `Conflict`, `No term`. `Derivation` is the odd one: it says what the
attribute *is* rather than where its definition has got to.

**Left.** It is accurate, and it is the vocabulary the department already uses.
Renaming it to something like `Derived, no term of its own` would be clearer to
an outsider and less recognisable to the audience this is actually for.

### `critical` under an attribute name is a formal designation

`Credits · critical` means the attribute is a registered critical data element,
not that somebody thinks it is important.

**Left.** The drawer header spells it out in full — `CREDITS · CRITICAL DATA
ELEMENT` — one click away, and the abbreviation is what makes the table
scannable at two hundred rows.

### "cannot be answered in this bank today"

*Prove it* says three of its four questions cannot be answered in this bank
today, on a screen whose own note says nothing in it belongs to any bank. It is
now reached from an action's onward link rather than from a nav group, which
does not change the tension.

**Left, and the tension is real but the sentence is the correct one.** The
figures are invented; the shape of the problem is not, and that distinction is
the whole argument of the environment. Softening it to "in a bank like this one"
would make the one true sentence on the screen sound as invented as the numbers.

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
there to be incomplete about".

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

The registers were renamed to lead with what they are; this capability was not,
and it now appears at the head of a result block on two of the fifteen actions.

**Left.** It is the name of an agent that works *on* the lexicon and the model,
so the acronyms are its subject rather than its identity, and its purpose
sentence directly underneath says so in full. Renaming it "the term and
attribute proposal agent" would be more readable and less accurate.

### Below 1280 the layout degrades rather than adapting

Read at 640 wide, the environment is usable but cramped, and some tables scroll
sideways.

**Accepted, and stated in the spec as a choice.** The target is a laptop at 1280
and up. A phone is not a target device.

### Fixed in the first walk, and still fixed

- **`Coverage` says what it is a share of** — the records in scope for that
  entity in which the attribute actually arrives populated, stated once in the
  attribute drawer beside the table.
- **`Attributes in scope`**, not a bare `In scope` reading 16.
- **The registers lead with what they are** — the business logical data model
  (BLDM), the physical data model (PDM), the data request register (DUR) — and a
  test makes the next name added take the same decision. The action shell prints
  the same names, from the same place.
- **The confidentiality check reads everything that ships**, `index.html`
  included. See `docs/DEPLOYMENT.md`.

---

## Checked and found sound

Worth recording, because the point of this page is that the unlisted parts can
be trusted.

- **All fifteen actions run, and every one of them ends somewhere.** No screen
  ends flat; a result block with nothing in it says why rather than drawing an
  empty panel, and the empty states name what to do.
- **The agents are named before they answer, and each says what it is reading.**
  Nothing is fetched and no model is called, and the screen says so in the same
  breath.
- **`TO BUILD — THIS DOES NOT EXIST TODAY`** is still the clearest marker in the
  environment. Never colour alone, never abbreviated, never left to be inferred.
- **Every proposal carries what would have changed its mind**, and cites
  comparable earlier decisions — or says plainly that there are none and that
  this becomes the first.
- **A confidence grade never stands bare**: the reason is in the sentence
  directly beneath it.
- **The queue ages visibly** — months waited, against the median of the queue it
  is drawn in, with the longest wait named.
- **Every end product exports twice**, as a comma file and as a workbook with a
  tab per agent, and both are named for the close they were taken at.
- **The month is never ambient.** It is in the question where a question has one,
  and named in the sentence everywhere else.
- **The gate, the first-visit note and its dismissal** behave on a genuinely cold
  profile: the note appears once, never takes focus, covers nothing, and does not
  return after it is dismissed.
- **A decision recomputes the environment** and shows itself, with the record's
  own figure beside it.
- **Integration & Products has three actions and says why**, rather than a
  fourth invented to fill the grid.
