import AxeBuilder from '@axe-core/playwright'
import { join } from 'node:path'
import { onProject, routeImages, test, updateJson } from './support'

// Probes, not gates: both tests write what they measure and assert nothing.
// Every title carries @audit, which the default run excludes (D33).
// `scripts/audit.mjs` runs them, and reads the files below.

const results = join(__dirname, '..', 'test-results')

// The probes measure the page as it ships, with the smoke running (Step 20).
test.use({ smoke: true })

const axeRoutes = [
  '/',
  '/blog',
  '/projects/eyal-junub-travel-agency',
  '/blog/fixture-post-three',
  // Added by a later step; skipped while it answers 404.
  '/projects',
]

test('axe violations on every route @audit', async ({ page }, testInfo) => {
  // One run per theme at three windows: the project fixes both. The wide
  // window adds nothing the desktop one does not show.
  test.skip(
    !onProject(testInfo, 'desktop', 'laptop', 'phone'),
    'axe runs on the desktop, laptop and phone windows, in both themes'
  )
  test.setTimeout(180_000)
  await routeImages(page)

  // The desktop keeps the bare `light` and `dark` keys the 1af17b5 baseline
  // uses; the other windows are `laptop-light`, `phone-dark` and so on.
  const theme = testInfo.project.name.endsWith('-dark') ? 'dark' : 'light'
  const key = testInfo.project.name.startsWith('desktop-')
    ? theme
    : testInfo.project.name
  const found: Record<string, string[]> = {}

  for (const route of axeRoutes) {
    const response = await page.goto(route, { waitUntil: 'load' })
    if (!response || response.status() >= 400) {
      if (route === '/projects') continue
      throw new Error(`${route} answered ${response?.status()}`)
    }
    await page.evaluate(() => document.fonts.ready)
    // Let the reveal animations finish, or contrast is read mid-fade.
    await page.waitForTimeout(2000)
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    found[route] = [...new Set(report.violations.map(v => v.id))].sort()
  }

  updateJson<Record<string, Record<string, string[]>>>(
    join(results, 'axe.json'),
    {},
    current => ({ ...current, [key]: found })
  )
})

test('idle cost @audit', async ({ page, browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-light', 'one run is enough')
  test.setTimeout(120_000)
  await routeImages(page)

  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto('/', { waitUntil: 'load' })

  // Long tasks over the 10 seconds after `load`, with the CPU 4x slower.
  const idle = await page.evaluate(
    () =>
      new Promise<{ longTaskMs: number; longTaskCount: number }>(resolve => {
        let longTaskMs = 0
        let longTaskCount = 0
        const count = (entries: PerformanceEntryList) => {
          for (const entry of entries) {
            longTaskMs += entry.duration
            longTaskCount += 1
          }
        }
        const observer = new PerformanceObserver(list => count(list.getEntries()))
        observer.observe({ type: 'longtask' })
        setTimeout(() => {
          count(observer.takeRecords())
          observer.disconnect()
          resolve({ longTaskMs, longTaskCount })
        }, 10_000)
      })
  )

  updateJson<Record<string, unknown>>(join(results, 'idle.json'), {}, () => ({
    ...idle,
    cpuThrottle: 4,
    seconds: 10,
    chromiumVersion: browser.version(),
  }))
})
