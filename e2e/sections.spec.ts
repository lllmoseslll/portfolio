import { join } from 'node:path'
import {
  expect,
  onProject,
  routeImages,
  sections,
  test,
  updateJson,
} from './support'

// The first project's slug in e2e/fixtures/full.json.
const routes = [
  '/',
  '/blog',
  '/blog/fixture-post-three',
  '/blog/tag/engineering',
  '/projects',
  '/projects/eyal-junub-travel-agency',
]

// The `empty` fixture is served on 3102 (see scripts/e2e-serve.mjs).
const EMPTY = 'http://localhost:3102'

const fitReport = join(__dirname, '..', 'test-results', 'fit-report.json')

type FitEntry = {
  project: string
  section: string
  height: number
  innerHeight: number
  /** height - innerHeight: how much taller than the window the section is. */
  overflow: number
}

test('no sideways scroll', async ({ page }, testInfo) => {
  // The window the project asks for, not `innerWidth`: on a phone `innerWidth`
  // grows to fit whatever overflows, so it would agree with the overflow.
  const width = testInfo.project.use.viewport!.width
  // Records the widest the page ever was, from the first script on, because an
  // overflow that lasts 1.5 s after load (the old header's slide-in from 500px
  // off to the right, Step 13) is gone by the time a test looks. Nothing is
  // waited out: one frame wider than the window fails.
  await page.addInitScript(() => {
    const w = window as unknown as { __widest: number }
    w.__widest = 0
    const read = () => {
      w.__widest = Math.max(w.__widest, document.documentElement.scrollWidth)
    }
    setInterval(read, 25)
    const frame = () => {
      read()
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await routeImages(page)
  for (const route of routes) {
    await page.goto(route, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    // Long enough for the intros: the logo's 4.5 s is a fade, the stat digits
    // roll for 2.1 s and the section reveals run once each.
    await page.waitForTimeout(2500)
    const widest = await page.evaluate(
      () => (window as unknown as { __widest: number }).__widest
    )
    expect
      .soft(widest, `${route}: widest scrollWidth in the first 2.5 s`)
      .toBeLessThanOrEqual(width)
  }
})

test('each section rests at its snap position', async ({ page }, testInfo) => {
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const ids = await sections(page).evaluateAll(els => els.map(el => el.id))
  expect(ids.length, 'sections found under main').toBeGreaterThan(0)

  const entries: FitEntry[] = []
  for (const id of ids) {
    const rest = await page.evaluate(async sectionId => {
      const section = document.getElementById(sectionId)
      if (!section) throw new Error(`no #${sectionId}`)
      await new Promise<void>(resolve => {
        const finish = () => {
          document.removeEventListener('scrollend', finish)
          resolve()
        }
        document.addEventListener('scrollend', finish)
        section.scrollIntoView({ block: 'start' })
        // No scrollend fires when the section is already in place.
        setTimeout(finish, 1000)
      })
      // A scrollend left over from the previous section's scroll (or from the
      // snap's own adjustment) can arrive just after the listener above is
      // attached and end the wait early, so also wait for the position to
      // hold still for 200 ms.
      let last = Number.NaN
      for (let still = 0; still < 2; ) {
        await new Promise(resolve => setTimeout(resolve, 100))
        still = window.scrollY === last ? still + 1 : 0
        last = window.scrollY
      }
      const rect = section.getBoundingClientRect()
      return {
        top: rect.top,
        margin: parseFloat(getComputedStyle(section).scrollMarginTop) || 0,
        height: rect.height,
        innerHeight: window.innerHeight,
      }
    }, id)

    expect
      .soft(
        Math.abs(rest.top - rest.margin),
        `#${id}: top ${rest.top} against scroll-margin-top ${rest.margin}`
      )
      .toBeLessThanOrEqual(1)

    entries.push({
      project: testInfo.project.name,
      section: id,
      height: rest.height,
      innerHeight: rest.innerHeight,
      overflow: rest.height - rest.innerHeight,
    })
  }

  // Every project runs this test, so this is where the fit report is written:
  // one entry per section per project. The clip test below is skipped on four
  // projects and could not write for them.
  updateJson<FitEntry[]>(fitReport, [], current => [
    ...current.filter(e => e.project !== testInfo.project.name),
    ...entries,
  ])
})

test('nothing is clipped above the gate', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop', 'wide'),
    'the fixed section height only applies at 720px tall and up'
  )
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const measures = await sections(page).evaluateAll(els =>
    els.map(el => {
      // The Section body: the div that follows the section's own <header>.
      const body = el.querySelector('header + div')
      return {
        id: el.id,
        found: body !== null,
        scrollHeight: body?.scrollHeight ?? 0,
        clientHeight: body?.clientHeight ?? 0,
      }
    })
  )

  // Blog is drawn on `full` (Step 18), so it is measured with the rest.
  expect(measures.map(m => m.id)).toContain('blog')
  expect(measures.map(m => m.id)).toContain('contact')
  for (const m of measures) {
    if (m.id === 'hero') continue
    expect(m.found, `#${m.id}: has a Section body (header + div)`).toBe(true)
    expect
      .soft(
        m.scrollHeight,
        `#${m.id}: scrollHeight ${m.scrollHeight} against clientHeight ${m.clientHeight}`
      )
      .toBeLessThanOrEqual(m.clientHeight + 1)
  }
})

// Step 8 of the redesign: the section frame (mk_d.py:162-166) and the removal of
// the angled edge.

test('the rule spans the window', async ({ page }) => {
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  // About, Skills, Projects, Experience, Blog and Contact; the hero has none.
  await expect(page.locator('[data-section-rule]')).toHaveCount(6)

  // No wait: the page is never wider than the window (the transient that made
  // this poll is gone, and "no sideways scroll" would catch its return), so
  // `innerWidth` is the window from the first read.
  const misfits = await page.locator('[data-section-rule]').evaluateAll(els =>
    els.flatMap(el => {
      const rect = el.getBoundingClientRect()
      const ok = rect.left === 0 && rect.width === window.innerWidth
      return ok
        ? []
        : [
            `#${el.closest('section')?.id}: left ${rect.left}, width ${rect.width}, innerWidth ${window.innerWidth}`,
          ]
    })
  )
  expect(misfits, 'rules that do not span the window').toEqual([])
})

test('headings share a left edge', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop', 'wide'),
    'the column is only wider than the gutters on the larger windows'
  )
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  const lefts = await page
    .locator('main > section header h2 > span')
    .evaluateAll(els => els.map(el => el.getBoundingClientRect().left))
  expect(lefts.length, 'section words').toBe(6)
  for (const left of lefts) {
    expect.soft(Math.abs(left - lefts[0]), `left ${left} against ${lefts[0]}`)
      .toBeLessThanOrEqual(1)
  }
})

test('numbers count the sections', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  await routeImages(page)

  const read = async (url: string) => {
    await page.goto(url, { waitUntil: 'load' })
    return page.locator('[data-section-number]').allTextContents()
  }

  // `full` has posts: Blog shows them, and there are six.
  expect(await read('/')).toEqual([
    '01 / 06',
    '02 / 06',
    '03 / 06',
    '04 / 06',
    '05 / 06',
    '06 / 06',
  ])
  // The Experience line counts the five jobs in the fixture, in words.
  await expect(page.locator('#experience header p')).toHaveText(
    'Five roles, most recent first'
  )

  // `empty` has no posts: Blog is still drawn (its empty state), so the count
  // is the same six.
  expect(await read(`${EMPTY}/`)).toEqual([
    '01 / 06',
    '02 / 06',
    '03 / 06',
    '04 / 06',
    '05 / 06',
    '06 / 06',
  ])
})

test('the angled edge is gone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })

  expect(await page.evaluate(() => document.querySelector('.angled-edge'))).toBe(
    null
  )
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--panel')
    )
  ).toBe('')
})

test('text-panel still sizes text', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  await routeImages(page)

  // Deleting `--color-panel` must not change what the `text-panel` size does:
  // `--text-panel` is 1.375rem, 22px at the default root size. Only a
  // post (its excerpt) still draws a `text-panel` element.
  // `/blog` and `/projects/<slug>` stopped having one when the shared header
  // replaced the reading rooms' own, whose back arrow was the only one (Step 9),
  // and `/` stopped when the home blog cards became the index's cards (Step 18).
  for (const route of ['/blog/fixture-post-one']) {
    await page.goto(route, { waitUntil: 'load' })
    const sizes = await page
      .locator('.text-panel')
      .evaluateAll(els => els.map(el => getComputedStyle(el).fontSize))
    expect(sizes.length, `${route}: elements with text-panel`).toBeGreaterThan(0)
    for (const size of sizes) expect.soft(size, route).toBe('22px')
  }
})
