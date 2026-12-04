import SectionWord from './SectionWord'

type Props = {
  /** Target of the outer `<section>`'s `aria-labelledby`. */
  headingId: string
  /** The painted section word. */
  word: string
  /**
   * The line of small print under the word. Every section on `/` passes one now
   * (the words are in components/site/copy.ts, taken from the design), but it
   * stays optional: a section without one just has a shorter header.
   */
  standfirst?: string
  /**
   * The section's place in the page, like `01 / 06`. Assigned by app/page.tsx
   * in render order, so the count closes up when the Blog section is absent.
   */
  number: string
  /**
   * A control on the right of the header, left of the number: "All projects",
   * "View more", "Download résumé" in the design. Nothing passes one yet.
   */
  action?: React.ReactNode
  /**
   * Let the content span the full width instead of the measured column.
   *
   * For the project rail, which is the only thing here meant to run to the edge
   * of the screen. Everything else is read, and reading wants a measure.
   *
   * It was two rails until Experience became a grid.
   */
  bleed?: boolean
  className?: string
  children: React.ReactNode
}

/**
 * The shell every section on `/` is built from.
 *
 * Exactly one screen tall wherever a screen is big enough to hold a section,
 * and at least one screen everywhere else. `min-h` alone let sections grow past
 * the viewport, which is what made scrolling read as sliding down a long page
 * rather than arriving at a series of screens. The cost of a fixed `h` is that
 * content which does not fit is clipped rather than pushed.
 *
 * So the fixed height is gated on `min-height: 720px`, and the number is
 * arithmetic rather than taste. A section spends `pt-section` on top and
 * `pb-section` beneath (the header no longer sits over its top: it is in flow
 * above the first screen and scrolls away, D5), plus the section word and the
 * stack gap. A 375px-tall landscape phone is left with a little over 200px for the
 * content itself, and the Contact form alone is four labelled fields, a
 * description, three contact rows and a submit. There is no honest way to fit
 * that into it, and clipping it is exactly what round two deleted a
 * fixed-height box for. Below the gate the section grows and the page scrolls,
 * which is the correct outcome rather than a compromise.
 *
 * The gate was 640px, and it rose by exactly the header's 5rem when the header
 * started being reserved above. The question it asks is "does a section still
 * hold its content at this height", and the answer moved when the content area
 * shrank: at 640 and 667 tall, About clipped 46px and 33px and Contact 111px —
 * measured, not predicted. 720 is 640 plus the 80px that is no longer available
 * to the content, so the gate means the same thing it always did.
 *
 * `and (min-width: 360px)` asks the same question about the other axis. Height
 * alone is not enough to know whether a section is a screen, because narrow
 * screens make every paragraph taller: at 320px wide About wants 11px more than
 * a 720px-tall viewport can give it, purely from wrapping. Rather than tune the
 * one section for the narrowest phone, the gate simply answers "no" there and
 * lets the page scroll, which is what it already does for short viewports.
 *
 * It exists because the section word used to be positioned absolutely in every
 * one of them, at a different hand-tuned offset each time: `top-16 sm:top-24
 * md:top-24` in About, `top-20 sm:top-24 xl:top-14` in Projects, `top-16
 * sm:top-24 md:top-20` in Skills, `top-18 md:top-20` in Experience and Writing.
 * Five sections, five sets of numbers, each tuned against whatever viewport the
 * person editing it had open — and every one of them a collision waiting for a
 * screen nobody tested. An absolutely positioned heading cannot participate in
 * its own layout: it does not push content down when it wraps, and content does
 * not push it up when there is too much.
 *
 * So the word is in normal flow, once, here. The section is a column: heading,
 * then content, with a gap between them and padding around them. Nothing to
 * tune per section, and nothing to collide.
 *
 * The heading is a row, as the design draws it (mk_d.py:163, `.sh`): the word
 * with its standfirst under it on the left, the action and the number on the
 * right, then a 2px rule in `--letter` that runs the whole width of the window,
 * not just the column. The rule is an absolutely positioned child of the header
 * (`left: 50%; width: 100vw; margin-left: -50vw`), so it is centred on the
 * column and reaches both edges of the window whatever the column's width is. It
 * is a child of the header and not a sibling so that the body is still the
 * element that follows the header, which is what the "nothing is clipped" test
 * measures.
 *
 * The three measurements it owns are all fluid, from the `--spacing-*` tokens in
 * globals.css. That is the second half of the same fix: hand-tuned offsets at
 * three breakpoints leave every viewport *between* those breakpoints unattended,
 * and `clamp()` covers the whole range continuously instead.
 *
 * Deliberately not a client component and deliberately not the reveal wrapper.
 * The sections that animate keep their own `motion` wrapper around this, and
 * Writing — the one server-rendered section on the page — keeps shipping no
 * JavaScript of its own.
 */
export default function Section({
  headingId,
  word,
  standfirst,
  number,
  action,
  bleed = false,
  className = '',
  children,
}: Props) {
  return (
    <div
      className={`relative flex min-h-[100svh] w-full flex-col items-center gap-stack pt-section pb-section [@media(min-height:720px)_and_(min-width:360px)]:h-[100svh] ${className}`.trimEnd()}
    >
      {/* mk_d.py:163-166: `.sh` is a row, `.sh p` the standfirst (Archivo, 13px,
          uppercase, .22em tracking, muted) and `.sh .n` the number (JetBrains
          Mono, 13px, .1em tracking, muted). The padding under the row steps
          with the window height, like the other vertical measures here, so the
          rule does not cost a short window 22px it cannot spare. */}
      <header className='relative z-10 flex w-full max-w-7xl items-end justify-between gap-6 px-gutter pb-[clamp(0.75rem,2vh,1.375rem)] md:gap-10'>
        <div className='min-w-0'>
          <SectionWord id={headingId}>{word}</SectionWord>

          {standfirst && (
            <p className='mt-3 font-display text-data uppercase tracking-[0.22em] text-letter-muted'>
              {standfirst}
            </p>
          )}
        </div>

        <div className='flex shrink-0 items-center gap-4 md:gap-7'>
          {action}
          <span
            data-section-number=''
            className='font-mono text-data tracking-[0.1em] text-letter-muted'
          >
            {number}
          </span>
        </div>

        {/* mk_d.py:163, `.sh::after`: 2px, ink, centred on the column and 100vw
            wide, so it reaches both edges of the window. */}
        <span
          aria-hidden='true'
          data-section-rule=''
          className='pointer-events-none absolute bottom-0 left-1/2 -ml-[50vw] h-0.5 w-screen bg-letter'
        />
      </header>

      {/* `flex-1` and centred: with the heading in flow, the content takes the
          rest of the section and sits in the middle of what is left, which is
          what the absolute layout was faking. `min-h-0` because a flex child's
          automatic minimum is its own content, which would push a fixed-height
          section past the screen it is supposed to be.

          Both of those are gated with the height, and that matters: below the
          gate the section is free to grow, so clipping there would throw away
          content the layout had already made room for. Above it,
          `overflow-hidden` is a backstop rather than the plan — a section that
          needs it is one whose content has not been made to fit, which is
          exactly what the audit checks. */}
      <div
        className={`flex w-full flex-1 flex-col items-center justify-center [@media(min-height:720px)_and_(min-width:360px)]:min-h-0 [@media(min-height:720px)_and_(min-width:360px)]:overflow-hidden ${
          bleed ? '' : 'max-w-7xl px-gutter'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
