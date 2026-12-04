import type { Page } from '@playwright/test'
import { expect, onProject, routeImages, test } from './support'

// The floating back-to-top button: the owner's face, bottom right, shown once
// the first screen has gone (components/site/BackToTop.tsx).

const floating = (page: Page) =>
  page.locator('button.back-to-top')

async function open(page: Page, path = '/') {
  await routeImages(page)
  await page.goto(path, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
}

/** Jumps the page to a place, with no smooth scroll to wait out. */
const jump = (page: Page, y: number) =>
  page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), y)

test('the button is hidden at the top and visible once the first screen has gone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light', 'phone-light'), 'a wide and a narrow window')
  await open(page)
  await expect(floating(page)).toHaveCount(1)
  await expect(floating(page)).toBeHidden()
  expect(await page.evaluate(() => scrollY)).toBe(0)

  await jump(page, await page.evaluate(() => innerHeight * 1.5))
  await expect(floating(page)).toBeVisible()
  await expect(floating(page)).toHaveCSS('opacity', '1')

  await jump(page, 0)
  await expect(floating(page)).toBeHidden()
})

test('the button is named "Back to top", is round and carries the face', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light', 'phone-light'), 'a wide and a narrow window')
  await open(page)
  await jump(page, await page.evaluate(() => innerHeight * 1.5))
  const button = page.getByRole('button', { name: 'Back to top' })
  await expect(button).toBeVisible()
  await expect(button).toHaveAttribute('title', 'Back to top')
  const face = button.locator('img')
  await expect(face).toHaveAttribute('alt', '')
  await expect(face).toHaveAttribute('src', /face-180\.png/)

  const box = (await button.boundingBox())!
  const phone = onProject(testInfo, 'phone')
  expect(box.width).toBeCloseTo(phone ? 48 : 56, 0)
  expect(box.height).toBeCloseTo(phone ? 48 : 56, 0)
  // Bottom right, inside the window with its margin.
  const view = page.viewportSize()!
  expect(view.width - (box.x + box.width)).toBeGreaterThanOrEqual(15)
  expect(view.height - (box.y + box.height)).toBeGreaterThanOrEqual(15)
  expect(box.x).toBeGreaterThan(view.width / 2)
})

test('a click returns to the top and puts focus at the top of main', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light', 'phone-light'), 'a wide and a narrow window')
  await open(page)
  await jump(page, await page.evaluate(() => innerHeight * 2.5))
  await expect(floating(page)).toBeVisible()
  await floating(page).click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(floating(page)).toBeHidden()
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName))
    .toBe('MAIN')
})

test('a click is instant while motion is paused', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  await page.evaluate(() => document.documentElement.classList.add('motion-paused'))
  await jump(page, await page.evaluate(() => innerHeight * 2.5))
  await expect(floating(page)).toBeVisible()
  // No fade while paused.
  await expect(floating(page)).toHaveCSS('transition-duration', '0s')
  // Watch every scroll position the click passes through: paused, there is only the last.
  const seen = await page.evaluate(
    () =>
      new Promise<number[]>(resolve => {
        const positions: number[] = []
        window.addEventListener('scroll', () => positions.push(scrollY))
        document.querySelector<HTMLButtonElement>('button.back-to-top')!.click()
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(positions)))
        )
      })
  )
  expect(seen.at(-1)).toBe(0)
  expect(seen.length, 'one jump, not a glide').toBeLessThanOrEqual(2)
})

test('it is under reduced motion too: the click is instant and there is no fade', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await jump(page, await page.evaluate(() => innerHeight * 2.5))
  await expect(floating(page)).toBeVisible()
  await expect
    .poll(() => floating(page).evaluate(el => parseFloat(getComputedStyle(el).transitionDuration)))
    .toBeLessThan(0.001)
  await floating(page).click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
})

test('it is on /blog and /projects and not on /studio', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  for (const path of ['/blog', '/projects']) {
    await open(page, path)
    await expect(floating(page), path).toHaveCount(1)
  }
  await routeImages(page)
  await page.goto('/studio', { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveURL(/\/studio/)
  await expect(floating(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Back to top' })).toHaveCount(0)
})

test('the footer keeps its own Back to top link', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  await expect(page.locator('footer').getByRole('link', { name: 'Back to top' })).toHaveCount(1)
})

test('on a phone the button does not cover the Send button or the footer links', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone-light'), 'the phone window')
  await open(page)
  const rect = (selector: string) =>
    page.evaluate(sel => {
      const el = document.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        // The state, not the fade: the button's own opacity lags it by a quarter second.
        shown: el.getAttribute('data-shown') === 'true' && style.display !== 'none',
      }
    }, selector)
  const overlap = (a: NonNullable<Awaited<ReturnType<typeof rect>>>, b: NonNullable<Awaited<ReturnType<typeof rect>>>) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

  // #contact in view, at every place the reader can rest on it.
  const contactTop = await page.evaluate(() => document.getElementById('contact')!.offsetTop)
  const contactHeight = await page.evaluate(() => document.getElementById('contact')!.offsetHeight)
  const height = await page.evaluate(() => innerHeight)
  for (let y = contactTop; y <= contactTop + Math.max(0, contactHeight - height); y += 60) {
    await jump(page, y)
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(0)
    await expect
      .poll(
        async () => {
          const send = await rect('#contact form button[type="submit"]')
          const fab = await rect('button.back-to-top')
          if (!send || !fab) return 'missing'
          const sendInView = send.top < height && send.bottom > 0
          return sendInView && fab.shown && overlap(send, fab)
        },
        { message: `at ${y}px the button sits over Send` }
      )
      .toBe(false)
  }

  // The bottom of the page: every footer link clears the button.
  await jump(page, await page.evaluate(() => document.documentElement.scrollHeight))
  await expect(floating(page)).toBeVisible()
  const fab = (await rect('button.back-to-top'))!
  const links = await page.evaluate(() =>
    [...document.querySelectorAll('footer a, footer p > span')].map(el => {
      const r = el.getBoundingClientRect()
      return { text: (el.textContent ?? '').trim().slice(0, 30), left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    })
  )
  expect(links.length).toBeGreaterThan(0)
  for (const link of links) {
    expect(
      fab.left < link.right && fab.right > link.left && fab.top < link.bottom && fab.bottom > link.top,
      `the button covers the footer's "${link.text}"`
    ).toBe(false)
  }
})
