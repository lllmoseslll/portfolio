#!/usr/bin/env node
/**
 * WCAG 2.1 contrast gate for the design tokens.
 *
 * The palette is yellow-on-black and black-on-yellow, which is high-contrast
 * almost everywhere — and that is exactly why it is easy to break. A token
 * nudged half a step for looks can drop a pair below AA without anything
 * looking obviously wrong. This runs in CI and in `npm run build`'s wake so
 * that never lands silently.
 *
 * Source of truth is app/globals.css: the values are parsed out of it rather
 * than restated here, so the check cannot pass against a stale copy.
 *
 * Usage: npm run check:contrast
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(join(root, 'app/globals.css'), 'utf8')

/** WCAG 2.1 relative luminance. */
function luminance(hex) {
  const [r, g, b] = hex
    .replace('#', '')
    .match(/../g)
    .map(pair => {
      const c = parseInt(pair, 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Pull `--name: #hex;` declarations out of one CSS block. Scoped by selector
 * so the :root (light) and .dark blocks are read independently.
 */
function tokensIn(selector) {
  const block = css.match(
    new RegExp(`${selector}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm'),
  )
  if (!block) throw new Error(`check-contrast: no "${selector}" block found`)
  return Object.fromEntries(
    [...block[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(m => [
      m[1],
      m[2].toUpperCase(),
    ]),
  )
}

const themes = {
  light: tokensIn(':root'),
  dark: tokensIn('\\.dark'),
}

/**
 * [foreground, background, minimum, what it is].
 *
 * 4.5 is AA normal text. 3.0 is AA large text (>=24px, or >=18.66px bold) and
 * non-text UI, and is only used below where the token is genuinely never set
 * small — each such row says so.
 */
const PAIRS = [
  ['letter', 'ground', 4.5, 'body text on the page'],
  ['letter', 'plate', 4.5, 'text on a panel'],
  ['letter-muted', 'ground', 4.5, 'section labels, dates, secondary text'],
  ['letter-muted', 'plate', 4.5, 'secondary text on a panel'],
  ['crane', 'ground', 4.5, 'link underlines and live markers'],
  ['crane', 'plate', 4.5, 'crane on a panel'],
  ['paper-ink', 'paper', 4.5, 'long-form blog body (Decision 4)'],
  ['letter', 'paper', 4.5, 'headings on the reading surface'],
  ['ground', 'letter', 3.0, 'knocked-out lettering — display sizes only'],
]

let failed = 0
const rows = []

for (const [name, tokens] of Object.entries(themes)) {
  for (const [fg, bg, min, role] of PAIRS) {
    if (!tokens[fg] || !tokens[bg]) {
      console.error(`  MISSING  ${name}: --${fg} or --${bg} is not defined`)
      failed++
      continue
    }
    const r = ratio(tokens[fg], tokens[bg])
    const ok = r >= min
    if (!ok) failed++
    rows.push({
      theme: name,
      pair: `${fg} on ${bg}`,
      ratio: r.toFixed(2) + ':1',
      min: min.toFixed(1),
      status: ok ? 'pass' : 'FAIL',
      role,
    })
  }
}

const w = key => Math.max(...rows.map(r => String(r[key]).length), key.length)
const widths = { theme: w('theme'), pair: w('pair'), ratio: w('ratio') }
const pad = (s, n) => String(s).padEnd(n)

console.log('\nWCAG 2.1 contrast — app/globals.css\n')
for (const r of rows) {
  console.log(
    `  ${r.status === 'pass' ? '✓' : '✗'} ${pad(r.theme, widths.theme)}  ` +
      `${pad(r.pair, widths.pair)}  ${pad(r.ratio, widths.ratio)}  ` +
      `(min ${r.min})  ${r.role}`,
  )
}

if (failed > 0) {
  console.error(`\n${failed} pair(s) below the minimum. Adjust the token.\n`)
  process.exit(1)
}
console.log(`\nAll ${rows.length} pairs pass.\n`)
