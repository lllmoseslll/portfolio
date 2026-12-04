import type { Page } from '@playwright/test'
import { expect, onProject, routeImages, test } from './support'

// Step 11: the projects index (D18) and the project page's own paper sheet
// (D22). The `full` fixture has four projects (one of them a practice build) and the first is featured.

// The `empty` fixture is served on 3102 (see scripts/e2e-serve.mjs).
const EMPTY = 'http://localhost:3102'
const FULL = 'http://localhost:3101'

const PROJECT = '/projects/eyal-junub-travel-agency'

test.describe('projects index', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop'), 'desktop windows only')
  })

  /** Every `<loc>` in a sitemap. */
  async function locs(page: Page, origin: string) {
    const response = await page.request.get(`${origin}/sitemap.xml`)
    expect(response.status(), 'sitemap.xml').toBe(200)
    const xml = await response.text()
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
  }

  test('projects page lists every project', async ({ page }) => {
    await routeImages(page)
    const response = await page.goto('/projects')
    expect(response?.status()).toBe(200)

    const cards = page.locator('main article')
    const label = (await page.locator('[data-project-count]').innerText()).trim()
    const match = /^(\d+) projects$/.exec(label)
    expect(match, `count label "${label}"`).not.toBeNull()

    const inSitemap = (await locs(page, FULL)).filter(loc =>
      /\/projects\/[^/]+$/.test(loc)
    )

    // The three numbers are one number, and on `full` it is four.
    expect(await cards.count(), 'cards').toBe(4)
    expect(Number(match![1]), 'the count label').toBe(4)
    expect(inSitemap.length, 'the /projects/ entries in sitemap.xml').toBe(4)

    // Each card is a distinct project: titles are unique and every one is in
    // the sitemap.
    const titles = await cards.locator('h2, h3').allInnerTexts()
    expect(new Set(titles).size).toBe(4)
    for (const slug of [
      'eyal-junub-travel-agency',
      'x-clone',
      'linkedin-clone',
      'chat-app',
    ]) {
      expect(inSitemap.some(loc => loc.endsWith(`/${slug}`)), slug).toBe(true)
    }

    // One h1: the section word. The headline is not a heading of its own.
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveText('Projects')
    await expect(page.locator('main')).toContainText(
      'Things I’ve designed and built.'
    )
  })

  test('the featured project leads', async ({ page }) => {
    await routeImages(page)
    await page.goto('/projects')
    const cards = page.locator('main article')

    await expect(cards.first()).toContainText('Eyal Junub Travel Agency')
    // The number, the kind of work and the role, with no "Featured" tail.
    await expect(cards.first()).toContainText(
      '01 / 04 · Client work · Designer and developer'
    )
    expect(await cards.filter({ hasText: 'Featured' }).count()).toBe(0)

    // It is the wide card: the full column, the others half of it.
    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()
    const third = await cards.nth(2).boundingBox()
    expect(first!.width, 'wide card against the next').toBeGreaterThan(
      second!.width * 1.7
    )
    // The rest sit two to a row.
    expect(Math.abs(second!.y - third!.y), 'cards two to a row').toBeLessThan(2)
    expect(third!.x).toBeGreaterThan(second!.x + second!.width - 1)
  })

  test('practice builds sit in their own group, off the carousel', async ({
    page,
  }) => {
    await routeImages(page)
    await page.goto('/projects')
    await expect(
      page.getByRole('heading', { name: 'Practice builds' })
    ).toBeVisible()
    await expect(
      page.locator('section[aria-labelledby="practice-heading"] article')
    ).toHaveCount(1)

    await page.goto('/')
    await expect(page.locator('#projects [data-slide-card]')).toHaveCount(3)
    await expect(page.locator('#projects')).not.toContainText('Chat app')
  })

  test('live site opens outside', async ({ page }) => {
    await routeImages(page)
    await page.goto('/projects')
    const live = page.locator('main article a', { hasText: 'Live site' })
    expect(await live.count(), 'Live site links').toBe(4)
    for (let i = 0; i < 4; i++) {
      await expect(live.nth(i)).toHaveAttribute('target', '_blank')
      expect(await live.nth(i).getAttribute('rel')).toContain('noopener')
      expect(await live.nth(i).getAttribute('href')).toMatch(/^https:\/\//)
    }

    // "Learn more" stays inside the site.
    const learn = page.locator('main article a', { hasText: 'Learn more' })
    expect(await learn.count()).toBe(4)
    for (let i = 0; i < 4; i++) {
      expect(await learn.nth(i).getAttribute('href')).toMatch(/^\/projects\//)
      await expect(learn.nth(i)).not.toHaveAttribute('target', '_blank')
    }
  })

  test('sitemap has /projects, and the canonical agrees with it', async ({
    page,
  }) => {
    await routeImages(page)
    await page.goto('/projects')

    const canonical = await page
      .locator('link[rel="canonical"]')
      .getAttribute('href')
    expect(canonical).toBe(`${FULL}/projects`)
    expect(await page.locator('link[rel="canonical"]').count()).toBe(1)

    const all = await locs(page, FULL)
    expect(all).toContain(`${FULL}/projects`)
    // The same URL, once.
    expect(all.filter(loc => loc === canonical)).toHaveLength(1)
    // The page is indexable.
    const robots = await page.locator('meta[name="robots"]').getAttribute('content')
    expect(robots ?? '').not.toContain('noindex')
  })

  test('the band sends you to the contact form', async ({ page }) => {
    await routeImages(page)
    await page.goto('/projects')
    await expect(page.locator('main')).toContainText('Have a project in mind?')
    await expect(page.locator('main')).toContainText(
      'Leave a message and I’ll get back to you as soon as possible.'
    )
    await expect(
      page.locator('main').getByRole('link', { name: /Contact me/ })
    ).toHaveAttribute('href', '/#contact')
    // The design's placeholder slots are not built.
    await expect(page.locator('main')).not.toContainText('[Your next project]')
  })

  test('menu Projects goes to the page', async ({ page }) => {
    await routeImages(page)
    for (const route of ['/', '/blog', PROJECT]) {
      await page.goto(route)
      const link = page
        .getByRole('navigation', { name: 'Main menu' })
        .getByRole('link', { name: 'Projects' })
      await expect(link, route).toHaveAttribute('href', '/projects')
    }

    // The footer's Projects link is the same page.
    await page.goto('/')
    await expect(
      page.locator('footer').getByRole('link', { name: 'Projects' })
    ).toHaveAttribute('href', '/projects')

    // And it really goes there.
    await page
      .getByRole('navigation', { name: 'Main menu' })
      .getByRole('link', { name: 'Projects' })
      .click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(page.locator('h1')).toHaveText('Projects')
  })

  test('the index is wide and the project page keeps its paper sheet', async ({
    page,
  }) => {
    await routeImages(page)

    // The index: a plain `<main>` with a column far wider than 45rem.
    await page.goto('/projects')
    const wide = await page.evaluate(() => {
      const main = document.querySelector('main')!
      const first = main.querySelector('article')!
      return {
        mainBackground: getComputedStyle(main).backgroundColor,
        card: first.getBoundingClientRect().width,
      }
    })
    expect(wide.card, 'index card width').toBeGreaterThan(900)
    expect(wide.mainBackground, 'the index main is not a paper sheet').toBe(
      'rgba(0, 0, 0, 0)'
    )

    // The project page: the sheet is at most 45rem (720px), content box
    // included, and it is the paper, not the page ground.
    await page.goto(PROJECT)
    const sheet = await page.evaluate(() => {
      const main = document.querySelector('main')!
      const article = main.querySelector('article')!
      const style = getComputedStyle(article)
      const box = article.getBoundingClientRect().width
      const padding =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
      const border =
        parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)
      return {
        box,
        content: box - padding - border,
        background: style.backgroundColor,
        mainBackground: getComputedStyle(main).backgroundColor,
      }
    })
    expect(sheet.box, 'sheet width').toBeLessThanOrEqual(720)
    expect(sheet.content, 'sheet content box').toBeLessThanOrEqual(720)
    expect(sheet.box, 'the sheet is a column, not collapsed').toBeGreaterThan(
      500
    )
    expect(sheet.background).not.toBe('rgba(0, 0, 0, 0)')
    expect(sheet.mainBackground).toBe('rgba(0, 0, 0, 0)')

    // "All projects" goes to the page that now exists.
    await expect(
      page.locator('main article').getByRole('link', { name: /All projects/ })
    ).toHaveAttribute('href', '/projects')
  })
})

test.describe('projects with nothing to show', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  })

  test('a project with no image or live site shows neither', async ({
    page,
  }) => {
    await routeImages(page)

    // The `empty` build exits 0 and serves both pages.
    for (const route of ['/', '/projects']) {
      const response = await page.request.get(`${EMPTY}${route}`)
      expect(response.status(), `empty ${route}`).toBe(200)
    }

    await page.goto(`${EMPTY}/projects`)
    const cards = page.locator('main article')
    await expect(cards).toHaveCount(1)
    await expect(cards.first()).toContainText('Sample project')
    await expect(cards.first()).toContainText('A project with no image.')
    // No picture, no live site and no technologies...
    await expect(cards.first().locator('img')).toHaveCount(0)
    await expect(
      page.getByRole('link', { name: /Live site/ }),
      'no Live site link'
    ).toHaveCount(0)
    // ...but the page it has is still linked.
    await expect(
      cards.first().getByRole('link', { name: /Learn more/ })
    ).toHaveAttribute('href', '/projects/sample-project')
    // The count agrees with its number: one project reads "01 project".
    await expect(page.locator('[data-project-count]')).toHaveText('01 project')
    // Nothing prints a missing value, and no `img` is anywhere in the content.
    const text = await page.locator('main').innerText()
    expect(text).not.toMatch(/\b(undefined|null)\b/)
    await expect(page.locator('main img')).toHaveCount(0)

    // The slider on `/` copes with the same project.
    await page.goto(`${EMPTY}/`)
    await expect(page.locator('#projects h3')).toContainText('Sample project')
    await expect(page.locator('#projects img')).toHaveCount(0)

    // And the project's own page renders, with no cover.
    const response = await page.goto(`${EMPTY}/projects/sample-project`)
    expect(response?.status()).toBe(200)
    await expect(page.locator('main article img')).toHaveCount(0)
  })

  test('the empty fixture really has no image on its project', async () => {
    // The fixture is what the negative above stands on: if the key came back
    // the test would pass for the wrong reason.
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const documents: Array<Record<string, unknown>> = JSON.parse(
      readFileSync(join(__dirname, 'fixtures', 'empty.json'), 'utf8')
    )
    const projects = documents.filter(doc => doc._type === 'project')
    expect(projects).toHaveLength(1)
    expect('image' in projects[0]).toBe(false)
    expect('linkToBuild' in projects[0]).toBe(false)
  })
})

// Step 12: the blog index and its listings in the wide column (D22), and the
// post's own paper sheet. `full` has three published posts (one, two, three,
// newest last); a fourth is dated 2099 and a fifth is a draft, and neither may
// appear. `fixture-post-three` is the newest, so it is the first card.
const FIRST_POST = '/blog/fixture-post-three'
const FIRST_TAG = '/blog/tag/engineering'

test.describe('blog pages', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop'), 'desktop windows only')
  })

  test('blog index lists posts', async ({ page }) => {
    await routeImages(page)
    const response = await page.goto('/blog')
    expect(response?.status()).toBe(200)

    const cards = page.locator('main article')
    await expect(cards, 'cards').toHaveCount(3)
    await expect(page.locator('[data-post-count]')).toHaveText('3 posts')

    // One h1, the section word; the headline is not a heading of its own.
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveText('Blog')
    await expect(page.locator('main')).toContainText('Notes on design and code.')

    // The newest leads, wide, and is the only one labelled "Latest".
    await expect(cards.first()).toContainText('Latest')
    await expect(cards.first()).toContainText('Fixture post three')
    expect(await cards.filter({ hasText: 'Latest' }).count()).toBe(1)
    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()
    const third = await cards.nth(2).boundingBox()
    expect(first!.width, 'wide card against the next').toBeGreaterThan(
      second!.width * 2
    )
    // The other two share a row of the three-column grid.
    expect(Math.abs(second!.y - third!.y), 'the small cards share a row').toBeLessThan(
      2
    )
    expect(third!.y, 'the grid sits under the wide card').toBeGreaterThan(
      first!.y + first!.height
    )

    // Each card is one target: its title links to the post, and the card has a
    // cover, a date and a reading time. Post one has no cover in the fixture
    // (Step 18), so its card, the third, draws no picture at all.
    for (let i = 0; i < 3; i += 1) {
      await expect(cards.nth(i).locator('h2 a')).toHaveAttribute(
        'href',
        /^\/blog\/fixture-post-(one|two|three)$/
      )
      await expect(cards.nth(i).locator('img')).toHaveCount(i === 2 ? 0 : 1)
      await expect(cards.nth(i)).toContainText(/min read/)
      await expect(cards.nth(i)).toContainText('Read post')
    }
  })

  test('post body is on paper', async ({ page }) => {
    await routeImages(page)
    const response = await page.goto(FIRST_POST)
    expect(response?.status()).toBe(200)

    const paint = await page.evaluate(() => {
      const main = document.querySelector('main')!
      const sheet = main.querySelector('article')!
      // What `--paper` computes to, read through a probe so both are `rgb()`.
      const probe = document.createElement('div')
      probe.style.backgroundColor = 'var(--paper)'
      document.documentElement.appendChild(probe)
      const paper = getComputedStyle(probe).backgroundColor
      probe.remove()
      const style = getComputedStyle(sheet)
      const box = sheet.getBoundingClientRect().width
      return {
        paper,
        sheet: style.backgroundColor,
        mainBackground: getComputedStyle(main).backgroundColor,
        box,
        content:
          box -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight) -
          parseFloat(style.borderLeftWidth) -
          parseFloat(style.borderRightWidth),
      }
    })
    expect(paint.paper, 'the probe resolved --paper').not.toBe('rgba(0, 0, 0, 0)')
    expect(paint.sheet, "the sheet's background").toBe(paint.paper)
    expect(paint.mainBackground, 'the main is not the sheet').toBe(
      'rgba(0, 0, 0, 0)'
    )
    expect(paint.box, 'sheet width').toBeLessThanOrEqual(720)
    expect(paint.content, 'sheet content box').toBeLessThanOrEqual(720)
    expect(paint.box, 'the sheet is a column, not collapsed').toBeGreaterThan(500)

    // The index is the opposite: no sheet, a column far wider than 45rem.
    await page.goto('/blog')
    const wide = await page.evaluate(() => {
      const main = document.querySelector('main')!
      return {
        mainBackground: getComputedStyle(main).backgroundColor,
        card: main.querySelector('article')!.getBoundingClientRect().width,
      }
    })
    expect(wide.mainBackground).toBe('rgba(0, 0, 0, 0)')
    expect(wide.card, 'index card width').toBeGreaterThan(900)
  })

  test('tag pages use the same list', async ({ page }) => {
    await routeImages(page)
    const response = await page.goto(FIRST_TAG)
    expect(response?.status()).toBe(200)

    // The tag row, with this tag current and the others not.
    const row = page.getByRole('navigation', { name: 'Filter posts by tag' })
    await expect(row.locator('[aria-current="page"]')).toHaveCount(1)
    await expect(row.locator('[aria-current="page"]')).toContainText(
      'Engineering'
    )
    await expect(row.getByRole('link', { name: /^All/ })).not.toHaveAttribute(
      'aria-current',
      'page'
    )
    await expect(row.getByRole('link', { name: /^Design/ })).not.toHaveAttribute(
      'aria-current',
      'page'
    )

    // The same index: the section word, the wide first card, the count of
    // this tag's posts (two of the three carry it).
    await expect(page.locator('h1')).toHaveText('Blog')
    const cards = page.locator('main article')
    await expect(cards).toHaveCount(2)
    await expect(page.locator('[data-post-count]')).toHaveText('2 posts')
    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()
    expect(first!.width).toBeGreaterThan(second!.width * 2)
    // It is a listing of a tag, not the latest posts.
    await expect(page.locator('main')).not.toContainText('Latest')
    await expect(cards.filter({ hasText: 'Fixture post three' })).toHaveCount(0)
  })

  test('no draft and no future post renders anywhere in the blog', async ({
    page,
  }) => {
    await routeImages(page)
    for (const route of ['/blog', FIRST_POST, FIRST_TAG, '/blog/tag/design']) {
      await page.goto(route)
      const text = await page.locator('body').innerText()
      expect(text, route).not.toContain('DRAFT MUST NOT RENDER')
      expect(text, route).not.toContain('Fixture post from the future')
    }
    // And a draft is not a route.
    const draft = await page.request.get('/blog/draft-must-not-render')
    expect(draft.status()).toBe(404)
  })
})

test.describe('the blog with no posts', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  })

  test('an empty /blog is a 200 with no card, and stays noindex', async ({
    page,
  }) => {
    await routeImages(page)
    const response = await page.goto(`${EMPTY}/blog`)
    expect(response?.status()).toBe(200)

    await expect(page.locator('main article')).toHaveCount(0)
    await expect(page.locator('[data-post-count]')).toHaveText('0 posts')
    await expect(page.locator('h1')).toHaveText('Blog')
    await expect(page.locator('main')).toContainText('The first post is on its way')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow'
    )

    // The same page with posts must stay indexable: nothing noindexes it.
    await page.goto(`${FULL}/blog`)
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  })
})

test.describe('blog layout shift', () => {
  test('/blog shifts less than 0.1 on a phone', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'phone-light'), 'the phone is where it shifted')
    await routeImages(page)
    // Installed before any page script, so every entry from the first paint is
    // counted; `hadRecentInput` shifts are the user's own and do not count.
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number }
      w.__cls = 0
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            value: number
            hadRecentInput: boolean
          }
          if (!shift.hadRecentInput) w.__cls += shift.value
        }
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto('/blog', { waitUntil: 'load' })
    await page.waitForTimeout(3000)
    const cls = await page.evaluate(
      () => (window as unknown as { __cls: number }).__cls
    )
    testInfo.annotations.push({ type: 'cls', description: String(cls) })
    console.log(`blog CLS at ${testInfo.project.name}: ${cls}`)
    expect(cls, 'summed layout shift over the 3 s after load').toBeLessThan(0.1)
  })
})
