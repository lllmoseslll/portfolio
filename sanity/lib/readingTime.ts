/**
 * Reading time from portable text.
 *
 * Structurally typed rather than importing a generated body type: `body` is a
 * union of blocks, images and code blocks, and each query projects a slightly
 * different shape of it. Anything with `_type` and optional text-bearing
 * children satisfies this, so the generated types flow in without a cast and
 * without `Any` (Risk 9).
 */
type SpanLike = {
  _type: string
  text?: string | null
}

type BlockLike = {
  _type: string
  children?: SpanLike[] | null
}

/** Words a minute, for prose. The usual research figure for silent reading. */
const WORDS_PER_MINUTE = 200

/**
 * Counts words in the prose blocks only.
 *
 * Images and code blocks are skipped deliberately. Code is scanned rather than
 * read at prose speed, so folding it in at 200 wpm would overstate how long a
 * code-heavy post takes far more than leaving it out understates it.
 */
export function countWords(
  blocks: readonly BlockLike[] | null | undefined,
): number {
  if (!blocks?.length) return 0

  let words = 0
  for (const block of blocks) {
    if (block._type !== 'block' || !block.children) continue
    for (const child of block.children) {
      if (!child.text) continue
      // Split on any run of whitespace and drop the empty strings a leading or
      // trailing space would otherwise contribute.
      for (const token of child.text.split(/\s+/)) {
        if (token) words++
      }
    }
  }
  return words
}

/** Whole minutes, never zero — "0 min read" tells a reader nothing. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

/**
 * The whole measure for a body, ready to render.
 *
 * `label` is deliberately built here rather than at each call site, so the
 * blog index and the post page cannot drift into saying it differently.
 */
export function readingTime(blocks: readonly BlockLike[] | null | undefined): {
  words: number
  minutes: number
  label: string
} {
  const words = countWords(blocks)
  const minutes = readingMinutes(words)
  return { words, minutes, label: `${minutes} min read` }
}
