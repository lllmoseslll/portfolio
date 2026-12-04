import type { Page } from '@playwright/test'
import { expect, onProject, routeImages, test } from './support'

// Step 23 of the redesign: reduced motion and no JavaScript (D35; Context 30).
//
// Two ways a visitor gets a page without the motion or without the script, and
// the claim for each: with the system setting on nothing loops and everything
// is drawn at rest; with JavaScript off every word is on the page and the menu
// is reachable. Both are checked on the four kinds of page the site has.

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'projects', path: '/projects' },
  { name: 'blog', path: '/blog' },
  { name: 'a project', path: '/projects/eyal-junub-travel-agency' },
] as const

async function open(page: Page, path = '/') {
  await routeImages(page)
  await page.goto(path, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
}

/** Every animation that is running and never ends. */
const loops = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        animation =>
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().iterations === Infinity
      )
      .map(animation => {
        const target = (animation.effect as KeyframeEffect | null)?.target
        return `${(animation as CSSAnimation).animationName ?? '?'} on ${
          target?.tagName.toLowerCase() ?? '?'
        }${target?.className ? `.${String((target as HTMLElement).className).split(' ')[0]}` : ''}`
      })
  )

/**
 * Waits until a page's own script has hydrated an element: React puts its props
 * on a node when it takes it over, and a click before that is lost.
 */
async function hydrated(page: Page, selector: string) {
  await expect
    .poll(
      () =>
        page
          .locator(selector)
          .first()
          .evaluate(el =>
            Object.keys(el).some(key => key.startsWith('__reactProps'))
          ),
      { timeout: 20_000 }
    )
    .toBe(true)
}

test.describe('under reduced motion', () => {
  // The smoke is opted in, so the canvas is the real one and not the test
  // suite's Save-Data stand-in: a running canvas is a loop `getAnimations`
  // cannot see, and the only way to know it is off is to ask it.
  test.use({ reducedMotion: 'reduce', smoke: true })

  for (const { name, path } of PAGES) {
    test(`nothing loops on ${name}`, async ({ page }) => {
      await open(page, path)
      // The loops are checked until they are gone, and again after two more
      // seconds, so one that starts late is not missed.
      await expect.poll(() => loops(page), { timeout: 15_000 }).toEqual([])
      await page.waitForTimeout(2000)
      expect(await loops(page), 'a loop started after the first two seconds').toEqual([])

      // The smoke is the other kind of loop: it must say it is off, and why.
      const canvas = page.locator('canvas[data-smoke]')
      await expect(canvas).toHaveAttribute('data-smoke', 'off', {
        timeout: 20_000,
      })
      await expect(canvas).toHaveAttribute('data-smoke-reason', 'reduced-motion')
    })
  }

  test('what moved on the home page is drawn at rest', async ({ page }) => {
    await open(page)
    const rest = await page.evaluate(() => {
      const names = (selector: string) =>
        Array.from(document.querySelectorAll(selector)).map(el => ({
          name: getComputedStyle(el).animationName,
          running: el.getAnimations({ subtree: true }).length,
        }))
      const digits = Array.from(document.querySelectorAll('.odo > span')).map(
        span => {
          const style = getComputedStyle(span)
          const d = parseFloat(style.getPropertyValue('--d'))
          const size = parseFloat(style.fontSize)
          const matrix = new DOMMatrix(style.transform)
          return { name: style.animationName, shift: matrix.f, want: -d * size }
        }
      )
      return {
        logo: names('header#top .mpl-a, header#top .mpl-a *'),
        digits,
        portrait: names('.hero-card__tilt'),
        ball: names('.hero-card__ball'),
        dot: names('.hero-dot'),
        now: names('.now-dot'),
        band: names('.tool-band__track'),
        stack: names('.skill-stack__layer'),
        form: names('.contact-ball'),
      }
    })

    // Every kind of moving thing exists on the page, so a renamed class cannot
    // turn this into a test of nothing.
    for (const [key, list] of Object.entries(rest)) {
      expect(list.length, `${key} on the page`).toBeGreaterThan(0)
    }
    for (const key of ['logo', 'portrait', 'ball', 'dot', 'now', 'band', 'stack', 'form'] as const) {
      for (const item of rest[key]) {
        expect(item, key).toEqual({ name: 'none', running: 0 })
      }
    }
    // The stats show their final digits: no animation, each column shifted to
    // the figure.
    for (const digit of rest.digits) {
      expect(digit.name).toBe('none')
      expect(Math.abs(digit.shift - digit.want)).toBeLessThan(0.5)
    }
  })

  test('the climb ball sits on the last bar and the carousel is flat', async ({
    page,
  }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
    await open(page)
    const state = await page.evaluate(() => {
      const bars = Array.from(document.querySelectorAll('[data-climb-bar]'))
      const ball = document.querySelector('.climb__lift b')!.getBoundingClientRect()
      const last = bars[bars.length - 1].getBoundingClientRect()
      return {
        dx: Math.abs(ball.left + ball.width / 2 - (last.left + last.width / 2)),
        animations: document
          .querySelector('[data-climb]')!
          .getAnimations({ subtree: true }).length,
        slides: Array.from(document.querySelectorAll('[data-slide]')).map(
          slide => getComputedStyle(slide).transform
        ),
      }
    })
    expect(state.dx).toBeLessThan(1)
    expect(state.animations).toBe(0)
    expect(state.slides.length).toBeGreaterThan(1)
    for (const transform of state.slides) expect(transform).toBe('none')
  })

  test('the rail scrolls instantly', async ({ page }) => {
    await open(page)
    await hydrated(page, '#projects button[aria-disabled]')
    await expectInstantRail(page)
  })
})

test.describe('while paused', () => {
  test.use({ smoke: true })

  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      try {
        localStorage.setItem('motion', 'paused')
      } catch {
        // storage blocked: the test then fails on the class check below
      }
    })
  })

  for (const { name, path } of PAGES) {
    test(`nothing loops on ${name}`, async ({ page }) => {
      await open(page, path)
      await expect(page.locator('html')).toHaveClass(/motion-paused/)
      await expect.poll(() => loops(page), { timeout: 15_000 }).toEqual([])
      await page.waitForTimeout(2000)
      expect(await loops(page)).toEqual([])
      await expect(page.locator('canvas[data-smoke]')).toHaveAttribute(
        'data-smoke',
        'off',
        { timeout: 20_000 }
      )
      await expect(page.locator('canvas[data-smoke]')).toHaveAttribute(
        'data-smoke-reason',
        'paused'
      )
    })
  }

  test('the rail scrolls instantly', async ({ page }) => {
    await open(page)
    await expect(page.locator('html')).toHaveClass(/motion-paused/)
    await hydrated(page, '#projects button[aria-disabled]')
    await expectInstantRail(page)
  })

  test('a menu link jumps to its section', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
    await open(page)
    const behaviour = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior
    )
    expect(behaviour).toBe('auto')
  })
})

test.describe('with motion allowed', () => {
  test('the rail scrolls smoothly, which is what the tests above are not', async ({
    page,
  }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
    await open(page)
    await hydrated(page, '#projects button[aria-disabled]')
    const rail = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('#projects [data-project-rail]')!
      const next = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#projects button')
      ).find(b => b.textContent?.includes('Next project'))!
      next.click()
      const immediately = el.scrollLeft
      return { immediately }
    })
    expect(rail.immediately, 'a smooth scroll has not moved yet').toBe(0)
    await expect
      .poll(() =>
        page
          .locator('#projects [data-project-rail]')
          .evaluate(el => el.scrollLeft)
      )
      .toBeGreaterThan(100)
  })
})

/**
 * The three ways to move the rail (the Next button, a dot, the End key) each
 * land in the same task that asked, because the scroll is `auto` and not
 * `smooth`.
 */
async function expectInstantRail(page: Page) {
  const read = await page.evaluate(() => {
    const rail = document.querySelector<HTMLElement>('#projects [data-project-rail]')!
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('#projects button')
    )
    const next = buttons.find(b => b.textContent?.includes('Next project'))!
    const dots = buttons.filter(b => /^Go to project/.test(b.textContent ?? ''))

    next.click()
    const afterNext = rail.scrollLeft

    dots[dots.length - 1].click()
    const afterDot = rail.scrollLeft

    dots[0].click()
    const afterFirstDot = rail.scrollLeft

    rail.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
    )
    const afterEnd = rail.scrollLeft
    return {
      afterNext,
      afterDot,
      afterFirstDot,
      afterEnd,
      pitch: rail.children[1]
        ? (rail.children[1] as HTMLElement).offsetLeft -
          (rail.children[0] as HTMLElement).offsetLeft
        : 0,
      dots: dots.length,
    }
  })
  expect(read.dots).toBeGreaterThan(1)
  expect(read.pitch).toBeGreaterThan(100)
  expect(read.afterNext, 'Next moved one card at once').toBeCloseTo(read.pitch, 0)
  expect(read.afterDot, 'the last dot moved to the last card at once').toBeCloseTo(
    read.pitch * (read.dots - 1),
    0
  )
  expect(read.afterFirstDot, 'the first dot moved back at once').toBe(0)
  expect(read.afterEnd, 'End moved to the end at once').toBeGreaterThan(
    read.pitch * (read.dots - 2)
  )
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const { name, path } of PAGES) {
    test(`everything on ${name} can be read`, async ({ page }) => {
      await open(page, path)
      const problems = await page.evaluate(() => {
        const alpha = (colour: string) => {
          const match = colour.match(/\/\s*([\d.]+)\s*\)$/)
          if (match) return Number(match[1])
          const rgba = colour.match(/^rgba\(([^)]+)\)$/)
          if (rgba) return Number(rgba[1].split(',')[3])
          return colour === 'transparent' ? 0 : 1
        }
        const out: string[] = []
        const skip =
          '[aria-hidden="true"], .sr-only, noscript, script, style, svg, head, [data-tool-band]'
        const inRail = '[data-project-rail]'
        for (const el of Array.from(document.body.querySelectorAll('*'))) {
          if (el.closest(skip)) continue
          const own = Array.from(el.childNodes).some(
            node => node.nodeType === 3 && (node.textContent ?? '').trim() !== ''
          )
          if (!own) continue
          if (el.getClientRects().length === 0) continue
          const style = getComputedStyle(el)
          const label = `${el.tagName.toLowerCase()} "${(el.textContent ?? '')
            .trim()
            .slice(0, 30)}"`
          if (style.visibility === 'hidden') out.push(`${label}: visibility hidden`)
          if (alpha(style.color) === 0) out.push(`${label}: transparent text`)
          let opacity = 1
          for (let n: Element | null = el; n; n = n.parentElement) {
            opacity *= Number(getComputedStyle(n).opacity)
          }
          // A reveal leaves 0 (or the 0.5 Experience starts from); the blog's
          // tag counts are drawn at 0.7 on purpose.
          if (opacity < 0.6) out.push(`${label}: opacity ${opacity.toFixed(2)}`)
          const box = el.getBoundingClientRect()
          if (
            !el.closest(inRail) &&
            (box.right <= 0 || box.left >= window.innerWidth)
          ) {
            out.push(`${label}: off the side of the window`)
          }
          if (box.bottom + window.scrollY <= 0) out.push(`${label}: above the page`)
        }
        return out
      })
      expect(problems).toEqual([])
    })

    test(`the menu works on ${name}`, async ({ page }) => {
      await open(page, path)
      const menu = page.getByRole('navigation', { name: 'Main menu' })
      const links = menu.getByRole('link')
      await expect(links).toHaveCount(5)
      // Drawn, and on the page: not a panel waiting for a button that cannot
      // open it.
      for (const link of await links.all()) {
        await expect(link).toBeVisible()
        const box = (await link.boundingBox())!
        const viewport = page.viewportSize()!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1)
        expect(box.height).toBeGreaterThan(10)
      }
      await expect(
        page.locator('header#top').getByRole('button', { name: 'Menu' })
      ).toBeHidden()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        ),
        'no sideways scroll'
      ).toBe(true)
    })
  }

  test('the headline is two visible lines', async ({ page }) => {
    await open(page)
    const lines = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('#hero-heading > span')).map(
        span => {
          const real = span.querySelector<HTMLElement>('.text-transparent') ?? span
          const style = getComputedStyle(real)
          const box = real.getBoundingClientRect()
          return {
            text: real.textContent,
            colour: style.color,
            opacity: style.opacity,
            height: box.height,
            overlay: Array.from(span.querySelectorAll('[aria-hidden="true"]')).map(
              el => getComputedStyle(el).display
            ),
          }
        }
      )
    )
    expect(lines).toHaveLength(2)
    for (const line of lines) {
      expect(line.colour).not.toBe('rgba(0, 0, 0, 0)')
      expect(line.opacity).toBe('1')
      expect(line.height).toBeGreaterThan(10)
      for (const display of line.overlay) expect(display).toBe('none')
    }
  })

  test('every section shows its heading and first paragraph', async ({ page }) => {
    await open(page)
    const sections = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main > section')).map(section => {
        const read = (el: Element | null) => {
          if (!el) return null
          let opacity = 1
          for (let n: Element | null = el; n; n = n.parentElement) {
            opacity *= Number(getComputedStyle(n).opacity)
          }
          const box = el.getBoundingClientRect()
          return {
            text: (el.textContent ?? '').trim().slice(0, 30),
            opacity,
            colour: getComputedStyle(el).color,
            visible: box.width > 0 && box.height > 0,
            onscreen: box.right > 0 && box.left < window.innerWidth,
          }
        }
        return {
          id: section.id,
          heading: read(section.querySelector('h1, h2, h3')),
          paragraph: read(section.querySelector('p')),
        }
      })
    )
    expect(sections.length).toBeGreaterThanOrEqual(6)
    for (const section of sections) {
      for (const part of [section.heading, section.paragraph]) {
        expect(part, `${section.id} has the part`).not.toBeNull()
        expect(part!.visible, `${section.id}: ${part!.text} is laid out`).toBe(true)
        expect(part!.onscreen, `${section.id}: ${part!.text} is on screen`).toBe(true)
        expect(part!.opacity, `${section.id}: ${part!.text} is opaque`).toBeGreaterThan(0.99)
        expect(part!.colour, `${section.id}: ${part!.text} has colour`).not.toBe(
          'rgba(0, 0, 0, 0)'
        )
      }
    }
  })

  test('the five menu links exist on a phone', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'phone-light'), 'the phone is the case')
    await open(page)
    const labels = await page
      .getByRole('navigation', { name: 'Main menu' })
      .getByRole('link')
      .allTextContents()
    expect(labels).toEqual(['About', 'Skills', 'Projects', 'Experience', 'Blog'])
  })

  test('every project slide is whole, and the band shows one copy', async ({
    page,
  }) => {
    await open(page)
    const state = await page.evaluate(() => ({
      slides: Array.from(document.querySelectorAll('[data-slide]')).map(slide => {
        const style = getComputedStyle(slide)
        return {
          visibility: style.visibility,
          transform: style.transform,
          filter: style.filter,
        }
      }),
      controls: Array.from(document.querySelectorAll('#projects button')).filter(
        b => b.getClientRects().length > 0
      ).length,
      band: Array.from(document.querySelectorAll('.tool-band__track')).map(track => ({
        display: getComputedStyle(track).display,
        animation: getComputedStyle(track).animationName,
      })),
    }))
    expect(state.slides.length).toBeGreaterThan(1)
    for (const slide of state.slides) {
      expect(slide).toEqual({ visibility: 'visible', transform: 'none', filter: 'none' })
    }
    expect(state.controls, 'buttons only script can drive are not drawn').toBe(0)
    expect(state.band).toEqual([
      { display: 'inline-flex', animation: 'none' },
      { display: 'none', animation: 'none' },
    ])
  })

  // The negative: the smoke is client-only, so no canvas and no pointer
  // elements exist without script.
  for (const { name, path } of PAGES) {
    test(`there is no canvas on ${name}`, async ({ page }) => {
      await open(page, path)
      await expect(page.locator('canvas')).toHaveCount(0)
      await expect(page.locator('.pointer-ring, .pointer-glow')).toHaveCount(0)
    })
  }
})
