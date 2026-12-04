/**
 * The same card, declared again for `twitter:image`.
 *
 * X does fall back to `og:image` when `twitter:image` is absent, but that is
 * behaviour rather than a contract, and LinkedIn's crawler has historically
 * preferred whichever tag it found first. Re-exporting costs one more render at
 * build time and removes the guesswork — the card is identical either way.
 */
export { default, alt, size, contentType } from './opengraph-image'
