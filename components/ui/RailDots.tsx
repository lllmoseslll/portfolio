'use client'

/**
 * Where you are in a rail, and a way to go somewhere else in it.
 *
 * This replaced the rail's scrollbar. A styled scrollbar on a horizontal snap
 * rail is a control borrowed from a document: it says "there is more, drag me",
 * on a surface whose content is a handful of discrete cards and whose real
 * controls are the buttons at either edge. Dots say the one thing worth saying
 * about a sequence — which of how many — and the scrollbar could not, because a
 * thumb two thirds the width of its track is not "project two of three", it is
 * "you have seen two thirds of something".
 *
 * **Real buttons, not decoration.** The obvious version of this is a row of
 * `<span>`s that reflect the scroll position, which leaves a visitor looking at
 * three affordances they cannot use. They are controls, so they are buttons,
 * and clicking dot three goes to project three.
 *
 * `aria-current='true'` rather than a `<div role='tablist'>`: tabs promise that
 * each control reveals a panel and that arrow keys move between them, and this
 * is neither — the arrow keys belong to the rail itself, which already has them
 * and already announces them. The visible fill and the label carry the same
 * fact, so nothing is available only to the eye.
 *
 * The dot itself is 8px and its button is 24px. The gap between those two
 * numbers is the point: a target the size of the mark it draws is unhittable on
 * a phone, so the hit area is padding around a small dot rather than a big one.
 */
export default function RailDots({
  count,
  index,
  label,
  onSelect,
}: {
  count: number
  index: number
  /** Names each control: "Go to <label> 2 of 5". */
  label: string
  onSelect: (index: number) => void
}) {
  return (
    <div
      // Centred on the rail rather than on the slide's content column: the
      // content is capped at max-w-5xl and the rail is not, and the dots belong
      // to the rail. `bottom-*` puts them inside the slide's own `py-section`
      // band, which is empty by construction, so they sit under the card
      // without landing on it.
      className='absolute bottom-1 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 md:bottom-3'
    >
      {Array.from({ length: count }, (_, i) => {
        const current = i === index
        return (
          <button
            key={i}
            type='button'
            onClick={() => onSelect(i)}
            aria-current={current ? 'true' : undefined}
            className='group flex h-6 w-6 items-center justify-center'
          >
            <span
              aria-hidden='true'
              // The current dot is filled and a third wider; the rest are
              // outlines. Two differences rather than one, because colour alone
              // fails anyone who cannot see this one's worth of it — the shape
              // says the same thing.
              className={`block h-2 rounded-full border-2 border-letter transition-all duration-200 ${
                current
                  ? 'w-4 bg-letter'
                  : 'w-2 bg-transparent group-hover:border-crane group-hover:bg-crane/40'
              }`}
            />
            <span className='sr-only'>{`Go to ${label} ${i + 1} of ${count}`}</span>
          </button>
        )
      })}
    </div>
  )
}
