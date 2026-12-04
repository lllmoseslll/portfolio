#!/usr/bin/env node
/**
 * Dependency gate for CI.
 *
 * Vercel prints "Vulnerable version of Next.js detected" at the end of a deploy
 * and ships anyway. Nobody reads a build log twice, so this turns the same
 * information into an exit code.
 *
 * Runtime dependencies only (`--omit=dev`). A ReDoS in a build-time CLI is not
 * the same risk as one in code served to visitors, and gating on both trains
 * you to skim past the result.
 *
 * Usage: npm run audit:gate
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

/**
 * Packages whose high/critical advisories are reported but do not fail the run.
 *
 * Every entry needs a reason and a way out, or this list becomes the place
 * findings go to die. Review it whenever `sanity` is upgraded: if a name here
 * has left the tree, delete the entry rather than leaving it as cover.
 *
 * Entries match by package name, so a name may be allowed only when every path
 * to it is unreachable from served code.
 *
 * `js-yaml` and `smol-toml`, which `@vercel/frameworks` pins under
 * `@sanity/cli`, are fixed by the `overrides` block in package.json instead.
 * When `sanity` is upgraded, check `npm view @vercel/frameworks@<version>
 * dependencies`, and delete the override once it no longer pins a vulnerable
 * version.
 */
const ALLOWED = {}

const BLOCKING = new Set(['high', 'critical'])

function audit() {
  try {
    // npm exits non-zero whenever it finds anything, so the throw is expected
    // and the JSON we want is on stdout either way.
    return JSON.parse(
      execFileSync('npm', ['audit', '--omit=dev', '--json'], {
        encoding: 'utf8',
        shell: process.platform === 'win32',
      })
    )
  } catch (error) {
    if (!error.stdout) throw error
    return JSON.parse(error.stdout)
  }
}

const report = audit()

const findings = Object.entries(report.vulnerabilities ?? {})
  .filter(([, v]) => BLOCKING.has(v.severity))
  .map(([name, v]) => ({
    name,
    severity: v.severity,
    range: v.range,
    advisories: (v.via ?? [])
      .filter(via => typeof via === 'object')
      .map(via => via.url.split('/').pop()),
    allowed: name in ALLOWED,
  }))

const blocking = findings.filter(f => !f.allowed)
const allowed = findings.filter(f => f.allowed)

const table = rows => [
  '| Package | Severity | Vulnerable range | Advisories |',
  '| --- | --- | --- | --- |',
  ...rows.map(
    f =>
      `| \`${f.name}\` | ${f.severity} | ${f.range} | ${f.advisories.join(', ') || '—'} |`
  ),
]

const lines = []

if (blocking.length) {
  lines.push(
    `### ${blocking.length} unaddressed high/critical advisories in runtime dependencies`,
    '',
    ...table(blocking),
    ''
  )
} else {
  lines.push('### No unaddressed high/critical advisories in runtime dependencies', '')
}

if (allowed.length) {
  lines.push(
    `<details><summary>${allowed.length} allowlisted (reported, not blocking)</summary>`,
    '',
    ...table(allowed),
    '',
    ...allowed.map(f => `- \`${f.name}\` — ${ALLOWED[f.name]}`),
    '',
    '</details>',
    ''
  )
}

const summary = lines.join('\n')
console.log(summary)

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
}

process.exit(blocking.length ? 1 : 0)
