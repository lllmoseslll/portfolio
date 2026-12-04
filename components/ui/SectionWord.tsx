type Props = {
  /** Target of the section's `aria-labelledby`. */
  id: string
  children: React.ReactNode
  /**
   * Extra classes, for a caller that needs them. Nothing passes any today.
   *
   * This used to carry placement — each section handing in its own `absolute
   * top-…` offset — and that was the whole problem Step 9 of the second plan
   * removed. The word is laid out by components/ui/Section.tsx in normal flow
   * now, so there is no position to supply.
   */
  className?: string
  /**
   * `h2` for a section of a page; `h1` for the page's own word, as on
   * `/projects`, where the word is the page's title.
   */
  as?: 'h1' | 'h2'
}

/**
 * The set section word.
 *
 * A signwriter does not letterspace a heading across a whole fascia — they
 * paint it into a block and reverse the lettering out of it. That replaces the
 * `uppercase tracking-[20px] text-letter-muted` grey label repeated across five
 * sections, which is the most template-looking thing on the page and is named
 * as such in the plan's critique.
 *
 * Reversing out is also the stronger contrast answer: `--ground` on `--letter`
 * measures 14.7:1 in both themes, where the old grey label needed a dedicated
 * muted token just to clear AA.
 *
 * Right padding is a step tighter than left on purpose — letter-spacing adds a
 * trailing gap after the final character, so equal padding reads as though the
 * block had been shunted left.
 */
export default function SectionWord({
  id,
  children,
  className,
  as: Tag = 'h2',
}: Props) {
  return (
    <Tag id={id} className={className || undefined}>
      <span className='inline-block bg-letter py-1.5 pl-3 pr-2 font-display text-note uppercase tracking-[0.3em] text-ground md:pl-4 md:pr-3 md:text-panel md:tracking-[0.35em]'>
        {children}
      </span>
    </Tag>
  )
}
