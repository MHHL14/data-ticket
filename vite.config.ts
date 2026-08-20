import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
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
