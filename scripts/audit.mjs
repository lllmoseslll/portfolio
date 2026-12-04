#!/usr/bin/env node
/**
 * Records a baseline: `npm run audit -- <label>` writes e2e/baseline/<label>.json (D33).
 *
 * It serves both fixture sites (scripts/e2e-serve.mjs), runs the `@audit` specs
 * (axe on every route in both themes at the desktop, laptop and phone windows,
 * and the idle long-task probe), runs the
 * Lighthouse CLI against `/` and `/blog` with Playwright's Chromium, and
 * writes what they found with the tool versions. Step 3 records `1af17b5`; the
 * last step records `branch-head` and compares.
 *
 * The Lighthouse version is pinned here, so a drift in the tool cannot be
 * mistaken for a drift in the site (Risk 15). Change it only by re-recording
 * the baseline.
 */
import { spawn, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

// The exact output of `npm view lighthouse version` on 2026-11-26.
const LIGHTHOUSE_VERSION = '13.6.0'

const root = fileURLToPath(new URL('..', import.meta.url))
const label = process.argv[2]
if (!label || !/^[\w.-]+$/.test(label)) {
  console.error('usage: npm run audit -- <label>   (for example 1af17b5)')
  process.exit(2)
}

const require = createRequire(import.meta.url)
const results = join(root, 'test-results')
const urls = ['http://localhost:3101/', 'http://localhost:3101/blog']

const isUp = async url => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return response.status < 500
  } catch {
    return false
  }
}

let server = null
const stopServer = () => {
  if (!server || server.exitCode !== null || !server.pid) return
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], {
      stdio: 'ignore',
    })
  } else {
    server.kill('SIGTERM')
  }
}
process.on('exit', stopServer)
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(130))
}

async function ensureServers() {
  if (await isUp('http://localhost:3102/')) {
    console.error('[audit] reusing the servers already on 3101 and 3102')
    return
  }
  console.error('[audit] building and starting the fixture servers')
  server = spawn(process.execPath, [join(root, 'scripts', 'e2e-serve.mjs')], {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  const deadline = Date.now() + 600_000
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error('e2e-serve exited early')
    if (await isUp('http://localhost:3102/')) return
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error('the fixture servers did not come up in 600 s')
}

try {
  await ensureServers()

  // 1. Playwright: axe and the idle probe. One worker, because both write
  //    shared JSON files. The config's `grepInvert: /@audit/` still applies on
  //    top of --grep, so E2E_AUDIT=1 lifts it (playwright.config.ts).
  const playwrightCli = join(
    root,
    'node_modules',
    '@playwright',
    'test',
    'cli.js'
  )
  const run = spawnSync(
    process.execPath,
    [
      playwrightCli,
      'test',
      '--grep',
      '@audit',
      '--workers=1',
    ],
    { cwd: root, stdio: 'inherit', env: { ...process.env, E2E_AUDIT: '1' } }
  )
  if (run.status !== 0) throw new Error('the @audit specs failed')

  // 2. Lighthouse, mobile (the CLI default), in the same Chromium.
  const { chromium } = require('@playwright/test')
  const chromePath = chromium.executablePath()
  mkdirSync(results, { recursive: true })
  const lighthouse = {}
  let lighthouseVersion = null
  let lighthouseUserAgent = null
  for (const url of urls) {
    const out = join(results, `lighthouse-${new URL(url).pathname.replace(/\W+/g, '_')}.json`)
    rmSync(out, { force: true })
    const command = [
      'npx --yes',
      `lighthouse@${LIGHTHOUSE_VERSION}`,
      `"${url}"`,
      '--output=json',
      `--output-path="${out}"`,
      '--quiet',
      '--chrome-flags="--headless=new"',
    ].join(' ')
    console.error(`[audit] ${command}`)
    const lh = spawnSync(command, {
      cwd: root,
      shell: true,
      stdio: 'inherit',
      env: { ...process.env, CHROME_PATH: chromePath },
    })
    // Lighthouse on Windows can exit 1 on a temp-folder cleanup error after it
    // has written the report, so the file decides, not the exit code.
    if (!existsSync(out)) {
      throw new Error(`lighthouse wrote no report for ${url} (exit ${lh.status})`)
    }
    const lhr = JSON.parse(readFileSync(out, 'utf8'))
    lighthouseVersion = lhr.lighthouseVersion
    lighthouseUserAgent = lhr.environment?.hostUserAgent ?? null
    const percent = id => Math.round((lhr.categories[id]?.score ?? 0) * 100)
    lighthouse[new URL(url).pathname] = {
      url,
      scores: {
        performance: percent('performance'),
        accessibility: percent('accessibility'),
        'best-practices': percent('best-practices'),
        seo: percent('seo'),
      },
      cls: lhr.audits['cumulative-layout-shift'].numericValue,
      tbtMs: lhr.audits['total-blocking-time'].numericValue,
    }
  }
  if (lighthouseVersion !== LIGHTHOUSE_VERSION) {
    throw new Error(
      `pinned lighthouse ${LIGHTHOUSE_VERSION} but ${lighthouseVersion} ran`
    )
  }

  // 3. Collect.
  const axe = JSON.parse(readFileSync(join(results, 'axe.json'), 'utf8'))
  const idle = JSON.parse(readFileSync(join(results, 'idle.json'), 'utf8'))
  const { chromiumVersion, ...idleFigures } = idle

  const baseline = {
    label,
    recordedAt: new Date().toISOString(),
    versions: {
      lighthouse: lighthouseVersion,
      chromium: chromiumVersion,
      lighthouseChrome: lighthouseUserAgent,
      playwright: require('@playwright/test/package.json').version,
    },
    lighthouse,
    axe,
    idle: idleFigures,
  }
  const dir = join(root, 'e2e', 'baseline')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${label}.json`)
  writeFileSync(file, JSON.stringify(baseline, null, 2) + '\n')
  console.error(`[audit] wrote ${file}`)
} finally {
  stopServer()
}
