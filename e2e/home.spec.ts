import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { telHref, whatsappFrom } from '../components/site/contact'
import {
  expect,
  onProject,
  routeImages,
  routePictures,
  test,
} from './support'

// Step 13 of the redesign: the hero (D5, D12, D15, D25, D29, D30, D31, D35;
// mk_d.py:556-575). `full` has every Step 7 field filled and `empty` has none,
// so the same page is read both ways; `empty` is served on 3102.

const EMPTY = 'http://localhost:3102'

type Fixture = Array<Record<string, unknown>>
const fullFixture: Fixture = JSON.parse(
  readFileSync(join(__dirname, 'fixtures', 'full.json'), 'utf8')
)
const pageInfo = fullFixture.find(doc => doc._type === 'pageInfo') as {
  stats: Array<{ value: string; unit?: string; label: string; note?: string }>
}
const resumeAsset = fullFixture.find(
  doc => doc._type === 'sanity.fileAsset'
) as { url: string }

/** Loads a page with images answered locally and waits for fonts. */
async function open(page: Page, url = '/') {
  await routeImages(page)
  await page.goto(url, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
}

/**
 * The figure each stat shows right now: in every digit column, the `<i>` whose
 * top is level with the column's window.
 */
const shownFigures = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-hero-stat]')).map(cell =>
      Array.from(cell.querySelectorAll('.odo'))
        .map(column => {
          const window = column.getBoundingClientRect()
          const digit = Array.from(column.querySelectorAll('i')).find(i => {
            const box = i.getBoundingClientRect()
            return Math.abs(box.top - window.top) < 2
          })
          return digit?.textContent ?? '?'
        })
        .join('')
    )
  )

const figures = () => pageInfo.stats.map(stat => stat.value.replace(/\D/g, ''))

const pauseSwitch = (page: Page) =>
  page.locator('header#top').getByRole('button', {
    name: /^(Pause|Play) motion$/,
    exact: true,
  })

test('first screen is one window', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop', 'wide'),
    'the first screen only has to fit windows 720px tall and up'
  )
  await open(page)
  const rest = await page.evaluate(() => {
    const band = document
      .querySelector('[data-tool-band]')!
      .getBoundingClientRect()
    return {
      scrollY: window.scrollY,
      bandBottom: band.bottom,
      aboutTop: document.getElementById('about')!.getBoundingClientRect().top,
      innerHeight: window.innerHeight,
    }
  })
  expect(rest.scrollY, 'the first rest is at 0').toBe(0)
  expect(
    Math.abs(rest.bandBottom - rest.innerHeight),
    `band bottom ${rest.bandBottom} against window ${rest.innerHeight}`
  ).toBeLessThanOrEqual(2)
  expect(
    rest.aboutTop,
    `#about top ${rest.aboutTop} against window ${rest.innerHeight}`
  ).toBeGreaterThanOrEqual(rest.innerHeight - 1)
})

test.describe('with scripting off', () => {
  test.use({ javaScriptEnabled: false })

  test('headline is real text', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
    await routeImages(page)
    await page.goto('/', { waitUntil: 'load' })
    const heading = page.locator('#hero-heading')
    await expect(heading).toContainText("Hi, I'm Moses Peter.")
    await expect(heading).toContainText('A Full-Stack <Developer/>')
    // The typed copy needs script; the real line is what is on screen, and the
    // no-script rule in app/layout.tsx is what makes it visible.
    const roleColour = await page
      .locator('#hero-heading .text-transparent')
      .evaluate(el => getComputedStyle(el).color)
    expect(roleColour, 'the real role line is drawn').not.toBe('rgba(0, 0, 0, 0)')
  })
})

test('headline is two lines', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const lines = await page.evaluate(() => {
    const [greeting, role] = Array.from(
      document.querySelectorAll<HTMLElement>('#hero-heading > span')
    )
    const g = greeting.getBoundingClientRect()
    const r = role.getBoundingClientRect()
    return {
      greeting: greeting.textContent,
      greetingBottom: g.bottom,
      roleTop: r.top,
      roleText: role.querySelector('.text-transparent')?.textContent,
    }
  })
  expect(lines.greeting).toBe("Hi, I'm Moses Peter.")
  expect(lines.roleText).toBe('A Full-Stack <Developer/>')
  expect(lines.roleTop).toBeGreaterThanOrEqual(lines.greetingBottom - 1)
})

test('résumé downloads', async ({ page }, testInfo) => {
  await open(page)
  // Two buttons, the hero's and the Experience header's (Step 17), one file; on a
  // phone the header has no room for its button and the hero's is the only one.
  const buttons = page.getByRole('link', { name: 'Download résumé' })
  await expect(buttons).toHaveCount(testInfo.project.name.startsWith('phone') ? 1 : 2)
  for (const button of await buttons.all()) {
    const href = await button.getAttribute('href')
    expect(href).toBe(`${resumeAsset.url}?dl=`)
    expect(href!.endsWith('?dl=')).toBe(true)
  }
})

test('only résumé buttons are crane', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop'),
    'both themes, one window: crane is red in light and paper in dark'
  )
  await open(page)
  const crane = await page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.backgroundColor = 'var(--crane)'
    document.documentElement.appendChild(probe)
    const colour = getComputedStyle(probe).backgroundColor
    probe.remove()
    return colour
  })
  // Every element on the page, not only links and buttons: the count of things
  // drawn in the crane colour must be the count of résumé buttons (the hero's
  // and the Experience header's). Three kinds of art are left out because they
  // are paper in dark, which is crane's colour there, by the palette and not by
  // use of the accent: anything `aria-hidden` (the skills stack's top layer), the
  // tool band (`[data-tool-band]`) and the portrait cards (`.hero-card`, whose
  // plates and ball are paper in dark), all from Steps 13 to 15.
  const painted = await page.evaluate(
    c =>
      Array.from(document.querySelectorAll<HTMLElement>('body *'))
        .filter(el => !el.closest('[aria-hidden="true"], [data-tool-band], .hero-card'))
        .filter(el => getComputedStyle(el).backgroundColor === c)
        .map(el => `${el.tagName.toLowerCase()}: ${el.textContent?.trim()}`),
    crane
  )
  const buttons = await page
    .getByRole('link', { name: 'Download résumé', exact: true })
    .count()
  expect(buttons, 'résumé buttons on the page').toBe(2)
  expect(painted, `elements drawn in crane (${crane})`).toEqual(
    Array(buttons).fill('a: Download résumé')
  )
})

test('stats read whole', async ({ page }) => {
  await open(page)
  const cells = page.locator('[data-hero-stat]')
  await expect(cells).toHaveCount(pageInfo.stats.length)
  for (const [index, stat] of pageInfo.stats.entries()) {
    const expected =
      `${stat.value}${stat.unit ?? ''} ${stat.label}` +
      (stat.note ? `, ${stat.note}` : '')
    await expect(cells.nth(index)).toHaveAttribute('role', 'img')
    await expect(cells.nth(index)).toHaveAttribute('aria-label', expected)
    expect(expected).toContain(stat.value)
    expect(expected).toContain(stat.label)
  }
})

test('each digit rolls up to its own figure', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  // The roll takes 0.4s + 1.7s from load; poll until it has settled.
  await expect.poll(() => shownFigures(page), { timeout: 6000 }).toEqual(figures())
})

test('the portrait is the LCP element', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: Element[] }
    w.__lcp = []
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const el = (entry as PerformanceEntry & { element: Element | null })
          .element
        if (el) w.__lcp.push(el)
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
  })
  await routePictures(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)
  const last = await page.evaluate(() => {
    const entries = (window as unknown as { __lcp: Element[] }).__lcp
    const el = entries[entries.length - 1]
    return {
      count: entries.length,
      tag: el?.tagName,
      inPortrait: !!el?.closest('[data-hero-card]'),
      alt: el?.getAttribute('alt'),
    }
  })
  expect(last.count, 'an LCP entry was observed').toBeGreaterThan(0)
  expect(last.tag).toBe('IMG')
  expect(last.inPortrait, `LCP is ${last.tag} "${last.alt}"`).toBe(true)
  expect(last.alt).toBe('Moses Peter portrait')
})

test('the band pauses', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const states = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('.tool-band__track')).map(track => ({
        name: getComputedStyle(track).animationName,
        state: track.getAnimations()[0]?.playState,
      }))
    )
  const tracks = await states()
  expect(tracks, 'the band is drawn twice for the loop').toHaveLength(2)
  expect(tracks.map(t => t.state)).toEqual(['running', 'running'])

  // Under the pointer.
  await page.locator('.tool-band').hover()
  await expect.poll(async () => (await states()).map(t => t.state)).toEqual([
    'paused',
    'paused',
  ])
  await page.mouse.move(5, 5)
  await expect.poll(async () => (await states()).map(t => t.state)).toEqual([
    'running',
    'running',
  ])

  // Under the switch.
  await pauseSwitch(page).click()
  await page.mouse.move(5, 5)
  await expect.poll(async () => (await states()).map(t => t.state)).toEqual([
    'paused',
    'paused',
  ])
  await pauseSwitch(page).click()
  await expect.poll(async () => (await states()).map(t => t.state)).toEqual([
    'running',
    'running',
  ])
})

test('the band holds still under reduced motion', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const names = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.tool-band__track')).map(
      track => getComputedStyle(track).animationName
    )
  )
  expect(names).toEqual(['none', 'none'])
})

test('the band is one picture, labelled', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const band = page.getByRole('img', { name: 'The tools Moses works with' })
  await expect(band).toHaveCount(1)
  // 29 skills in the fixture, drawn once per copy.
  await expect(band.locator('.tool-band__track').first().locator('.tool-band__item')).toHaveCount(29)
  await expect(band.locator('.tool-band__track').nth(1)).toHaveAttribute(
    'aria-hidden',
    'true'
  )
})

test('the typed line stops', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page)
  const heading = page.locator('#hero-heading')
  const typed = heading.locator('[data-typewriter]')
  const copy = heading.locator('.text-transparent')
  const roleColour = () =>
    page.evaluate(() => {
      const role = document.querySelector<HTMLElement>(
        '#hero-heading > span:nth-child(2) > span > span:first-child'
      )!
      return getComputedStyle(role).color
    })

  // Switch off: the typewriter is there over a transparent copy.
  await expect(typed).toHaveCount(1)
  expect(await roleColour()).toBe('rgba(0, 0, 0, 0)')
  await expect(copy).toHaveText('A Full-Stack <Developer/>')

  // Switch on: no typewriter, and the role line is drawn.
  await pauseSwitch(page).click()
  await expect(typed).toHaveCount(0)
  expect(await roleColour()).not.toBe('rgba(0, 0, 0, 0)')
  await expect(
    heading.getByText('A Full-Stack <Developer/>', { exact: true })
  ).toBeVisible()

  // Switch off again: it is back.
  await pauseSwitch(page).click()
  await expect(typed).toHaveCount(1)
  expect(await roleColour()).toBe('rgba(0, 0, 0, 0)')
})

test('the typed line is whole when motion was paused before the page loaded', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.addInitScript(() => {
    try {
      localStorage.setItem('motion', 'paused')
    } catch {
      // storage blocked
    }
  })
  await open(page)
  const heading = page.locator('#hero-heading')
  await expect(heading.locator('[data-typewriter]')).toHaveCount(0)
  await expect(
    heading.getByText('A Full-Stack <Developer/>', { exact: true })
  ).toBeVisible()
})

test('the typed line is whole under reduced motion', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const heading = page.locator('#hero-heading')
  await expect(heading.locator('[data-typewriter]')).toHaveCount(0)
  await expect(
    heading.getByText('A Full-Stack <Developer/>', { exact: true })
  ).toBeVisible()
})

test('stats stay at their final figures while paused', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await page.addInitScript(() => {
    try {
      localStorage.setItem('motion', 'paused')
    } catch {
      // storage blocked
    }
  })
  await open(page)
  // At once, with no wait for a roll: each column is already at its figure, not
  // left at 0 and not stopped part way.
  expect(await shownFigures(page)).toEqual(figures())
})

test('an empty hero has no empty parts', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await routeImages(page)
  await page.goto(`${EMPTY}/`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  // Soft, so one run names every part that should be absent and is not.
  await expect.soft(page.getByText('Download résumé')).toHaveCount(0)
  await expect.soft(page.locator('[data-hero-stats]')).toHaveCount(0)
  await expect.soft(page.locator('[data-hero-stat]')).toHaveCount(0)
  await expect.soft(page.locator('[data-hero-meta]')).toHaveCount(0)

  const hero = await page.evaluate(() => {
    const section = document.getElementById('hero')!
    const paragraphs = Array.from(section.querySelectorAll('p'))
    return {
      emptyParagraphs: paragraphs.filter(p => !p.textContent?.trim()).length,
      paragraphsUnderHeading: Array.from(
        document.querySelectorAll('#hero-heading ~ p')
      ).length,
      text: section.innerText,
      links: Array.from(section.querySelectorAll('a')).map(a => a.textContent?.trim()),
    }
  })
  expect.soft(hero.emptyParagraphs, 'empty <p> in the hero').toBe(0)
  expect
    .soft(hero.paragraphsUnderHeading, 'an intro paragraph with no intro')
    .toBe(0)
  expect.soft(hero.text).not.toMatch(/undefined|null/i)
  // What is left is the pill, the headline, the one button and the band.
  expect.soft(hero.links).toEqual(['View projects'])
  await expect(page.locator('#hero-heading')).toContainText("Hi, I'm Moses Peter.")
  await expect(page.locator('[data-hero-card] img')).toHaveCount(1)
})

// Step 14 of the redesign: the About section (D12, D25, D29; mk_d.py:579-590).
// The credentials are `pageInfo.credentials` (Step 7): `full` has three, `empty`
// has none, so the same section is read both ways.

const credentials = (
  pageInfo as unknown as {
    credentials: Array<{ kind: string; title: string; issuer: string }>
  }
).credentials

/** Opens `/`, brings `#about` to the top and waits for its portrait to settle. */
async function openAbout(page: Page, url = '/') {
  await open(page, url)
  await page.evaluate(() =>
    document.getElementById('about')!.scrollIntoView({ block: 'start' })
  )
  // The portrait slides in from the left; read its box once it has stopped.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const card = document.querySelector('#about [data-about-card]')
          return card ? Math.round(card.getBoundingClientRect().left) : -1
        }),
      { message: 'the about portrait comes to rest' }
    )
    .toBeGreaterThanOrEqual(0)
  // The slide takes 1.2s; the poll only proves it has crossed the window's edge.
  await page.waitForTimeout(1400)
}

test('about shows credentials', async ({ page }) => {
  await openAbout(page)
  const cards = page.locator('#about [data-credential]')
  await expect(cards).toHaveCount(3)

  // Each card reads kind, title, issuer, in the order Sanity holds them.
  const read = await cards.evaluateAll(els =>
    els.map(el => ({
      paragraphs: Array.from(el.querySelectorAll('p')).map(p =>
        p.textContent?.trim()
      ),
      hover: el.classList.contains('surface-hover'),
      surface: el.classList.contains('surface'),
    }))
  )
  expect(read.map(c => c.paragraphs)).toEqual(
    credentials.map(c => [c.kind, c.title, c.issuer])
  )
  expect(read.map(c => c.paragraphs[0])).toEqual([
    'Degree',
    'Certificate',
    'Course',
  ])
  for (const card of read) {
    expect(card.surface && card.hover, 'every card is a hover surface').toBe(
      true
    )
  }
  // The section's own words: the headline with "little" underlined, and no
  // statistic (the stats are in the hero).
  await expect(page.locator('#about h3')).toHaveText(
    'Here is a little background'
  )
  await expect(page.locator('#about h3 span')).toHaveText('little')
  await expect(page.locator('#about [data-hero-stat]')).toHaveCount(0)
})

test('about is two columns from 900px and one below', async ({
  page,
}, testInfo) => {
  await openAbout(page)
  const box = await page.evaluate(() => {
    const card = document
      .querySelector('#about [data-about-card]')!
      .getBoundingClientRect()
    const heading = document.querySelector('#about h3')!.getBoundingClientRect()
    const grid = document.querySelector('#about [data-credentials]')!
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const layout = getComputedStyle(
      document.querySelector('#about [data-about-card]')!.parentElement!
        .parentElement!
    ).gridTemplateColumns
    return {
      cardRight: card.right,
      cardBottom: card.bottom,
      headingLeft: heading.left,
      headingTop: heading.top,
      columns,
      layout,
    }
  })
  if (onProject(testInfo, 'phone')) {
    expect(box.cardBottom, 'the portrait is above the text').toBeLessThanOrEqual(
      box.headingTop
    )
    expect(box.columns, 'credentials stack on a phone').toBe(1)
  } else {
    expect(box.cardRight, 'the portrait is left of the text').toBeLessThan(
      box.headingLeft
    )
    // 24.25rem = 388px, then the rest. It was the design's 22.5rem (360px,
    // mk_d.py:580) until the owner asked for bigger pictures; the card is
    // square so the landscape photo still shows the hands (28 Nov 2026).
    expect(box.layout.split(' ')[0]).toBe('388px')
    expect(box.columns, 'three credential cards in a row').toBe(3)
  }
})

test('the about filter is on the image', async ({ page }) => {
  await openAbout(page)
  const read = await page.evaluate(() => {
    const images = Array.from(document.querySelectorAll('#about img'))
    const image = images[0]
    const filtered: string[] = []
    for (
      let el: Element | null = image?.parentElement ?? null;
      el && el !== document.body;
      el = el.parentElement
    ) {
      if (getComputedStyle(el).filter !== 'none') {
        filtered.push(`${el.tagName}.${el.className}`)
      }
    }
    return {
      images: images.length,
      own: image ? getComputedStyle(image).filter : '',
      ancestors: filtered,
    }
  })
  expect(read.images, 'one portrait').toBe(1)
  expect(read.own, 'the picture prints grey').toContain('grayscale')
  expect(read.ancestors, 'no wrapper carries a filter').toEqual([])
})

test('long about text grows the section', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'laptop-light'),
    'below the 720px gate the section grows with its content'
  )
  await openAbout(page)
  await page.evaluate(() => {
    document.querySelector('#about h3 + p')!.textContent = 'Lorem ipsum. '.repeat(
      231
    )
  })
  const measure = await page.evaluate(() => {
    const section = document.getElementById('about')!
    const body = section.querySelector('header + div')!
    return {
      innerHeight: window.innerHeight,
      sectionHeight: section.getBoundingClientRect().height,
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      text: document.querySelector('#about h3 + p')!.textContent!.length,
    }
  })
  expect(measure.text).toBeGreaterThanOrEqual(3000)
  expect(
    measure.sectionHeight,
    `section ${measure.sectionHeight} against window ${measure.innerHeight}`
  ).toBeGreaterThan(measure.innerHeight)
  expect(
    measure.scrollHeight,
    `content ${measure.scrollHeight} against box ${measure.clientHeight}`
  ).toBeLessThanOrEqual(measure.clientHeight + 1)
})

test('an empty about has no credentials and no empty parts', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openAbout(page, `${EMPTY}/`)

  // Soft, so one run names every part that should be absent and is not.
  await expect.soft(page.locator('#about [data-credentials]')).toHaveCount(0)
  await expect.soft(page.locator('#about [data-credential]')).toHaveCount(0)
  await expect.soft(page.locator('#about ul')).toHaveCount(0)
  const about = await page.evaluate(() => {
    const section = document.getElementById('about')!
    return {
      text: section.innerText,
      emptyParagraphs: Array.from(section.querySelectorAll('p')).filter(
        p => !p.textContent?.trim()
      ).length,
      empties: Array.from(section.querySelectorAll('li, ul')).length,
    }
  })
  expect.soft(about.text).not.toMatch(/undefined|null/i)
  expect.soft(about.emptyParagraphs, 'empty <p> in About').toBe(0)
  expect.soft(about.empties, 'list boxes with no credential').toBe(0)
  // What is there is still there: the headline and the portrait.
  await expect(page.locator('#about h3')).toHaveText(
    'Here is a little background'
  )
  await expect(page.locator('#about [data-about-card] img')).toHaveCount(1)
})

// Step 15 of the redesign: the Skills section (D15, D16, D29; mk_d.py:261-280,
// :504-513). `full` has 29 skills in five categories; `empty` has four with no
// category and no picture, so the same section is read both ways.

type SkillDoc = { _type: 'skill'; Title: string; category?: string; image?: unknown }
const skillDocs = fullFixture.filter(doc => doc._type === 'skill') as unknown as SkillDoc[]
const emptySkillDocs = (
  JSON.parse(
    readFileSync(join(__dirname, 'fixtures', 'empty.json'), 'utf8')
  ) as Fixture
).filter(doc => doc._type === 'skill') as unknown as SkillDoc[]

/** D16's order: the five categories as the schema offers them. */
const CATEGORIES = ['UI/UX design', 'Frontend', 'Backend', 'AI', 'DevOps']
const groupsOf = (category: string) =>
  skillDocs.filter(skill => skill.category === category).map(s => s.Title)

const rowsOf = (page: Page) => page.locator('#skills ul[data-skill-list] > li')

/** Opens `/` and brings `#skills` to the top of the window. */
async function openSkills(page: Page, url = '/') {
  await open(page, url)
  await page.evaluate(() =>
    document.getElementById('skills')!.scrollIntoView({ block: 'start' })
  )
}

test('skills are a list', async ({ page }) => {
  await openSkills(page)
  const rows = rowsOf(page)
  await expect(rows).toHaveCount(5)

  const read = await rows.evaluateAll(els =>
    els.map(el => ({
      tag: el.tagName,
      parent: el.parentElement?.tagName,
      parentRole: el.parentElement?.getAttribute('role'),
      number: el.children[0]?.textContent?.trim(),
      name: el.children[1]?.textContent?.trim(),
      titles: el.children[2]?.textContent?.trim(),
      hover: el.classList.contains('surface-hover'),
    }))
  )
  // D16's order, one row each, the skills joined by commas in Sanity's order.
  expect(read.map(r => r.name)).toEqual(CATEGORIES)
  expect(read.map(r => r.titles)).toEqual(
    CATEGORIES.map(category => groupsOf(category).join(', '))
  )
  expect(read.map(r => r.number)).toEqual(['01', '02', '03', '04', '05'])
  for (const row of read) {
    expect(`${row.tag} in ${row.parent}`).toBe('LI in UL')
    expect(row.parentRole, 'the list keeps its role under list-style: none').toBe('list')
    expect(row.hover, 'every row is a hover surface').toBe(true)
  }
  expect(read.every(r => r.titles && r.titles.length > 0)).toBe(true)

  // The stack: one layer for each row, hidden from assistive technology, so the
  // names are read once, from the list.
  const stack = page.locator('#skills [data-skill-stack]')
  await expect(stack).toHaveCount(1)
  await expect(stack).toHaveAttribute('aria-hidden', 'true')
  const layers = await stack
    .locator('[data-skill-layer]')
    .evaluateAll(els =>
      els.map(el => ({
        layer: el.getAttribute('data-skill-layer'),
        text: el.textContent,
        top: el.querySelector('b')!.getBoundingClientRect().top,
      }))
    )
  // Bottom to top, the reverse of the list: the DOM goes from the last group to
  // the first, and the first group's face is the highest on the screen.
  expect(layers.map(l => l.layer)).toEqual(['4', '3', '2', '1', '0'])
  expect(layers.map(l => l.text)).toEqual(
    [...CATEGORIES]
      .reverse()
      .map(c => `${c}${String(groupsOf(c).length).padStart(2, '0')}`)
  )
  const tops = layers.map(l => l.top)
  expect(tops, 'each layer sits above the one before it').toEqual(
    [...tops].sort((a, b) => b - a)
  )

  // What assistive technology gets: a list of five, and no second copy of it.
  const tree = await page.locator('#skills').ariaSnapshot()
  expect(tree.match(/listitem/g)).toHaveLength(5)
  expect(tree).not.toContain('DevOps 04')
  expect(tree.split('DevOps').length - 1, 'DevOps is named once').toBe(1)
})

test('the stack sits beside the list from 900px and below it under', async ({
  page,
}, testInfo) => {
  await openSkills(page)
  const box = await page.evaluate(() => {
    const rect = (selector: string) => {
      const r = document.querySelector(selector)!.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    }
    return {
      list: rect('#skills [data-skill-list]'),
      stack: rect('#skills [data-skill-stack]'),
      width: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }
  })
  if (onProject(testInfo, 'phone')) {
    expect(box.stack.top, 'the stack is under the list').toBeGreaterThanOrEqual(
      box.list.bottom - 1
    )
  } else {
    expect(box.stack.left, 'the stack is right of the list').toBeGreaterThanOrEqual(
      box.list.right - 1
    )
    // `minmax(0,1fr)` and 23rem (368px): the stage is 364px.
    expect(Math.round(box.stack.right - box.stack.left)).toBeLessThanOrEqual(368)
  }
  expect(box.stack.left).toBeGreaterThanOrEqual(0)
  expect(box.stack.right).toBeLessThanOrEqual(box.width)
  expect(box.scrollWidth, 'no sideways scroll').toBeLessThanOrEqual(box.width)
})

test('a row lights its layer', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'both themes at one window')
  await openSkills(page)
  const lit = testInfo.project.name.endsWith('dark')
    ? 'rgb(228, 255, 0)'
    : 'rgb(158, 12, 36)'
  const faces = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('#skills [data-skill-layer]'))
        .sort(
          (a, b) =>
            Number(a.getAttribute('data-skill-layer')) -
            Number(b.getAttribute('data-skill-layer'))
        )
        .map(el => getComputedStyle(el.querySelector('b')!).backgroundColor)
    )
  const rows = rowsOf(page)
  const rest = await faces()
  expect(rest, 'nothing is lit at rest').not.toContain(lit)

  // Pointer: hovering row 2 lights layer 2 and no other (the rows are not
  // tab stops; the stack is decorative).
  await rows.nth(1).hover()
  await expect.poll(async () => (await faces())[1]).toBe(lit)
  const first = await faces()
  expect(first.filter((_, i) => i !== 1)).toEqual(
    rest.filter((_, i) => i !== 1)
  )

  // The same for row 4, and layer 2 goes back to rest.
  await rows.nth(3).hover()
  await expect.poll(async () => (await faces())[3]).toBe(lit)
  const hovered = await faces()
  expect(hovered.filter((_, i) => i !== 3)).toEqual(
    rest.filter((_, i) => i !== 3)
  )
})

/**
 * Tabs from a section's heading until the focus leaves the section, and
 * returns the tag of everything it stopped on. The rows of Skills and
 * Experience are decorative hover targets, so they are not among them (D16,
 * D29; found by the Step 24 audit).
 */
async function tabStopsIn(page: Page, id: string) {
  await page.evaluate(sectionId => {
    const heading = document.getElementById(`${sectionId}-heading`)!
    heading.setAttribute('tabindex', '-1')
    heading.focus()
  }, id)
  const stops: string[] = []
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab')
    const tag = await page.evaluate(sectionId => {
      const active = document.activeElement
      return active && document.getElementById(sectionId)?.contains(active)
        ? active.tagName
        : null
    }, id)
    if (tag === null) break
    stops.push(tag)
  }
  return stops
}

test('tabbing through skills and experience stops on no row', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  for (const id of ['skills', 'experience']) {
    await open(page, '/')
    await page.evaluate(sectionId => {
      document.getElementById(sectionId)!.scrollIntoView({ block: 'start' })
    }, id)
    // No row is focusable at all, tab stop or not.
    const rows = await page
      .locator(`#${id} li[tabindex]`)
      .count()
    expect(rows, `#${id} has no li with a tabindex`).toBe(0)
    // And what Tab does reach is a real link or button, never a row.
    const stops = await tabStopsIn(page, id)
    expect(stops, `#${id} stops`).not.toContain('LI')
    for (const tag of stops) {
      expect(['A', 'BUTTON'], `#${id} stops on ${tag}`).toContain(tag)
    }
  }
})

test('the lift stops under reduced motion and when paused', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openSkills(page)
  const state = () =>
    page.evaluate(() => {
      const layer = document.querySelector('#skills [data-skill-layer]')!
      const [animation] = layer.getAnimations()
      return {
        name: getComputedStyle(layer).animationName,
        play: animation?.playState ?? 'none',
        transform: getComputedStyle(layer).transform,
      }
    })

  const moving = await state()
  expect(moving.name).toBe('skill-lift')
  expect(moving.play).toBe('running')

  await pauseSwitch(page).click()
  await expect.poll(async () => (await state()).play).toBe('paused')
  await pauseSwitch(page).click()
  await expect.poll(async () => (await state()).play).toBe('running')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => (await state()).name).toBe('none')
  // Stopped does not mean flat: the layers stay apart, a matrix with a z lift.
  expect((await state()).transform).not.toBe('none')
})

test('skills are not clipped on a phone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phones only')
  await openSkills(page)
  const m = await page.evaluate(() => {
    const section = document.getElementById('skills')!
    const body = section.querySelector('header + div')!
    return {
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      sectionHeight: section.getBoundingClientRect().height,
      innerHeight: window.innerHeight,
    }
  })
  expect(
    m.scrollHeight,
    `body ${m.scrollHeight} against box ${m.clientHeight}`
  ).toBeLessThanOrEqual(m.clientHeight + 1)
  // The stacked list and stack are taller than the window, so the section grew.
  expect(m.sectionHeight).toBeGreaterThan(m.innerHeight)
})

test('an empty skills section is one row and no stack', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openSkills(page, `${EMPTY}/`)

  // Soft, so one run names every part that is wrong.
  await expect.soft(rowsOf(page)).toHaveCount(1)
  await expect.soft(rowsOf(page).first()).toContainText('More tools')
  await expect
    .soft(rowsOf(page).first())
    .toContainText(emptySkillDocs.map(s => s.Title).join(', '))
  await expect.soft(page.locator('#skills [data-skill-stack]')).toHaveCount(0)
  await expect.soft(page.locator('#skills [data-skill-layer]')).toHaveCount(0)
  await expect.soft(page.locator('#skills [data-skill-row]')).toHaveCount(0)
  const read = await page.evaluate(() => {
    const section = document.getElementById('skills')!
    const list = section.querySelector('[data-skill-list]')!
    return {
      text: section.innerText,
      columns: getComputedStyle(
        section.querySelector('[data-skills]')!
      ).gridTemplateColumns.split(' ').length,
      listWidth: list.getBoundingClientRect().width,
      bodyWidth: section.querySelector('[data-skills]')!.getBoundingClientRect().width,
    }
  })
  expect.soft(read.text).not.toMatch(/undefined|null/i)
  expect.soft(read.columns, 'the list takes the whole width').toBe(1)
  expect.soft(read.listWidth).toBeGreaterThanOrEqual(read.bodyWidth - 1)
  // The headline is still there.
  await expect(page.locator('#skills h3')).toHaveText(
    'Full-stack, from the pixels down.'
  )
})

test('the band draws a name for a skill with no picture', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')

  // `full`: ten skills have a picture and nineteen do not. One track, 29 items.
  await open(page)
  const full = await page.evaluate(() => {
    const track = document.querySelector('[data-tool-band] .tool-band__track')!
    return Array.from(track.querySelectorAll('.tool-band__item')).map(item => {
      const tile = item.querySelector('.tool-band__tile')!
      return {
        pictures: tile.querySelectorAll('img').length,
        tile: tile.textContent?.trim(),
        label: item.textContent?.trim(),
      }
    })
  })
  expect(full).toHaveLength(skillDocs.length)
  skillDocs.forEach((skill, index) => {
    const item = full[index]
    if (skill.image) {
      expect(item.pictures, `${skill.Title} has its picture`).toBe(1)
      expect(item.tile, `${skill.Title}: no name in the tile`).toBe('')
    } else {
      expect(item.pictures, `${skill.Title} has no picture`).toBe(0)
      expect(item.tile, `${skill.Title}: its name is in the tile`).toBe(
        skill.Title
      )
    }
  })

  // `empty`: none has a picture, so every tile is a name and the band still
  // renders (four skills, repeated to fill a track).
  await open(page, `${EMPTY}/`)
  const empty = await page.evaluate(() => {
    const band = document.querySelector('[data-tool-band]')
    const track = band?.querySelector('.tool-band__track')
    return {
      band: band !== null,
      images: band?.querySelectorAll('img').length ?? -1,
      tiles: Array.from(track?.querySelectorAll('.tool-band__tile') ?? []).map(
        tile => tile.textContent?.trim()
      ),
      tileHeights: Array.from(
        track?.querySelectorAll('.tool-band__tile') ?? []
      ).map(tile => (tile as HTMLElement).offsetHeight),
    }
  })
  expect(empty.band).toBe(true)
  expect(empty.images).toBe(0)
  const names = emptySkillDocs.map(skill => skill.Title)
  expect(empty.tiles.length).toBeGreaterThanOrEqual(24)
  expect(empty.tiles.map((_, i) => empty.tiles[i])).toEqual(
    empty.tiles.map((_, i) => names[i % names.length])
  )
  expect(new Set(empty.tileHeights), 'a name tile is as tall as a picture tile').toEqual(
    new Set([52])
  )
})

// Step 16 of the redesign: the project carousel (D17, D25, D29; mk_d.py:224-228,
// :519-527, :602-605). `full` has three projects, the first featured; `empty`
// has one with no picture. The rail's own keys, buttons and dots are untouched:
// what is tested here is that the three agree on the current slide, and what
// the carousel does with it.

type ProjectDoc = {
  _type: 'project'
  Title: string
  slug: { current: string }
  summary: string
  featured?: boolean
  kind?: string
  role?: string
  order?: number
  _createdAt: string
  technologies?: unknown[]
}
/**
 * The order `getProjects` returns, less the practice builds the carousel leaves
 * out: `order` first, then featured, then newest created.
 */
const projectDocs = (
  fullFixture.filter(doc => doc._type === 'project') as unknown as ProjectDoc[]
)
  .filter(doc => doc.kind !== 'practice')
  .sort(
    (a, b) =>
      (a.order ?? 999) - (b.order ?? 999) ||
      Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
      b._createdAt.localeCompare(a._createdAt)
  )

const rail = (page: Page) => page.locator('#projects [data-project-rail]')
const slides = (page: Page) => page.locator('#projects [data-slide]')
const dots = (page: Page) =>
  page.locator('#projects button').filter({ hasText: /^Go to project/ })
const prevButton = (page: Page) =>
  page.getByRole('button', { name: 'Previous project' })
const nextButton = (page: Page) =>
  page.getByRole('button', { name: 'Next project' })

/** Opens `/` and brings `#projects` to the top of the window. */
async function openProjects(page: Page, url = '/') {
  await open(page, url)
  await page.evaluate(() =>
    document.getElementById('projects')!.scrollIntoView({ block: 'start' })
  )
}

/** Every slide's `data-offset`, in order. */
const offsets = (page: Page) =>
  slides(page).evaluateAll(els =>
    els.map(el => Number(el.getAttribute('data-offset')))
  )

/** The slide each of the three controls says is current: all should agree. */
const currentOf = (page: Page) =>
  page.evaluate(() => {
    const all = Array.from(
      document.querySelectorAll('#projects [data-slide]')
    )
    const dotButtons = Array.from(
      document.querySelectorAll('#projects button')
    ).filter(b => /^Go to project/.test(b.textContent ?? ''))
    return {
      byOffset: all.findIndex(el => el.getAttribute('data-offset') === '0'),
      byDot: dotButtons.findIndex(
        b => b.getAttribute('aria-current') === 'true'
      ),
      byScroll: (() => {
        const r = document.querySelector('#projects [data-project-rail]')!
        const first = r.children[0] as HTMLElement
        const second = r.children[1] as HTMLElement | undefined
        const pitch = second ? second.offsetLeft - first.offsetLeft : r.clientWidth
        return Math.round(r.scrollLeft / pitch)
      })(),
    }
  })

async function expectCurrent(page: Page, index: number) {
  await expect
    .poll(() => currentOf(page), { message: `current slide is ${index + 1}` })
    .toEqual({ byOffset: index, byDot: index, byScroll: index })
}

test('one card per step', async ({ page }) => {
  // Three ways to move, each from a fresh page, each to slide 2.
  await openProjects(page)
  await expectCurrent(page, 0)
  expect(await offsets(page)).toEqual([0, 1, 2])

  // The key, with the rail focused.
  await rail(page).focus()
  await page.keyboard.press('ArrowRight')
  await expectCurrent(page, 1)
  expect(await offsets(page)).toEqual([-1, 0, 1])
  await page.keyboard.press('ArrowRight')
  await expectCurrent(page, 2)
  expect(await offsets(page)).toEqual([-2, -1, 0])
  await page.keyboard.press('ArrowLeft')
  await expectCurrent(page, 1)

  // The next button.
  await openProjects(page)
  await nextButton(page).click()
  await expectCurrent(page, 1)
  expect(await offsets(page)).toEqual([-1, 0, 1])

  // The second dot.
  await openProjects(page)
  await dots(page).nth(1).click()
  await expectCurrent(page, 1)
  expect(await offsets(page)).toEqual([-1, 0, 1])
  // And the third, from the second: the dots jump, they do not only step.
  await dots(page).nth(2).click()
  await expectCurrent(page, 2)
})

test('ends are disabled', async ({ page }) => {
  await openProjects(page)
  await expect(prevButton(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(nextButton(page)).toHaveAttribute('aria-disabled', 'false')
  // A press on the disabled one does nothing. `dispatchEvent`, not a forced
  // click: a pointer click needs the button inside the window at the instant it
  // lands, and under eight workers the page's scroll snap can still be settling,
  // which failed this on one project in about three runs. The handler is the same.
  await prevButton(page).dispatchEvent('click')
  await page.waitForTimeout(400)
  await expectCurrent(page, 0)

  await rail(page).focus()
  await page.keyboard.press('End')
  await expectCurrent(page, 2)
  await expect(nextButton(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(prevButton(page)).toHaveAttribute('aria-disabled', 'false')
  await nextButton(page).dispatchEvent('click')
  await page.waitForTimeout(400)
  await expectCurrent(page, 2)

  await rail(page).focus()
  await page.keyboard.press('Home')
  await expectCurrent(page, 0)
})

test('the carousel never moves by itself', async ({ page }) => {
  await openProjects(page)
  const snapshot = () =>
    page.evaluate(() => ({
      scrollLeft: document.querySelector('#projects [data-project-rail]')!
        .scrollLeft,
      transforms: Array.from(
        document.querySelectorAll('#projects [data-slide]')
      ).map(el => getComputedStyle(el).transform),
      offsets: Array.from(
        document.querySelectorAll('#projects [data-slide]')
      ).map(el => el.getAttribute('data-offset')),
    }))
  const before = await snapshot()
  // The design's orbit turns every 12 seconds; four seconds is far past any
  // transition and a third of the way through its loop.
  await page.waitForTimeout(4000)
  expect(await snapshot()).toEqual(before)
  // No animation or transition of any kind is running on a slide.
  expect(
    await page.evaluate(
      () =>
        document
          .querySelector('#projects [data-project-rail]')!
          .getAnimations({ subtree: true }).length
    )
  ).toBe(0)
})

test('cards open their project', async ({ page }) => {
  await openProjects(page)
  const cards = page.locator('#projects [data-slide-card]')
  await expect(cards).toHaveCount(projectDocs.length)

  for (const [i, doc] of projectDocs.entries()) {
    const card = cards.nth(i)
    // D17: the card names a project, so it opens that project.
    await expect(card.locator('h3 a'), doc.Title).toHaveAttribute(
      'href',
      `/projects/${doc.slug.current}`
    )
    await expect(card.locator('h3'), 'the title').toHaveText(doc.Title)
    // "0n / NN", then the kind of work and the role, the summary, and up to
    // four technologies as chips.
    await expect(card.locator('p').first()).toHaveText(
      new RegExp(`^0${i + 1} / 0${projectDocs.length}( · .+)?$`)
    )
    await expect(card, 'the summary').toContainText(doc.summary)
    const chips = card.locator('ul > li')
    expect(await chips.count(), `${doc.Title} chips`).toBe(
      Math.min(4, doc.technologies?.length ?? 0)
    )
    // `.surface .surface-hover`, and the picture stays in colour.
    await expect(card).toHaveClass(/\bsurface\b/)
    await expect(card).toHaveClass(/\bsurface-hover\b/)
    await expect(card.locator('img')).not.toHaveClass(/\bplate-img\b/)
  }

  // Both ways out of the carousel go to the projects page (D17).
  await expect(page.locator('#projects [data-all-projects]')).toHaveAttribute(
    'href',
    '/projects'
  )
  await expect(page.locator('#projects [data-see-all]')).toHaveAttribute(
    'href',
    '/projects'
  )
  await expect(page.locator('#projects [data-see-all]')).toHaveText(
    'See all projects'
  )
  await expect(page.locator('#projects [data-see-all]')).toHaveClass(/\bbtn\b/)
})

test('a click anywhere on the current card opens its project', async ({
  page,
}) => {
  await openProjects(page)
  const card = page.locator('#projects [data-slide-card]').first()
  // Under load the 3D card can still be settling after the section scrolls in;
  // wait until its box holds still across two reads before aiming at it.
  let last = ''
  await expect
    .poll(async () => {
      const b = await card.boundingBox()
      const now = b ? [b.x, b.y, b.width, b.height].map(Math.round).join(',') : ''
      const still = now !== '' && now === last
      last = now
      return still
    }, { timeout: 15_000, intervals: [150] })
    .toBe(true)
  const box = (await card.boundingBox())!
  // The right edge, halfway down: the summary's side, not the title. `click`
  // with a position waits for the page to stop moving first; a mouse click at
  // coordinates measured a moment earlier does not.
  await card.click({ position: { x: box.width - 12, y: box.height / 2 } })
  await expect(page).toHaveURL(new RegExp(`/projects/${projectDocs[0].slug.current}$`), {
    timeout: 15_000,
  })
})

/**
 * A real pointer press in the middle of slide `n`'s card, as a visitor makes it.
 *
 * Not `locator.click()`: that scrolls the target into view first, and on a rail
 * that moves the carousel itself and makes the card current before the click
 * lands, which is exactly what the test is about. The card's box is read once
 * it has held still across two reads (the 3D card can still be settling), then
 * the mouse is pressed at its centre.
 */
async function pressCard(page: Page, n: number) {
  const card = slides(page).nth(n).locator('[data-slide-card]')
  let last = ''
  await expect
    .poll(
      async () => {
        const b = await card.boundingBox()
        const now = b ? [b.x, b.y, b.width, b.height].map(Math.round).join(',') : ''
        const still = now !== '' && now === last
        last = now
        return still
      },
      { timeout: 15_000, intervals: [150] }
    )
    .toBe(true)
  const box = (await card.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

test('clicking a side card brings it to the middle', async ({
  page,
}, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop', 'wide', 'laptop'),
    'the side cards are only in view from 900px wide'
  )
  // Four settled moves and a navigation: under a loaded full run that can take
  // longer than the default, which is what failed once (it passes alone).
  test.setTimeout(90_000)
  await openProjects(page)
  await expectCurrent(page, 0)
  const url = page.url()

  // The card on the right is one place from the middle; a pointer click moves
  // the carousel to it and does not open its project.
  await pressCard(page, 1)
  await expectCurrent(page, 1)
  expect(await offsets(page)).toEqual([-1, 0, 1])
  await expect(dots(page).nth(1)).toHaveAttribute('aria-current', 'true')
  expect(page.url(), 'a side card does not navigate').toBe(url)

  // And back: the card on the left, now one place the other way.
  await pressCard(page, 0)
  await expectCurrent(page, 0)
  expect(page.url()).toBe(url)

  // With the Pause motion switch on there is no transition and the move is
  // instant, and it is still made.
  await page.evaluate(() => document.documentElement.classList.add('motion-paused'))
  await pressCard(page, 1)
  await expectCurrent(page, 1)
  expect(page.url()).toBe(url)

  // The current card still opens its project.
  await pressCard(page, 1)
  await expect(page).toHaveURL(
    new RegExp(`/projects/${projectDocs[1].slug.current}$`),
    { timeout: 15_000 }
  )
})

/** Every case: where the carousel starts, which card is pressed, which way it travels. */
const travelCases = [
  { name: 'the card on the right', from: 1, press: 2, travels: 'left' },
  { name: 'the card on the left', from: 1, press: 0, travels: 'right' },
  { name: 'the second card from the first (nothing on its left)', from: 0, press: 1, travels: 'left' },
  { name: 'the second card from the last (nothing on its right)', from: 2, press: 1, travels: 'right' },
] as const

for (const c of travelCases) {
  test(`pressing ${c.name} slides it straight to the middle`, async ({
    page,
  }, testInfo) => {
    test.skip(
      !onProject(testInfo, 'desktop', 'wide', 'laptop'),
      'the side cards are only in view from 900px wide'
    )
    expect(projectDocs.length, 'the fixture has three projects').toBe(3)
    await openProjects(page)

    // Start with card `from` current, by an instant scroll, and let it settle.
    await page.evaluate(from => {
      const r = document.querySelector('#projects [data-project-rail]')!
      const first = r.children[0] as HTMLElement
      const second = r.children[1] as HTMLElement
      r.scrollTo({ left: (second.offsetLeft - first.offsetLeft) * from, behavior: 'instant' })
    }, c.from)
    await expectCurrent(page, c.from)

    // The card's middle, not its left edge: a card turning flat widens as it
    // goes, which moves its edge on its own account.
    const cardX = (n: number) =>
      slides(page).nth(n).locator('[data-slide-card]').evaluate(el => {
        const b = el.getBoundingClientRect()
        return b.x + b.width / 2
      })
    // Wait until the current card holds still, and take its place as "the middle".
    let last = Number.NaN
    await expect
      .poll(async () => {
        const x = await cardX(c.from)
        const still = x === last
        last = x
        return still
      }, { timeout: 15_000, intervals: [150] })
      .toBe(true)
    const middle = await cardX(c.from)
    const start = await cardX(c.press)
    expect(
      c.travels === 'left' ? start - middle : middle - start,
      'the pressed card starts on its own side of the middle'
    ).toBeGreaterThan(100)

    // Sample the pressed card every frame from before the press until it rests.
    await page.evaluate(n => {
      const slide = document.querySelectorAll('#projects [data-slide]')[n]
      const card = slide.querySelector('[data-slide-card]')!
      const w = window as unknown as { __samples: { x: number; b: number }[]; __run: boolean }
      w.__samples = []
      w.__run = true
      const tick = () => {
        const b = /brightness\(([\d.]+)\)/.exec(getComputedStyle(slide).filter)
        const r = card.getBoundingClientRect()
        w.__samples.push({ x: r.x + r.width / 2, b: b ? Number(b[1]) : 1 })
        if (w.__run) requestAnimationFrame(tick)
      }
      tick()
    }, c.press)
    await pressCard(page, c.press)
    await expectCurrent(page, c.press)
    // At rest: the last ten frames are the same.
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const s = (window as unknown as { __samples: { x: number }[] }).__samples
            const tail = s.slice(-10).map(p => Math.round(p.x))
            return s.length > 10 && new Set(tail).size === 1
          }),
        { timeout: 15_000 }
      )
      .toBe(true)
    const samples = await page.evaluate(() => {
      const w = window as unknown as { __samples: { x: number; b: number }[]; __run: boolean }
      w.__run = false
      return w.__samples
    })

    // Which way it goes: toward the middle and never past it, with no step
    // backwards (a pixel of slack for rounding).
    const sign = c.travels === 'left' ? -1 : 1
    const xs = samples.map(p => p.x)
    for (let i = 1; i < xs.length; i += 1) {
      expect(
        sign * (xs[i] - xs[i - 1]),
        `frame ${i}: x ${xs[i - 1].toFixed(1)} -> ${xs[i].toFixed(1)} should go ${c.travels}`
      ).toBeGreaterThanOrEqual(-1)
    }
    const beyond = c.travels === 'left' ? middle - Math.min(...xs) : Math.max(...xs) - middle
    expect(beyond, `overshoot past the middle (${middle})`).toBeLessThanOrEqual(1)
    expect(Math.abs(xs[xs.length - 1] - middle), 'comes to rest in the middle').toBeLessThanOrEqual(1.5)
    // It is a slide, not a jump: it is seen part of the way there (one frame
    // is enough; a loaded machine drops frames).
    expect(
      xs.filter(x => Math.abs(x - middle) > 20 && Math.abs(x - start) > 20).length,
      'frames between the two places'
    ).toBeGreaterThanOrEqual(1)

    // The dimming eases to full in step: it only ever brightens, ending at 1.
    const bs = samples.map(p => p.b)
    for (let i = 1; i < bs.length; i += 1) {
      expect(bs[i], `frame ${i}: brightness ${bs[i - 1]} -> ${bs[i]}`).toBeGreaterThanOrEqual(
        bs[i - 1] - 0.005
      )
    }
    expect(bs[bs.length - 1]).toBe(1)
    expect(bs[0]).toBeLessThan(1)
  })
}

test('a side card still opens from the keyboard', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop', 'wide', 'laptop'),
    'the side cards are only in view from 900px wide'
  )
  await openProjects(page)
  await expectCurrent(page, 0)
  // Focus the second card's link and press Enter: a keyboard activation has no
  // pointer, so it is left alone and goes to the project it names.
  const link = slides(page).nth(1).locator('[data-slide-card] h3 a')
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(
    new RegExp(`/projects/${projectDocs[1].slug.current}$`),
    { timeout: 15_000 }
  )
})

test('the carousel is a labelled carousel of numbered slides', async ({
  page,
}) => {
  await openProjects(page)
  await expect(rail(page)).toHaveAttribute('role', 'group')
  await expect(rail(page)).toHaveAttribute('aria-roledescription', 'carousel')
  await expect(rail(page)).toHaveAttribute('aria-label', 'Projects')
  const all = slides(page)
  for (let i = 0; i < projectDocs.length; i++) {
    await expect(all.nth(i)).toHaveAttribute('role', 'group')
    await expect(all.nth(i)).toHaveAttribute('aria-roledescription', 'slide')
    await expect(all.nth(i)).toHaveAttribute(
      'aria-label',
      `${i + 1} of ${projectDocs.length}`
    )
  }
  // The key instructions are described by, not part of, the name; the rail is
  // a tab stop.
  await expect(rail(page)).toHaveAttribute('tabindex', '0')
  const describedBy = await rail(page).getAttribute('aria-describedby')
  await expect(page.locator(`#${describedBy}`)).toContainText('arrow keys')
  // One dot per project, named, the current one `aria-current`.
  await expect(dots(page)).toHaveCount(projectDocs.length)
  await expect(dots(page).first()).toHaveAttribute('aria-current', 'true')
  await expect(dots(page).first()).toContainText('Go to project 1 of 3')
})

test('the neighbours turn, step back and dim', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop', 'wide', 'laptop'),
    'the neighbours are only in view from 900px wide'
  )
  await openProjects(page)
  // Let the first transition settle before measuring.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getAnimations().filter(a => a instanceof CSSTransition)
            .length
      )
    )
    .toBe(0)
  const m = await page.evaluate(() => {
    const read = (el: Element) => {
      const card = el.querySelector('[data-slide-card]')!.getBoundingClientRect()
      const style = getComputedStyle(el)
      return {
        offset: el.getAttribute('data-offset'),
        centre: card.left + card.width / 2,
        width: card.width,
        transform: style.transform,
        filter: style.filter,
        visibility: style.visibility,
      }
    }
    return {
      innerWidth: window.innerWidth,
      slides: Array.from(
        document.querySelectorAll('#projects [data-slide]')
      ).map(read),
    }
  })
  const [current, next, far] = m.slides
  // Flat and full size at the middle of the window.
  expect(Math.abs(current.centre - m.innerWidth / 2)).toBeLessThan(2)
  // Not dimmed: every filter function at its neutral value.
  expect(current.filter).toMatch(/^(none|brightness\(1\) saturate\(1\) opacity\(1\))$/)
  expect(current.visibility).toBe('visible')
  // The neighbour is turned (a 3D matrix), narrower, dimmed, to the right of
  // the current one and wholly inside the window.
  expect(next.transform).toMatch(/^matrix3d/)
  expect(next.width).toBeLessThan(current.width * 0.9)
  expect(next.filter).not.toBe('none')
  expect(next.centre).toBeGreaterThan(current.centre + current.width * 0.7)
  expect(next.centre + next.width / 2).toBeLessThanOrEqual(m.innerWidth)
  expect(next.visibility).toBe('visible')
  // Two places away waits out of sight.
  expect(far.visibility).toBe('hidden')
})

test.describe('under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('no slide has a transform, and a slide still changes', async ({
    page,
  }) => {
    await openProjects(page)
    const flat = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('#projects [data-slide]')).map(
          el => {
            const style = getComputedStyle(el)
            return { transform: style.transform, filter: style.filter }
          }
        )
      )
    expect(await flat()).toEqual(
      projectDocs.map(() => ({ transform: 'none', filter: 'none' }))
    )

    await nextButton(page).click()
    await expectCurrent(page, 1)
    expect(await flat()).toEqual(
      projectDocs.map(() => ({ transform: 'none', filter: 'none' }))
    )
    // And no transition is running on a slide (the buttons beside the rail
    // have their own hover transitions, which are not the carousel's).
    expect(
      await page.evaluate(
        () =>
          document
            .querySelector('#projects [data-project-rail]')!
            .getAnimations({ subtree: true })
            .filter(a => a instanceof CSSTransition).length
      )
    ).toBe(0)
    await rail(page).focus()
    await page.keyboard.press('ArrowRight')
    await expectCurrent(page, 2)
  })
})

test('paused motion keeps the look and moves at once', async ({ page }) => {
  await openProjects(page)
  // No transition ever runs on a slide: its tilt follows the scroll, it is not
  // on a clock of its own (see "The project carousel" in globals.css).
  const durations = () =>
    page.evaluate(() =>
      getComputedStyle(
        document.querySelector('#projects [data-slide]')!
      ).transitionDuration
    )
  expect(await durations()).toBe('0s')

  await pauseSwitch(page).click()
  expect(await durations()).toBe('0s')
  await nextButton(page).click()
  await expectCurrent(page, 1)
  // Settled at once: slide 2 carries the current slide's transform, and nothing
  // is being animated.
  const state = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('#projects [data-slide]'))
    return {
      // The slides' own: the rest of the page has hover transitions too.
      transitions: document
        .querySelector('#projects [data-project-rail]')!
        .getAnimations({ subtree: true })
        .filter(a => a instanceof CSSTransition).length,
      current: getComputedStyle(all[1]).transform,
      previous: getComputedStyle(all[0]).transform,
    }
  })
  expect(state.transitions).toBe(0)
  expect(state.current).not.toBe(state.previous)
  expect(state.previous).toMatch(/^matrix3d/)
})

test('projects are not clipped on a phone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phones only')
  await openProjects(page)
  const m = await page.evaluate(() => {
    const section = document.getElementById('projects')!
    const body = section.querySelector('header + div')!
    const button = section.querySelector('[data-see-all]')!.getBoundingClientRect()
    const bodyBox = body.getBoundingClientRect()
    return {
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      buttonBottom: button.bottom,
      bodyBottom: bodyBox.bottom,
    }
  })
  expect(
    m.scrollHeight,
    `body ${m.scrollHeight} against box ${m.clientHeight}`
  ).toBeLessThanOrEqual(m.clientHeight + 1)
  expect(m.buttonBottom).toBeLessThanOrEqual(m.bodyBottom + 1)
})

test('one project is a card with nothing to drive', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openProjects(page, `${EMPTY}/`)
  await expect(slides(page)).toHaveCount(1)
  // No carousel look: no slide has a transform or a filter.
  await expect(rail(page)).not.toHaveAttribute('data-carousel', /.*/)
  const style = await page.evaluate(() => {
    const el = document.querySelector('#projects [data-slide]')!
    const s = getComputedStyle(el)
    return { transform: s.transform, filter: s.filter, offset: el.getAttribute('data-offset') }
  })
  expect(style).toEqual({ transform: 'none', filter: 'none', offset: '0' })
  // Both side buttons are drawn and inert; there is no dot, no tab stop on the
  // rail and no instruction for keys that do nothing.
  await expect(prevButton(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(nextButton(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(dots(page)).toHaveCount(0)
  await expect(rail(page)).not.toHaveAttribute('tabindex', /.*/)
  await expect(rail(page)).not.toHaveAttribute('aria-describedby', /.*/)
  // The card still names its project and opens it, with no picture and no chips.
  const card = page.locator('#projects [data-slide-card]')
  await expect(card.locator('h3 a')).toHaveAttribute(
    'href',
    '/projects/sample-project'
  )
  await expect(card.locator('img')).toHaveCount(0)
  await expect(card.locator('ul')).toHaveCount(0)
  await expect(card).toContainText('01 / 01')
  // The two ways out are still there.
  await expect(page.locator('#projects [data-see-all]')).toHaveAttribute(
    'href',
    '/projects'
  )
})

// Step 17 of the redesign: the experience rows (D12, D14, D29, D31, D36;
// mk_d.py:279-294, :534-538, :611-615). `full` has five jobs, the first current,
// with summaries, places, three industries, an intro and a résumé; `empty` has
// two jobs with nothing but a title, a company and one point.

type JobDoc = {
  _type: 'experience'
  jobTitle: string
  company: string
  isCurrentlyWorkingHere?: boolean
  dateStarted: string
  summary?: string
  location?: string
  workMode?: string
  points?: string[]
}
const sortJobs = (docs: JobDoc[]) =>
  docs.sort(
    (a, b) =>
      Number(Boolean(b.isCurrentlyWorkingHere)) -
        Number(Boolean(a.isCurrentlyWorkingHere)) ||
      b.dateStarted.localeCompare(a.dateStarted)
  )
/** Current first, then newest started: the order `getExperience` returns. */
const jobDocs = sortJobs(
  fullFixture.filter(doc => doc._type === 'experience') as unknown as JobDoc[]
)
const emptyJobDocs = sortJobs(
  (
    JSON.parse(
      readFileSync(join(__dirname, 'fixtures', 'empty.json'), 'utf8')
    ) as Fixture
  ).filter(doc => doc._type === 'experience') as unknown as JobDoc[]
)

const jobRows = (page: Page) => page.locator('#experience [data-job-row]')
const climbBars = (page: Page) => page.locator('#experience [data-climb-bar]')

/** Opens `/` and brings `#experience` to the top of the window. */
async function openExperience(page: Page, url = '/') {
  await open(page, url)
  await page.evaluate(() =>
    document.getElementById('experience')!.scrollIntoView({ block: 'start' })
  )
}

test('current job first', async ({ page }) => {
  await openExperience(page)
  await expect(jobRows(page)).toHaveCount(jobDocs.length)
  expect(jobDocs[0].isCurrentlyWorkingHere).toBe(true)

  // Row 1 carries the tag and reads "Full Stack Engineer"; no other row has one.
  const first = jobRows(page).first()
  await expect(first.locator('[data-job-now]')).toHaveText('Now')
  await expect(first.locator('h3')).toContainText('Full Stack Engineer')
  await expect(first).toContainText('01')
  await expect(page.locator('#experience [data-job-now]')).toHaveCount(1)

  // Then newest first: the titles run in the fixture's order.
  const titles = await jobRows(page)
    .locator('h3')
    .evaluateAll(els =>
      els.map(el => el.firstChild?.textContent?.trim() ?? '')
    )
  expect(titles).toEqual(jobDocs.map(job => job.jobTitle))
  const numbers = await jobRows(page).evaluateAll(els =>
    els.map(el => el.firstElementChild?.textContent)
  )
  expect(numbers).toEqual(['01', '02', '03', '04', '05'])
})

test('place lines', async ({ page }) => {
  await openExperience(page)
  // Row 2, spelled out.
  await expect(jobRows(page).nth(1).locator('[data-job-place]')).toHaveText(
    'E&M Technology House Ltd · Kampala · Hybrid'
  )
  // Every row is `company · location · workMode`, an empty part and its
  // separator left out: the fixture has jobs with a mode and no place.
  const places = await jobRows(page)
    .locator('[data-job-place]')
    .allTextContents()
  expect(places).toEqual(
    jobDocs.map(job =>
      [job.company, job.location, job.workMode].filter(Boolean).join(' · ')
    )
  )
  expect(
    places.filter(place => /^·|·$|·\s*·/.test(place)),
    'a dangling separator'
  ).toEqual([])
  expect(places).toContain('Supacom Technologies · Hybrid')
  // The summary is the row's third part.
  const summaries = await jobRows(page)
    .locator('[data-job-summary]')
    .allTextContents()
  expect(summaries).toEqual(jobDocs.map(job => job.summary))
})

test('standfirst counts jobs', async ({ page }) => {
  await openExperience(page)
  await expect(page.locator('#experience header p')).toHaveText(
    'Five roles, most recent first'
  )
  await open(page, `${EMPTY}/`)
  await expect(page.locator('#experience header p')).toHaveText(
    'Two roles, most recent first'
  )
})

test('experience has no dates and nothing to open', async ({ page }) => {
  for (const url of ['/', `${EMPTY}/`]) {
    await openExperience(page, url)
    // Every text node, one space between: `textContent` runs neighbouring
    // elements together ("2026Full"), and a year glued to a word has no ``.
    const text = await page.locator('#experience').evaluate(root => {
      const nodes: string[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode())
        if (n.parentElement?.tagName !== 'STYLE') nodes.push(n.textContent ?? '')
      return nodes.join(' ')
    })
    expect(text, `${url}: a year in #experience`).not.toMatch(
      /\b(19|20)\d{2}\b/
    )
    expect(text).not.toMatch(
      /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{4}\b|\bPresent\b/
    )
    await expect(page.locator('#experience time')).toHaveCount(0)
    await expect(page.locator('#experience [aria-expanded]')).toHaveCount(0)
    await expect(page.locator('#experience details')).toHaveCount(0)
    await expect(page.locator('#experience button')).toHaveCount(0)
  }
})

test('industries, the intro and the résumé', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openExperience(page)
  const doc = fullFixture.find(d => d._type === 'pageInfo') as unknown as {
    experienceIntro: string
    industries: Array<{ label: string; line: string; icon: string }>
  }
  await expect(page.locator('#experience [data-experience-intro]')).toHaveText(
    doc.experienceIntro
  )
  await expect(page.locator('#experience h3').first()).toHaveText(
    'Where I’ve worked'
  )
  const cards = page.locator('#experience [data-industry]')
  await expect(cards).toHaveCount(3)
  for (const [i, industry] of doc.industries.entries()) {
    await expect(cards.nth(i)).toContainText(industry.label)
    await expect(cards.nth(i)).toContainText(industry.line)
    await expect(cards.nth(i)).toHaveClass(/surface-hover/)
    await expect(cards.nth(i).locator('svg')).toHaveCount(1)
  }
  // The three icons are three different drawings.
  const drawings = await cards.evaluateAll(els =>
    els.map(el => el.querySelector('svg')!.innerHTML)
  )
  expect(new Set(drawings).size).toBe(3)
  // The résumé button is the section's one action, and goes to the file.
  const resume = page.locator('#experience header a.btn-crane')
  await expect(resume).toHaveCount(1)
  await expect(resume).toHaveText('Download résumé')
  await expect(resume).toHaveAttribute('href', `${resumeAsset.url}?dl=`)
})

test('the climb has a bar for each job', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  for (const [url, count] of [
    ['/', jobDocs.length],
    [`${EMPTY}/`, emptyJobDocs.length],
  ] as const) {
    await openExperience(page, url)
    const climb = page.locator('#experience [data-climb]')
    await expect(climb).toHaveAttribute('role', 'img')
    await expect(climb).toHaveAccessibleName(
      /^A ball climbs (five|two) rising bars, one for each role, up to the most recent one$/
    )
    await expect(climbBars(page)).toHaveCount(count)
    // Left to right: the oldest and shortest first, the newest and tallest last.
    const bars = await climbBars(page).evaluateAll(els =>
      els.map(el => ({
        row: Number(el.getAttribute('data-climb-bar')),
        text: el.textContent,
        height: el.getBoundingClientRect().height,
        left: el.getBoundingClientRect().left,
      }))
    )
    expect(bars.map(bar => bar.row)).toEqual(
      Array.from({ length: count }, (_, i) => count - 1 - i)
    )
    for (let i = 1; i < bars.length; i++) {
      expect(bars[i].left).toBeGreaterThan(bars[i - 1].left)
      expect(bars[i].height).toBeGreaterThan(bars[i - 1].height)
    }
    // "Now" is on the current job's bar, the last, and only there.
    const labelled = bars.filter(bar => /Now/.test(bar.text ?? ''))
    if (url === '/') {
      expect(labelled.map(bar => bar.row)).toEqual([0])
      expect(bars.at(-1)?.text).toContain('Now')
    } else {
      expect(labelled).toEqual([])
    }
  }
})

/** The ball's and the last bar's boxes: the ball rests on the last bar. */
const ballAndLastBar = (page: Page) =>
  page.evaluate(() => {
    const ball = document
      .querySelector('#experience [data-climb-lift] b')!
      .getBoundingClientRect()
    const bars = Array.from(
      document.querySelectorAll('#experience [data-climb-step]')
    ) as HTMLElement[]
    const last = bars
      .find(bar => bar.dataset.climbStep === String(bars.length - 1))!
      .getBoundingClientRect()
    return {
      ballMiddle: ball.left + ball.width / 2,
      ballBottom: ball.bottom,
      lastMiddle: last.left + last.width / 2,
      lastTop: last.top,
      opacity: getComputedStyle(
        document.querySelector('#experience [data-climb-ball]')!
      ).opacity,
    }
  })

test('the ball climbs, and rests on the last bar when still', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openExperience(page)
  // Moving: the ball is somewhere else at different times.
  const middles = new Set<number>()
  for (let i = 0; i < 14; i++) {
    middles.add(Math.round((await ballAndLastBar(page)).ballMiddle))
    await page.waitForTimeout(500)
  }
  expect(middles.size, 'places the ball has been').toBeGreaterThan(2)

  // Paused: it rests on the last bar and every bar is filled.
  await pauseSwitch(page).click()
  await expect(page.locator('html')).toHaveClass(/motion-paused/)
  const rest = await ballAndLastBar(page)
  expect(Math.abs(rest.ballMiddle - rest.lastMiddle)).toBeLessThan(1)
  expect(Math.abs(rest.ballBottom - (rest.lastTop - 2))).toBeLessThan(1)
  expect(rest.opacity).toBe('1')
  const running = await page
    .locator('#experience [data-climb]')
    .evaluate(el => el.getAnimations({ subtree: true }).length)
  expect(running, 'animations left on the climb').toBe(0)
  await page.waitForTimeout(800)
  expect(await ballAndLastBar(page)).toEqual(rest)
})

test.describe('under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the ball rests on the last bar', async ({ page }, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
    await openExperience(page)
    const rest = await ballAndLastBar(page)
    expect(Math.abs(rest.ballMiddle - rest.lastMiddle)).toBeLessThan(1)
    expect(Math.abs(rest.ballBottom - (rest.lastTop - 2))).toBeLessThan(1)
    const running = await page
      .locator('#experience [data-climb]')
      .evaluate(el => el.getAnimations({ subtree: true }).length)
    expect(running, 'animations on the climb').toBe(0)
  })
})

test('a row lights its bar', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop'), 'both themes at one window')
  await openExperience(page)
  const lit = async () =>
    (await climbBars(page).evaluateAll(els =>
      els.map(el => ({
        row: Number(el.getAttribute('data-climb-bar')),
        shadow: getComputedStyle(el).boxShadow,
        background: getComputedStyle(el).backgroundColor,
      }))
    ))
      .filter(bar => bar.shadow !== 'none')
      .map(bar => bar.row)
  const rows = jobRows(page)

  expect(await lit(), 'nothing is lit at rest').toEqual([])

  // The pointer: row 3 lights bar 3 and no other, in lime.
  await rows.nth(2).hover()
  await expect.poll(lit).toEqual([2])
  const bar = await climbBars(page)
    .evaluateAll(els =>
      els
        .filter(el => el.getAttribute('data-climb-bar') === '2')
        .map(el => getComputedStyle(el).backgroundColor)
    )
  expect(bar).toEqual(['rgb(228, 255, 0)'])

  // Away from the list: it goes out.
  await page.mouse.move(5, 5)
  await expect.poll(lit).toEqual([])

  // Another row moves the light; the rows are not tab stops (the climb is
  // decorative), so the pointer is the only way to light a bar.
  await rows.first().hover()
  await expect.poll(lit).toEqual([0])
  await rows.nth(1).hover()
  await expect.poll(lit).toEqual([1])
  await page.mouse.move(5, 5)
  await expect.poll(lit).toEqual([])
})

test('an empty experience has no empty parts', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openExperience(page, `${EMPTY}/`)
  await expect(jobRows(page)).toHaveCount(emptyJobDocs.length)
  await expect(page.locator('#experience [data-industry]')).toHaveCount(0)
  await expect(page.locator('#experience [data-industries]')).toHaveCount(0)
  await expect(page.locator('#experience [data-experience-intro]')).toHaveCount(
    0
  )
  await expect(
    page.locator('#experience').getByText('Download résumé')
  ).toHaveCount(0)
  await expect(page.locator('#experience a.btn-crane')).toHaveCount(0)

  // Each row's place line is the company alone, with no dangling separator.
  const places = await jobRows(page)
    .locator('[data-job-place]')
    .allTextContents()
  expect(places).toEqual(emptyJobDocs.map(job => job.company))
  expect(places.join('')).not.toContain('·')
  // With no summary the row says its first point, and has no "Now" tag.
  const summaries = await jobRows(page)
    .locator('[data-job-summary]')
    .allTextContents()
  expect(summaries).toEqual(emptyJobDocs.map(job => job.points?.[0]))
  await expect(page.locator('#experience [data-job-now]')).toHaveCount(0)
  // Nothing says "undefined", and the headline and the climb are still there.
  expect(await page.locator('#experience').textContent()).not.toMatch(
    /undefined|null/i
  )
  await expect(page.locator('#experience h3').first()).toHaveText(
    'Where I’ve worked'
  )
  await expect(climbBars(page)).toHaveCount(2)
})

test('experience is two columns from 900px and one below', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openExperience(page)
  const columns = () =>
    page.evaluate(() => {
      const grid = document.querySelector('#experience [data-experience]')!
      const [left, right] = Array.from(grid.children).map(el =>
        el.getBoundingClientRect()
      )
      return {
        leftWidth: Math.round(left.width),
        sideBySide: right.left >= left.right - 1 && right.top < left.bottom,
        sectionHeight: document
          .getElementById('experience')!
          .getBoundingClientRect().height,
        innerHeight: window.innerHeight,
      }
    })
  // 1440 wide: the left column is the design's 25rem (400px), beside the rows.
  const wide = await columns()
  expect(wide.leftWidth).toBe(400)
  expect(wide.sideBySide).toBe(true)
  // 880 wide: one column, the left part over the rows, and the section grows.
  await page.setViewportSize({ width: 880, height: 900 })
  await page.waitForTimeout(300)
  const narrow = await columns()
  expect(narrow.sideBySide).toBe(false)
  expect(narrow.sectionHeight).toBeGreaterThan(narrow.innerHeight)
})

// The owner's ask: on a short laptop window the whole section, five jobs and
// nothing hidden, is no taller than the window. The laptop is 1536 by 694
// (the 125% scaling of a 1536 by 864 screen); 1366 by 657 is the 1366 by 768
// screen's window under a browser's own bars. D3: it is tightened, not clamped
// and not scaled, so every summary still shows in full.
test('experience fits a short laptop window', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'laptop'), 'the laptop windows')
  await openExperience(page)
  const measure = () =>
    page.evaluate(() => {
      document.getElementById('experience')!.scrollIntoView({ block: 'start' })
      const section = document.getElementById('experience')!
      const summaries = Array.from(
        section.querySelectorAll<HTMLElement>('[data-job-summary]')
      )
      const rows = Array.from(
        section.querySelectorAll<HTMLElement>('[data-job-row]')
      )
      return {
        sectionHeight: section.getBoundingClientRect().height,
        innerHeight: window.innerHeight,
        rows: rows.length,
        // `line-clamp` would show as a summary that is taller than its box.
        clamped: summaries.filter(el => el.scrollHeight > el.clientHeight + 1)
          .length,
        // Every row ends inside the section.
        rowsOutside: rows.filter(
          el =>
            el.getBoundingClientRect().bottom >
            section.getBoundingClientRect().bottom + 1
        ).length,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
  const sizes = [
    { width: 1536, height: 694 },
    { width: 1366, height: 657 },
  ]
  for (const size of sizes) {
    await page.setViewportSize(size)
    await expect
      .poll(
        async () => {
          const m = await measure()
          return m.sectionHeight <= m.innerHeight + 0.5
            ? 'fits'
            : `#experience ${m.sectionHeight.toFixed(1)}px in a ${m.innerHeight}px window`
        },
        { message: `${size.width}x${size.height}` }
      )
      .toBe('fits')
    const m = await measure()
    expect(m.rows, 'five jobs, all drawn').toBe(5)
    expect(m.clamped, 'summaries cut short').toBe(0)
    expect(m.rowsOutside, 'rows past the section').toBe(0)
    expect(m.overflowX, 'sideways scroll').toBeLessThanOrEqual(0)
  }
})

test('experience is not clipped on a phone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phones only')
  await openExperience(page)
  const m = await page.evaluate(() => {
    const section = document.getElementById('experience')!
    const body = section.querySelector('header + div')!
    return {
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      sectionHeight: section.getBoundingClientRect().height,
      innerHeight: window.innerHeight,
      rows: section.querySelectorAll('[data-job-row]').length,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      resumeShown: Array.from(
        section.querySelectorAll('header a.btn-crane')
      ).some(a => (a as HTMLElement).offsetParent !== null),
    }
  })
  expect(m.rows).toBe(jobDocs.length)
  expect(
    m.scrollHeight,
    `body ${m.scrollHeight} against box ${m.clientHeight}`
  ).toBeLessThanOrEqual(m.clientHeight + 1)
  expect(m.sectionHeight).toBeGreaterThan(m.innerHeight)
  expect(m.overflowX).toBeLessThanOrEqual(0)
  // The header has no room for the button on a phone; the hero's is there.
  expect(m.resumeShown).toBe(false)
})

// Step 18 of the redesign: three blog cards with covers on `/` (D25, D29;
// mk_d.py:540-546, :626-628). `full` has three published posts, a post dated in
// the future and a draft; the third card's post has no cover. `empty` has none.

type PostDoc = {
  _id: string
  title: string
  slug: { current: string }
  publishedAt: string
  coverImage?: unknown
}

/** The posts `getRecentPosts(3)` returns: published, not a draft, newest first. */
const recentPostDocs = (fullFixture as unknown as Array<PostDoc & { _type: string }>)
  .filter(
    doc =>
      doc._type === 'post' &&
      !doc._id.startsWith('drafts.') &&
      doc.publishedAt <= new Date().toISOString()
  )
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  .slice(0, 3)

const blogCards = (page: Page) => page.locator('#blog [data-recent-posts] > li')

/** Opens `/` and brings `#blog` to the top of the window. */
async function openBlog(page: Page, url = '/') {
  await open(page, url)
  await page.evaluate(() =>
    document.getElementById('blog')!.scrollIntoView({ block: 'start' })
  )
}

test('blog cards link to posts', async ({ page }, testInfo) => {
  expect(recentPostDocs, 'the fixture has three posts to show').toHaveLength(3)
  await openBlog(page)

  const cards = blogCards(page)
  await expect(cards).toHaveCount(3)

  // Newest first by date: the fixture's own order, drafts and the future
  // post left out.
  const hrefs = await cards.locator('h3 a').evaluateAll(els =>
    els.map(el => el.getAttribute('href'))
  )
  expect(hrefs).toEqual(recentPostDocs.map(doc => `/blog/${doc.slug.current}`))
  for (const href of hrefs) expect(href).toMatch(/^\/blog\//)

  for (let i = 0; i < 3; i += 1) {
    const card = cards.nth(i)
    await expect(card.locator('article.surface.surface-hover')).toHaveCount(1)
    await expect(card.locator('h3')).toContainText(recentPostDocs[i].title)
    await expect(card).toContainText(/min read/)
    await expect(card).toContainText('Read post')
  }
  // Nothing from the future or from a draft.
  await expect(page.locator('#blog')).not.toContainText('from the future')
  await expect(page.locator('#blog')).not.toContainText('must not render')

  // The way on: the heading's link (from 640px; the heading has no room for it
  // on a phone) and the button under the cards, both to /blog.
  const seeAll = page.locator('#blog a[data-see-all-posts]')
  await expect(seeAll).toHaveCount(1)
  await expect(seeAll).toHaveText('See all posts')
  await expect(seeAll).toHaveAttribute('href', '/blog')
  await expect(seeAll).toHaveClass(/\bbtn\b/)
  const viewMore = page.locator('#blog header a[data-view-more]')
  await expect(viewMore).toHaveText('View more')
  await expect(viewMore).toHaveAttribute('href', '/blog')
  if (!onProject(testInfo, 'phone')) await expect(viewMore).toBeVisible()
  else await expect(viewMore).toBeHidden()

  // The section's `#writing` alias, and the section's place in the count.
  await expect(page.locator('#writing')).toHaveCount(1)
  await expect(page.locator('#blog [data-section-number]')).toHaveText('05 / 06')
})

test('a cover is drawn only for a post that has one', async ({
  page,
}, testInfo) => {
  await openBlog(page)
  const cards = blogCards(page)
  expect(
    recentPostDocs.some(doc => !doc.coverImage),
    'the fixture has a post with no cover among the three'
  ).toBe(true)
  for (let i = 0; i < 3; i += 1) {
    const has = Boolean(recentPostDocs[i].coverImage)
    await expect(cards.nth(i).locator('img'), recentPostDocs[i].slug.current)
      .toHaveCount(has ? 1 : 0)
  }
  // The card with no cover is still a whole card: a title, an excerpt and the
  // cue, and in the row it is as tall as its neighbours.
  if (!onProject(testInfo, 'desktop', 'wide')) return
  const heights = await cards.evaluateAll(els =>
    els.map(el => Math.round(el.getBoundingClientRect().height))
  )
  expect(new Set(heights).size, `card heights ${heights}`).toBe(1)
})

test('blog is three across from 900px and one below', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openBlog(page)
  const rows = async () =>
    blogCards(page).evaluateAll(els =>
      els.map(el => {
        const r = el.getBoundingClientRect()
        return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) }
      })
    )

  const wide = await rows()
  expect(new Set(wide.map(c => c.y)).size, 'one row at 1440').toBe(1)
  expect(wide[0].x).toBeLessThan(wide[1].x)
  expect(wide[1].x).toBeLessThan(wide[2].x)

  await page.setViewportSize({ width: 880, height: 900 })
  const narrow = await rows()
  expect(new Set(narrow.map(c => c.x)).size, 'one column at 880').toBe(1)
  expect(narrow[0].y).toBeLessThan(narrow[1].y)
  expect(narrow[1].y).toBeLessThan(narrow[2].y)
})

test('blog is not clipped on a phone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phones only')
  await openBlog(page)
  const m = await page.evaluate(() => {
    const section = document.getElementById('blog')!
    const body = section.querySelector('header + div')!
    return {
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      sectionHeight: section.getBoundingClientRect().height,
      innerHeight: window.innerHeight,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  expect(m.scrollHeight, `body ${m.scrollHeight} against box ${m.clientHeight}`)
    .toBeLessThanOrEqual(m.clientHeight + 1)
  expect(m.sectionHeight).toBeGreaterThan(m.innerHeight)
  expect(m.overflowX).toBeLessThanOrEqual(0)
})

test('no posts still shows the blog section, with an empty state', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await open(page, `${EMPTY}/`)

  // The section, its `#writing` alias and its place in the count are all there.
  await expect(page.locator('#blog')).toHaveCount(1)
  await expect(page.locator('#writing')).toHaveCount(1)
  await expect(page.locator('#blog-heading')).toHaveText('Blog')
  await expect(page.locator('#blog [data-section-number]')).toHaveText('05 / 06')
  await expect(page.locator('[data-recent-posts]')).toHaveCount(0)

  // One surface card says what is coming; it is not a list of cards.
  const empty = page.locator('#blog [data-blog-empty]')
  await expect(empty).toHaveCount(1)
  await expect(empty).toHaveClass(/\bsurface\b/)
  await expect(empty.locator('h3')).toHaveText('First posts are on the way')
  await expect(empty).toContainText('Notes on design and code, coming soon.')
  await expect(page.locator('#blog article')).toHaveCount(0)

  // The two ways on, both to /blog.
  const seeAll = page.locator('#blog a[data-see-all-posts]')
  await expect(seeAll).toHaveText('See all posts')
  await expect(seeAll).toHaveAttribute('href', '/blog')
  await expect(seeAll).toHaveClass(/\bbtn\b/)
  await expect(page.locator('#blog header a[data-view-more]')).toHaveAttribute(
    'href',
    '/blog'
  )

  // Six sections, none skipped, Contact last at 06 / 06; and the menu's Blog
  // item still goes to the page (D28).
  await expect(page.locator('[data-section-number]')).toHaveCount(6)
  await expect(page.locator('[data-section-number]').last()).toHaveText('06 / 06')
  await expect(
    page.locator('nav[aria-label="Main menu"]').getByRole('link', { name: 'Blog' })
  ).toHaveAttribute('href', '/blog')
})

// Step 19 of the redesign: the contact section reads where to reach the owner
// from Sanity (D13, D29, D36; mk_d.py:244, :296-298, :632-650). `full` holds
// dummy contact values and `empty` holds none, so the same section is read both
// ways; the form's own behaviour is unchanged from `useForm` on.

const contactPageInfo = fullFixture.find(doc => doc._type === 'pageInfo') as {
  email: string
  phoneNumber: string
  address: string
}
const socialDocs = fullFixture.filter(doc => doc._type === 'social') as Array<{
  Title: string
  url: string
}>
const whatsappSocial = socialDocs.find(doc => /wa\.me/.test(doc.url))!

/** Opens `/` with `#contact` at the top of the window, hydrated. */
async function openContact(page: Page, url = '/') {
  await open(page, url)
  await page.evaluate(() =>
    document.getElementById('contact')!.scrollIntoView({ block: 'start' })
  )
  // Submitting before React has hydrated the form is a native submit, which
  // would reload the page with the values in its address.
  await page.waitForFunction(() => {
    const el = document.querySelector('#contact-name')
    return Boolean(
      el && Object.keys(el).some(key => key.startsWith('__reactProps'))
    )
  })
}

const detailItem = (page: Page, label: string) =>
  page.locator('#contact [data-contact-details] li', { hasText: label })

test('contact details come from content', async ({ page }) => {
  await openContact(page)
  const digits = contactPageInfo.phoneNumber.replace(/\D/g, '')

  // Email: the field, as a `mailto:` link, shown as entered.
  const email = detailItem(page, 'Email me').locator('a')
  await expect(email).toHaveAttribute('href', `mailto:${contactPageInfo.email}`)
  await expect(email).toContainText(contactPageInfo.email)

  // Phone: its own field, as entered, with a `tel:` link of its digits.
  const call = detailItem(page, 'Call me').locator('a')
  await expect(call).toHaveAttribute('href', `tel:${digits}`)
  await expect(call).toContainText(contactPageInfo.phoneNumber)

  // The place: the field, with nothing to open.
  const place = detailItem(page, 'Location')
  await expect(place).toContainText(contactPageInfo.address)
  await expect(place.locator('a')).toHaveCount(0)

  // WhatsApp: every link to it on the page, in the section and out of it, is
  // the WhatsApp social's own URL.
  const whatsappLinks = page.locator(
    'a[href*="wa.me"], a[href*="whatsapp.com"]'
  )
  expect(await whatsappLinks.count(), 'the page links to WhatsApp').toBeGreaterThan(2)
  expect(
    await whatsappLinks.evaluateAll(els =>
      els.map(el => el.getAttribute('href'))
    )
  ).toEqual(Array(await whatsappLinks.count()).fill(whatsappSocial.url))
  const item = detailItem(page, 'WhatsApp, tap to chat').locator('a')
  await expect(item).toHaveAttribute('href', whatsappSocial.url)
  await expect(item).toContainText(`+${whatsappSocial.url.replace(/\D/g, '')}`)
  const button = page.locator('#contact [data-whatsapp-button]')
  await expect(button).toHaveText('Chat with me on WhatsApp')
  await expect(button).toHaveAttribute('href', whatsappSocial.url)
  await expect(page.locator('#contact [data-skip-form]')).toHaveText(
    'Or skip the form'
  )

  // The profile tiles are the socials that are not WhatsApp, and each has a
  // name.
  const tiles = page.locator('#contact [data-contact-profiles] a')
  const others = socialDocs.filter(doc => doc !== whatsappSocial)
  await expect(tiles).toHaveCount(others.length)
  expect(
    await tiles.evaluateAll(els => els.map(el => el.getAttribute('href')))
  ).toEqual(others.map(doc => doc.url))
  for (let i = 0; i < others.length; i += 1) {
    await expect(tiles.nth(i)).not.toHaveText('')
  }
})

test('the phone and WhatsApp are read from their own fields', () => {
  // The fixture gives both the same digits, so the page alone cannot tell the
  // two sources apart. These two functions are all the section reads them with.
  const socials = [
    { url: 'https://github.com/example' },
    { url: 'https://wa.me/12345' },
  ]
  expect(whatsappFrom(socials)).toEqual({
    href: 'https://wa.me/12345',
    display: '+12345',
  })
  // A phone number is never a source of WhatsApp, and WhatsApp never a phone.
  expect(whatsappFrom([{ url: 'tel:+6789' }, { url: 'mailto:a@b.co' }])).toBeNull()
  expect(whatsappFrom([])).toBeNull()
  expect(whatsappFrom(null)).toBeNull()
  expect(telHref('+12 (34) 56')).toBe('tel:+123456')
  expect(telHref('0 12 34')).toBe('tel:01234')
  expect(telHref('  ')).toBeNull()
  expect(telHref('call me')).toBeNull()
  expect(telHref(undefined)).toBeNull()
})

test('empty contact fields draw nothing', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'one window is enough')
  await openContact(page, `${EMPTY}/`)

  // The form is there; nothing about the owner is.
  await expect(page.locator('#contact form')).toHaveCount(1)
  await expect(page.locator('#contact [data-contact-details]')).toHaveCount(0)
  for (const label of [
    'Email me',
    'Call me',
    'Location',
    'WhatsApp, tap to chat',
    'Or reach me directly',
    'Or skip the form',
    'Chat with me on WhatsApp',
  ]) {
    await expect(page.locator('#contact'), label).not.toContainText(label)
  }
  await expect(page.locator('#contact [data-whatsapp-button]')).toHaveCount(0)
  await expect(page.locator('#contact [data-skip-form]')).toHaveCount(0)

  // Nothing on the whole page links to WhatsApp, a mailbox or a phone.
  const hrefs = await page
    .locator('a[href]')
    .evaluateAll(els => els.map(el => el.getAttribute('href') ?? ''))
  expect(hrefs.length, 'the page has links').toBeGreaterThan(5)
  expect(
    hrefs.filter(href => /wa\.me|whatsapp|^mailto:|^tel:/i.test(href)),
    'links to a person'
  ).toEqual([])

  // The grid closes up to the photograph and the form.
  const columns = await page.evaluate(
    () =>
      getComputedStyle(
        document.querySelector('#contact form')!.parentElement!
      ).gridTemplateColumns.split(' ').length
  )
  expect(columns).toBe(2)
})

test('an invalid email is refused', async ({ page }) => {
  let requests = 0
  await page.route('**/api/contact', route => {
    requests += 1
    return route.fulfill({ status: 200, json: { message: 'sent' } })
  })
  await openContact(page)

  await page.locator('#contact-name').fill('Ada Example')
  await page.locator('#contact-email').fill('not-an-email')
  await page.locator('#contact-subject').fill('A subject')
  await page.locator('#contact-message').fill('A message')
  await page.locator('#contact form button[type="submit"]').click()

  await expect(page.locator('#contact-email-error')).toHaveText(
    'Enter a valid email address, like name@example.com'
  )
  await expect(page.locator('#contact-email')).toHaveAttribute(
    'aria-invalid',
    'true'
  )
  // The other three are fine, so only the one error shows.
  await expect(page.locator('#contact form [id$="-error"]')).toHaveCount(1)
  await page.waitForTimeout(500)
  expect(requests, 'requests to /api/contact').toBe(0)
})

test('a valid message is sent', async ({ page }) => {
  const posts: Array<{ method: string; body: unknown }> = []
  await page.route('**/api/contact', route => {
    posts.push({
      method: route.request().method(),
      body: route.request().postDataJSON(),
    })
    return route.fulfill({ status: 200, json: { message: 'sent' } })
  })
  await openContact(page)

  await page.locator('#contact-name').fill('Ada Example')
  await page.locator('#contact-email').fill('ada@example.com')
  await page.locator('#contact-subject').fill('A subject')
  await page.locator('#contact-message').fill('A message')
  await page.locator('#contact form button[type="submit"]').click()

  await expect(
    page.getByRole('heading', { name: 'Message sent successfully!' })
  ).toBeVisible()
  expect(posts).toHaveLength(1)
  expect(posts[0].method).toBe('POST')
  expect(posts[0].body).toEqual({
    name: 'Ada Example',
    email: 'ada@example.com',
    subject: 'A subject',
    message: 'A message',
  })
})

test('contact is three columns from 1180px and stacks under 900px', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'desktop-light'), 'resizes the window itself')
  await openContact(page)
  const layout = () =>
    page.evaluate(() => {
      const box = (el: Element | null) => {
        const r = el!.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      }
      const section = document.getElementById('contact')!
      return {
        photo: box(section.querySelector('[data-contact-photo]')),
        form: box(section.querySelector('form')),
        details: box(section.querySelector('[data-contact-details]')),
        height: section.getBoundingClientRect().height,
        innerHeight: window.innerHeight,
      }
    })

  // 1440: the photograph, the form and the details side by side.
  const wide = await layout()
  expect(wide.photo.x).toBeLessThan(wide.form.x)
  expect(wide.form.x).toBeLessThan(wide.details.x)
  // 18.875rem (302px): the 280px card and the 22px its plates sit in; it was
  // the design's 17rem until the owner asked for bigger pictures.
  expect(wide.photo.w, 'the photograph column is 18.875rem').toBeGreaterThan(280)
  expect(wide.photo.w).toBeLessThanOrEqual(302)
  expect(wide.details.w, 'the details column is 20rem').toBeGreaterThan(300)
  expect(wide.details.w).toBeLessThanOrEqual(322)

  // 1000: the photograph beside the form, the details under both, and the
  // section is free to grow (at 720 tall a fixed screen would clip it).
  await page.setViewportSize({ width: 1000, height: 720 })
  await page.waitForTimeout(300)
  const middle = await layout()
  expect(middle.photo.x).toBeLessThan(middle.form.x)
  expect(middle.details.y).toBeGreaterThan(middle.form.y + middle.form.h - 1)
  expect(middle.height).toBeGreaterThan(middle.innerHeight)

  // 700: one column.
  await page.setViewportSize({ width: 700, height: 900 })
  await page.waitForTimeout(300)
  const narrow = await layout()
  expect(narrow.form.y).toBeGreaterThan(narrow.photo.y + narrow.photo.h - 1)
  expect(narrow.details.y).toBeGreaterThan(narrow.form.y + narrow.form.h - 1)
})

test('the contact photograph is a card and the ball bounces', async ({
  page,
}, testInfo) => {
  // On phones the photo is a banner over the form and the ball is hidden
  // (owner, 28 Nov 2026); the banner has its own test.
  test.skip(onProject(testInfo, 'phone'), 'phones show the banner, with no ball')
  await openContact(page)
  const card = page.locator('#contact [data-contact-photo] .hero-card')
  await expect(card).toHaveCount(1)
  await expect(card.locator('.hero-card__back')).toHaveCount(1)
  await expect(card.locator('.hero-card__mid')).toHaveCount(1)
  // The grey is on the image alone, never on a container.
  await expect(card.locator('img')).toHaveClass(/\bplate-img\b/)
  await expect(card.locator('.hero-card__img')).not.toHaveClass(/plate-img/)

  const ball = page.locator('#contact form .contact-ball')
  await expect(ball).toHaveAttribute('aria-hidden', 'true')
  const names = await ball.evaluate(el =>
    el.getAnimations().map(a => (a as CSSAnimation).animationName)
  )
  expect(names).toEqual(['contact-bounce'])
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the ball rests', async ({ page }) => {
    await openContact(page)
    const state = await page.locator('#contact form .contact-ball').evaluate(el => ({
      animations: el.getAnimations().length,
      transform: getComputedStyle(el).transform,
    }))
    expect(state).toEqual({ animations: 0, transform: 'none' })
  })
})

test('the WhatsApp button follows the palette', async ({ page }) => {
  await openContact(page)
  const button = page.locator('#contact [data-whatsapp-button]')
  const colours = () =>
    button.evaluate(el => {
      const s = getComputedStyle(el)
      return [s.backgroundColor, s.borderTopColor, s.color]
    })
  const green = /rgb\(37, 211, 102\)|#25d366/i
  for (const colour of await colours()) expect(colour).not.toMatch(green)

  await button.hover()
  // The hover is a 0.25s transition; poll until the fill settles on its end
  // colour (a fixed wait read it mid-transition when the machine was loaded).
  await expect
    .poll(async () => (await colours())[0], { timeout: 5000 })
    .toMatch(/^(rgb\(11, 11, 10\)|rgb\(228, 255, 0\))/)
  const hovered = await colours()
  for (const colour of hovered) expect(colour).not.toMatch(green)
  // It floods like every other card and button: ink or lime, not another hue.
  expect(hovered[0]).toMatch(/^(rgb\(11, 11, 10\)|rgb\(228, 255, 0\))/)
})

// The owner's ask: the whole form is on the screen at once. Name, email,
// subject, message, Send and the "or skip the form" WhatsApp button all sit
// inside the window, under the header, when #contact rests at its snap
// position. The window it is judged in is the laptop (1536 by 694, a 1536 by 864
// screen at 125% scaling) and the desktop (1440 by 900).
test('the whole contact form is visible', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'laptop', 'desktop'), 'laptop and desktop windows')
  await openContact(page)
  const measure = () =>
    page.evaluate(() => {
      const form = document.querySelector('#contact form')!.getBoundingClientRect()
      const whatsapp = document.querySelector('#contact [data-whatsapp-button]')
      const parts = ['#contact-name', '#contact-email', '#contact-subject', '#contact-message', '#contact form button[type="submit"]']
        .map(sel => document.querySelector(sel)!.getBoundingClientRect())
      if (whatsapp) parts.push(whatsapp.getBoundingClientRect())
      return {
        top: form.top,
        bottom: form.bottom,
        height: form.height,
        // The header is in flow above the first screen, so at a snap position
        // it has scrolled away and the form is judged against the window's top;
        // if it ever stays on screen, its bottom edge is the line.
        headerBottom: Math.max(
          0,
          document.querySelector('header')!.getBoundingClientRect().bottom
        ),
        innerHeight: window.innerHeight,
        partsBottom: Math.max(...parts.map(r => r.bottom)),
        hasWhatsapp: Boolean(whatsapp),
      }
    })
  // The section reveals and the snap settle for a moment: poll the numbers
  // until the whole form is inside the window, and report them if it never is.
  await expect
    .poll(
      async () => {
        const m = await measure()
        const fits =
          m.top >= m.headerBottom - 1 &&
          m.bottom <= m.innerHeight + 1 &&
          m.partsBottom <= m.innerHeight + 1
        return fits
          ? 'fits'
          : `form ${m.height.toFixed(0)}px tall, top ${m.top.toFixed(0)} (header ends ${m.headerBottom.toFixed(0)}), bottom ${m.bottom.toFixed(0)} (last control ${m.partsBottom.toFixed(0)}) of a ${m.innerHeight}px window`
      },
      { timeout: 10_000, message: 'the whole form is inside the window' }
    )
    .toBe('fits')
  const m = await measure()
  expect(m.hasWhatsapp, 'the WhatsApp button is part of the form block').toBe(true)
  console.log(
    `contact form, ${testInfo.project.name}: form ${m.height.toFixed(0)}px tall, top ${m.top.toFixed(0)} (header ends ${m.headerBottom.toFixed(0)}), bottom ${m.bottom.toFixed(0)} of ${m.innerHeight}`
  )
})

test('the contact section is not clipped on a phone', async ({ page }, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phones only')
  await openContact(page)
  const m = await page.evaluate(() => {
    const section = document.getElementById('contact')!
    const body = section.querySelector('header + div')!
    return {
      scrollHeight: body.scrollHeight,
      clientHeight: body.clientHeight,
      sectionHeight: section.getBoundingClientRect().height,
      innerHeight: window.innerHeight,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  expect(m.scrollHeight, `body ${m.scrollHeight} against box ${m.clientHeight}`)
    .toBeLessThanOrEqual(m.clientHeight + 1)
  expect(m.sectionHeight).toBeGreaterThan(m.innerHeight)
  expect(m.overflowX).toBeLessThanOrEqual(0)

  // One column that is as wide as the window less its gutters: the form and
  // the details are inside the window, not wider than it. (A button that will
  // not wrap makes the track as wide as its text and pushes the form off both
  // edges without making the page scroll.) Each part slides in when it comes
  // into view, so it is brought into view and measured once it has settled.
  for (const selector of ['#contact form', '#contact [data-contact-details]']) {
    await page.evaluate(
      sel => document.querySelector(sel)!.scrollIntoView({ block: 'center' }),
      selector
    )
    await expect
      .poll(
        () =>
          page.evaluate(sel => {
            const r = document.querySelector(sel)!.getBoundingClientRect()
            return [r.left >= 0, r.right <= window.innerWidth]
          }, selector),
        { message: `${selector} is inside the window` }
      )
      .toEqual([true, true])
  }
})

// The owner's ask for phones (below 900px, one column): every picture sits in
// the middle of its column, not against the left edge with its plates trailing
// off to the right. The gap is read between the picture and the section's
// content box (the section's body less its padding; the hero's own column). The
// three cards are measured by the card, not the `<img>`: the picture inside the
// card is tilted by an animation, which moves its bounding box, and the card is
// the box that tilt turns about.
test('every picture is centred in its column on a phone', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'phone'), 'phones only')
  await open(page)

  const pictures = [
    { name: 'hero portrait', section: 'hero', selector: '[data-hero-card]' },
    { name: 'about portrait', section: 'about', selector: '[data-about-card]' },
    {
      name: 'contact photograph',
      section: 'contact',
      selector: '[data-contact-photo] .hero-card',
    },
    {
      name: 'project picture',
      section: 'projects',
      selector: '[data-slide-card] img',
    },
    {
      name: 'blog picture',
      section: 'blog',
      selector: '[data-recent-posts] img',
    },
  ]

  const gaps = (section: string, selector: string, index: number) =>
    page.evaluate(
      ([id, sel, i]) => {
        const root = document.getElementById(id as string)!
        const picture = root
          .querySelectorAll(sel as string)
          [i as number].getBoundingClientRect()
        // The section's body is the element after its header; the hero has no
        // header and its first element is the column.
        const box = (
          root.querySelector('header + div') ?? root.firstElementChild!
        ) as HTMLElement
        const rect = box.getBoundingClientRect()
        const style = getComputedStyle(box)
        return {
          left: picture.left - (rect.left + parseFloat(style.paddingLeft)),
          right: rect.right - parseFloat(style.paddingRight) - picture.right,
          width: picture.width,
        }
      },
      [section, selector, index] as const
    )

  for (const { name, section, selector } of pictures) {
    const found = page.locator(`#${section} ${selector}`)
    const count = await found.count()
    expect(count, `${name}: at least one is drawn`).toBeGreaterThan(0)
    for (let i = 0; i < count; i++) {
      await found.nth(i).scrollIntoViewIfNeeded()
      // Each part slides in from a side when it comes into view: poll until it
      // has come to rest, and report the gaps if it never does.
      await expect
        .poll(
          async () => {
            const g = await gaps(section, selector, i)
            return Math.abs(g.left - g.right) <= 2
              ? 'centred'
              : `${name} ${i}: ${g.left.toFixed(1)}px left, ${g.right.toFixed(1)}px right (${g.width.toFixed(0)}px wide)`
          },
          { timeout: 10_000, message: `${name} ${i} is centred in its column` }
        )
        .toBe('centred')
      expect((await gaps(section, selector, i)).width).toBeGreaterThan(0)
    }
  }
})

// The owner's ask: on a phone the contact photograph is a short banner straight
// above the form, the form's own width, with no plates and no tilt.
test('the contact photograph is a banner above the form on a phone', async ({
  page,
}, testInfo) => {
  test.skip(!onProject(testInfo, 'phone-light'), 'phone, light')
  await openContact(page)
  const measure = () =>
    page.evaluate(() => {
      const photo = document
        .querySelector('#contact [data-contact-photo] .hero-card')!
        .getBoundingClientRect()
      const form = document.querySelector('#contact form')!.getBoundingClientRect()
      return {
        photoLeft: photo.left,
        photoRight: photo.right,
        photoTop: photo.top,
        photoBottom: photo.bottom,
        height: photo.height,
        formLeft: form.left,
        formRight: form.right,
        formTop: form.top,
      }
    })
  // The form slides in from the right: wait for it to come to rest on the
  // photograph's edges before judging anything else.
  await expect
    .poll(
      async () => {
        const m = await measure()
        return Math.abs(m.photoLeft - m.formLeft) <= 1 &&
          Math.abs(m.photoRight - m.formRight) <= 1
          ? 'the form width'
          : `photo ${m.photoLeft.toFixed(1)}..${m.photoRight.toFixed(1)}, form ${m.formLeft.toFixed(1)}..${m.formRight.toFixed(1)}`
      },
      { timeout: 10_000, message: 'the photograph is exactly the form width' }
    )
    .toBe('the form width')
  const m = await measure()
  expect(m.photoBottom, 'the photograph is above the form').toBeLessThanOrEqual(
    m.formTop
  )
  expect(m.height, 'a banner, not a card').toBeGreaterThanOrEqual(110)
  expect(m.height).toBeLessThanOrEqual(150)

  // No plates and no tilt, but the form's border and radius.
  const look = await page.evaluate(() => {
    const card = document.querySelector('#contact [data-contact-photo] .hero-card')!
    const form = getComputedStyle(document.querySelector('#contact form')!)
    const img = getComputedStyle(card.querySelector('.hero-card__img')!)
    return {
      back: getComputedStyle(card.querySelector('.hero-card__back')!).display,
      mid: getComputedStyle(card.querySelector('.hero-card__mid')!).display,
      tilt: getComputedStyle(card.querySelector('.hero-card__tilt')!).animationName,
      fit: getComputedStyle(card.querySelector('img')!).objectFit,
      border: img.borderTopWidth,
      formBorder: form.borderTopWidth,
      radius: img.borderTopLeftRadius,
      formRadius: form.borderTopLeftRadius,
    }
  })
  expect(look.back).toBe('none')
  expect(look.mid).toBe('none')
  expect(look.tilt).toBe('none')
  expect(look.fit).toBe('cover')
  expect(look.border).toBe(look.formBorder)
  expect(look.radius).toBe(look.formRadius)
})
