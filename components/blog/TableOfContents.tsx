import type { Heading } from './headings'

/**
 * Contents, from the post's own h2s and h3s.
 *
 * Desktop only, and `hidden` rather than visually-hidden on purpose: on a 45rem
 * reading column there is no room beside the text, and a duplicate of every
 * heading stacked above the article would push the first paragraph off a 375px
 * screen for no gain — a screen reader already has heading navigation, which is
 * strictly better than a list of links.
 *
 * Withheld entirely below three headings. A contents list for two sections tells
 * a reader nothing they cannot see by scrolling.
 */
export default function TableOfContents({
  headings,
}: {
  headings: readonly Heading[]
}) {
  if (headings.length < 3) return null

  return (
    <nav
      aria-labelledby='toc-heading'
      className='mb-9 hidden rounded-plate border border-paper-ink/20 bg-paper-ink/[0.04] px-5 py-4 md:block'
    >
      <h2
        id='toc-heading'
        className='font-mono text-data uppercase tracking-[0.2em] text-paper-ink/70'
      >
        Contents
      </h2>
      <ol className='mt-3 space-y-1.5'>
        {headings.map(heading => (
          <li
            key={heading.id}
            className={heading.level === 3 ? 'ml-5' : undefined}
          >
            <a
              href={`#${heading.id}`}
              className='font-body text-note text-paper-ink/85 underline decoration-1 decoration-paper-ink/25 underline-offset-4 transition-colors hover:decoration-crane hover:text-crane'
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
