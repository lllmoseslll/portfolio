import { getTags } from '@/sanity/lib/FetchData/FetchData'

/**
 * The site card for tag listings.
 *
 * Here for the same reason as `app/blog/opengraph-image.tsx`: this page sets
 * its own `openGraph` block, which replaces the ancestor's and takes the
 * injected image with it.
 *
 * The card is not per-tag. A tag listing has no headline of its own — the sign
 * is the right thing to show, and generating one card per tag would spend build
 * time producing identical PNGs with a different word on them.
 */
export { default, alt, size, contentType } from '../../opengraph-image'

/** Mirrors the page's own params, so the card is prerendered with it. */
export async function generateStaticParams() {
  const tags = await getTags()
  return tags
    .filter(tag => tag.slug)
    .map(tag => ({ slug: tag.slug as string }))
}
