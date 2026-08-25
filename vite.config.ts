import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    /**
     * A WORKTREE IS A SECOND COPY OF THIS REPOSITORY, AND THE RUNNER FOUND IT.
     *
     * Two background sessions each opened a git worktree under `.claude/`,
     * which put two more checkouts of every source file inside the project
     * root. Vitest scans from the root, so the suite silently went from 113
     * files to 343 and from about 1,800 tests to 5,503 — three copies of
     * itself, all green, taking three times as long.
     *
     * Green is the dangerous part. A stale copy of the suite passes against
     * the stale sources beside it, so the total keeps rising and nothing ever
     * fails; the figure at the end of a run stops being a fact about this
     * branch and becomes a fact about how many worktrees happen to be open.
     * Every gate in this project is read off that figure.
     *
     * `.claude` holds worktrees, agent transcripts and session state — none of
     * it is this application, and none of it should ever be collected here.
     */
    exclude: ['**/node_modules/**', '**/dist/**', '**/.claude/**'],
    setupFiles: ['./src/test-setup.ts'],
    /**
     * FIVE SECONDS IS A LIMIT FOR A UNIT TEST, NOT FOR THIS SUITE.
     *
     * Most of what is here is a unit test and finishes in single-digit
     * milliseconds. A dozen of them are not: they drive an eleven-step intake
     * through `user-event`, which types character by character and waits a
     * frame between each one, and they open the whole application to do it. On
     * an idle machine those take a second; on a machine running eight workers
     * over a suite that now opens every object in the estate twice, they take
     * four — and three of them started failing on the clock while passing on
     * their own.
     *
     * A timeout is a resource limit rather than an assertion, and the honest
     * response to one that fires under load is to raise the limit, not to make
     * the test check less. Twenty seconds is far above what any of them needs
     * and still far below "hung", which is the only thing this is really here
     * to catch.
     */
    testTimeout: 20_000,
  },
})
