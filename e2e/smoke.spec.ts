import type { Page } from '@playwright/test'
import { expect, onProject, routeImages, test } from './support'

// Step 20 of the redesign: the smoke canvas (D9, D35; Context 17; Research 14).
//
// Chromium here has no GPU, so WebGL runs on SwiftShader. These launch flags
// ask for it explicitly, so the spec does not depend on the browser's default
// (Risk 12). The first test asserts the capability and fails rather than
// skips, so a smoke test can never pass on a browser that could not run it.
test.use({
  smoke: true,
  launchOptions: {
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  },
})

// One project's smoke tests run one after another: each is a page with a
// software GPU running flat out, and several at once starve the other specs'
// workers (a 60 s test timed out on a page that does not even run the smoke).
test.describe.configure({ mode: 'serial' })

const SMOKE = 'canvas[data-smoke]'

// The canvas arrives after hydration, and the software GPU of every other
// worker is competing for the same cores, so waiting for it is generous.
const WAIT = { timeout: 20_000 }

/**
 * Counts what the smoke does to the GPU, before any page script runs:
 * `__contexts` is how many times a WebGL2 context was asked for, `__draws` how
 * many draw calls it made. Both are read, never trusted from the page's own
 * attributes, so "no context was created" and "the loop stopped" are measured
 * and not just claimed.
 */
async function countGpu(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __contexts: number; __draws: number }
    w.__contexts = 0
    w.__draws = 0
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === 'webgl2') w.__contexts += 1
      return (getContext as (...a: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof getContext
    const drawArrays = WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays = function (
      this: WebGL2RenderingContext,
      ...args: Parameters<WebGL2RenderingContext['drawArrays']>
    ) {
      w.__draws += 1
      return drawArrays.apply(this, args)
    }
  })
}

const gpu = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __contexts: number; __draws: number }
    return { contexts: w.__contexts, draws: w.__draws }
  })

async function open(page: Page, path = '/') {
  await routeImages(page)
  await page.goto(path, { waitUntil: 'load' })
}

const smoke = (page: Page) => page.locator(SMOKE)

/** What the canvas says about itself. */
const state = (page: Page) =>
  smoke(page).evaluate(el => ({
    smoke: el.getAttribute('data-smoke'),
    reason: el.getAttribute('data-smoke-reason'),
    frames: Number(el.getAttribute('data-smoke-frames')),
  }))

/** Waits `ms`, then says how many draw calls the GPU saw in that time. */
async function drawsIn(page: Page, ms: number) {
  const before = (await gpu(page)).draws
  await page.waitForTimeout(ms)
  return (await gpu(page)).draws - before
}

test('the test browser can run it', async ({ page }) => {
  // A blank page, nothing of the site's: if this fails the test browser, not
  // the smoke, is what is wrong.
  await page.setContent('<canvas id="c" width="16" height="16"></canvas>')
  const result = await page.evaluate(() => {
    const canvas = document.getElementById('c') as HTMLCanvasElement
    const gl = canvas.getContext('webgl2')
    return {
      webgl2: gl !== null,
      float: gl?.getExtension('EXT_color_buffer_float') != null,
      halfFloat: gl?.getExtension('EXT_color_buffer_half_float') != null,
    }
  })
  expect(result.webgl2, 'canvas.getContext("webgl2")').toBe(true)
  expect(result.float || result.halfFloat, 'a float render target').toBe(true)
})

test('smoke runs', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'one window is enough')
  await countGpu(page)
  await open(page)

  await expect(smoke(page)).toHaveCount(1, WAIT)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  // `aria-hidden`, fixed to the viewport behind the page, and no clicks.
  const style = await smoke(page).evaluate(el => {
    const s = getComputedStyle(el)
    return {
      position: s.position,
      zIndex: s.zIndex,
      pointerEvents: s.pointerEvents,
      ariaHidden: el.getAttribute('aria-hidden'),
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    }
  })
  expect(style).toMatchObject({
    position: 'fixed',
    zIndex: '-1',
    pointerEvents: 'none',
    ariaHidden: 'true',
  })
  expect(style.width).toBe(style.innerWidth)
  expect(style.height).toBe(style.innerHeight)

  // One context, and the frame counter climbs: the first frame writes `1`, then
  // it is written every 30th frame, and a software GPU is slow, so this waits
  // for it rather than guessing.
  await expect.poll(async () => (await state(page)).frames, { timeout: 30_000 }).toBeGreaterThan(0)
  const first = (await state(page)).frames
  await expect
    .poll(async () => (await state(page)).frames, { timeout: 30_000 })
    .toBeGreaterThan(first)
  expect((await gpu(page)).contexts).toBe(1)
  expect(await drawsIn(page, 2000)).toBeGreaterThan(0)
})

test('smoke paints something that moves', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  // A screenshot waits for the compositor, and with every worker's software GPU
  // busy that can take a while: the test is given the time rather than a retry.
  test.setTimeout(150_000)
  await open(page)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  // The first few frames are the warm-up and draw nothing; the counter reads 30
  // once the smoke has been on screen for about a second.
  await expect
    .poll(async () => (await state(page)).frames, { timeout: 60_000 })
    .toBeGreaterThanOrEqual(30)
  // Only the canvas and the ground are left to be seen.
  await page.addStyleTag({
    content:
      'main,header,footer,[data-tool-band]{visibility:hidden!important}',
  })
  const one = await page.screenshot({ timeout: 90_000 })
  await page.waitForTimeout(1000)
  const two = await page.screenshot({ timeout: 90_000 })
  expect(one.equals(two), 'two frames one second apart differ').toBe(false)

  // And the canvas is what differs from a bare page, so the smoke is seen.
  await page.addStyleTag({ content: 'canvas[data-smoke]{display:none!important}' })
  const bare = await page.screenshot({ timeout: 90_000 })
  expect(bare.equals(one), 'the smoke is visible against the bare ground').toBe(
    false
  )
})

/**
 * The worst contrast the two text colours have against any pixel of the page as
 * it is drawn now: a screenshot of `page`, read pixel by pixel in `probe`, a
 * second page of the same context. The caller hides everything but the
 * decoration first, so every pixel is ground, pattern, smoke or light.
 */
async function worstContrast(
  page: Page,
  probe: Page,
  colours: { muted: string; letter: string }
) {
  const shot = await page.screenshot({ timeout: 90_000 })
  return probe.evaluate(
    async ([b64, muted, letter]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const g = canvas.getContext('2d')!
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, canvas.width, canvas.height).data
      const lin = (v: number) => {
        v /= 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      }
      const lum = (r: number, gg: number, b: number) =>
        0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
      const hex = (h: string) =>
        [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
      const ratio = (a: number, b: number) => {
        const [hi, lo] = a > b ? [a, b] : [b, a]
        return (hi + 0.05) / (lo + 0.05)
      }
      const m = lum(...hex(muted))
      const l = lum(...hex(letter))
      let muted4 = Infinity
      let letter4 = Infinity
      for (let i = 0; i < d.length; i += 4) {
        const bg = lum(d[i], d[i + 1], d[i + 2])
        muted4 = Math.min(muted4, ratio(m, bg))
        letter4 = Math.min(letter4, ratio(l, bg))
      }
      return { muted: muted4, letter: letter4 }
    },
    [shot.toString('base64'), colours.muted, colours.letter]
  )
}

test('the densest decoration keeps the muted text at 4.5:1', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'one window is enough')
  test.setTimeout(240_000)
  await open(page)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  const colours = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)
    return {
      muted: style.getPropertyValue('--letter-muted').trim(),
      letter: style.getPropertyValue('--letter').trim(),
    }
  })
  // Only the pattern and the canvas over the ground are left to be seen, so
  // every pixel is the ground, the smoke or the pattern, or the smoke over the
  // pattern, and the worst one is the thickest of all of them together (Step 21
  // added the pattern: Risk 2). The design's pattern opacity (.65 light, .17
  // dark) fails this at 3.28 and 3.31 (D41), which is why the pattern is
  // fainter and `--letter-muted` is stronger than the kit's.
  await page.addStyleTag({
    content: 'main,header,footer,[data-tool-band]{visibility:hidden!important}',
  })
  const probe = await page.context().newPage()
  const worst = () => worstContrast(page, probe, colours)
  // Early, and again once the smoke has had time to drift, swirl and thicken
  // (the swirl keeps it going round, so it must not pile up: D40).
  let waited = 0
  for (const at of [2_000, 10_000, 30_000, 60_000]) {
    await page.waitForTimeout(at - waited)
    waited = at
    const found = await worst()
    console.log(
      `densest decoration, ${testInfo.project.name}, at ${at / 1000}s: muted ${found.muted.toFixed(2)} letter ${found.letter.toFixed(2)}`
    )
    expect(found.muted, `letter-muted over the densest decoration at ${at / 1000}s`).toBeGreaterThanOrEqual(4.5)
    expect(found.letter, `letter over the densest decoration at ${at / 1000}s`).toBeGreaterThanOrEqual(4.5)
  }
  await probe.close()
})

test('the pointer light keeps the muted text at 4.5:1', async ({ page }, testInfo) => {
  // Step 22: the light is a third layer over the pattern and the smoke, so the
  // floor is measured again with it at full strength. It lightens the ground,
  // which can only help dark lettering (light) and is what costs the light
  // lettering contrast (dark), so both themes are measured, with the pointer
  // at the middle of the window (the centre of the light is its brightest
  // point) and again near a corner of it.
  //
  // The smoke hears the pointer too (Step 20: it splats dye where the pointer
  // goes), so this measures everything a visitor sees: pattern, smoke stirred
  // by the pointer, and the light. The smoke clamps a pointer mark to its theme
  // cap (`min(.18, mx)` in Smoke.tsx), which is what holds the floor in light.
  test.skip(!onProject(testInfo, 'desktop'), 'one window is enough')
  test.setTimeout(240_000)
  await open(page)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  const colours = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)
    return {
      muted: style.getPropertyValue('--letter-muted').trim(),
      letter: style.getPropertyValue('--letter').trim(),
    }
  })
  // The ring is hidden, the page's own content is hidden, the light is not.
  await page.addStyleTag({
    content:
      'main,header,footer,[data-tool-band],.pointer-ring{visibility:hidden!important}',
  })
  await expect(page.locator('.pointer-glow')).toHaveCount(1)
  const probe = await page.context().newPage()
  const size = page.viewportSize()!
  for (const [at, fx, fy] of [
    [2_000, 0.5, 0.5],
    [8_000, 0.9, 0.2],
    // long after, with the pointer going round the whole time (D40)
    [30_000, 0.3, 0.7],
  ]) {
    await page.mouse.move(size.width * fx, size.height * fy)
    // The light is there, at full strength, and has stopped moving.
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const glow = document.querySelector('.pointer-glow')
            if (!glow) return null
            const s = getComputedStyle(glow)
            const m = new DOMMatrixReadOnly(s.transform)
            return { opacity: s.opacity, x: Math.round(m.m41), y: Math.round(m.m42) }
          }),
        { timeout: 10_000 }
      )
      .toEqual({
        opacity: '1',
        x: Math.round(size.width * fx),
        y: Math.round(size.height * fy),
      })
    if (at < 20_000) {
      await page.waitForTimeout(at)
    } else {
      // Stir: a slow circle round the point for `at` ms, ending where it began.
      const steps = at / 250
      for (let i = 1; i <= steps; i++) {
        const a = (i / steps) * 2 * Math.PI * 6
        await page.mouse.move(
          size.width * fx + 90 * Math.sin(a),
          size.height * fy - 90 * (1 - Math.cos(a))
        )
        await page.waitForTimeout(250)
      }
      await page.mouse.move(size.width * fx, size.height * fy)
      await page.waitForTimeout(1_000)
    }
    const found = await worstContrast(page, probe, colours)
    const hide = await page.addStyleTag({
      content: 'canvas[data-smoke]{visibility:hidden!important}',
    })
    const lit = await worstContrast(page, probe, colours)
    await hide.evaluate(el => (el as HTMLElement).remove())
    console.log(
      `pointer light, ${testInfo.project.name}, pointer at ${fx},${fy}: with smoke muted ${found.muted.toFixed(2)} letter ${found.letter.toFixed(2)}; ground and pattern only muted ${lit.muted.toFixed(2)} letter ${lit.letter.toFixed(2)}`
    )
    for (const [what, got] of [
      ['smoke, pattern and light', found],
      ['pattern and light', lit],
    ] as const) {
      expect(got.muted, `letter-muted over ${what} at ${fx},${fy}`).toBeGreaterThanOrEqual(4.5)
      expect(got.letter, `letter over ${what} at ${fx},${fy}`).toBeGreaterThanOrEqual(4.5)
    }
  }
  await probe.close()
})

test('reduced motion creates no context', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  await countGpu(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await expect(page.locator('canvas[data-smoke="off"]')).toHaveCount(1, WAIT)
  expect(await state(page)).toEqual({
    smoke: 'off',
    reason: 'reduced-motion',
    frames: 0,
  })
  await page.waitForTimeout(1000)
  expect(await gpu(page)).toEqual({ contexts: 0, draws: 0 })
})

test('Save-Data creates no context', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  await countGpu(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true },
    })
  })
  await open(page)
  await expect(page.locator('canvas[data-smoke="off"]')).toHaveCount(1, WAIT)
  expect(await state(page)).toEqual({
    smoke: 'off',
    reason: 'save-data',
    frames: 0,
  })
  await page.waitForTimeout(1000)
  expect(await gpu(page)).toEqual({ contexts: 0, draws: 0 })
})

test('no WebGL2 leaves the page whole and quiet', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  const errors: string[] = []
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
  page.on('console', message => {
    // The fixture server answers its own 404s (the Vercel scripts, for one);
    // those are not the smoke's. Anything else on the console is.
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text()))
      errors.push(`console: ${message.text()}`)
  })
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = function () {
      return null
    } as typeof HTMLCanvasElement.prototype.getContext
  })
  await open(page)
  // The context is not asked for until the page has loaded and is idle.
  await expect(
    page.locator('canvas[data-smoke="off"][data-smoke-reason="no-webgl2"]')
  ).toHaveCount(1, WAIT)
  expect(await state(page)).toEqual({
    smoke: 'off',
    reason: 'no-webgl2',
    frames: 0,
  })
  await page.waitForTimeout(1000)
  expect(errors).toEqual([])
  // Every heading is still there, with a box.
  const headings = page.locator('h1, h2')
  expect(await headings.count()).toBeGreaterThan(3)
  for (const heading of await headings.all()) await expect(heading).toBeVisible()
})

test('the pause switch stops and restarts it', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  await countGpu(page)
  // Paused before the page runs, as `ThemeScript` does from `localStorage`.
  await page.addInitScript(() => {
    try {
      localStorage.setItem('motion', 'paused')
    } catch {
      // storage blocked
    }
  })
  await open(page)
  await expect(page.locator('canvas[data-smoke="off"]')).toHaveCount(1, WAIT)
  expect(await state(page)).toEqual({ smoke: 'off', reason: 'paused', frames: 0 })
  await page.waitForTimeout(1000)
  expect(await gpu(page)).toEqual({ contexts: 0, draws: 0 })

  // Switching it off starts the smoke (the first context is made now)...
  const toggle = page.getByRole('button', { name: /^(Pause|Play) motion$/ })
  await toggle.click()
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  await expect.poll(async () => (await gpu(page)).draws, { timeout: 30_000 }).toBeGreaterThan(0)
  expect((await gpu(page)).contexts).toBe(1)

  // ...and switching it on again stops the loop at once.
  await toggle.click()
  await expect(page.locator('canvas[data-smoke="off"]')).toHaveCount(1, WAIT)
  expect((await state(page)).reason).toBe('paused')
  await page.waitForTimeout(300)
  expect(await drawsIn(page, 1500)).toBe(0)
})

test('a hidden tab stops the loop', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  await countGpu(page)
  await open(page)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  await expect.poll(async () => (await gpu(page)).draws, { timeout: 30_000 }).toBeGreaterThan(0)

  const setHidden = (hidden: boolean) =>
    page.evaluate(value => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => value,
      })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)

  await setHidden(true)
  await expect(page.locator('canvas[data-smoke="off"]')).toHaveCount(1, WAIT)
  expect((await state(page)).reason).toBe('hidden')
  await page.waitForTimeout(300)
  expect(await drawsIn(page, 1500)).toBe(0)

  await setHidden(false)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  await expect.poll(() => drawsIn(page, 1000), { timeout: 30_000 }).toBeGreaterThan(0)
  expect((await gpu(page)).contexts).toBe(1)
})

test('the Studio gets no smoke', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  await countGpu(page)
  await routeImages(page)
  await page.goto('/studio', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  await expect(smoke(page)).toHaveCount(0)
  expect((await gpu(page)).contexts).toBe(0)
})

test('the smoke leaves when the route becomes the Studio', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
  await countGpu(page)
  await open(page)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  // Next's router follows `history.pushState`, so this is a client-side visit.
  await page.evaluate(() => window.history.pushState(null, '', '/studio'))
  await expect(smoke(page)).toHaveCount(0, WAIT)
  await page.evaluate(() => window.history.pushState(null, '', '/'))
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
})

test('the ink plate is gone', async ({ page }) => {
  await open(page)
  expect(await page.locator('.ink-plate').count()).toBe(0)
  expect(await page.evaluate(() => document.querySelectorAll('.ink-plate').length)).toBe(0)
})

// Step 21 of the redesign: the logo-piece pattern behind the page (D25;
// Context 17). It is a plain div with a CSS background, so none of these needs
// the smoke: they run with it off (the suite's default), which is also the
// state of a page on reduced motion, Save-Data or no WebGL2.
test.describe('the pattern', () => {
  test.use({ smoke: false })

  const LAYER = '.pattern'

  test('pattern is painted', async ({ page, request }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop'), 'one window is enough')
    const dark = testInfo.project.name.endsWith('-dark')
    await open(page)
    const layer = page.locator(LAYER)
    await expect(layer).toHaveCount(1)
    const style = await layer.evaluate(el => {
      const s = getComputedStyle(el)
      return {
        image: s.backgroundImage,
        size: s.backgroundSize,
        position: s.backgroundPosition,
        repeat: s.backgroundRepeat,
        opacity: s.opacity,
        mode: s.position,
        zIndex: s.zIndex,
        pointerEvents: s.pointerEvents,
        ariaHidden: el.getAttribute('aria-hidden'),
        rect: el.getBoundingClientRect().toJSON(),
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
      }
    })
    expect(style.image).toContain(dark ? 'pattern-lime' : 'pattern-ink')
    expect(style.image).not.toContain(dark ? 'pattern-ink' : 'pattern-lime')
    expect(style).toMatchObject({
      size: '1440px 1800px',
      position: '40px 40px',
      repeat: 'repeat',
      // Fainter than the design's .65 and .17, which fail 4.5:1 for the muted
      // text with the smoke over them (the contrast test above). .4 and .1
      // (D41) hold it because `--letter-muted` was moved to #3c4202 and
      // #d0d8b4 to make room; this test fails if the pattern is put back out
      // of sight.
      opacity: dark ? '0.1' : '0.4',
      mode: 'fixed',
      zIndex: '-2',
      pointerEvents: 'none',
      ariaHidden: 'true',
    })
    // 40px past the window on every side (the design's `inset: -40px`), so the
    // parallax translate (at most 13px) never shows an edge.
    expect(style.rect).toMatchObject({
      x: -40,
      y: -40,
      width: style.innerWidth + 80,
      height: style.innerHeight + 80,
    })
    // Both files are served, as SVG.
    for (const file of ['pattern-ink.svg', 'pattern-lime.svg']) {
      const res = await request.get(`/brand/${file}`)
      expect(res.status(), file).toBe(200)
      expect(res.headers()['content-type'], file).toContain('image/svg+xml')
    }
    // And the browser really fetched the one it is painting.
    const painted = await page.evaluate(
      () => performance.getEntriesByType('resource').map(e => e.name)
    )
    expect(painted.some(n => n.includes(dark ? 'pattern-lime.svg' : 'pattern-ink.svg'))).toBe(true)
  })

  test('pattern shows without smoke', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
    await countGpu(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    await expect(page.locator('canvas[data-smoke="off"]')).toHaveCount(1, WAIT)
    expect((await state(page)).reason).toBe('reduced-motion')
    expect((await gpu(page)).contexts).toBe(0)
    // The layer is there and drawn: visible, not transparent, not hidden...
    await expect(page.locator(LAYER)).toBeVisible()
    // ...and it paints something: with the page's own content hidden, the
    // screenshot differs from one with the layer taken away.
    await page.addStyleTag({
      content: 'main,header,footer,[data-tool-band]{visibility:hidden!important}',
    })
    const withPattern = await page.screenshot()
    await page.addStyleTag({ content: `${LAYER}{display:none!important}` })
    const without = await page.screenshot()
    expect(withPattern.equals(without), 'the pattern is seen on its own').toBe(false)
  })

  test('the Studio gets no pattern', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
    await routeImages(page)
    await page.goto('/studio', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1000)
    await expect(page.locator(LAYER)).toHaveCount(0)
  })

  test('body has no background', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop'), 'one window is enough')
    await open(page)
    // The layers sit at negative z-index, which paints before <body>'s own
    // background: an opaque body would hide the pattern and the smoke.
    const body = await page.evaluate(() => {
      const s = getComputedStyle(document.body)
      return { colour: s.backgroundColor, image: s.backgroundImage }
    })
    expect(body.colour).toBe('rgba(0, 0, 0, 0)')
    expect(body.image).toBe('none')
  })

  test('the pattern covers 1920 and 390 with 40px to spare and no seam', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one run is enough')
    await open(page)
    for (const [width, height] of [
      [1920, 1080],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      const rect = await page.locator(LAYER).evaluate(el => el.getBoundingClientRect().toJSON())
      expect(rect, `${width} wide`).toMatchObject({
        x: -40,
        y: -40,
        width: width + 80,
        height: height + 80,
      })
    }
    // The tile wraps in both directions: drawing it again one tile away in
    // each direction, over itself, adds nothing. Where a piece is cut at the
    // tile's edge and its other half is missing across it, the neighbours
    // would add ink, and that is the seam.
    const added = await page.evaluate(async () => {
      const W = 1440
      const H = 1800
      const out: Record<string, number> = {}
      for (const file of ['pattern-ink.svg', 'pattern-lime.svg']) {
        const img = new Image()
        img.src = `/brand/${file}`
        await img.decode()
        const mask = (offsets: [number, number][]) => {
          const c = document.createElement('canvas')
          c.width = W
          c.height = H
          const g = c.getContext('2d')!
          for (const [dx, dy] of offsets) g.drawImage(img, dx, dy, W, H)
          const d = g.getImageData(0, 0, W, H).data
          const m = new Uint8Array(W * H)
          for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 40 ? 1 : 0
          return m
        }
        const one = mask([[0, 0]])
        const nine: [number, number][] = []
        for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) nine.push([dx, dy])
        const all = mask(nine)
        let extra = 0
        for (let i = 0; i < one.length; i++) if (all[i] && !one[i]) extra++
        out[file] = extra
      }
      return out
    })
    expect(added, 'pixels the neighbouring tiles add').toEqual({
      'pattern-ink.svg': 0,
      'pattern-lime.svg': 0,
    })
  })
})

// Last in the file: it reads the GPU back for a minute, and on the software
// GPU the next serial test's page was twice slow to answer after it.
test('the smoke goes round, the two swirls in opposite directions', async ({ page }, testInfo) => {
  // D40. The flow is read back from the GPU (the `data-smoke-probe` attribute
  // asks the solver to publish `data-smoke-spin` with the frame count): how
  // fast it turns about the two swirl centres, in turns a minute, counter-
  // clockwise positive, and the mean smoke density. A consistent sign over
  // time is a consistent rotation; and the smoke must not thicken while it
  // goes round. The first centre is the left one (the top one on a screen
  // taller than it is wide) and turns counter-clockwise; the second turns
  // clockwise. Desktop has them side by side, the phone one above the other.
  test.skip(!onProject(testInfo, 'desktop-light', 'phone-light'), 'one of each layout')
  test.setTimeout(180_000)
  await open(page)
  await expect(page.locator('canvas[data-smoke="running"]')).toHaveCount(1, WAIT)
  // Nothing is read back until it is asked for.
  expect(await smoke(page).getAttribute('data-smoke-spin')).toBeNull()
  await smoke(page).evaluate(el => el.setAttribute('data-smoke-probe', ''))
  const read = async () =>
    (await smoke(page).getAttribute('data-smoke-spin'))?.split(' ').map(Number)
  const samples: { at: number; first: number; second: number; dye: number }[] = []
  const t0 = Date.now()
  for (const at of [8_000, 14_000, 20_000, 26_000, 32_000, 38_000, 60_000]) {
    await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)))
    // the value is written every 30th frame: wait for one written after this moment
    const before = await smoke(page).getAttribute('data-smoke-spin')
    await expect
      .poll(() => smoke(page).getAttribute('data-smoke-spin'), { timeout: 60_000 })
      .not.toBe(before)
    const [first, second, dye] = (await read())!
    samples.push({ at, first, second, dye })
  }
  console.log(
    'swirl (turns a minute, first, second; mean dye): ' +
      samples.map(s => `${s.at / 1000}s ${s.first.toFixed(2)} ${s.second.toFixed(2)} ${s.dye.toFixed(3)}`).join(' | ')
  )
  // The swirl takes a few seconds to spin up, so the 8 s sample is not judged
  // for direction. After that, each side turns the right way in all but at
  // most one sample (a smoke source passing close to a centre can briefly
  // outweigh it; on master, with no swirl, the right side turns both ways in
  // one run), and on average at least half as fast as the swirl alone (about
  // 1.3 turns a minute on this probe with nothing else in the flow). The
  // sources start in random places, hence counts and averages.
  const settled = samples.filter(s => s.at >= 14_000)
  const wrong = (k: 'first' | 'second', sign: number) => settled.filter(s => s[k] * sign <= 0).length
  expect(wrong('first', 1), 'first centre samples turning clockwise from 14 s').toBeLessThanOrEqual(1)
  expect(wrong('second', -1), 'second centre samples turning counter-clockwise from 14 s').toBeLessThanOrEqual(1)
  const later = samples.filter(s => s.at >= 20_000)
  const mean = (k: 'first' | 'second') => later.reduce((n, s) => n + s[k], 0) / later.length
  expect(mean('first'), 'first centre, mean from 20 s').toBeGreaterThan(0.7)
  expect(mean('second'), 'second centre, mean from 20 s').toBeLessThan(-0.7)
  // Not so fast that it is no longer calm: on average, a turn at most every 12 s.
  expect(mean('first'), 'first centre, mean from 20 s').toBeLessThan(5)
  expect(mean('second'), 'second centre, mean from 20 s').toBeGreaterThan(-5)
  // The smoke does not pile up: the last three samples are on average no more
  // than 1.75 times the first three. Patches drift in and out, so single
  // samples swing (on master by more than 2 times within a minute); over four
  // minutes the swirl's mean density stayed between 0.10 and 0.19 with no trend.
  const avg = (xs: typeof samples) => xs.reduce((n, s) => n + s.dye, 0) / xs.length
  expect(avg(samples.slice(-3))).toBeLessThan(avg(samples.slice(0, 3)) * 1.75)
  await smoke(page).evaluate(el => el.removeAttribute('data-smoke-probe'))
})
