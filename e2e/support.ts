import {
  test as base,
  type Page,
  type Route,
  type TestInfo,
} from '@playwright/test'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

const pixel = join(__dirname, 'fixtures', 'pixel.png')

/**
 * Every spec imports `test` from here. It sets `localStorage.theme` to the
 * project's theme (`laptop-dark` -> `dark`) before any page script runs, so
 * ThemeScript paints the right theme from the first frame.
 *
 * The callback's second parameter is `provide`, never `use`: ESLint's
 * `react-hooks/rules-of-hooks` flags a function called `use` outside a
 * component, and `npm run lint` covers `e2e/`.
 */
export const test = base.extend<{ smoke: boolean }>({
  // The smoke (Step 20) is a fluid solver, and on the software GPU these
  // browsers have it costs about three times the whole suite's run time and
  // makes the timing-sensitive specs flaky. So every spec runs with
  // Save-Data on, which is one of the smoke's real switch-offs and is read by
  // nothing else; the specs about the smoke itself (`smoke.spec.ts`) and the
  // audit probes (`audit.spec.ts`, which must measure the page as it ships)
  // turn it back on with `test.use({ smoke: true })`.
  // `E2E_SMOKE=1 npx playwright test ...` runs any spec with the smoke on.
  smoke: [process.env.E2E_SMOKE === '1', { option: true }],
  context: async ({ context, smoke }, provide, testInfo) => {
    const theme = testInfo.project.name.endsWith('-dark') ? 'dark' : 'light'
    await context.addInitScript(t => {
      try {
        localStorage.setItem('theme', t)
      } catch {
        // storage blocked: the test then runs in the system theme
      }
    }, theme)
    if (!smoke) {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'connection', {
          value: { saveData: true },
          configurable: true,
        })
      })
    }
    await provide(context)
  },
})

export { expect } from '@playwright/test'

/**
 * Answers every image request with the 1x1 grey PNG in e2e/fixtures, so
 * layout never waits on, or depends on, the network. Read eagerly: if the
 * file goes missing the test fails here with an ENOENT instead of passing
 * against broken images.
 */
export async function routeImages(page: Page) {
  const body = readFileSync(pixel)
  const fulfill = (route: Route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body })
  await page.route('**/_next/image**', fulfill)
  await page.route('https://cdn.sanity.io/**', fulfill)
}

/**
 * Like `routeImages`, but answers with a picture that has real content: 400
 * coloured rectangles in a 400x400 SVG (about 30 KB of markup).
 *
 * Chrome does not count an image as a Largest Contentful Paint candidate when it
 * carries fewer than 0.05 bits per painted pixel, and the 1x1 grey pixel
 * `routeImages` serves is a few dozen bytes stretched over a whole card, so with
 * it the LCP is always a block of text. A test about which element is the LCP
 * has to give the portrait something a real photograph would give it.
 */
export async function routePictures(page: Page) {
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">'
  for (let i = 0; i < 400; i++) {
    svg +=
      `<rect x="${(i * 37) % 400}" y="${(i * 91) % 400}" ` +
      `width="${10 + (i % 30)}" height="${10 + (i % 17)}" ` +
      `fill="rgb(${(i * 53) % 256},${(i * 97) % 256},${(i * 29) % 256})"/>`
  }
  svg += '</svg>'
  const fulfill = (route: Route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg })
  await page.route('**/_next/image**', fulfill)
  await page.route('https://cdn.sanity.io/**', fulfill)
}

/**
 * True when the running project is one of `names`. A name is either a whole
 * project name (`desktop-light`) or a window (`desktop`, matching
 * `desktop-light` and `desktop-dark`).
 */
export function onProject(testInfo: TestInfo, ...names: string[]) {
  const full = testInfo.project.name
  const window = full.split('-')[0]
  return names.includes(full) || names.includes(window)
}

/** Every `<section>` directly under `<main>`. */
export function sections(page: Page) {
  return page.locator('main > section')
}

/**
 * Read-modify-write on a JSON file that several Playwright workers share.
 * A directory is the lock (`mkdir` is atomic and fails when it exists).
 */
export function updateJson<T>(file: string, initial: T, change: (value: T) => T) {
  mkdirSync(dirname(file), { recursive: true })
  const lock = `${file}.lock`
  const deadline = Date.now() + 10_000
  for (;;) {
    try {
      mkdirSync(lock)
      break
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      if (Date.now() > deadline) throw new Error(`could not lock ${file}`)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20)
    }
  }
  try {
    const current: T = existsSync(file)
      ? JSON.parse(readFileSync(file, 'utf8'))
      : initial
    writeFileSync(file, JSON.stringify(change(current), null, 2))
  } finally {
    rmSync(lock, { recursive: true, force: true })
  }
}
