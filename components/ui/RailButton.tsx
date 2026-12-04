'use client'

/**
 * One side control on a slider.
 *
 * A plate tile with a chevron, the same idiom the header puts its icons in,
 * sitting over the edge of the rail rather than beside it. Beside it was the
 * first instinct and it does not survive contact with the layout: a slide's
 * content is capped at `max-w-5xl`, so there is room outside it at 1366px and
 * none at all at 900px, and a control that appears and disappears with the
 * window is worse than one that always sits in the same place.
 *
 * **`aria-disabled`, not `disabled`, and the difference is not the one round
 * four got wrong.** That round shipped an `aria-disabled` anchor that still
 * navigated, because the attribute announces a state and prevents nothing — the
 * fix there was to stop rendering an anchor at all. Here there is a handler to
 * guard, so guarding it is what makes the control genuinely inert, and the
 * attribute is left to do the one job it is good at.
 *
 * Real `disabled` was tried first and measurably broke: the browser blurs a
 * button the instant it is disabled, so tabbing to Next and clicking to the end
 * of the rail dropped focus to `<body>`. Worse, `disabled` removes the tab stop
 * entirely — a keyboard reader arriving at the start of the rail never met the
 * Previous button at all, because it was disabled before they got there, which
 * a tab-order walk showed going straight from the rail to a card link. A
 * control that disappears from the keyboard when it is not currently useful is
 * a control a keyboard reader cannot learn exists.
 */
export default function RailButton({
  side,
  label,
  disabled,
  onClick,
}: {
  side: 'prev' | 'next'
  label: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type='button'
      // The guard, not the attribute, is what makes this do nothing at the end
      // of the rail.
      onClick={disabled ? undefined : onClick}
      aria-disabled={disabled}
      className={`absolute top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border-2 border-letter bg-plate/90 text-letter backdrop-blur-sm transition aria-disabled:cursor-default aria-disabled:opacity-25 md:h-11 md:w-11 ${
        side === 'prev' ? 'left-1 md:left-4' : 'right-1 md:right-4'
      } hover:scale-110 aria-disabled:hover:scale-100 hover:border-crane aria-disabled:hover:border-letter`}
    >
      {/* The glyph is decoration; the button's name is the visually hidden
          text, which says which project rather than which direction. */}
      <svg
        aria-hidden='true'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.5'
        strokeLinecap='round'
        strokeLinejoin='round'
        className='h-4 w-4 md:h-5 md:w-5'
      >
        <path d={side === 'prev' ? 'M15 5 8 12l7 7' : 'M9 5l7 7-7 7'} />
      </svg>
      <span className='sr-only'>{label}</span>
    </button>
  )
}
