#!/usr/bin/env node
/**
 * Builds both fixture sites (D27) one after the other, then serves them and
 * stays running until it is stopped.
 *
 *   full  -> http://localhost:3101   (e2e/fixtures/full.json)
 *   empty -> http://localhost:3102   (e2e/fixtures/empty.json)
 *
 * Playwright starts this as its one `webServer` and waits on port 3102, which
 * is only served after both builds have finished. `scripts/audit.mjs` starts it
 * too, because Lighthouse needs the same servers.
 *
 * Each fixture builds into its own `NEXT_DIST_DIR`, so `.next` is never touched.
 * A failed build with `NEXT_DIST_DIR` set empties that directory, so a failure
 * here exits non-zero before anything is served.
 *
 * Never run with `VERCEL` set: `sanity/lib/client.ts` throws on purpose.
 */
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const nextBin = fileURLToPath(
  new URL('../node_modules/next/dist/bin/next', import.meta.url)
)

const fixtures = [
  { name: 'full', port: 3101 },
  { name: 'empty', port: 3102 },
]

const envFor = ({ name, port }) => ({
  ...process.env,
  CONTENT_FIXTURE: name,
  NEXT_DIST_DIR: `.next-e2e-${name}`,
  NEXT_PUBLIC_SANITY_PROJECT_ID: 'e2e00000',
  NEXT_PUBLIC_SANITY_DATASET: 'fixture',
  NEXT_PUBLIC_BASE_URL: `http://localhost:${port}`,
})

const children = []

const stopAll = () => {
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      })
    } else {
      child.kill('SIGTERM')
    }
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
  process.on(signal, () => {
    stopAll()
    process.exit(0)
  })
}
process.on('exit', stopAll)

for (const fixture of fixtures) {
  console.error(`[e2e-serve] building ${fixture.name}`)
  const build = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: root,
    env: envFor(fixture),
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  if (build.status !== 0) {
    console.error(`[e2e-serve] the ${fixture.name} build failed`)
    process.exit(build.status ?? 1)
  }
}

for (const fixture of fixtures) {
  console.error(`[e2e-serve] starting ${fixture.name} on ${fixture.port}`)
  const child = spawn(
    process.execPath,
    [nextBin, 'start', '-p', String(fixture.port)],
    {
      cwd: root,
      env: envFor(fixture),
      stdio: ['ignore', 'inherit', 'inherit'],
    }
  )
  child.on('exit', code => {
    console.error(`[e2e-serve] ${fixture.name} server exited (${code})`)
    stopAll()
    process.exit(code ?? 1)
  })
  children.push(child)
}

// Keep the event loop alive; the two servers are the work.
setInterval(() => {}, 1 << 30)
