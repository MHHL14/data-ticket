import type { ReactNode } from 'react'
import type { ViewState } from '../routes'
import { TopBar } from './TopBar'
import { SideNav } from './SideNav'
import { FirstVisit } from './FirstVisit'

/**
 * The frame every screen sits in: the bar across the top, the four blocks
 * down the left, and whatever the current block renders in the middle.
 *
 * The shell holds no state of its own. It is handed a ViewState and a way to
 * report a new one, which keeps the URL the single place the view lives — a
 * finding nobody can send to a colleague dies in the session, so the period,
 * the block and the selection all have to survive a copied link.
 *
 * Only the main area scrolls. The bar and the blocks stay put, because the
 * period switch is the control this environment is most often asked to
 * demonstrate and it should never be somewhere below the fold.
 */
export function Shell({
  view,
  onChange,
  children,
}: {
  view: ViewState
  onChange: (next: ViewState) => void
  children: ReactNode
}) {
  return (
    <div className="shell">
      <TopBar view={view} onChange={onChange} />
      <SideNav view={view} onChange={onChange} />
      {/*
        The one-time explanation sits inside the scrolling area, above whatever
        the destination renders, rather than over it. That placement is the
        design: it is in the reading order where a reader meets it, it pushes
        the estate down rather than covering it, and it scrolls away like
        anything else on the page. See `FirstVisit` for why it is not a dialog.
      */}
      <main className="shell__main">
        <FirstVisit view={view} onChange={onChange} />
        {children}
      </main>
    </div>
  )
}
