/**
 * Heading ids for a post body.
 *
 * Computed once, in the page, and handed to both the table of contents and the
 * body renderer. The alternative — each component slugifying heading text on its
 * own — looks equivalent and is not: the moment a post has two headings with the
 * same words, the de-duplication suffix depends on how many have been seen
 * *before* this one, so two independent passes over different subsets produce
 * different ids and every TOC link below the collision breaks.
 *
 * Blocks are matched by `_key` rather than by text for the same reason.
 */
type SpanLike = { _type: string; text?: string | null }

type BlockLike = {
  _type: string
  _key?: string
  style?: string | null
  children?: SpanLike[] | null
}

export type Heading = {
  /** Portable-text block key, used to match a block to its id. */
  key: string
  level: 2 | 3
  text: string
  id: string
}

/** The heading levels the table of contents shows. */
const TOC_STYLES: Record<string, 2 | 3> = { h2: 2, h3: 3 }

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      // Strip combining marks so "Café" and "Cafe" produce the same readable id.
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  )
}

const blockText = (block: BlockLike): string =>
  (block.children ?? [])
    .map(child => child.text ?? '')
    .join('')
    .trim()

/**
 * Every h2/h3 in document order, with a unique id each.
 *
 * A post with no `_key` on a block (hand-written fixtures, mostly) falls back to
 * the id itself, which is still stable within one render.
 */
export function extractHeadings(
  blocks: readonly BlockLike[] | null | undefined,
): Heading[] {
  if (!blocks?.length) return []

  const seen = new Map<string, number>()
  const headings: Heading[] = []

  for (const block of blocks) {
    if (block._type !== 'block') continue
    const level = block.style ? TOC_STYLES[block.style] : undefined
    if (!level) continue

    const text = blockText(block)
    if (!text) continue

    const base = slugifyHeading(text)
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    const id = count === 0 ? base : `${base}-${count + 1}`

    headings.push({ key: block._key ?? id, level, text, id })
  }

  return headings
}
