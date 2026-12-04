import type { Page } from '@playwright/test'
import { expect, onProject, routeImages, test } from './support'

// The first project's slug in e2e/fixtures/full.json.
const routes = ['/', '/blog', '/projects/eyal-junub-travel-agency']

// The `empty` fixture is served on 3102 (see scripts/e2e-serve.mjs).
const EMPTY = 'http://localhost:3102'

const MENU = ['About', 'Skills', 'Projects', 'Experience', 'Blog']

/**
 * Loads a route and waits for fonts. The page is never wider than the window,
 * not even for a moment: "no sideways scroll" in sections.spec.ts watches for it.
 */
async function open(page: Page, route: string) {
  await routeImages(page)
  await page.goto(route, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
}

/** Waits until scrollY has held still for 200 ms. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    let last = Number.NaN
    for (let still = 0; still < 2; ) {
      await new Promise(resolve => setTimeout(resolve, 100))
      still = window.scrollY === last ? still + 1 : 0
      last = window.scrollY
    }
  })
}

/** Scrolls to `top` without smoothing, and waits for it to land. */
async function scrollToY(page: Page, top: number) {
  await page.evaluate(
    y => window.scrollTo({ top: y, behavior: 'instant' }),
    top
  )
  await settle(page)
}

/** What has focus, in words, and whether it is drawn with a ring. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return null
    const style = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    return {
      name:
        el.getAttribute('aria-label') ||
        el.querySelector('svg[aria-label]')?.getAttribute('aria-label') ||
        (el.textContent ?? '').replace(/\s+/g, ' ').trim() ||
        el.tagName,
      visible: el.matches(':focus-visible'),
      ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      inHeader: !!el.closest('header#top'),
      inFooter: !!el.closest('footer'),
      onScreen: rect.width > 0 && rect.height > 0,
    }
  })

test('one header on every route', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'the markup is the same at every width')
  await routeImages(page)
  for (const route of routes) {
    await page.goto(route, { waitUntil: 'load' })
    await expect(page.locator('header#top'), `${route}: header#top`).toHaveCount(1)
    const nav = page.locator('header#top nav[aria-label="Main menu"]')
    await expect(nav, `${route}: the menu`).toHaveCount(1)
    await expect(nav.locator('a'), `${route}: menu links`).toHaveText(MENU)
    await expect(page.locator('footer'), `${route}: footer`).toHaveCount(1)
  }
})

test('the current page is marked in the menu', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'markup only')
  await routeImages(page)
  const current = () =>
    page.locator('header#top nav a[aria-current="page"]').allTextContents()
  await page.goto('/', { waitUntil: 'load' })
  expect(await current()).toEqual([])
  await page.goto('/blog', { waitUntil: 'load' })
  expect(await current()).toEqual(['Blog'])
  await page.goto(routes[2], { waitUntil: 'load' })
  expect(await current()).toEqual(['Projects'])
})

test('menu links work off the home page', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  const cases = [
    { from: '/blog', link: 'About', id: 'about' },
    { from: routes[2], link: 'Experience', id: 'experience' },
  ]
  for (const { from, link, id } of cases) {
    await open(page, from)
    await page
      .locator('header#top nav')
      .getByRole('link', { name: link, exact: true })
      .click()
    await expect(page).toHaveURL(new RegExp(`/#${id}$`))
    await settle(page)
    const top = await page.evaluate(
      sectionId => document.getElementById(sectionId)!.getBoundingClientRect().top,
      id
    )
    expect(Math.abs(top), `from ${from}: #${id} top`).toBeLessThanOrEqual(1)
  }
})

test('the home page rests at zero', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'laptop', 'desktop'), 'laptop and desktop windows')
  await open(page, '/')
  await settle(page)
  expect(await page.evaluate(() => window.scrollY), 'after load').toBe(0)

  await page.evaluate(() =>
    document.getElementById('about')!.scrollIntoView({ block: 'start' })
  )
  await settle(page)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  await page.keyboard.press('Home')
  await settle(page)
  expect(await page.evaluate(() => window.scrollY), 'after Home').toBe(0)
})

test('section words clear the top', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'desktop windows')
  await open(page, '/')
  const ids = await page
    .locator('main > section')
    .evaluateAll(els => els.map(el => el.id).filter(id => id !== 'hero'))
  expect(ids.length).toBeGreaterThan(0)
  for (const id of ids) {
    await page.evaluate(
      sectionId => document.getElementById(sectionId)!.scrollIntoView({ block: 'start' }),
      id
    )
    await settle(page)
    const { word, gap } = await page.evaluate(sectionId => {
      const probe = document.createElement('div')
      probe.style.height = 'var(--spacing-section)'
      document.body.append(probe)
      const gap = probe.getBoundingClientRect().height
      probe.remove()
      const heading = document.querySelector(`#${sectionId} [id$="-heading"]`)
      return { word: heading!.getBoundingClientRect().top, gap }
    }, id)
    expect(word, `#${id}: section word top against --spacing-section ${gap}`).toBeGreaterThanOrEqual(gap - 1)
  }
})

test('a tall first screen can be read', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'laptop', 'phone'), 'the windows a first screen can overflow')
  await open(page, '/')
  await settle(page)
  const { bottom, innerHeight } = await page.evaluate(() => ({
    bottom: document.getElementById('hero')!.getBoundingClientRect().bottom,
    innerHeight: window.innerHeight,
  }))
  if (bottom <= innerHeight) {
    testInfo.annotations.push({
      type: 'first screen',
      description: `fits: #hero bottom ${bottom} <= window ${innerHeight}`,
    })
    return
  }
  const target = Math.round((bottom - innerHeight) / 2)
  await page.evaluate(
    y => window.scrollTo({ top: y, behavior: 'instant' }),
    target
  )
  await settle(page)
  const rested = await page.evaluate(() => window.scrollY)
  expect(Math.abs(rested - target), `scrollY ${rested} against ${target}`).toBeLessThanOrEqual(2)
})

test('the blog is not pinned to its header', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page, '/blog')
  const room = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight
  )
  expect(room, 'the blog index must be tall enough to scroll to 600').toBeGreaterThanOrEqual(600)
  await scrollToY(page, 600)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(598)
  expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(602)
})

test('back to top works everywhere', async ({ page }) => {
  for (const route of routes) {
    await open(page, route)
    const end = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    )
    await scrollToY(page, end)
    const link = page.locator('footer').getByRole('link', { name: 'Back to top' })
    await link.scrollIntoViewIfNeeded()
    await settle(page)
    const before = await page.evaluate(() => window.scrollY)
    await link.click()
    await expect
      .poll(() => page.evaluate(() => window.scrollY), {
        message: `${route}: scrollY after Back to top (was ${before})`,
        timeout: 5000,
      })
      .toBe(0)
  }
})

test('footer shows in full', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop', 'wide'), 'desktop and wide windows')
  await open(page, '/')
  await page.keyboard.press('End')
  await settle(page)
  const box = await page.locator('footer').evaluate(el => {
    const r = el.getBoundingClientRect()
    return { top: r.top, bottom: r.bottom, innerHeight: window.innerHeight }
  })
  expect(box.bottom, 'footer bottom').toBeLessThanOrEqual(box.innerHeight + 1)
  expect(box.top, 'footer top').toBeGreaterThanOrEqual(0)
})

test('the year is server HTML', async ({ request }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'a response, not a window')
  const year = new Date().getFullYear()
  const response = await request.get('/')
  expect(response.status()).toBe(200)
  expect(await response.text()).toContain(`© ${year} Moses Peter. All rights reserved.`)
})

test('the footer shows the tagline and the socials from content', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'markup only')
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  const footer = page.locator('footer')
  await expect(footer).toContainText('Full-stack engineer and UI/UX designer in Kampala, Uganda.')
  await expect(
    footer.getByRole('navigation', { name: 'Elsewhere' }).getByRole('link')
  ).toHaveText(['github', 'linkedin', 'twitter', 'whatsApp'])
  // Two tiles in the header, no more: GitHub and LinkedIn.
  await expect(page.locator('header#top a[target="_blank"]')).toHaveCount(2)
})

test('on empty content the chrome has no empty parts', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'markup only')
  await routeImages(page)
  await page.goto(`${EMPTY}/`, { waitUntil: 'load' })
  const header = page.locator('header#top')
  await expect(header.locator('nav[aria-label="Main menu"] a')).toHaveCount(5)
  await expect(header.getByRole('switch', { name: 'Dark mode' })).toHaveCount(1)
  await expect(header.getByRole('link', { name: 'Contact me' })).toHaveCount(1)
  await expect(header.locator('a[target="_blank"]'), 'no social tiles').toHaveCount(0)
  // No wrapper left behind where the tiles would have been.
  const empties = await header.evaluate(el =>
    [...el.querySelectorAll('div, span, p')].filter(
      node =>
        node.children.length === 0 &&
        !(node.textContent ?? '').trim() &&
        !node.closest('[aria-hidden="true"]')
    ).length
  )
  expect(empties, 'empty elements in the header').toBe(0)

  const footer = page.locator('footer')
  await expect(footer).toHaveCount(1)
  // The only paragraph is the copyright row: no tagline, and no Elsewhere.
  await expect(footer.locator('p')).toHaveCount(1)
  await expect(footer.getByRole('navigation', { name: 'Elsewhere' })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: 'Back to top' })).toHaveCount(1)
})

test('phone menu', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'the menu button is a phone control')
  await open(page, '/blog')
  const button = page.getByRole('button', { name: 'Menu', exact: true })
  const nav = page.locator('header#top nav[aria-label="Main menu"]')
  await expect(button).toBeVisible()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toHaveAttribute('aria-controls', 'site-menu')
  await expect(nav).toBeHidden()
  await expect(
    page.locator('header#top a[target="_blank"]').first(),
    'social tiles hidden below 900px'
  ).toBeHidden()

  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(nav.getByRole('link')).toHaveCount(5)
  await expect(nav).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(nav).toBeHidden()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toBeFocused()

  // Choosing a link on the home page: the panel closes, the page scrolls to the
  // section, focus is back on the button.
  await open(page, '/')
  await button.click()
  await nav.getByRole('link', { name: 'Experience', exact: true }).click()
  await expect(nav).toBeHidden()
  await expect(button).toBeFocused()
  await expect(page).toHaveURL(/#experience$/)
  await settle(page)
  const top = await page.evaluate(
    () => document.getElementById('experience')!.getBoundingClientRect().top
  )
  expect(Math.abs(top), '#experience top').toBeLessThanOrEqual(1)

  // From another page the same link goes to `/#experience`.
  await open(page, '/blog')
  await button.click()
  await nav.getByRole('link', { name: 'Experience', exact: true }).click()
  await expect(page).toHaveURL(/\/#experience$/)
})

test('desktop has no menu button', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop', 'wide', 'laptop'), 'windows 900px and wider')
  await open(page, '/')
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeHidden()
  await expect(page.locator('header#top nav[aria-label="Main menu"]')).toBeVisible()
})

test('there is no floating back-to-top control', async ({ page }) => {
  await routeImages(page)
  for (const route of routes) {
    await page.goto(route, { waitUntil: 'load' })
    await expect(
      page.locator('nav[aria-label="Back to top"]'),
      `${route}: nav[aria-label="Back to top"]`
    ).toHaveCount(0)
  }
})

// Risks 6 and 11: the page is used with a keyboard. Tab walks the header in
// the order it is drawn, every stop has a ring, and the stop after the header
// is the page, not the footer.
test('keyboard: Tab walks the header in order', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light', 'laptop-dark'), 'two windows are enough')
  const expected = [
    'Moses Peter',
    ...MENU,
    'github',
    'linkedin',
    'Pause motion',
    'Dark mode',
    'Contact me',
  ]
  for (const route of routes) {
    await open(page, route)
    const stops: string[] = []
    for (let i = 0; i < expected.length; i += 1) {
      await page.keyboard.press('Tab')
      const now = await focused(page)
      expect(now, `${route}: stop ${i + 1}`).not.toBeNull()
      expect(now!.inHeader, `${route}: "${now!.name}" is in the header`).toBe(true)
      expect(now!.visible, `${route}: "${now!.name}" matches :focus-visible`).toBe(true)
      expect(now!.ring, `${route}: "${now!.name}" has a 2px outline`).toBe(true)
      stops.push(now!.name)
    }
    expect(stops, `${route}: the header's tab order`).toEqual(expected)

    // The next stop leaves the header and is not the footer's first link.
    await page.keyboard.press('Tab')
    const next = await focused(page)
    expect(next, `${route}: the stop after the header`).not.toBeNull()
    expect(next!.inHeader).toBe(false)
    expect(next!.inFooter, `${route}: not the footer yet`).toBe(false)
    expect(next!.visible && next!.ring, `${route}: "${next!.name}" has a ring`).toBe(true)

    // Shift+Tab walks back to the button before it.
    await page.keyboard.press('Shift+Tab')
    expect((await focused(page))!.name).toBe('Contact me')
  }
})

test('keyboard: the footer is reached in order and ringed', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page, '/blog')
  // Jump to the footer's first link by shift-tabbing from the end of the page.
  await page.keyboard.press('Shift+Tab')
  const last = await focused(page)
  expect(last!.inFooter, 'Shift+Tab from the top lands at the foot').toBe(true)
  expect(last!.name).toBe('Back to top')
  expect(last!.visible && last!.ring, 'ring on the white-on-ink footer').toBe(true)
  // The ring on ink must not be crane (never used on ink).
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.activeElement!).outlineColor)
    )
    .toBe('rgb(255, 255, 255)')
})

test('keyboard: the phone menu opens and closes without a pointer', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone-light'), 'the phone window')
  await open(page, '/')
  const button = page.getByRole('button', { name: 'Menu', exact: true })
  const nav = page.locator('header#top nav[aria-label="Main menu"]')

  // Tab: logo, then the Menu button (it comes before the links it reveals).
  await page.keyboard.press('Tab')
  expect((await focused(page))!.name).toBe('Moses Peter')
  await page.keyboard.press('Tab')
  const onButton = await focused(page)
  expect(onButton!.name).toBe('Menu')
  expect(onButton!.visible && onButton!.ring, 'ring on Menu').toBe(true)

  // Closed: the next Tab skips the hidden links.
  await page.keyboard.press('Tab')
  expect((await focused(page))!.name).toBe('Pause motion')
  await page.keyboard.press('Shift+Tab')
  expect((await focused(page))!.name).toBe('Menu')

  // Enter opens; focus stays on the button; Tab goes into the panel in order.
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(nav).toBeVisible()
  expect((await focused(page))!.name).toBe('Menu')
  const links: string[] = []
  for (let i = 0; i < MENU.length; i += 1) {
    await page.keyboard.press('Tab')
    const now = await focused(page)
    expect(now!.visible && now!.ring && now!.onScreen, `"${now!.name}" ringed and drawn`).toBe(true)
    links.push(now!.name)
  }
  expect(links).toEqual(MENU)

  // Escape from inside the panel closes it and returns to the button.
  await page.keyboard.press('Escape')
  await expect(nav).toBeHidden()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  expect((await focused(page))!.name).toBe('Menu')

  // Space opens too; Enter on a link closes, scrolls, and returns to the button.
  await page.keyboard.press('Space')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab')
  expect((await focused(page))!.name).toBe('Experience')
  await page.keyboard.press('Enter')
  await expect(nav).toBeHidden()
  expect((await focused(page))!.name).toBe('Menu')
  await expect(page).toHaveURL(/#experience$/)
  await settle(page)
  const top = await page.evaluate(
    () => document.getElementById('experience')!.getBoundingClientRect().top
  )
  expect(Math.abs(top), '#experience top').toBeLessThanOrEqual(1)
})
