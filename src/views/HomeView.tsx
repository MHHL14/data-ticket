import type { ViewState } from '../routes'
import { useEstate } from '../ui/SessionContext'
import type { HomeTile } from '../derive/home'
import { CURRENT_PERIOD, periodLabel, type Period } from '../model/periods'
import { ACTIONS } from '../model/actions'
import type { TriggerId } from '../model/types'

/**
 * THE FRONT DOOR.
 *
 * Four tiles, one per block: how big it is, what is wrong with it, and what
 * you can do about that. The last of the three is the point. Before this the
 * environment was something you read — you arrived at a list of two hundred
 * attributes with no indication of what a person was supposed to *do* — and a
 * front page that only routes somewhere is a table of contents for an
 * encyclopedia.
 *
 * **No period control, and every figure names its month anyway.** The estate
 * is not period-bound: an attribute, a term, a register and a delivery
 * agreement simply exist. Only some questions are period-bound, and "how does
 * the estate stand" is asked of the latest close and of nothing else. But a
 * figure with no month on it is a figure nobody can date, so the month is in
 * the sentence rather than assumed from a switch somebody may not have
 * noticed.
 *
 * **The actions are listed, not stubbed.** The shell that runs them arrives
 * with the next task; until it does, an action names the work, says what comes
 * back, and opens the block that owns it. That is honest — it is where the
 * tile sends a visitor afterwards too — and it is a great deal better than a
 * button that lights up and does nothing, which does not read as candid but as
 * broken.
 */

/**
 * ONE TILE, EXPORTED, BECAUSE THE STATE THAT MATTERS MOST IS THE RARE ONE.
 *
 * The tile has to say something rather than draw an empty box when a block has
 * nothing wrong with it — and as the estate stands, all four blocks have
 * something wrong. That state is real (see `derive/home.ts`, which is tested
 * against it at the opening of the record) but it is not reachable from the
 * dashboard, which asks no period. So the unit the sentence belongs to is
 * exported and tested directly, rather than the sentence being taken on trust
 * because the screen cannot be got into that state.
 */
export function BlockTile({
  tile,
  period,
  onOpen,
}: {
  tile: HomeTile
  period: Period
  /** The block, or the block with one of its actions already open. */
  onOpen: (trigger?: TriggerId) => void
}) {
  const { block } = tile

  return (
    <li className="home__tile" data-testid={`tile-${block.id}`}>
      <div className="home__tile-head">
        <h2 className="home__tile-title">{block.label}</h2>
        <p className="home__tile-question">{block.question}</p>
      </div>

      <dl className="home__figures" data-testid={`figures-${block.id}`}>
        {tile.figures.map((figure) => (
          <div className="home__figure" key={figure.id}>
            <dt className="home__figure-count">{figure.count.toLocaleString('en-GB')}</dt>
            <dd className="home__figure-of">{figure.of}</dd>
          </div>
        ))}
      </dl>

      <div className="home__section" data-testid={`attention-${block.id}`}>
        <h3 className="home__section-title">Needs attention</h3>
        {tile.attention.length === 0 ? (
          /*
            A sentence rather than an empty list. A box with nothing in it
            tells a reader nothing about whether anybody looked — and at the
            opening of the record this is the honest answer for whole blocks,
            because nothing has happened in them yet that could be wrong.
          */
          <p className="home__quiet">
            Nothing here needs attention as at {periodLabel(period)}. Not a gap in the environment: every check this
            block makes was made, and each one came back clean.
          </p>
        ) : (
          <ul className="home__attention">
            {tile.attention.map((item) => (
              <li key={item.id}>{item.says}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="home__section" data-testid={`actions-${block.id}`}>
        <h3 className="home__section-title">What you can do here</h3>
        <ul className="home__actions">
          {tile.actions.map((action) => (
            <li key={action.id}>
              {/*
                An action that has a screen behind it opens it; the eleven that
                do not lead to the block, where they are named and marked as
                not built. A tile button that named the work and then went
                somewhere else would be the tile saying one thing and doing
                another, on the first screen a visitor sees.
              */}
              <button
                className="button button--quiet home__action"
                type="button"
                onClick={() => onOpen(action.answeredBy ?? undefined)}
              >
                {action.button}
              </button>
              <span className="home__action-returns">{action.returns}</span>
            </li>
          ))}
        </ul>
        {/*
          THE MISSING FOURTH, SAID OUT LOUD.

          Integration & Products has three actions where the others have four,
          and the absence is the finding rather than an oversight: no
          capability in the catalogue answers "was it built properly this
          month". Drawing a fourth would fill the grid at the cost of hiding
          the one thing this block is here to show — that it is served
          entirely by its neighbours' agents and owns none of its own.
        */}
        {tile.actions.length < 4 && (
          <p className="home__quiet">
            Three, not four. Nothing answers <em>was it built properly this month</em> — no capability in the catalogue
            stands behind that question, and an action with no agent behind it is worse than no action.
          </p>
        )}
        <button className="button home__open" type="button" onClick={() => onOpen()}>
          Open {block.label}
        </button>
      </div>
    </li>
  )
}

export function HomeView({ view, onChange }: { view: ViewState; onChange: (next: ViewState) => void }) {
  const estate = useEstate()
  const period = CURRENT_PERIOD
  /*
    Through the session layer, which is the only door from a screen into a
    derivation. A dashboard that counted its own figures would be able to
    disagree with the block behind the tile, on the first screen a visitor
    sees.
  */
  const tiles = estate.homeTiles(period)

  return (
    <section className="home">
      <div className="list__head">
        <h1 className="list__title">Four blocks, {ACTIONS.length} things you can do</h1>
        <hr className="list__rule" />
        {/*
          THE MONTH, AND NOT THE THREE CLAIMS AROUND IT.

          This ran to three sentences, and two of them were already on the
          screen: *counted at the moment it is shown* and *nothing here is
          stored* are the sentence the side nav carries on every screen there
          is, and the first-visit note says both again in its own lead. Three
          statements of one claim, above the four blocks, before a reader
          reaches a single figure — which is the criticism this project has
          had more often than any other, and the answer to it is to take the
          element out rather than to write it shorter.

          What is left is the one thing on this line a reader cannot get from
          anywhere else once the note has been dismissed: which close these
          figures are counted at.
        */}
        <p className="list__caption">
          Counted from the estate as at <strong>{periodLabel(period)}</strong>, the latest close this record holds.
        </p>
      </div>

      <ul className="home__tiles">
        {tiles.map((tile) => (
          <BlockTile
            key={tile.block.id}
            tile={tile}
            period={period}
            /*
              A block change clears the selection, exactly as the nav does: a
              detail open in one place means nothing in the next, and carrying
              it across would leave the URL claiming a row the screen has never
              heard of.
            */
            onOpen={(trigger) => onChange({ ...view, destination: tile.block.id, selected: null, do: trigger })}
          />
        ))}
      </ul>
    </section>
  )
}
