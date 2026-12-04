import { expect, onProject, routeImages, test } from './support'
import type { Page } from '@playwright/test'

// Step 4 of the redesign: the design tokens are the brand kit's. Values are
// the ones in app/globals.css; the contrast ratios are what
// `npm run check:contrast` measures on them.
const brand = {
  light: {
    '--ground': '#e4ff00',
    '--letter': '#0b0b0a',
    '--letter-muted': '#3c4202',
    '--plate': '#f9ffc2',
    '--crane': '#9e0c24',
    '--surface': '#ffffff',
  },
  dark: {
    '--ground': '#0b0b0a',
    '--letter': '#e4ff00',
    '--letter-muted': '#d0d8b4',
    '--plate': '#171814',
    '--crane': '#f3f7d4',
    '--surface': '#1b1c17',
  },
} as const

/** Count of elements on the page whose text or background is the old yellow. */
function oldYellow(page: Page) {
  return page.evaluate(() => {
    const old = 'rgb(254, 242, 0)'
    const hits: string[] = []
    for (const el of document.querySelectorAll('*')) {
      const style = getComputedStyle(el)
      if (style.color === old || style.backgroundColor === old) {
        hits.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''))
      }
    }
    return hits
  })
}

test('tokens match the brand', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop-light', 'desktop-dark'),
    'the tokens do not depend on the window; one light and one dark run is enough'
  )
  const theme = testInfo.project.name.endsWith('-dark') ? 'dark' : 'light'
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })

  // The theme under test is the one painted.
  await expect(page.locator('html')).toHaveClass(
    theme === 'dark' ? /(^|\s)dark(\s|$)/ : /^((?!\bdark\b).)*$/
  )

  const names = [...Object.keys(brand[theme]), '--mp-ball']
  const read = await page.evaluate(names => {
    const style = getComputedStyle(document.documentElement)
    return Object.fromEntries(
      names.map(name => [name, style.getPropertyValue(name).trim().toLowerCase()])
    )
  }, names)
  // The build minifies `#ffffff` to `#fff`; compare the long form.
  const long = (hex: string) =>
    /^#[0-9a-f]{3}$/.test(hex) ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex
  const normal = Object.fromEntries(
    Object.entries(read).map(([name, value]) => [name, long(value)])
  )
  // The logo's ball follows crane in both themes (`--mp-ball: var(--crane)`).
  expect(normal).toEqual({ ...brand[theme], '--mp-ball': brand[theme]['--crane'] })
})

test('no element is painted in the old yellow', async ({ page }, testInfo) => {
  test.skip(
    !onProject(testInfo, 'desktop-light', 'desktop-dark'),
    'one light and one dark run is enough'
  )
  await routeImages(page)
  await page.goto('/', { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)

  // The walker can see the colour it is looking for: plant one and find it.
  await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.id = 'old-yellow-probe'
    probe.style.color = 'rgb(254, 242, 0)'
    document.body.append(probe)
  })
  expect(await oldYellow(page)).toEqual(['div#old-yellow-probe'])
  await page.evaluate(() => document.getElementById('old-yellow-probe')?.remove())

  expect(await oldYellow(page)).toEqual([])
})
