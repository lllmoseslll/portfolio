/**
 * The design's text link (`site-design-version-D/source/mk_d.py:147-148`, `.lnk`):
 * Archivo 600, 13px, uppercase, `.16em` tracking, a transparent 2px rule under it
 * that takes the text colour on hover and on keyboard focus. Written as a
 * string, like `tile`, because it is not a component: the same look is on an
 * anchor, a `Link` and (later) a button.
 *
 * The rule is an inset shadow, so hover paints into the 8px of padding the link
 * already has and nothing moves.
 */
export const lnk =
  'inline-flex items-center gap-2 py-2 font-display text-data font-semibold uppercase tracking-[0.16em] whitespace-nowrap shadow-[inset_0_-2px_0_transparent] transition-shadow hover:shadow-[inset_0_-2px_0_currentColor] focus-visible:shadow-[inset_0_-2px_0_currentColor]'
