import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, onProject, routeImages, test } from './support'

// Step 5 of the redesign: the icons come from the file convention
// (app/favicon.ico, app/apple-icon.png), not from a hand-written `icons` block
// in app/layout.tsx that once pointed at a file nobody served. They are the
// owner's face; there is no app/icon.svg, because a browser prefers an SVG icon
// to the .ico and would show the logo instead.

test.describe('head', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  })

  test('every icon link resolves', async ({ page }) => {
    await routeImages(page)
    await page.goto('/')

    const hrefs = await page
      .locator('link[rel~="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll(links => links.map(l => (l as HTMLLinkElement).href))

    // A page with no icon links would pass the loop below without checking
    // anything, so require the two the files produce.
    expect(hrefs.length).toBeGreaterThanOrEqual(2)
    expect(
      hrefs.map(href => new URL(href).pathname),
      'the favicon and the apple icon are linked'
    ).toEqual(expect.arrayContaining(['/favicon.ico', '/apple-icon.png']))
    expect(
      await page.locator('link[rel="apple-touch-icon"]').count(),
      'an apple-touch-icon link'
    ).toBeGreaterThanOrEqual(1)

    for (const href of hrefs) {
      const response = await page.request.get(href)
      expect(response.status(), href).toBe(200)
    }

    // Negative: the path the old block named is not linked, and neither is an
    // SVG icon (it would win over the face in the .ico).
    for (const href of hrefs) {
      expect(new URL(href).pathname, href).not.toBe('/apple-touch-icon.png')
      expect(new URL(href).pathname, href).not.toMatch(/\.svg$/)
    }
    await expect(page.locator('link[rel~="icon"][type="image/svg+xml"]')).toHaveCount(0)
    await expect(page.locator('link[href*="icon.svg"]')).toHaveCount(0)
  })

  test('there is no icon.svg to prefer over the face', async ({ page }) => {
    const response = await page.request.get('/icon.svg')
    expect(response.status()).toBe(404)
  })

  test('the old apple-touch-icon path is not served, so a link to it would fail', async ({
    page,
  }) => {
    const response = await page.request.get('/apple-touch-icon.png')
    expect(response.status()).toBe(404)
  })
})

// Step 6: the share images are recoloured to the lime palette (D32). The
// four routes are the root card, its twitter re-export, the blog index's copy
// and a project's own card.
test.describe('share images', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  })

  const routes = [
    '/opengraph-image',
    '/twitter-image',
    '/blog/opengraph-image',
    // The first project's slug in e2e/fixtures/full.json.
    '/projects/eyal-junub-travel-agency/opengraph-image',
  ]

  test('share images render', async ({ page }) => {
    for (const route of routes) {
      const response = await page.request.get(route)
      expect(response.status(), route).toBe(200)
      expect(response.headers()['content-type'], route).toBe('image/png')
      const body = await response.body()

      // Keep the PNG so a reviewer can open it.
      const dir = process.env.OG_SHOTS_DIR
      if (dir) {
        mkdirSync(dir, { recursive: true })
        writeFileSync(
          join(dir, `og-${route.slice(1).replace(/\//g, '-')}.png`),
          body
        )
      }

      // Read the pixel the way a browser does: into an <img>, drawn to a 2D
      // canvas. (4, 4) is inside the ground, clear of any lettering.
      await page.goto('about:blank')
      const hex = await page.evaluate(async src => {
        const img = new Image()
        img.src = src
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0)
        const [r, g, b] = ctx.getImageData(4, 4, 1, 1).data
        return (
          '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
        )
      }, `data:image/png;base64,${body.toString('base64')}`)
      expect(hex, route).toBe('#e4ff00')
    }
  })
})
