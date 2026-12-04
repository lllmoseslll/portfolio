import { expect, onProject, routeImages, test } from './support'

// Step 7 of the redesign: the version D content fields, and the order the
// queries now return. `full` (port 3101, the baseURL) lists its experience and
// project documents in the opposite order to the one the page must show, so the
// order below comes from the GROQ `order(...)` and not from the file.

const EMPTY = 'http://localhost:3102'

test.describe('content', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(!onProject(testInfo, 'desktop-light'), 'one project is enough')
  })

  test('experience is current first', async ({ page }) => {
    await routeImages(page)
    await page.goto('/')

    // A row's text is its title, its place line (which starts with the company)
    // and its summary.
    const titles = await page.locator('#experience [data-job-row]').allTextContents()
    // Newest start first, and the one job flagged current leads.
    const companies = [
      'OnsideSystems',
      'E&M Technology House',
      'Biokeeper',
      'EyalJunub',
      'Supacom',
    ]
    expect(titles).toHaveLength(companies.length)
    companies.forEach((company, i) => {
      expect(titles[i], `row ${i}`).toContain(company)
    })
    expect(titles[0]).toContain('Full Stack Engineer')
  })

  test('projects put the featured first', async ({ page }) => {
    await routeImages(page)
    await page.goto('/')

    const titles = await page.locator('#projects h3').allTextContents()
    expect(titles[0]).toContain('Eyal Junub Travel Agency')
    // The rest follow newest created first: LinkedIn (Sep) before X (Jun).
    expect(titles).toHaveLength(3)
    expect(titles[1]).toContain('LinkedIn clone')
    expect(titles[2]).toContain('X clone')
  })

  test('with no content, the page shows no "undefined" or "null"', async ({
    page,
  }) => {
    await routeImages(page)
    const response = await page.goto(`${EMPTY}/`)
    expect(response?.status()).toBe(200)

    const html = await response!.text()
    expect(html).toContain('Moses Peter') // the page is the empty fixture's
    expect(html).not.toMatch(/>\s*(undefined|null)\s*</)

    const text = await page.locator('body').innerText()
    expect(text).not.toMatch(/\bundefined\b/)
    expect(text).not.toMatch(/\bnull\b/)
  })
})
