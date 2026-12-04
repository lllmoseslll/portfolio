import { defineConfig } from '@playwright/test'

// The four windows the layout is judged at (§4 of the plan, D3), each in both
// themes: eight projects, named like `laptop-light`.
//
// `laptop` is a 1536x864 screen at Windows' default 125% scaling, which leaves
// a viewport about 694px tall, below the 720px gate in Section.tsx (Context 15).
const windows = {
  laptop: { width: 1536, height: 694 },
  desktop: { width: 1440, height: 900 },
  wide: { width: 1920, height: 950 },
  phone: { width: 390, height: 844 },
} as const

const themes = ['light', 'dark'] as const

const projects = (Object.keys(windows) as (keyof typeof windows)[]).flatMap(
  window =>
    themes.map(theme => ({
      name: `${window}-${theme}`,
      use: {
        viewport: windows[window],
        colorScheme: theme,
        // `localStorage.theme` is set before the page runs, in e2e/support.ts.
        // The phone projects are touch devices so `(pointer: coarse)` matches.
        ...(window === 'phone' ? { hasTouch: true, isMobile: true } : {}),
      },
    }))
)

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  // `@audit` specs are timing and score probes, run by `npm run audit`, not
  // gates (D33). A config-level `grepInvert` also applies on top of the CLI's
  // `--grep`, so `scripts/audit.mjs` lifts it with E2E_AUDIT=1.
  grepInvert: process.env.E2E_AUDIT ? undefined : /@audit/,
  use: {
    baseURL: 'http://localhost:3101',
  },
  // One server process builds both fixtures, then serves 3101 (full) and 3102
  // (empty). 3102 is served last, so waiting on it waits for both.
  webServer: {
    command: 'node scripts/e2e-serve.mjs',
    url: 'http://localhost:3102/',
    timeout: 600_000,
    reuseExistingServer: !process.env.CI,
    stderr: 'pipe',
  },
  projects,
})
