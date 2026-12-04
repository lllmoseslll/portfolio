import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { expect, onProject, routeImages, test } from './support'

// Step 10 of the redesign: the hover surface (D35, mk_d.py:167-168, :189-190)
// and the "Pause motion" switch (D35, WCAG 2.2.2). Probes are injected with
// page.evaluate because no section uses `.surface` yet; the section steps do.

const dark = (testInfo: { project: { name: string } }) =>
  testInfo.project.name.endsWith('-dark')

/** Loads `/` with images answered locally, and waits for fonts. */
async function open(page: Page) {
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
}

/**
 * A fixed corner holding a surface probe, a neighbour beside it and a child
 * that takes its colour from `text-letter`. Fixed, so adding it moves nothing.
 */
async function addSurface(page: Page) {
  await page.evaluate(() => {
    const box = document.createElement('div')
    box.id = 'probe-box'
    box.style.cssText =
      'position:fixed;top:140px;left:24px;z-index:60;display:flex;gap:12px;align-items:flex-start'
    box.innerHTML =
      '<a id="probe-surface" class="surface surface-hover" href="#" ' +
      'style="display:block;width:220px;padding:16px">' +
      '<span id="probe-text" class="text-letter">Probe</span></a>' +
      '<span id="probe-neighbour" style="display:block;width:80px;height:40px">N</span>'
    // A child of <html> before <body>: first in tab order, and outside what
    // React hydrates, which would otherwise sweep an unknown node out of <body>.
    document.documentElement.insertBefore(box, document.body)
  })
}

/** What the surface looks like and where it is. */
const surfaceState = (page: Page) =>
  page.evaluate(() => {
    const surface = document.getElementById('probe-surface')!
    const style = getComputedStyle(surface)
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect()
      return [r.x, r.y, r.width, r.height]
    }
    return {
      background: style.backgroundColor,
      color: style.color,
      text: getComputedStyle(document.getElementById('probe-text')!).color,
      surface: rect(surface),
      neighbour: rect(document.getElementById('probe-neighbour')!),
    }
  })

test('hover never moves layout', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'desktop windows, both themes')
  await open(page)
  await addSurface(page)
  const before = await surfaceState(page)

  await page.hover('#probe-surface')
  // The ground is the ink plate in light and the lime plate in dark.
  const ground = dark(testInfo) ? 'rgb(228, 255, 0)' : 'rgb(11, 11, 10)'
  await expect
    .poll(async () => (await surfaceState(page)).background)
    .toBe(ground)
  const during = await surfaceState(page)

  expect(during.background, 'hover changes the ground').not.toBe(before.background)
  expect(during.text, 'and the lettering inside').not.toBe(before.text)
  expect(during.surface, 'the surface does not move or resize').toEqual(before.surface)
  expect(during.neighbour, 'and neither does its neighbour').toEqual(before.neighbour)
})

test('focus shows the hover state', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'desktop windows, both themes')
  await open(page)
  await addSurface(page)
  const rest = await surfaceState(page)

  // Reach it with the keyboard, so `:focus-visible` is what matches.
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(() => document.activeElement?.id === 'probe-surface')) break
  }
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('probe-surface')
  const ground = dark(testInfo) ? 'rgb(228, 255, 0)' : 'rgb(11, 11, 10)'
  const lettering = dark(testInfo) ? 'rgb(11, 11, 10)' : 'rgb(228, 255, 0)'
  // The ground and the surface's own colour both transition (0.25s) and settle
  // at slightly different frames, so wait for each: reading the colour the
  // moment the ground arrives caught it mid-way (`rgb(23, 23, 22)`) once in 16.
  await expect
    .poll(async () => (await surfaceState(page)).background)
    .toBe(ground)
  await expect
    .poll(async () => (await surfaceState(page)).color)
    .toBe(lettering)
  const focus = await surfaceState(page)

  // The same element hovered with the pointer, with no focus left on it.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.hover('#probe-surface')
  await expect
    .poll(async () => (await surfaceState(page)).background)
    .toBe(focus.background)
  await expect
    .poll(async () => (await surfaceState(page)).color)
    .toBe(lettering)
  const hover = await surfaceState(page)
  expect(hover.color).toBe(focus.color)
  expect(hover.text).toBe(focus.text)
  expect(focus.surface, 'focus does not move it either').toEqual(rest.surface)
})

/** A `div` animated for ever by an injected rule. */
async function addAnimation(page: Page) {
  await page.evaluate(() => {
    const style = document.createElement('style')
    style.textContent =
      '@keyframes probe{from{transform:translateX(0)}to{transform:translateX(8px)}}' +
      '#probe-anim{position:fixed;top:10px;right:10px;width:10px;height:10px;animation:probe 1s infinite}'
    const div = document.createElement('div')
    div.id = 'probe-anim'
    document.head.append(style)
    document.body.append(div)
  })
}

const playState = (page: Page) =>
  page.evaluate(
    () => document.getElementById('probe-anim')!.getAnimations()[0].playState
  )

const motionSwitch = (page: Page) =>
  page.locator('header#top').getByRole('button', { name: /^(Pause|Play) motion$/ })

test('the switch pauses animation', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  await addAnimation(page)
  const button = motionSwitch(page)

  // Negative first: with the switch off the same animation is running.
  await expect(button).toHaveAccessibleName('Pause motion')
  expect(await playState(page), 'running while the switch is off').toBe('running')
  expect(await page.evaluate(() => document.documentElement.classList.contains('motion-paused'))).toBe(false)

  await button.click()
  await expect(button).toHaveAccessibleName('Play motion')
  expect(await playState(page), 'paused after the click').toBe('paused')
  expect(await page.evaluate(() => localStorage.getItem('motion'))).toBe('paused')

  // Switched off again, it runs again.
  await button.click()
  await expect(button).toHaveAccessibleName('Pause motion')
  expect(await playState(page), 'running after the second click').toBe('running')
  expect(await page.evaluate(() => localStorage.getItem('motion'))).toBe('')
})

test('the choice survives a reload before first paint', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  await motionSwitch(page).click()
  await expect(motionSwitch(page)).toHaveAccessibleName('Play motion')

  // Watch for the class from the first moment of the next page: it has to be
  // there while <html> is the only element (ThemeScript, in <head>), not
  // added by React after hydration, when <body> exists and a frame has painted.
  await page.addInitScript(() => {
    const w = window as unknown as { __motionClassWhileNoBody?: boolean | null }
    w.__motionClassWhileNoBody = null
    new MutationObserver(() => {
      if (
        w.__motionClassWhileNoBody === null &&
        document.documentElement.classList.contains('motion-paused')
      ) {
        w.__motionClassWhileNoBody = document.body === null
      }
    }).observe(document, { subtree: true, attributes: true, childList: true })
  })
  await page.reload({ waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await addAnimation(page)

  expect(await page.evaluate(() => document.documentElement.classList.contains('motion-paused'))).toBe(true)
  expect(
    await page.evaluate(
      () => (window as unknown as { __motionClassWhileNoBody?: boolean | null }).__motionClassWhileNoBody
    ),
    'the class arrived before <body> existed'
  ).toBe(true)
  await expect(motionSwitch(page)).toHaveAccessibleName('Play motion')
  expect(await playState(page), 'the new page starts paused').toBe('paused')
  // The logo's intro starts from nothing; paused at frame 0 it would be missing.
  expect(
    await page.evaluate(
      () =>
        [...document.querySelectorAll('header#top .mpl-a *')].filter(
          el => getComputedStyle(el).animationName !== 'none'
        ).length
    ),
    'the logo is shown as drawn, not frozen at its first frame'
  ).toBe(0)
  expect(
    await page.evaluate(() => document.querySelectorAll('header#top .mpl-a *').length),
    'the lockup is in the header'
  ).toBeGreaterThan(10)

  // And a visitor who switched it off is not paused on the next load.
  await motionSwitch(page).click()
  await page.reload({ waitUntil: 'load' })
  await addAnimation(page)
  expect(await page.evaluate(() => document.documentElement.classList.contains('motion-paused'))).toBe(false)
  await expect(motionSwitch(page)).toHaveAccessibleName('Pause motion')
  expect(await playState(page)).toBe('running')
})

test('the switch works from the keyboard and is named', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const button = motionSwitch(page)
  await expect(button).toHaveCount(1)

  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab')
    if (await button.evaluate(el => el === document.activeElement)) break
  }
  await expect(button).toBeFocused()
  await expect(button).toHaveAccessibleName('Pause motion')
  await page.keyboard.press('Space')
  await expect(button).toHaveAccessibleName('Play motion')
  await page.keyboard.press('Enter')
  await expect(button).toHaveAccessibleName('Pause motion')
  // The name follows the state, and there is no pressed state beside it.
  await expect(button).not.toHaveAttribute('aria-pressed')
})

test('axe finds no unnamed button on /', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const report = await new AxeBuilder({ page }).withRules(['button-name']).analyze()
  expect(report.violations.map(v => v.id)).toEqual([])
  expect(report.passes.length, 'the rule ran').toBeGreaterThan(0)
})

// The pause tile is icon-only at every width: bars while motion plays, a
// triangle while it is paused, and no visible text. The name lives in
// `aria-label` and `title`, which change together, and there is no
// `aria-pressed` to contradict them.
test('the pause tile shows its state with an icon and no text', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light', 'phone-light'), 'a wide and a narrow window')
  await open(page)
  const button = motionSwitch(page)
  const icon = button.locator('svg')

  await expect(button.locator('span'), 'no word beside the icon').toHaveCount(0)
  expect((await button.innerText()).trim(), 'no visible text').toBe('')
  await expect(icon).toBeVisible()
  await expect(button).toHaveAccessibleName('Pause motion')
  await expect(button).toHaveAttribute('aria-label', 'Pause motion')
  await expect(button).toHaveAttribute('title', 'Pause motion')
  await expect(button).not.toHaveAttribute('aria-pressed')
  await expect(icon).toHaveAttribute('aria-hidden', 'true')
  const playing = await icon.evaluate(el => el.innerHTML)

  await button.click()
  await expect(button).toHaveAccessibleName('Play motion')
  await expect(button).toHaveAttribute('aria-label', 'Play motion')
  await expect(button).toHaveAttribute('title', 'Play motion')
  await expect(button).not.toHaveAttribute('aria-pressed')
  expect((await button.innerText()).trim(), 'still no visible text').toBe('')
  expect(await icon.evaluate(el => el.innerHTML), 'a different icon while paused').not.toBe(playing)

  // It is a button, the theme control is a switch: two different controls.
  await expect(page.locator('header#top').getByRole('switch', { name: 'Dark mode' })).toHaveCount(1)
  await expect(button).not.toHaveAttribute('role', 'switch')
})

// The theme control is a square toggle switch (44 by 24) with a sun on the
// light side and a moon on the dark side.
test('the theme switch works from the keyboard and slides', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const toggle = page.locator('header#top').getByRole('switch', { name: 'Dark mode' })
  const html = page.locator('html')
  const thumb = toggle.locator('> span')
  await expect(toggle).toHaveCount(1)

  const box = await toggle.boundingBox()
  expect(Math.round(box!.width), 'a 44px track').toBe(44)
  expect(Math.round(box!.height), 'a 24px track').toBe(24)

  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab')
    if (await toggle.evaluate(el => el === document.activeElement)) break
  }
  await expect(toggle).toBeFocused()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(html).not.toHaveClass(/dark/)
  const left = (await thumb.boundingBox())!.x

  await page.keyboard.press('Space')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(html).toHaveClass(/dark/)
  await expect.poll(async () => (await thumb.boundingBox())!.x, 'the thumb moved right').toBeGreaterThan(left + 15)
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')

  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(html).not.toHaveClass(/dark/)
  await expect.poll(async () => (await thumb.boundingBox())!.x).toBeLessThan(left + 1)
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light')
  await expect(toggle).toHaveAccessibleName('Dark mode')
})

test('the theme thumb does not slide while motion is paused', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const thumb = page.locator('header#top').getByRole('switch', { name: 'Dark mode' }).locator('> span')
  // `transition-none` sets the property list to `none`; the duration stays.
  const property = () => thumb.evaluate(el => getComputedStyle(el).transitionProperty)
  expect(await property(), 'it slides while motion plays').toContain('transform')
  await motionSwitch(page).click()
  await expect(page.locator('html')).toHaveClass(/motion-paused/)
  expect(await property()).toBe('none')
})

// The switch is one more control in a row that already held logo, theme switch,
// Contact me and Menu, so every width below the 900px menu is checked: no two
// controls overlap and the last one ends inside the gutter.
test('the header row fits with the switch at every phone width', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'sets its own window sizes')
  await routeImages(page)
  for (const width of [320, 340, 359, 360, 375, 390, 419, 420, 480, 640, 899]) {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/', { waitUntil: 'load' })
    const row = await page.evaluate(() => {
      const bar = document.querySelector('header#top > div')!
      const gutter = parseFloat(getComputedStyle(bar).paddingLeft)
      const boxes = [
        ...bar.querySelectorAll(
          ':scope > a, :scope > button, :scope > div > a, :scope > div > button'
        ),
      ]
        .map(el => ({
          name: el.getAttribute('aria-label') || (el.textContent ?? '').trim() || 'logo',
          ...el.getBoundingClientRect().toJSON(),
        }))
        .filter(box => box.width > 0)
        .sort((a, b) => a.left - b.left)
      return { gutter, edge: innerWidth - gutter, boxes }
    })
    expect(row.boxes.map(box => box.name), `${width}px: the controls`).toEqual(
      expect.arrayContaining(['Pause motion', 'Dark mode', 'Contact me'])
    )
    for (let i = 1; i < row.boxes.length; i += 1) {
      expect(
        row.boxes[i].left - row.boxes[i - 1].right,
        `${width}px: ${row.boxes[i - 1].name} and ${row.boxes[i].name} do not overlap`
      ).toBeGreaterThanOrEqual(0)
    }
    expect(
      row.boxes.at(-1)!.right,
      `${width}px: the last control ends inside the gutter`
    ).toBeLessThanOrEqual(row.edge + 0.5)
    for (const box of row.boxes.filter(b => b.name === 'Pause motion')) {
      expect(Math.min(box.width, box.height), `${width}px: target size`).toBeGreaterThanOrEqual(24)
    }
  }
})

// Step 22 of the redesign: the pointer's ring, light and parallax (D35;
// mk_d.py:110-118, :405). The suite runs with the smoke off, which these do not
// read; the elements are `.pointer-ring` and `.pointer-glow`, added to <body>
// by components/site/Pointer.tsx.

const ring = (page: Page) => page.locator('.pointer-ring')

/**
 * Opens `/` and waits for the pointer's elements to exist. They are made after
 * hydration, so a mouse move sent before that is lost: wait, then move.
 */
async function openWithPointer(page: Page) {
  await open(page)
  await expect(ring(page)).toHaveCount(1)
}

/** The ring's centre, in window coordinates. */
const ringCentre = (page: Page) =>
  ring(page).evaluate(el => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })

test('the ring follows', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openWithPointer(page)
  // Nothing is drawn before the pointer has moved.
  expect(await ring(page).evaluate(el => getComputedStyle(el).opacity)).toBe('0')

  await page.mouse.move(400, 300)
  // The ring trails by about a quarter of a second; poll until it has arrived
  // (a fixed wait read it short when the machine was busy).
  await expect
    .poll(async () => {
      const c = await ringCentre(page)
      return Math.hypot(c.x - 400, c.y - 300)
    }, { timeout: 5000 })
    .toBeLessThan(30)
  await expect.poll(() => ring(page).evaluate(el => getComputedStyle(el).opacity)).toBe('1')
  // It is 44px across, a ring and not a plate, and takes no clicks.
  const look = await ring(page).evaluate(el => {
    const s = getComputedStyle(el)
    return {
      width: el.getBoundingClientRect().width,
      radius: s.borderRadius,
      events: s.pointerEvents,
      position: s.position,
      hidden: el.getAttribute('aria-hidden'),
    }
  })
  expect(look).toMatchObject({ width: 44, events: 'none', position: 'fixed', hidden: 'true' })

  // It follows to a second place, and grows over a link.
  await page.mouse.move(900, 600)
  await expect
    .poll(async () => {
      const c = await ringCentre(page)
      return Math.hypot(c.x - 900, c.y - 600)
    }, { timeout: 5000 })
    .toBeLessThan(30)
  const link = page.locator('header#top nav a').first()
  await link.hover()
  await expect(ring(page)).toHaveAttribute('data-link', '')
  await expect
    .poll(async () => (await ring(page).boundingBox())!.width, { timeout: 5000 })
    .toBeGreaterThan(60)
})

test('the light trails the pointer and the page does not move', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'desktop windows, both themes')
  await openWithPointer(page)
  const before = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.mouse.move(700, 450)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const glow = document.querySelector('.pointer-glow')
        if (!glow) return null
        const m = new DOMMatrixReadOnly(getComputedStyle(glow).transform)
        return [Math.round(m.m41), Math.round(m.m42), getComputedStyle(glow).opacity]
      }), { timeout: 5000 })
    .toEqual([700, 450, '1'])
  const glow = await page.locator('.pointer-glow').evaluate(el => {
    const s = getComputedStyle(el)
    return { z: s.zIndex, events: s.pointerEvents, position: s.position, image: s.backgroundImage }
  })
  expect(glow).toMatchObject({ z: '-1', events: 'none', position: 'fixed' })
  expect(glow.image).toContain('radial-gradient')
  // Neither element is in the document's flow.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(before)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBe(true)
})

test('the card light follows', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await routeImages(page)
  await page.goto('/projects', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await expect(ring(page)).toHaveCount(1)
  const card = page.locator('.surface-hover').first()
  await card.scrollIntoViewIfNeeded()
  const box = (await card.boundingBox())!
  // Nothing is written until the pointer is over it.
  expect(await card.evaluate(el => el.style.getPropertyValue('--cx'))).toBe('')

  for (const [fx, fy] of [
    [0.25, 0.3],
    [0.8, 0.7],
  ]) {
    await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy, { steps: 4 })
    await expect
      .poll(async () => {
        const v = await card.evaluate(el => ({
          cx: el.style.getPropertyValue('--cx'),
          cy: el.style.getPropertyValue('--cy'),
          tx: el.style.getPropertyValue('--tx'),
          ty: el.style.getPropertyValue('--ty'),
        }))
        return [
          parseFloat(v.cx),
          parseFloat(v.cy),
          v.cx.endsWith('%') && v.cy.endsWith('%'),
          Math.abs(parseFloat(v.tx) - (fx * 2 - 1)) < 0.03,
          Math.abs(parseFloat(v.ty) - (fy * 2 - 1)) < 0.03,
        ]
      }, { timeout: 5000 })
      .toEqual([
        expect.closeTo(fx * 100, 0),
        expect.closeTo(fy * 100, 0),
        true,
        true,
        true,
      ])
  }
  // The gradient the card paints reads them (the light is where the pointer is).
  await expect
    .poll(() => card.evaluate(el => getComputedStyle(el).backgroundImage))
    .toContain('radial-gradient')

  // Leaving it clears what was written, so the next visit starts clean.
  await page.mouse.move(2, 2, { steps: 4 })
  await expect
    .poll(() => card.evaluate(el => el.style.getPropertyValue('--cx')))
    .toBe('')
})

test('a hovered button leans toward the pointer and moves nothing around it', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openWithPointer(page)
  const hero = page.locator('#hero-heading').locator('xpath=ancestor::section[1]')
  const button = hero.locator('a.btn').first()
  await expect(button).toBeVisible()
  const read = () =>
    page.evaluate(() => {
      const el = document.querySelector('#hero-heading')!
        .closest('section')!.querySelector('a.btn') as HTMLElement
      const sibling = el.nextElementSibling as HTMLElement | null
      return {
        offset: [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight],
        sibling: sibling ? [sibling.offsetLeft, sibling.offsetTop] : null,
        translate: getComputedStyle(el).translate,
        page: document.documentElement.scrollHeight,
      }
    })
  const rest = await read()
  expect(rest.translate).toBe('none')
  const box = (await button.boundingBox())!
  // Over its right-hand end: it leans right, and not by more than 6px.
  await page.mouse.move(box.x + box.width * 0.95, box.y + box.height * 0.5, { steps: 3 })
  await expect
    .poll(async () => parseFloat((await read()).translate), { timeout: 5000 })
    .toBeGreaterThan(2)
  const during = await read()
  expect(parseFloat(during.translate)).toBeLessThanOrEqual(6)
  expect(during.offset, 'its layout box is where it was').toEqual(rest.offset)
  expect(during.sibling, 'and so is its neighbour').toEqual(rest.sibling)
  expect(during.page).toBe(rest.page)
})

test('the pattern moves against the pointer and never shows an edge', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openWithPointer(page)
  const shift = () =>
    page.locator('.pattern').evaluate(el => {
      const [x, y] = getComputedStyle(el).translate.split(' ').map(parseFloat)
      return { x: x || 0, y: y || 0 }
    })
  expect(await shift()).toEqual({ x: 0, y: 0 })
  // Near the top left: the pattern goes down and to the right, at most 13px.
  await page.mouse.move(0, 0)
  await expect.poll(async () => (await shift()).x, { timeout: 5000 }).toBeGreaterThan(12.5)
  const topLeft = await shift()
  expect(topLeft.x).toBeLessThanOrEqual(13)
  expect(topLeft.y).toBeGreaterThan(12.5)
  // And the opposite corner moves it the other way.
  await page.mouse.move(1439, 899)
  await expect.poll(async () => (await shift()).x, { timeout: 5000 }).toBeLessThan(-12.5)
  // Even at the extreme, the layer still covers the window.
  const covered = await page.locator('.pattern').evaluate(el => {
    const r = el.getBoundingClientRect()
    return r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight
  })
  expect(covered, 'no edge of the layer is inside the window').toBe(true)
})

test('no ring on a touch screen', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phone windows are the touch devices')
  await open(page)
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await page.touchscreen.tap(200, 400)
  await page.waitForTimeout(300)
  await expect(ring(page)).toHaveCount(0)
  await expect(page.locator('.pointer-glow')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--px'))).toBe('')
})

test('no ring under reduced motion', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await page.mouse.move(400, 300, { steps: 5 })
  await page.waitForTimeout(500)
  await expect(ring(page)).toHaveCount(0)
  await expect(page.locator('.pointer-glow')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--px'))).toBe('')
  // The variables are unset, so the layer rests: no offset at all.
  expect(
    await page.locator('.pattern').evaluate(el =>
      getComputedStyle(el).translate.split(' ').map(parseFloat).map(n => n || 0)
    )
  ).toEqual([0])

  // And the preference changing while the page is open takes the ring away.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(ring(page)).toHaveCount(1)
  await page.mouse.move(420, 320, { steps: 3 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(ring(page)).toHaveCount(0)
  await expect(page.locator('.pointer-glow')).toHaveCount(0)
})

test('the switch takes the ring away and gives it back', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openWithPointer(page)
  await page.mouse.move(400, 300, { steps: 3 })
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--px'))).not.toBe('')

  await motionSwitch(page).click()
  await expect(motionSwitch(page)).toHaveAccessibleName('Play motion')
  await expect(ring(page)).toHaveCount(0)
  await expect(page.locator('.pointer-glow')).toHaveCount(0)
  // Everything it wrote is gone, the parallax included.
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--px'))).toBe('')
  await page.mouse.move(500, 350, { steps: 3 })
  await page.waitForTimeout(300)
  await expect(ring(page)).toHaveCount(0)

  // Paused before the page loads: nothing is ever made.
  await page.reload({ waitUntil: 'load' })
  await expect(motionSwitch(page)).toHaveAccessibleName('Play motion')
  await page.mouse.move(450, 300, { steps: 3 })
  await page.waitForTimeout(300)
  await expect(ring(page)).toHaveCount(0)

  // Switched off again, it is back.
  await motionSwitch(page).click()
  await expect(ring(page)).toHaveCount(1)
  await page.mouse.move(460, 310, { steps: 3 })
  await expect(ring(page)).toHaveAttribute('data-on', '')
})

test('the Studio has no ring', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await routeImages(page)
  await page.goto('/studio', { waitUntil: 'domcontentloaded' })
  await page.mouse.move(400, 300, { steps: 5 })
  await page.waitForTimeout(1000)
  await expect(ring(page)).toHaveCount(0)
  await expect(page.locator('.pointer-glow')).toHaveCount(0)
})

test('the pointer does one batched write per frame and never reads after it', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.addInitScript(() => {
    type Entry = { frame: number; kind: 'R' | 'W'; inRaf: boolean }
    const w = window as unknown as {
      __log: Entry[]
      __frame: number
      __moves: number
    }
    w.__log = []
    w.__frame = 0
    w.__moves = 0
    let inRaf = false
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = cb =>
      raf(t => {
        inRaf = true
        try {
          cb(t)
        } finally {
          inRaf = false
        }
      })
    // A frame counter that runs first in every frame (it re-arms itself before
    // anything else can arm a callback for the next one).
    const tick = () => {
      raf(tick)
      w.__frame += 1
    }
    raf(tick)
    const own = new Set(['--px', '--py', '--cx', '--cy', '--tx', '--ty'])
    const mine = (style: CSSStyleDeclaration, name: string) =>
      own.has(name) ||
      (name === 'transform' &&
        [document.querySelector('.pointer-ring'), document.querySelector('.pointer-glow')].some(
          el => el && (el as HTMLElement).style === style
        ))
    const set = CSSStyleDeclaration.prototype.setProperty
    CSSStyleDeclaration.prototype.setProperty = function (
      this: CSSStyleDeclaration,
      name: string,
      ...rest: [string | null, string?]
    ) {
      if (mine(this, name)) w.__log.push({ frame: w.__frame, kind: 'W', inRaf })
      return set.call(this, name, ...rest)
    }
    const remove = CSSStyleDeclaration.prototype.removeProperty
    CSSStyleDeclaration.prototype.removeProperty = function (
      this: CSSStyleDeclaration,
      name: string
    ) {
      if (own.has(name)) w.__log.push({ frame: w.__frame, kind: 'W', inRaf })
      return remove.call(this, name)
    }
    const rect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function (this: Element) {
      w.__log.push({ frame: w.__frame, kind: 'R', inRaf })
      return rect.call(this)
    }
    document.addEventListener('pointermove', () => (w.__moves += 1), true)
  })
  await openWithPointer(page)
  const hero = page.locator('#hero-heading').locator('xpath=ancestor::section[1]')
  const button = (await hero.locator('a.btn').first().boundingBox())!
  // Settle, then start the record: only the pointer's own frames are read.
  await page.mouse.move(100, 400)
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const w = window as unknown as { __log: unknown[]; __moves: number }
    w.__log.length = 0
    w.__moves = 0
  })
  // A sweep with ten pointer events inside every frame (a real mouse is
  // reported once a frame at most, so the burst is dispatched from the page),
  // across the button so a hovered element is being written too, then out and
  // away over the page.
  await page.evaluate(
    async ([x0, y0, x1, y1]) => {
      const frames = 90
      for (let f = 0; f < frames; f++) {
        await new Promise(r => requestAnimationFrame(() => r(null)))
        for (let k = 0; k < 10; k++) {
          const p = (f * 10 + k) / (frames * 10)
          const x = x0 + (x1 - x0) * p
          const y = y0 + (y1 - y0) * p
          const el = document.elementFromPoint(x, y) ?? document.body
          el.dispatchEvent(
            new PointerEvent('pointermove', {
              clientX: x,
              clientY: y,
              bubbles: true,
              pointerType: 'mouse',
            })
          )
        }
      }
    },
    [button.x - 40, button.y + button.height / 2, button.x + button.width + 40, button.y + button.height / 2]
  )
  await page.waitForTimeout(500)
  const result = await page.evaluate(() => {
    const w = window as unknown as {
      __log: { frame: number; kind: 'R' | 'W'; inRaf: boolean }[]
      __moves: number
    }
    const frames = new Map<number, string>()
    let outside = 0
    for (const e of w.__log) {
      if (e.kind === 'W' && !e.inRaf) outside += 1
      frames.set(e.frame, (frames.get(e.frame) ?? '') + e.kind)
    }
    // Reads in frames where the pointer wrote nothing are somebody else's.
    const mine = [...frames.values()].filter(s => s.includes('W'))
    return {
      moves: w.__moves,
      writeFrames: mine.length,
      sequences: mine,
      maxWrites: Math.max(...mine.map(s => s.replace(/R/g, '').length)),
      outside,
    }
  })
  console.log(
    `pointer writes: ${result.moves} pointermove events -> ${result.writeFrames} frames with writes, ` +
      `at most ${result.maxWrites} style writes in one frame, ${result.outside} outside a frame callback`
  )
  expect(result.moves, 'the sweep sent ten events a frame').toBe(900)
  expect(result.writeFrames, 'and they were folded into one batch per frame').toBeLessThanOrEqual(95)
  expect(result.writeFrames).toBeGreaterThan(40)
  expect(result.outside, 'no style write happens in an event handler').toBe(0)
  for (const sequence of result.sequences) {
    expect(sequence, 'every read comes before every write, and there is at most one').toMatch(/^R?W+$/)
  }
  expect(result.maxWrites, 'one batch: the ring, the light, two parallax and four card variables').toBeLessThanOrEqual(12)
})
